import { useEffect, useRef, useState } from 'react';
import { entriesOf, percent, streaks } from './domain.js';
import { Button, Empty, Icon, Segments, TaskRow } from './ui.jsx';
import Orbital from './Orbital.jsx';

export function Today({ state, day, onNew, onExecute, onToggle, onEdit, onDelete, onMove, onProgress }) {
  const [filter, setFilter] = useState('All');
  const record = state.days[day];
  const all = entriesOf(record);
  const done = all.filter(e => e.done).length;
  const progress = percent(record);
  const xp = all.reduce((n, e) => n + (e.earned || 0), 0);
  const level = Math.floor(state.totalXp / 100) + 1;
  const streak = streaks(state.days, day).current;
  const list = all.filter(e => filter === 'All' || (filter === 'Completed' ? e.done : !e.done));
  return <>
    <div className="page-heading">
      <div><h1>Today</h1><p>Your daily command center.</p></div>
      <Button variant="primary" icon="plus" onClick={onNew}>New activity</Button>
    </div>
    <section className="overview-hero" aria-label="Daily overview">
      <Orbital/>
      <div className="hero-content">
        <div className="eyebrow"><span className="live-mark"/>Daily overview</div>
        <div className="hero-number">{progress}<span>%</span></div>
        <div className="hero-track" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100" aria-label="Daily completion"><span style={{ width: `${progress}%` }}/></div>
        <p>{done} of {all.length} completed · {all.length - done} remaining</p>
      </div>
    </section>
    <div className="metric-grid">
      <Metric icon="xp" label="XP earned today" value={xp} prefix="+" unit="XP" detail="From completed activity"/>
      <Metric icon="trophy" label="Current level" value={level} detail={`${state.totalXp % 100} / 100 XP to next level`} progress={state.totalXp % 100}/>
      <Metric icon="fire" label="Current streak" value={streak} unit={streak === 1 ? 'day' : 'days'} detail="Days with activity" onClick={onProgress}/>
    </div>
    <section className="activity-section">
      <div className="section-heading"><div><div className="title-line"><h2>Priority activities</h2><span className="count">{all.length}</span></div>
        <p>Focus on what matters most today.</p></div>
        <Segments items={['All','Remaining','Completed']} value={filter} onChange={setFilter}/>
      </div>
      <div className="list-panel">
        {list.length ? list.map(e => <TaskRow key={e.taskId} entry={e}
          onExecute={() => onExecute(e.taskId)} onToggle={() => onToggle(e.taskId)}
          onEdit={state.tasks[e.taskId] ? () => onEdit(state.tasks[e.taskId]) : null}
          onDelete={state.tasks[e.taskId] ? () => onDelete(state.tasks[e.taskId]) : null}
          onMove={state.tasks[e.taskId] ? direction => onMove(e.taskId, direction) : null}
          canUp={canMove(state.tasks, e.taskId, -1)} canDown={canMove(state.tasks, e.taskId, 1)}/>) :
          <Empty title={filter === 'All' ? 'Your day starts here' : 'Nothing here yet'} action={filter === 'All' && <Button icon="plus" onClick={onNew}>Create activity</Button>}>
            {filter === 'All' ? 'Add an activity to build your daily plan.' : 'Activities matching this view will appear here.'}
          </Empty>}
      </div>
    </section>
  </>;
}
function AnimatedNumber({ value }) {
  const [shown, setShown] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previous.current = value; setShown(value); return;
    }
    const start = previous.current, began = performance.now();
    let frame;
    const step = time => {
      const t = Math.min(1, (time - began) / 350);
      const next = Math.round(start + (value - start) * (1 - Math.pow(1 - t, 3)));
      previous.current = next; setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}
function Metric({ icon, label, value, prefix, unit, detail, progress, onClick }) {
  const content = <><span className="metric-icon"><Icon name={icon} size={21}/></span>
    <div className="metric-body"><div className="metric-label">{label}</div><div className="metric-value">{prefix}<AnimatedNumber value={value}/> {unit && <span>{unit}</span>}</div>
      {progress !== undefined && <div className="mini-track"><span style={{ width: `${progress}%` }}/></div>}
      <div className="metric-detail">{detail}</div>
    </div></>;
  return onClick ? <button className="metric-card metric-click" onClick={onClick}>{content}</button> :
    <div className="metric-card">{content}</div>;
}
export function sortedTasks(tasks) {
  const ranks = { Critical: 0, High: 1, Normal: 2 };
  return Object.values(tasks).sort((a, b) => ranks[a.priority] - ranks[b.priority] || a.order - b.order);
}
export function canMove(tasks, id, direction) {
  const list = sortedTasks(tasks);
  const i = list.findIndex(t => t.id === id), other = list[i + direction];
  return i >= 0 && !!other && list[i].priority === other.priority;
}
