import { useCallback, useEffect, useRef, useState } from 'react';
import { applyCommand, makeCommand, starterState, emptyState } from './domain.js';
import { commitCommand, initializeUser, watchUser } from './firebase.js';

const read = (key, fallback) => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback(); }
  catch { return fallback(); }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage may be unavailable */ }
};
export function useWorkspace(user) {
  const [state, setState] = useState(() => user ? emptyState() : starterState(true));
  const [status, setStatus] = useState(user ? 'loading' : 'local');
  const [error, setError] = useState('');
  const base = useRef(emptyState());
  const queue = useRef([]);
  const active = useRef(null);
  const busy = useRef(false);
  const render = useCallback(() => {
    let next = base.current;
    for (const command of queue.current) {
      try { next = applyCommand(next, command); } catch { /* resolved when the queue syncs */ }
    }
    setState(next);
  }, []);
  const persistQueue = () => {
    if (active.current) write(`noctis-queue-${active.current}`, queue.current);
  };
  const sync = useCallback(async () => {
    const owner = active.current;
    if (!owner || busy.current || !navigator.onLine) return;
    busy.current = true;
    try {
      while (queue.current.length && active.current === owner) {
        setStatus('syncing');
        const command = queue.current[0];
        try {
          await commitCommand(owner, command);
          if (active.current !== owner) return;
          try { base.current = applyCommand(base.current, command); } catch { /* listener will refresh */ }
        } catch (e) {
          if (e.code === 'unavailable' || e.code === 'deadline-exceeded' || !navigator.onLine) {
            setStatus('offline'); return;
          }
          setError(e.message || 'A change could not be saved.');
        }
        queue.current.shift();
        persistQueue();
        render();
      }
      if (active.current === owner) setStatus('synced');
    } finally { busy.current = false; }
  }, [render]);
  useEffect(() => {
    let live = true, stop = () => {};
    active.current = user?.uid || null;
    busy.current = false;
    setError('');
    if (!user) {
      base.current = read('noctis-local-v1', () => starterState(true));
      queue.current = [];
      setStatus('local'); render();
      return () => { live = false; };
    }
    base.current = emptyState();
    queue.current = read(`noctis-queue-${user.uid}`, () => []);
    setStatus(navigator.onLine ? 'loading' : 'offline');
    render();
    stop = watchUser(user.uid, next => {
      if (!live) return;
      base.current = next;
      write(`noctis-cache-${user.uid}`, next);
      if (!busy.current) setStatus(navigator.onLine ? 'synced' : 'offline');
      render();
    }, e => { if (live) { setError(e.message); setStatus('error'); } });
    const cached = read(`noctis-cache-${user.uid}`, () => null);
    if (cached) { base.current = cached; render(); }
    initializeUser(user.uid).then(() => { if (live) sync(); }).catch(e => {
      if (live) { setStatus(navigator.onLine ? 'error' : 'offline'); if (navigator.onLine) setError(e.message); }
    });
    const online = () => { initializeUser(user.uid).then(sync).catch(e => setError(e.message)); };
    const offline = () => setStatus('offline');
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    const retry = setInterval(() => { if (queue.current.length && navigator.onLine) sync(); }, 15000);
    return () => {
      live = false; stop(); active.current = null;
      clearInterval(retry);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, [user?.uid, render, sync]);
  const dispatch = useCallback((type, payload = {}, day) => {
    const command = makeCommand(type, payload);
    if (day) command.day = day;
    try {
      const current = queue.current.reduce((s, c) => applyCommand(s, c), base.current);
      const next = applyCommand(current, command);
      if (!active.current) {
        base.current = next;
        write('noctis-local-v1', next);
        setState(next);
      } else {
        queue.current.push(command); persistQueue(); render(); sync();
      }
      return true;
    } catch (e) { setError(e.message); return false; }
  }, [render, sync]);
  const resetLocal = () => {
    if (active.current) return;
    const next = emptyState();
    base.current = next; write('noctis-local-v1', next); setState(next); setError('');
  };
  const flush = async () => {
    const deadline = Date.now() + 8000;
    while (queue.current.length && navigator.onLine && Date.now() < deadline) {
      if (!busy.current) sync();
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return queue.current.length === 0;
  };
  return { state, dispatch, status, error, resetLocal, flush, clearError: () => setError('') };
}
