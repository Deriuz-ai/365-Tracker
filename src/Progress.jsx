import { useMemo, useState } from 'react';
import { dateKey, fromKey, shiftDay, weekStart, percent, statsFor, streaks, entriesOf } from './domain.js';
import { Icon, IconButton, Empty } from './ui.jsx';

const monthNames = Array.from({ length: 12 }, (_, i) => new Date(2024, i, 1).toLocaleString('en', { month: 'short' }));
export function Progress({ state, today }) {
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [selected, setSelected] = useState(today);
  const [ledgerLimit, setLedgerLimit] = useState(10);
  const years = [...new Set([currentYear, ...Object.keys(state.days).map(d => Number(d.slice(0, 4)))])].sort((a,b)=>b-a);
  const yearStart = `${year}-01-01`, yearEnd = `${year}-12-31`;
  const yearStats = statsFor(state.days, yearStart, yearEnd);
  const weekStats = statsFor(state.days, weekStart(today), shiftDay(weekStart(today), 6));
  const monthStats = statsFor(state.days, today.slice(0,7)+'-01', today);
  const streak = streaks(state.days, today);
  const allStats = statsFor(state.days, '0000-01-01', today);
  const todayStats = statsFor(state.days, today, today);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDay(weekStart(today), i);
    return { day, percent: percent(state.days[day]), label: fromKey(day).toLocaleDateString('en', { weekday: 'short' }) };
  });
  const cells = useMemo(() => {
    const start = `${year}-01-01`, end = `${year}-12-31`;
    const list = Array(fromKey(start).getDay()).fill(null);
    for (let d = start; d <= end; d = shiftDay(d, 1)) list.push(d);
    return list;
  }, [year]);
  const changeYear = y => { setYear(y); setSelected(y === currentYear ? today : `${y}-01-01`); };
  const selectedDay = state.days[selected];
  const selectedEntries = entriesOf(selectedDay);
  const monthly = monthNames.map((name, i) => {
    const start = `${year}-${String(i+1).padStart(2,'0')}-01`;
    const end = dateKey(new Date(year, i+1, 0));
    return { name, ...statsFor(state.days, start, end) };
  });
  const best = Object.entries(state.days).filter(([d]) => d >= yearStart && d <= yearEnd)
    .map(([d, r]) => [d, percent(r)]).filter(([, p]) => p > 0).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const ledger = Object.values(state.ledger).sort((a,b) => b.at-a.at);
  return <>
    <div className="page-heading"><div><h1>Progress</h1><p>Understand your activity over time.</p></div></div>
    <div className="summary-grid">
      {[
        ['Today', `${todayStats.percent}%`, 'Completion'],
        ['This week', `${weekStats.percent}%`, 'Completion'],
        ['This month', `${monthStats.percent}%`, 'Completion'],
        ['Weekly XP', weekStats.xp, 'Earned'],
        ['Activities done', allStats.completed, 'All time'],
        ['Longest streak', streak.longest, 'Days']
      ].map(([label, value, sub]) => <div className="summary-card" key={label}><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>)}
    </div>
    <section className="surface progress-surface">
      <div className="section-heading"><div><h2>Activity heatmap</h2><p>Each square represents a day of activity.</p></div>
        <div className="year-picker"><IconButton icon="up" label="Previous year" onClick={() => changeYear(year-1)}/>
          <select aria-label="Heatmap year" value={year} onChange={e => changeYear(Number(e.target.value))}>
            {[...new Set([...years, year, year-1])].sort((a,b)=>b-a).map(y => <option key={y}>{y}</option>)}
          </select><IconButton icon="down" label="Next year" disabled={year >= currentYear} onClick={() => changeYear(year+1)}/></div>
      </div>
      <div className="heatmap-scroll"><div className="heatmap-wrap">
        <div className="month-labels">{monthNames.map(m => <span key={m}>{m}</span>)}</div>
        <div className="heatmap-body"><div className="day-labels"><span>Sun</span><span></span><span>Tue</span><span></span><span>Thu</span><span></span><span>Sat</span></div>
          <div className="heatmap">{cells.map((d, i) => {
            if (!d) return <span key={`blank-${i}`} className="heat-blank"/>;
            const p = percent(state.days[d]);
            const shade = p === 0 ? 0 : p <= 25 ? 1 : p <= 50 ? 2 : p <= 75 ? 3 : 4;
            return <button key={d} className={`heat-cell shade-${shade} ${selected === d ? 'chosen' : ''}`}
              title={`${d}: ${p}%`} aria-label={`${d}, ${p}% completion`} onClick={() => setSelected(d)}/>;
          })}</div></div>
      </div></div>
      <div className="heat-legend">Less {[0,1,2,3,4].map(n => <span key={n} className={`heat-cell shade-${n}`}/>)} More</div>
      <div className="date-detail"><div><h3>{fromKey(selected).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</h3>
        <p>{percent(selectedDay)}% complete · {selectedEntries.filter(e => e.done).length} of {selectedEntries.length} activities</p></div>
        {selectedEntries.length ? <div className="detail-list">{selectedEntries.map(e => <div key={e.taskId}><Icon name={e.done ? 'complete' : 'clock'} size={17}/>{e.name}<small>{e.done ? 'Completed' : 'Skipped'}</small></div>)}</div> : <p>No activity recorded for this date.</p>}
      </div>
    </section>
    <section className="surface progress-surface">
      <div className="section-heading"><div><h2>Weekly trend</h2><p>Daily completion this week.</p></div></div>
      <div className="bar-chart weekly-chart">{weekDays.map(d => <div className="bar-col" key={d.day}>
        <small>{d.day > today ? '·' : `${d.percent}%`}</small>
        <div className="bar-space"><span style={{ height: `${d.percent}%` }}/></div><small>{d.label}</small>
      </div>)}</div>
    </section>
    <div className="two-column">
      <section className="surface progress-surface"><div className="section-heading"><div><h2>Monthly completion</h2><p>{year} overview</p></div></div>
        <div className="bar-chart">{monthly.map(m => <div className="bar-col" key={m.name} title={`${m.name}: ${m.percent}%`}>
          <div className="bar-space"><span style={{ height: `${m.percent}%` }}/></div><small>{m.name}</small></div>)}</div>
        <p className="subtle">Yearly completion · {yearStats.percent}%</p>
      </section>
      <section className="surface progress-surface"><div className="section-heading"><div><h2>Highlights</h2><p>Your most productive days.</p></div></div>
        {best.length ? best.map(([d,p], i) => <button className="highlight-row" key={d} onClick={() => { setSelected(d); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <span className="count">{i+1}</span>{fromKey(d).toLocaleDateString('en', { month: 'short', day: 'numeric' })}<strong>{p}%</strong></button>) :
          <Empty title="No highlights yet" icon="progress">Complete an activity to start your history.</Empty>}
        <p className="subtle">{allStats.xp} XP earned · {allStats.selected.filter(([d]) => d < today).reduce((n,[,r]) => n + Object.values(r.entries).filter(e=>!e.done).length, 0)} past activities incomplete</p>
      </section>
    </div>
    <section className="surface progress-surface"><div className="section-heading"><div><h2>XP history</h2><p>Activity earnings and reward redemptions.</p></div></div>
      {ledger.length ? ledger.slice(0, ledgerLimit).map(l => <div className="history-row" key={l.id}>
        <span>{l.label}<small>{l.day} · {l.kind === 'redeem' ? 'Redemption' : l.kind === 'reversal' ? 'Reversal' : 'Earned'}</small></span>
        <strong>{l.amount > 0 ? '+' : ''}{l.amount} XP</strong></div>) : <p className="subtle">No XP transactions yet.</p>}
      {ledger.length > ledgerLimit && <button className="button secondary" onClick={() => setLedgerLimit(n => n+10)}>Show more</button>}
    </section>
  </>;
}
