export const dateKey = (date = new Date()) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fromKey = key => new Date(`${key}T12:00:00`);
export const shiftDay = (key, amount) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + amount);
  return dateKey(d);
};
export const weekStart = key => shiftDay(key, -((fromKey(key).getDay() + 6) % 7));
export const uid = () => globalThis.crypto.randomUUID();
export const makeCommand = (type, payload = {}) => ({ id: uid(), type, payload, at: Date.now(), day: dateKey() });
export const percent = day => {
  const entries = Object.values(day?.entries || {});
  return entries.length ? Math.round(entries.filter(e => e.done).length / entries.length * 100) : 0;
};
export const entriesOf = day => Object.values(day?.entries || {}).sort((a, b) =>
  ({ Critical: 0, High: 1, Normal: 2 }[a.priority] - { Critical: 0, High: 1, Normal: 2 }[b.priority]) || a.order - b.order);
export function scheduled(task, key, days) {
  const schedule = task.schedule || { type: 'Daily' };
  if (schedule.type === 'Daily') return true;
  const d = fromKey(key);
  if (schedule.type === 'Weekly') {
    if (schedule.days?.length) return schedule.days.includes(d.getDay());
    const start = weekStart(key);
    const count = Object.entries(days).filter(([k]) => k >= start && k < key)
      .filter(([, day]) => day.entries?.[task.id]?.done).length;
    return count < (schedule.target || 1);
  }
  if (schedule.monthDay) return d.getDate() === Number(schedule.monthDay);
  return !Object.entries(days).some(([k, day]) => k.slice(0, 7) === key.slice(0, 7) && k < key && day.entries?.[task.id]?.done);
}
export function snapshotTask(t) {
  return { taskId: t.id, name: t.name, description: t.description || '', priority: t.priority,
    category: t.category, time: t.time || '', duration: t.duration || 20, xp: t.xp,
    mode: t.mode || 'check', routineId: t.routineId || '', order: t.order || 0,
    reminder: t.reminder || '', done: false, earned: 0, timer: null, sets: {} };
}
export function emptyState() {
  return { tasks: {}, routines: {}, rewards: {}, days: {}, ledger: {}, balance: 0, totalXp: 0,
    settings: { name: 'Personal workspace', categories: ['Focus', 'Health', 'Gym', 'Personal'], reminders: false, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, tokens: [] },
    applied: [] };
}
export function starterState(demo = false, today = dateKey()) {
  const s = emptyState();
  if (!demo) return s;
  const rows = [
    ['focus', 'Deep work session', 'Make progress on your most important project.', 'Critical', 'Focus', '09:00', 45, 20, 'timed'],
    ['plan', 'Plan the day', 'Review priorities and set your intention.', 'High', 'Personal', '08:00', 10, 10, 'check'],
    ['train', 'Strength training', 'Complete your workout routine.', 'High', 'Gym', '17:30', 40, 30, 'gym'],
    ['read', 'Read 20 pages', 'Spend some time with a good book.', 'Normal', 'Focus', '20:00', 20, 10, 'check'],
    ['water', 'Hydration check', 'Refill your water bottle.', 'Normal', 'Health', '12:00', 5, 5, 'check'],
    ['reflect', 'Evening reflection', 'Note one thing that went well.', 'Normal', 'Personal', '21:00', 10, 10, 'check']
  ];
  rows.forEach(([id, name, description, priority, category, time, duration, xp, mode], order) => {
    s.tasks[id] = { id, name, description, priority, category, time, duration, xp, mode, order,
      routineId: mode === 'gym' ? 'push' : '', schedule: { type: 'Daily' }, reminder: '' };
  });
  s.routines.push = { id: 'push', name: 'Push day', xp: 30, exercises: [
    { id: 'e1', name: 'Chest press', sets: 3, reps: 10 },
    { id: 'e2', name: 'Lateral raises', sets: 3, reps: 10 },
    { id: 'e3', name: 'Rope pushdown', sets: 3, reps: 10 }
  ] };
  s.rewards.break = { id: 'break', name: 'Free time', description: 'Take 20 minutes for yourself.', cost: 40 };
  s.rewards.game = { id: 'game', name: 'Gaming session', description: 'Enjoy 15 minutes of gaming.', cost: 60 };
  for (let offset = 0; offset < 35; offset++) {
    const key = shiftDay(today, -offset);
    const day = { entries: {} };
    Object.values(s.tasks).forEach((t, i) => {
      const entry = snapshotTask(t);
      const done = offset === 0 ? i === 1 || i === 4 : i < [4, 6, 5, 3, 5, 4, 6][offset % 7];
      if (done) {
        entry.done = true;
        entry.earned = t.xp;
        const id = `sample-${key}-${t.id}`;
        s.ledger[id] = { id, day: key, at: fromKey(key).getTime(), amount: t.xp, kind: 'earn', label: t.name };
        s.balance += t.xp;
        s.totalXp += t.xp;
      }
      day.entries[t.id] = entry;
    });
    s.days[key] = day;
  }
  return s;
}
const clone = value => structuredClone(value);
export function timerElapsed(timer, now = Date.now()) {
  return (timer?.elapsedMs || 0) + (timer?.startedAt ? Math.max(0, now - timer.startedAt) : 0);
}
export function timedXp(xp, duration, elapsedMs) {
  return Math.min(xp, Math.floor(xp * Math.max(0, elapsedMs) / Math.max(1, duration * 60000)));
}
export function applyCommand(input, command) {
  if (input.applied?.includes(command.id)) return input;
  const s = clone(input);
  const { type, payload: p, id, day, at } = command;
  const dayDoc = () => s.days[day] ||= { entries: {} };
  const entry = () => {
    const e = dayDoc().entries[p.taskId];
    if (!e) throw new Error('This activity is no longer on the schedule.');
    return e;
  };
  const award = (amount, label, kind = 'earn') => {
    if (!amount) return;
    if (s.balance + amount < 0) throw new Error('Not enough XP for this change.');
    s.balance += amount;
    if (kind !== 'redeem') s.totalXp += amount;
    s.ledger[id] = { id, day, at, amount, kind, label };
  };
  switch (type) {
    case 'saveTask': s.tasks[p.id] = p; break;
    case 'deleteTask': delete s.tasks[p.id]; break;
    case 'orderTasks':
      for (const t of p.tasks) if (s.tasks[t.id]) s.tasks[t.id].order = t.order;
      break;
    case 'saveRoutine': s.routines[p.id] = p; break;
    case 'deleteRoutine': delete s.routines[p.id]; break;
    case 'saveReward': s.rewards[p.id] = p; break;
    case 'deleteReward': delete s.rewards[p.id]; break;
    case 'settings': s.settings = { ...s.settings, ...p }; break;
    case 'plan': {
      const d = dayDoc();
      const wanted = new Set(p.tasks.map(t => t.id));
      for (const [key, e] of Object.entries(d.entries)) if (!wanted.has(key) && !e.done && !e.timer) delete d.entries[key];
      for (const t of p.tasks) {
        const old = d.entries[t.id];
        if (!old) d.entries[t.id] = snapshotTask(t);
        else if (!old.done && !old.timer) d.entries[t.id] = { ...snapshotTask(t), sets: old.sets || {} };
        else old.order = t.order || 0;
      }
      break;
    }
    case 'toggle': {
      const e = entry();
      if (e.mode !== 'check') throw new Error('Use the activity execution controls.');
      if (typeof p.done === 'boolean' && e.done === p.done) break;
      if (e.done) { award(-e.earned, e.name, 'reversal'); e.done = false; e.earned = 0; }
      else { award(e.xp, e.name); e.done = true; e.earned = e.xp; }
      break;
    }
    case 'timerStart': {
      const e = entry();
      if (e.mode !== 'timed' || e.done) break;
      e.timer ||= { elapsedMs: 0, startedAt: null };
      e.timer.startedAt ||= at;
      break;
    }
    case 'timerPause': {
      const e = entry();
      if (e.timer?.startedAt) e.timer = { elapsedMs: timerElapsed(e.timer, at), startedAt: null };
      break;
    }
    case 'timerStop': {
      const e = entry();
      if (e.done || e.mode !== 'timed' || !e.timer) break;
      const elapsedMs = timerElapsed(e.timer, at);
      const xp = timedXp(e.xp, e.duration, elapsedMs);
      award(xp, e.name);
      e.timer = { elapsedMs, startedAt: null };
      e.earned = xp;
      e.done = elapsedMs > 0;
      break;
    }
    case 'resetExecution': {
      const e = entry();
      if (e.earned) award(-e.earned, e.name, 'reversal');
      e.done = false; e.earned = 0; e.timer = null; e.sets = {};
      break;
    }
    case 'exercise': {
      const e = entry();
      const routine = e.routineSnapshot || s.routines[e.routineId];
      if (!routine || e.mode !== 'gym') throw new Error('Workout routine unavailable.');
      e.routineSnapshot ||= clone(routine);
      const exercise = routine.exercises.find(x => x.id === p.exerciseId);
      if (!exercise || p.set < 0 || p.set >= exercise.sets) throw new Error('Set unavailable.');
      e.sets ||= {};
      const sets = new Set(e.sets[exercise.id] || []);
      if (p.checked) sets.add(p.set); else sets.delete(p.set);
      e.sets[exercise.id] = [...sets];
      const total = routine.exercises.reduce((n, x) => n + x.sets, 0);
      const completed = routine.exercises.reduce((n, x) => n + (e.sets[x.id] || []).length, 0);
      const earned = total ? Math.floor(e.xp * completed / total) : 0;
      const delta = earned - e.earned;
      award(delta, e.name, delta < 0 ? 'reversal' : 'earn');
      e.earned = earned;
      e.done = total > 0 && completed === total;
      break;
    }
    case 'redeem': {
      const r = s.rewards[p.id];
      if (!r) throw new Error('Reward unavailable.');
      award(-r.cost, r.name, 'redeem');
      break;
    }
    default: throw new Error('Unknown action.');
  }
  s.applied = [...(s.applied || []), id].slice(-200);
  return s;
}
export function statsFor(days, start, end) {
  const selected = Object.entries(days).filter(([k]) => k >= start && k <= end).sort(([a], [b]) => a.localeCompare(b));
  const entries = selected.flatMap(([, d]) => Object.values(d.entries || {}));
  const done = entries.filter(e => e.done);
  return { total: entries.length, completed: done.length, missed: entries.length - done.length,
    percent: entries.length ? Math.round(done.length / entries.length * 100) : 0,
    xp: entries.reduce((n, e) => n + (e.earned || 0), 0), selected };
}
export function streaks(days, today = dateKey()) {
  const active = Object.keys(days).filter(k => k <= today && Object.values(days[k].entries || {}).some(e => e.done)).sort();
  let longest = 0, run = 0, prev = '';
  for (const key of active) {
    run = prev && shiftDay(prev, 1) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = key;
  }
  let current = 0, cursor = active.includes(today) ? today : shiftDay(today, -1);
  const set = new Set(active);
  while (set.has(cursor)) { current++; cursor = shiftDay(cursor, -1); }
  return { current, longest };
}
