import { useState } from 'react';
import { timedXp, timerElapsed } from './domain.js';
import { Button, Icon, durationText } from './ui.jsx';

export function Execution({ entry: e, state, dispatch, now, onNotice }) {
  if (!e) return <p className="subtle">This activity is not scheduled today.</p>;
  const send = (type, extra = {}) => dispatch(type, { taskId: e.taskId, ...extra });
  const elapsed = timerElapsed(e.timer, now);
  const routine = e.routineSnapshot || state.routines[e.routineId];
  if (e.mode === 'timed') return <div className="execution">
    <div className="timer-face"><span className="eyebrow">Elapsed time</span><strong>{durationText(elapsed)}</strong>
      <div className="hero-track"><span style={{ width: `${Math.min(100, elapsed / (e.duration * 60000) * 100)}%` }}/></div>
      <p>Target {e.duration} min · {timedXp(e.xp, e.duration, elapsed)} / {e.xp} XP</p></div>
    {e.done ? <><p className="subtle">Session recorded · {e.earned} XP earned</p><Button icon="reset" onClick={() => send('resetExecution')}>Reset session</Button></> :
      <div className="form-actions">
        <Button icon={e.timer?.startedAt ? 'pause' : 'play'} variant="primary" onClick={() => send(e.timer?.startedAt ? 'timerPause' : 'timerStart')}>
          {e.timer?.startedAt ? 'Pause' : e.timer ? 'Resume' : 'Start'}</Button>
        <Button icon="stop" disabled={!e.timer || elapsed <= 0} onClick={() => { if (send('timerStop')) onNotice('Session recorded.'); }}>Stop & record</Button>
      </div>}
  </div>;
  if (e.mode === 'gym') {
    if (!routine) return <p className="subtle">This routine is unavailable. Edit the activity to select another routine.</p>;
    const total = routine.exercises.reduce((n,x)=>n+x.sets,0);
    const count = routine.exercises.reduce((n,x)=>n+(e.sets?.[x.id]?.length || 0),0);
    return <div className="execution">
      <div className="workout-progress"><span>{count} of {total} sets completed</span><strong>{e.earned} / {e.xp} XP</strong></div>
      <div className="hero-track"><span style={{ width: `${total ? count/total*100 : 0}%` }}/></div>
      {routine.exercises.map(x => <div className="exercise-checks" key={x.id}><div><strong>{x.name}</strong><small>{x.sets} × {x.reps} reps</small></div>
        <div className="set-buttons">{Array.from({ length: x.sets }, (_, i) => <button key={i} className={e.sets?.[x.id]?.includes(i) ? 'checked' : ''}
          aria-label={`${x.name}, set ${i+1}`} aria-pressed={!!e.sets?.[x.id]?.includes(i)}
          onClick={() => send('exercise', { exerciseId: x.id, set: i, checked: !e.sets?.[x.id]?.includes(i) })}>
          {e.sets?.[x.id]?.includes(i) ? <Icon name="check" size={16}/> : i+1}</button>)}</div>
      </div>)}
    </div>;
  }
  return <div className="execution"><div className="workout-progress"><span>{e.category} · {e.priority}</span><strong>{e.xp} XP</strong></div>
    <Button variant="primary" icon={e.done ? 'reset' : 'check'} onClick={() => { if (send('toggle', { done: !e.done })) onNotice(e.done ? 'Completion undone.' : 'Activity completed.'); }}>
      {e.done ? 'Undo completion' : 'Complete activity'}</Button></div>;
}
