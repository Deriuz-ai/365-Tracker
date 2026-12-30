import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, runTransaction } from 'firebase/firestore';
import { applyCommand, emptyState } from './domain.js';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
export const missingFirebaseVariables = [
  ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
  ['VITE_FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
  ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
  ['VITE_FIREBASE_APP_ID', firebaseConfig.appId]
].filter(([, value]) => !value?.trim()).map(([name]) => name);
export const configured = missingFirebaseVariables.length === 0;
let app, auth, db;
if (configured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  try {
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    db = initializeFirestore(app, {});
  }
}
export { app, auth, db };
const groups = ['tasks', 'routines', 'rewards', 'days', 'ledger'];
const rootRef = uid => doc(db, 'users', uid);
const itemRef = (uid, group, id) => doc(db, 'users', uid, group, id);
const rootData = s => ({ balance: s.balance, totalXp: s.totalXp, settings: s.settings, applied: s.applied });

export async function initializeUser(uid) {
  await runTransaction(db, async tx => {
    const ref = rootRef(uid);
    const snap = await tx.get(ref);
    if (!snap.exists()) tx.set(ref, rootData(emptyState()));
  });
}
export function watchUser(uid, onData, onError) {
  let state = emptyState(), ready = new Set(), timeout;
  const flush = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (ready.size === groups.length + 1) onData(structuredClone(state));
    }, 35);
  };
  const stops = [onSnapshot(rootRef(uid), snap => {
    if (!snap.exists() && snap.metadata.fromCache) return;
    if (snap.exists()) Object.assign(state, snap.data());
    ready.add('root'); flush();
  }, onError)];
  for (const group of groups) {
    stops.push(onSnapshot(collection(db, 'users', uid, group), snap => {
      state[group] = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
      ready.add(group); flush();
    }, onError));
  }
  return () => { clearTimeout(timeout); stops.forEach(stop => stop()); };
}
export async function commitCommand(uid, command) {
  return runTransaction(db, async tx => {
    const receipt = itemRef(uid, 'operations', command.id);
    const root = rootRef(uid);
    const [op, rootSnap] = await Promise.all([tx.get(receipt), tx.get(root)]);
    if (op.exists()) return;
    const before = emptyState();
    if (rootSnap.exists()) Object.assign(before, rootSnap.data());
    const { type, payload: p, day } = command;
    const targets = [];
    const add = (group, id) => { if (id) targets.push([group, id]); };
    if (type === 'saveTask') add('tasks', p.id);
    if (type === 'deleteTask') add('tasks', p.id);
    if (type === 'orderTasks') p.tasks.forEach(t => add('tasks', t.id));
    if (type === 'saveRoutine' || type === 'deleteRoutine') add('routines', p.id);
    if (type === 'saveReward' || type === 'deleteReward' || type === 'redeem') add('rewards', p.id);
    if (['plan', 'toggle', 'timerStart', 'timerPause', 'timerStop', 'resetExecution', 'exercise'].includes(type)) add('days', day);
    await Promise.all(targets.map(async ([group, id]) => {
      const snap = await tx.get(itemRef(uid, group, id));
      if (snap.exists()) before[group][id] = snap.data();
    }));
    if (type === 'exercise') {
      const routineId = before.days[day]?.entries?.[p.taskId]?.routineId;
      if (routineId) {
        const snap = await tx.get(itemRef(uid, 'routines', routineId));
        if (snap.exists()) before.routines[routineId] = snap.data();
      }
    }
    const after = applyCommand(before, command);
    tx.set(root, rootData(after), { merge: true });
    for (const group of groups) {
      const ids = new Set([...Object.keys(before[group]), ...Object.keys(after[group])]);
      for (const id of ids) {
        const old = before[group][id], next = after[group][id];
        if (JSON.stringify(old) === JSON.stringify(next)) continue;
        if (next === undefined) tx.delete(itemRef(uid, group, id));
        else tx.set(itemRef(uid, group, id), next);
      }
    }
    tx.set(receipt, { at: command.at });
  });
}
