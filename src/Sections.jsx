import { useState } from 'react';
import { sortedTasks, canMove } from './Today.jsx';
import { Button, Empty, Field, Icon, Menu, Segments, TaskRow } from './ui.jsx';
import { configured, app, missingFirebaseVariables } from './firebase.js';

export function Tasks({ state, onNew, onEdit, onDelete, onMove, onExecute }) {
  const [tab, setTab] = useState('Daily');
  const [search, setSearch] = useState('');
  const tasks = sortedTasks(state.tasks).filter(t => t.schedule.type === tab && t.name.toLowerCase().includes(search.toLowerCase()));
  return <>
    <div className="page-heading"><div><h1>Tasks</h1><p>Organize your recurring activities.</p></div><Button variant="primary" icon="plus" onClick={() => onNew({ schedule: { type: tab, days: [], target: 1, monthDay: '' } })}>New task</Button></div>
    <div className="section-toolbar"><Segments items={['Daily','Weekly','Monthly']} value={tab} onChange={setTab}/>
      <input className="search-input" aria-label="Search tasks" placeholder="Search tasks" value={search} onChange={e => setSearch(e.target.value)}/></div>
    <div className="list-panel">{tasks.length ? tasks.map(t => <TaskRow key={t.id} entry={t} onExecute={() => onExecute(t.id)}
      onEdit={() => onEdit(t)} onDelete={() => onDelete(t)} onMove={d => onMove(t.id,d)}
      canUp={canMove(state.tasks,t.id,-1)} canDown={canMove(state.tasks,t.id,1)}/>) :
      <Empty title={`No ${tab.toLowerCase()} tasks`} action={<Button icon="plus" onClick={() => onNew({ schedule: { type: tab, days: [], target: 1, monthDay: '' } })}>Create task</Button>}>Add a recurring activity to this section.</Empty>}</div>
  </>;
}
export function Gym({ state, onNew, onEdit, onDelete, onAdd, onOpen }) {
  const routines = Object.values(state.routines);
  return <>
    <div className="page-heading"><div><h1>Gym</h1><p>Plan routines and track each set.</p></div><Button variant="primary" icon="plus" onClick={onNew}>New routine</Button></div>
    <div className="card-grid">{routines.map(r => <section className="surface feature-card" key={r.id}>
      <div className="feature-top"><span className="metric-icon"><Icon name="gym" size={22}/></span><Menu items={[
        { label: 'Edit routine', icon: 'edit', action: () => onEdit(r) },
        { label: 'Delete routine', icon: 'trash', action: () => onDelete(r), danger: true }
      ]}/></div>
      <h2>{r.name}</h2><p>{r.exercises.length} exercises · {r.exercises.reduce((n,x)=>n+x.sets,0)} sets</p>
      <div className="routine-preview">{r.exercises.map(x => <div key={x.id}><span>{x.name}</span><small>{x.sets} × {x.reps}</small></div>)}</div>
      <Button icon="plus" onClick={() => onAdd(r)}>Schedule routine</Button>
    </section>)}</div>
    {!routines.length && <div className="surface"><Empty icon="gym" title="No routines yet" action={<Button icon="plus" onClick={onNew}>Create routine</Button>}>Build a routine with individual exercises and sets.</Empty></div>}
  </>;
}
export function Rewards({ state, onNew, onEdit, onDelete, onRedeem }) {
  const rewards = Object.values(state.rewards);
  const history = Object.values(state.ledger).filter(l => l.kind === 'redeem').sort((a,b)=>b.at-a.at);
  return <>
    <div className="page-heading"><div><h1>Rewards</h1><p>Spend your earned XP on personal rewards.</p></div><Button variant="primary" icon="plus" onClick={onNew}>New reward</Button></div>
    <div className="balance-banner"><span className="metric-icon"><Icon name="xp" size={23}/></span><div><small>Available balance</small><strong>{state.balance} XP</strong></div></div>
    <div className="card-grid">{rewards.map(r => <section className="surface feature-card" key={r.id}>
      <div className="feature-top"><span className="metric-icon"><Icon name="rewards" size={22}/></span><Menu items={[
        { label: 'Edit reward', icon: 'edit', action: () => onEdit(r) },
        { label: 'Delete reward', icon: 'trash', action: () => onDelete(r), danger: true }
      ]}/></div>
      <h2>{r.name}</h2><p>{r.description || 'Personal reward'}</p>
      <div className="reward-action"><span className="xp-chip"><Icon name="xp" size={15}/> {r.cost} XP</span>
        <Button disabled={state.balance < r.cost} onClick={() => onRedeem(r)}>Redeem</Button></div>
    </section>)}</div>
    {!rewards.length && <div className="surface"><Empty title="Your reward shop is empty" icon="rewards" action={<Button icon="plus" onClick={onNew}>Create reward</Button>}>Add a reward you can redeem with XP.</Empty></div>}
    <section className="surface progress-surface"><div className="section-heading"><div><h2>Redemption history</h2><p>Your previous purchases.</p></div></div>
      {history.length ? history.map(l => <div className="history-row" key={l.id}><span>{l.label}<small>{new Date(l.at).toLocaleDateString()}</small></span><strong>{l.amount} XP</strong></div>) : <p className="subtle">No rewards redeemed yet.</p>}
    </section>
  </>;
}
export async function enablePush(useCloud) {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error('Notifications are unavailable in this browser.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notification permission was not granted.');
  if (!useCloud || !configured || !import.meta.env.VITE_FIREBASE_VAPID_KEY) return null;
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
  if (!await isSupported()) return null;
  const registration = await navigator.serviceWorker.register(import.meta.env.PROD ? '/app-worker.js' : '/notification-worker.js');
  return getToken(getMessaging(app), { vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
}
export function Settings({ state, dispatch, user, onAuth, onLogout, onReset, status, onNotice }) {
  const [name, setName] = useState(state.settings.name);
  const [category, setCategory] = useState('');
  const [zone, setZone] = useState(state.settings.timezone);
  const [busy, setBusy] = useState(false);
  const [deviceReady, setDeviceReady] = useState(() => Boolean(user && localStorage.getItem(`noctis-push-${user.uid}`)));
  const save = patch => dispatch('settings', patch);
  const addCategory = e => {
    e.preventDefault();
    const value = category.trim();
    if (!value || state.settings.categories.includes(value)) return;
    save({ categories: [...state.settings.categories, value] }); setCategory('');
  };
  const toggleReminders = async () => {
    if (state.settings.reminders) { save({ reminders: false }); return; }
    setBusy(true);
    try {
      const token = await enablePush(Boolean(user));
      if (token && user) {
        localStorage.setItem(`noctis-push-${user.uid}`, token);
        setDeviceReady(true);
      }
      save({ reminders: true, tokens: token ? [...new Set([...state.settings.tokens, token])] : state.settings.tokens });
      onNotice(token ? 'Push notifications enabled for this device.' : 'Reminders enabled while the app is open.');
    } catch (e) { onNotice(e.message); }
    finally { setBusy(false); }
  };
  const registerDevice = async () => {
    setBusy(true);
    try {
      const token = await enablePush(true);
      if (!token) { onNotice('Firebase push is unavailable on this device.'); return; }
      save({ tokens: [...new Set([...state.settings.tokens, token])] });
      localStorage.setItem(`noctis-push-${user.uid}`, token);
      setDeviceReady(true); onNotice('Push notifications enabled for this device.');
    } catch (e) { onNotice(e.message); }
    finally { setBusy(false); }
  };
  return <>
    <div className="page-heading"><div><h1>Settings</h1><p>Personalize your workspace.</p></div></div>
    <section className="surface settings-section"><div className="section-heading"><div><h2>Account</h2><p>Your workspace and sync status.</p></div></div>
      <div className="settings-line"><div><strong>{user?.email || 'Local preview'}</strong><p>{user ? `Firebase · ${status}` : 'Preview data is saved in this browser.'}</p></div>
        {user ? <Button icon="logout" onClick={onLogout}>Sign out</Button> : configured ? <Button icon="login" onClick={onAuth}>Sign in</Button> : <span className="status-tag">Firebase not configured</span>}</div>
      {!configured && <div className="subtle"><p>Firebase configuration is missing from this build. Check these environment variables and redeploy.</p>
        <ul>{missingFirebaseVariables.map(name => <li key={name}><code>{name}</code></li>)}</ul></div>}
      {!user && <div className="reset-preview"><Button icon="reset" onClick={onReset}>Clear local preview data</Button></div>}
    </section>
    <section className="surface settings-section"><div className="section-heading"><div><h2>Workspace</h2><p>Manage your personal preferences.</p></div></div>
      <form className="editor-form" onSubmit={e => { e.preventDefault(); save({ name: name.trim(), timezone: zone }); onNotice('Workspace preferences saved.'); }}>
        <div className="form-grid"><Field label="Workspace name"><input required value={name} onChange={e => setName(e.target.value)}/></Field>
          <Field label="Time zone"><select value={zone} onChange={e => setZone(e.target.value)}>
            {[...new Set([zone, 'UTC', ...(Intl.supportedValuesOf?.('timeZone') || [])])].map(z => <option key={z}>{z}</option>)}
          </select></Field></div><div><Button type="submit" variant="primary">Save preferences</Button></div>
      </form>
    </section>
    <section className="surface settings-section"><div className="section-heading"><div><h2>Categories</h2><p>Organize activities with custom labels.</p></div></div>
      <div className="category-list">{state.settings.categories.map(c => <span key={c}>{c}<button aria-label={`Remove ${c}`} disabled={state.settings.categories.length <= 1 || Object.values(state.tasks).some(t=>t.category===c)}
        onClick={() => save({ categories: state.settings.categories.filter(x=>x!==c) })}><Icon name="close" size={14}/></button></span>)}</div>
      <form className="inline-form" onSubmit={addCategory}><input required maxLength={30} placeholder="New category" value={category} onChange={e=>setCategory(e.target.value)}/><Button icon="plus" type="submit">Add</Button></form>
    </section>
    <section className="surface settings-section"><div className="settings-line"><div><h2>Reminders</h2><p>Receive activity reminders on supported devices.</p></div>
      <button className={`switch ${state.settings.reminders ? 'on' : ''}`} role="switch" aria-checked={state.settings.reminders} aria-label="Enable reminders" disabled={busy} onClick={toggleReminders}><span/></button></div>
      <p className="subtle">Set a reminder time on each activity. Background delivery requires Firebase messaging and the scheduled reminder service.</p>
      {state.settings.reminders && <>
        <div className="settings-line reminder-option"><label><input type="checkbox" checked={!!state.settings.priorityReminders}
          onChange={e => save({ priorityReminders: e.target.checked })}/> Remind me about incomplete critical and high priority activities</label></div>
        {state.settings.priorityReminders && <Field label="Priority reminder time"><input type="time" value={state.settings.priorityTime || '18:00'} onChange={e => save({ priorityTime: e.target.value })}/></Field>}
        {user && !deviceReady && <Button icon="bell" disabled={busy} onClick={registerDevice}>Enable push on this device</Button>}
      </>}
    </section>
  </>;
}
