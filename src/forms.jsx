import { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from './firebase.js';
import { uid, dateKey } from './domain.js';
import { Button, Field, IconButton, Segments } from './ui.jsx';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function TaskForm({ task, preset, state, onSave, onCancel }) {
  const [form, setForm] = useState(() => task ? structuredClone(task) : {
    id: uid(), name: '', description: '', priority: 'Normal', category: state.settings.categories[0] || 'Personal',
    time: '', duration: 20, xp: 10, mode: 'check', routineId: '', reminder: '',
    order: Math.max(-1, ...Object.values(state.tasks).map(t => t.order)) + 1, createdOn: dateKey(),
    schedule: { type: 'Daily', days: [], target: 1, monthDay: '' }, ...preset
  });
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const schedule = (key, value) => setForm(f => ({ ...f, schedule: { ...f.schedule, [key]: value } }));
  const submit = e => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({ ...form, name: form.name.trim(), duration: Number(form.duration), xp: Number(form.xp) });
  };
  const categories = [...new Set([...state.settings.categories, form.category])];
  return <form onSubmit={submit} className="editor-form">
    <Field label="Activity name"><input autoFocus required maxLength={100} value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Deep work session"/></Field>
    <Field label="Description"><textarea rows="2" maxLength={500} value={form.description} onChange={e => set('description', e.target.value)} placeholder="What would you like to accomplish?"/></Field>
    <div className="form-grid">
      <Field label="Priority"><select value={form.priority} onChange={e => set('priority', e.target.value)}>{['Critical','High','Normal'].map(x => <option key={x}>{x}</option>)}</select></Field>
      <Field label="Category"><select value={form.category} onChange={e => set('category', e.target.value)}>{categories.map(x => <option key={x}>{x}</option>)}</select></Field>
      <Field label="Scheduled time"><input type="time" value={form.time} onChange={e => set('time', e.target.value)}/></Field>
      <Field label="Duration (minutes)"><input type="number" required min="1" max="1440" value={form.duration} onChange={e => set('duration', e.target.value)}/></Field>
      <Field label="XP reward"><input type="number" required min="1" max="10000" value={form.xp} onChange={e => set('xp', e.target.value)}/></Field>
      <Field label="Execution"><select value={form.mode} onChange={e => set('mode', e.target.value)}><option value="check">Checklist</option><option value="timed">Timer</option><option value="gym">Workout</option></select></Field>
    </div>
    {form.mode === 'gym' && <Field label="Workout routine"><select required value={form.routineId} onChange={e => set('routineId', e.target.value)}>
      <option value="">Select a routine</option>{Object.values(state.routines).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select></Field>}
    <Field label="Repeat"><select value={form.schedule.type} onChange={e => schedule('type', e.target.value)}>{['Daily','Weekly','Monthly'].map(x => <option key={x}>{x}</option>)}</select></Field>
    {form.schedule.type === 'Weekly' && <>
      <Field label="Scheduled days" hint="Leave days unselected to use a weekly target.">
        <div className="weekday-list">{weekdays.map((day, i) => <button type="button" key={day} className={form.schedule.days?.includes(i) ? 'selected' : ''}
          onClick={() => schedule('days', form.schedule.days?.includes(i) ? form.schedule.days.filter(d => d !== i) : [...(form.schedule.days || []), i])}>{day}</button>)}</div>
      </Field>
      {!form.schedule.days?.length && <Field label="Completions per week"><input type="number" min="1" max="7" required value={form.schedule.target || 1} onChange={e => schedule('target', Number(e.target.value))}/></Field>}
    </>}
    {form.schedule.type === 'Monthly' && <Field label="Day of month" hint="Leave blank to complete any day this month."><input type="number" min="1" max="28" value={form.schedule.monthDay || ''} onChange={e => schedule('monthDay', e.target.value)}/></Field>}
    <Field label="Reminder time" hint="Optional. Enable reminders in Settings to receive them."><input type="time" value={form.reminder} onChange={e => set('reminder', e.target.value)}/></Field>
    <div className="form-actions"><Button type="button" onClick={onCancel}>Cancel</Button><Button type="submit" variant="primary">{task ? 'Save changes' : 'Create activity'}</Button></div>
  </form>;
}
export function RewardForm({ reward, onSave, onCancel }) {
  const [f, set] = useState(reward || { id: uid(), name: '', description: '', cost: 20 });
  const change = (k, v) => set(prev => ({ ...prev, [k]: v }));
  return <form className="editor-form" onSubmit={e => { e.preventDefault(); onSave({ ...f, name: f.name.trim(), cost: Number(f.cost) }); }}>
    <Field label="Reward name"><input autoFocus required maxLength={100} value={f.name} onChange={e => change('name', e.target.value)} placeholder="e.g. Free time"/></Field>
    <Field label="Description"><textarea rows="3" value={f.description} onChange={e => change('description', e.target.value)}/></Field>
    <Field label="XP cost"><input required type="number" min="1" max="100000" value={f.cost} onChange={e => change('cost', e.target.value)}/></Field>
    <div className="form-actions"><Button type="button" onClick={onCancel}>Cancel</Button><Button variant="primary" type="submit">Save reward</Button></div>
  </form>;
}
export function RoutineForm({ routine, onSave, onCancel }) {
  const [f, set] = useState(() => routine ? structuredClone(routine) : { id: uid(), name: '', xp: 30, exercises: [{ id: uid(), name: '', sets: 3, reps: 10 }] });
  const exercise = (i, k, v) => set(prev => ({ ...prev, exercises: prev.exercises.map((x, j) => i === j ? { ...x, [k]: v } : x) }));
  return <form className="editor-form" onSubmit={e => {
    e.preventDefault(); onSave({ ...f, name: f.name.trim(), xp: Number(f.xp), exercises: f.exercises.map(x => ({ ...x, name: x.name.trim(), sets: Number(x.sets), reps: Number(x.reps) })) });
  }}>
    <Field label="Routine name"><input autoFocus required value={f.name} onChange={e => set({ ...f, name: e.target.value })} placeholder="e.g. Push day"/></Field>
    <Field label="Total XP"><input required type="number" min="1" max="10000" value={f.xp} onChange={e => set({ ...f, xp: e.target.value })}/></Field>
    <div className="field"><span>Exercises</span></div>
    {f.exercises.map((x, i) => <div className="exercise-editor" key={x.id}>
      <input required aria-label="Exercise name" placeholder="Exercise name" value={x.name} onChange={e => exercise(i, 'name', e.target.value)}/>
      <label>Sets<input required type="number" min="1" max="20" value={x.sets} onChange={e => exercise(i, 'sets', e.target.value)}/></label>
      <label>Reps<input required type="number" min="1" max="1000" value={x.reps} onChange={e => exercise(i, 'reps', e.target.value)}/></label>
      <IconButton icon="trash" label="Remove exercise" disabled={f.exercises.length === 1} onClick={() => set({ ...f, exercises: f.exercises.filter((_, j) => i !== j) })}/>
    </div>)}
    <Button icon="plus" type="button" onClick={() => set({ ...f, exercises: [...f.exercises, { id: uid(), name: '', sets: 3, reps: 10 }] })}>Add exercise</Button>
    <div className="form-actions"><Button type="button" onClick={onCancel}>Cancel</Button><Button variant="primary" type="submit">Save routine</Button></div>
  </form>;
}
export function AuthForm({ onClose }) {
  const [mode, setMode] = useState('Sign in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await (mode === 'Sign in' ? signInWithEmailAndPassword : createUserWithEmailAndPassword)(auth, email, password);
      onClose();
    } catch (err) { setError(err.message.replace(/^Firebase: /, '')); }
    finally { setBusy(false); }
  };
  return <form className="editor-form" onSubmit={submit}>
    <Segments items={['Sign in', 'Create account']} value={mode} onChange={x => { setMode(x); setError(''); }}/>
    <Field label="Email"><input autoFocus required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></Field>
    <Field label="Password"><input required minLength="6" type="password" autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)}/></Field>
    {error && <p className="form-error" role="alert">{error}</p>}
    <Button variant="primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode}</Button>
  </form>;
}
