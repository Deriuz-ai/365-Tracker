import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { app, auth, configured } from './firebase.js';
import { useWorkspace } from './useWorkspace.js';
import { dateKey, shiftDay, scheduled, snapshotTask, timerElapsed } from './domain.js';
import { BrandMark, Button, Icon, Modal, formatTime } from './ui.jsx';
import { Today, sortedTasks, canMove } from './Today.jsx';
import { Progress } from './Progress.jsx';
import { Tasks, Gym, Rewards, Settings } from './Sections.jsx';
import { TaskForm, RoutineForm, RewardForm, AuthForm } from './forms.jsx';
import { Execution } from './Execution.jsx';
import './style.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/app-worker.js').catch(() => {});
  });
}

const nav = [
  ['Today','today'], ['Tasks','tasks'], ['Gym','gym'], ['Rewards','rewards'], ['Progress','progress'], ['Settings','settings']
];
function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(configured);
  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(auth, u => { setUser(u); setLoading(false); }, () => setLoading(false));
  }, []);
  return { user, loading };
}
function Shell({ user }) {
  const { state, dispatch, status, error, clearError, resetLocal, flush } = useWorkspace(user);
  const [page, setPage] = useState('Today');
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now());
  const noticeTimer = useRef(null);
  const lastLevel = useRef(Math.floor(state.totalXp / 100));
  const today = dateKey(new Date(now));
  const tell = message => {
    setNotice(message); clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(''), 3200);
  };
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(interval); clearTimeout(noticeTimer.current); };
  }, []);
  useEffect(() => {
    const level = Math.floor(state.totalXp / 100);
    if (level > lastLevel.current) tell(`Level up! You reached level ${level+1}.`);
    lastLevel.current = level;
  }, [state.totalXp]);
  useEffect(() => {
    if (status === 'loading' || status === 'error') return;
    const tasks = Object.values(state.tasks).filter(t => !t.createdOn || t.createdOn <= today);
    const desired = tasks.filter(t => scheduled(t, today, state.days));
    const existing = state.days[today]?.entries || {};
    const wanted = new Set(desired.map(t => t.id));
    const changed = desired.some(t => {
      const e = existing[t.id];
      if (!e) return true;
      if (e.order !== (t.order || 0)) return true;
      if (e.done || e.timer) return false;
      const snap = snapshotTask(t);
      return Object.keys(snap).filter(k => !['sets','timer','done','earned'].includes(k)).some(k => e[k] !== snap[k]);
    }) || Object.entries(existing).some(([id,e]) => !wanted.has(id) && !e.done && !e.timer);
    if (changed) dispatch('plan', { tasks: desired }, today);
    // Record days missed while the workspace was closed using the current recurring definitions.
    const starts = tasks.map(t => t.createdOn).filter(Boolean).sort();
    if (starts.length) {
      const days = { ...state.days };
      for (let d = starts[0]; d < today; d = shiftDay(d, 1)) {
        if (days[d]) continue;
        const planned = tasks.filter(t => t.createdOn && t.createdOn <= d && scheduled(t, d, days));
        if (planned.length && dispatch('plan', { tasks: planned }, d)) days[d] = { entries: Object.fromEntries(planned.map(t => [t.id, snapshotTask(t)])) };
      }
    }
  }, [state.tasks, state.days, today, status, dispatch]);
  useEffect(() => {
    for (const [day, record] of Object.entries(state.days)) for (const e of Object.values(record.entries || {})) {
      if (e.mode === 'timed' && !e.done && e.timer?.startedAt && timerElapsed(e.timer, now) >= e.duration * 60000) {
        if (dispatch('timerStop', { taskId: e.taskId }, day)) tell(`${e.name} completed.`);
      }
    }
  }, [now, state.days, dispatch]);
  useEffect(() => {
    const hasDevicePush = user && localStorage.getItem(`noctis-push-${user.uid}`);
    if (!state.settings.reminders || hasDevicePush || !('Notification' in window) || Notification.permission !== 'granted') return;
    const time = `${String(new Date(now).getHours()).padStart(2,'0')}:${String(new Date(now).getMinutes()).padStart(2,'0')}`;
    for (const e of Object.values(state.days[today]?.entries || {})) {
      const priorityTime = state.settings.priorityReminders && ['Critical','High'].includes(e.priority) ? state.settings.priorityTime || '18:00' : '';
      if (e.done || (e.reminder !== time && priorityTime !== time)) continue;
      const key = `noctis-reminder-${user?.uid || 'local'}-${today}-${e.taskId}-${time}`;
      if (!localStorage.getItem(key)) {
        try { new Notification('Noctis · Activity reminder', { body: e.name }); localStorage.setItem(key, '1'); } catch { /* browser may require a service worker */ }
      }
    }
  }, [now, state.settings, state.days, today, user?.uid]);
  const navigate = name => { setPage(name); setModal(null); window.scrollTo({ top: 0, behavior: 'instant' }); };
  const openNew = preset => setModal({ type: 'task', preset });
  const edit = task => setModal({ type: 'task', task });
  const confirm = (title, description, action) => setModal({ type: 'confirm', title, description, action });
  const removeTask = t => confirm('Delete activity?', `“${t.name}” will be removed from future plans. Its history will stay available.`, () => dispatch('deleteTask', { id: t.id }));
  const move = (id, direction) => {
    if (!canMove(state.tasks, id, direction)) return;
    const list = sortedTasks(state.tasks), i = list.findIndex(t => t.id === id), a = list[i], b = list[i+direction];
    dispatch('orderTasks', { tasks: [{ id: a.id, order: b.order }, { id: b.id, order: a.order }] });
  };
  const execute = id => {
    if (state.days[today]?.entries?.[id]) setModal({ type: 'execute', id });
    else if (state.tasks[id]) edit(state.tasks[id]);
  };
  const toggle = id => {
    const e = state.days[today]?.entries?.[id];
    if (dispatch('toggle', { taskId: id, done: !e?.done }, today)) {
      if (!e?.done) navigator.vibrate?.(12);
      tell(e?.done ? 'Completion undone.' : 'Activity completed.');
    }
  };
  const save = type => value => { if (dispatch(type, value)) { setModal(null); tell('Changes saved.'); } };
  const logout = async () => {
    try {
      const key = `noctis-push-${user.uid}`, token = localStorage.getItem(key);
      if (token) {
        dispatch('settings', { tokens: state.settings.tokens.filter(t => t !== token) });
        await flush();
        try {
          const { getMessaging, deleteToken } = await import('firebase/messaging');
          await deleteToken(getMessaging(app));
        } catch { /* the queued preference will sync on the next sign-in */ }
        localStorage.removeItem(key);
      }
      await signOut(auth);
    } catch (e) { tell(e.message); }
  };
  const dateLabel = new Date(now).toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' });
  const close = () => setModal(null);
  const removeRoutine = r => confirm('Delete routine?', 'The routine and its linked activities will be removed. Existing history will remain.', () => {
    Object.values(state.tasks).filter(t => t.routineId === r.id).forEach(t => dispatch('deleteTask', { id: t.id }));
    dispatch('deleteRoutine', { id: r.id });
  });
  const removeReward = r => confirm('Delete reward?', `Remove “${r.name}” from your shop? Past redemptions will remain.`, () => dispatch('deleteReward', { id: r.id }));
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><BrandMark/><div><strong>Noctis</strong><span>LIFE OS</span></div></div>
      <div className="nav-caption">Workspace</div>
      <nav className="sidebar-navigation" aria-label="Main navigation">
      <div className="side-nav">{nav.slice(0,5).map(([name, icon]) =>
        <button key={name} className={page === name ? 'active' : ''} onClick={() => navigate(name)}><Icon name={icon} size={21} weight={page === name ? 'fill' : 'regular'}/>{name}</button>)}</div>
      <div className="sidebar-bottom">
        <button className={`settings-nav ${page === 'Settings' ? 'active' : ''}`} onClick={() => navigate('Settings')}><Icon name="settings" size={21}/>Settings</button>
        <button className="profile" onClick={() => navigate('Settings')}>
          <span className="avatar">{(user?.email || state.settings.name || 'P')[0].toUpperCase()}</span>
          <span className="profile-copy"><strong>{user?.email || state.settings.name}</strong><small><i className={status === 'offline' ? 'offline-dot' : ''}/>{user ? status === 'synced' ? 'Synced with Firebase' : status : 'Local preview'}</small></span>
          <Icon name="right" size={16}/>
        </button>
      </div>
      </nav>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <div className="breadcrumb"><span>Workspace</span><Icon name="right" size={14}/><strong>{page}</strong></div>
        <div className="mobile-brand"><BrandMark small/><strong>Noctis</strong></div>
        <div className="header-date"><Icon name="calendar" size={17}/>{dateLabel}</div>
      </header>
      <main className="content" key={page}>
        {error && <div className="error-banner" role="alert"><span>{error}</span><button onClick={clearError} aria-label="Dismiss error"><Icon name="close" size={16}/></button></div>}
        {status === 'loading' ? <div className="loading">Loading your workspace…</div> : <>
          {page === 'Today' && <Today state={state} day={today} onNew={() => openNew()} onExecute={execute} onToggle={toggle}
            onEdit={edit} onDelete={removeTask} onMove={move} onProgress={() => navigate('Progress')}/>}
          {page === 'Tasks' && <Tasks state={state} onNew={openNew} onEdit={edit} onDelete={removeTask} onMove={move} onExecute={execute}/>}
          {page === 'Gym' && <Gym state={state} onNew={() => setModal({ type: 'routine' })} onEdit={routine => setModal({ type: 'routine', routine })}
            onDelete={removeRoutine} onAdd={r => openNew({ name: r.name, mode: 'gym', category: 'Gym', routineId: r.id, xp: r.xp })}/>}
          {page === 'Rewards' && <Rewards state={state} onNew={() => setModal({ type: 'reward' })} onEdit={reward => setModal({ type: 'reward', reward })}
            onDelete={removeReward} onRedeem={r => confirm('Redeem reward?', `Spend ${r.cost} XP on “${r.name}”?`, () => { if (dispatch('redeem', { id: r.id })) tell('Reward redeemed.'); })}/>}
          {page === 'Progress' && <Progress state={state} today={today}/>}
          {page === 'Settings' && <Settings state={state} dispatch={dispatch} user={user} status={status} onAuth={() => setModal({ type: 'auth' })} onLogout={logout} onNotice={tell}
            onReset={() => confirm('Clear local preview?', 'This removes all activities, history, rewards and preferences saved in this browser preview.', () => { resetLocal(); navigate('Today'); tell('Local preview cleared.'); })}/>}
        </>}
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Mobile navigation">{nav.map(([name, icon]) => <button key={name}
      className={page === name ? 'active' : ''} onClick={() => navigate(name)}><Icon name={icon} size={21} weight={page === name ? 'fill' : 'regular'}/><span>{name}</span></button>)}</nav>
    {modal?.type === 'task' && <Modal title={modal.task ? 'Edit activity' : 'New activity'} subtitle="Set up your activity and schedule." onClose={close} wide>
      <TaskForm task={modal.task} preset={modal.preset} state={state} onSave={save('saveTask')} onCancel={close}/></Modal>}
    {modal?.type === 'routine' && <Modal title={modal.routine ? 'Edit routine' : 'New routine'} onClose={close} wide>
      <RoutineForm routine={modal.routine} onSave={save('saveRoutine')} onCancel={close}/></Modal>}
    {modal?.type === 'reward' && <Modal title={modal.reward ? 'Edit reward' : 'New reward'} onClose={close}>
      <RewardForm reward={modal.reward} onSave={save('saveReward')} onCancel={close}/></Modal>}
    {modal?.type === 'execute' && <Modal title={state.days[today]?.entries?.[modal.id]?.name || 'Activity'} subtitle={state.days[today]?.entries?.[modal.id]?.description}
      onClose={close}><Execution entry={state.days[today]?.entries?.[modal.id]} state={state} now={now}
        dispatch={(type, payload) => dispatch(type, payload, today)} onNotice={tell}/></Modal>}
    {modal?.type === 'confirm' && <Modal title={modal.title} onClose={close}><p className="confirm-copy">{modal.description}</p>
      <div className="form-actions"><Button onClick={close}>Cancel</Button><Button variant="primary" onClick={() => { modal.action(); close(); }}>Confirm</Button></div></Modal>}
    {modal?.type === 'auth' && <Modal title="Your account" subtitle="Access your workspace across devices." onClose={close}><AuthForm onClose={close}/></Modal>}
    {notice && <div className="toast" role="status"><Icon name="complete" size={19}/>{notice}</div>}
  </div>;
}
function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading Noctis…</div>;
  return <Shell key={user?.uid || 'local'} user={user}/>;
}
createRoot(document.getElementById('root')).render(<App/>);
