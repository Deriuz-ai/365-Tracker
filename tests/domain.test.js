import { describe, it, expect } from 'vitest';
import { emptyState, applyCommand, snapshotTask, scheduled, timedXp, timerElapsed, percent, streaks, statsFor } from '../src/domain.js';

const day = '2027-01-04';
const task = { id: 't', name: 'Focus', priority: 'Critical', category: 'Focus', xp: 20, duration: 20, mode: 'check', order: 0, schedule: { type: 'Daily' } };
let serial = 0;
function command(s, type, payload = {}, at = 1000) {
  return applyCommand(s, { id: `op-${++serial}`, type, payload, day, at });
}
function planned(t = task) {
  let s = emptyState();
  s = command(s, 'saveTask', t);
  return command(s, 'plan', { tasks: [t] });
}
describe('activity execution', () => {
  it('awards once, handles duplicate commands and reverses completion', () => {
    let s = planned();
    const op = { id: 'complete', type: 'toggle', payload: { taskId: 't', done: true }, day, at: 1000 };
    s = applyCommand(s, op);
    expect(s.balance).toBe(20);
    expect(applyCommand(s, op).balance).toBe(20);
    s = command(s, 'toggle', { taskId: 't', done: true });
    expect(s.balance).toBe(20);
    s = command(s, 'toggle', { taskId: 't', done: false });
    expect(s.balance).toBe(0);
    expect(s.totalXp).toBe(0);
    expect(Object.keys(s.ledger)).toHaveLength(2);
  });
  it('only awards actual elapsed time, including pauses', () => {
    let s = planned({ ...task, mode: 'timed' });
    s = command(s, 'timerStart', { taskId: 't' }, 1000);
    s = command(s, 'timerPause', { taskId: 't' }, 301000);
    s = command(s, 'timerStart', { taskId: 't' }, 601000);
    s = command(s, 'timerStop', { taskId: 't' }, 901000);
    expect(s.balance).toBe(10);
    expect(timerElapsed(s.days[day].entries.t.timer, 999999)).toBe(600000);
    expect(timedXp(20, 20, 99999999)).toBe(20);
    expect(command(s, 'timerStop', { taskId: 't' }).balance).toBe(10);
  });
  it('tracks workout sets and reverses their proportional XP', () => {
    const gym = { ...task, mode: 'gym', routineId: 'r' };
    let s = planned(gym);
    s = command(s, 'saveRoutine', { id: 'r', name: 'Routine', exercises: [{ id: 'e', name: 'Exercise', sets: 2, reps: 10 }] });
    s = command(s, 'exercise', { taskId: 't', exerciseId: 'e', set: 0, checked: true });
    expect(s.balance).toBe(10);
    s = command(s, 'exercise', { taskId: 't', exerciseId: 'e', set: 1, checked: true });
    expect(s.days[day].entries.t.done).toBe(true);
    s = command(s, 'exercise', { taskId: 't', exerciseId: 'e', set: 0, checked: false });
    expect(s.balance).toBe(10);
    expect(s.days[day].entries.t.done).toBe(false);
  });
  it('prevents spending more XP than available', () => {
    let s = planned();
    s = command(s, 'toggle', { taskId: 't', done: true });
    s = command(s, 'saveReward', { id: 'r', name: 'Break', cost: 15 });
    s = command(s, 'redeem', { id: 'r' });
    expect(s.balance).toBe(5);
    expect(() => command(s, 'redeem', { id: 'r' })).toThrow('Not enough XP');
    expect(() => command(s, 'toggle', { taskId: 't', done: false })).toThrow('Not enough XP');
  });
});
describe('schedules and history', () => {
  it('supports weekday, target and monthly schedules', () => {
    expect(scheduled({ ...task, schedule: { type: 'Weekly', days: [1] } }, day, {})).toBe(true);
    expect(scheduled({ ...task, schedule: { type: 'Weekly', days: [2] } }, day, {})).toBe(false);
    const previous = { '2027-01-05': { entries: { t: { done: true } } } };
    expect(scheduled({ ...task, schedule: { type: 'Weekly', target: 1 } }, '2027-01-06', previous)).toBe(false);
    expect(scheduled({ ...task, schedule: { type: 'Weekly', target: 2 } }, '2027-01-06', previous)).toBe(true);
    expect(scheduled({ ...task, schedule: { type: 'Monthly' } }, '2027-01-06', previous)).toBe(false);
    expect(scheduled({ ...task, schedule: { type: 'Monthly', monthDay: 6 } }, '2027-01-06', {})).toBe(true);
  });
  it('keeps completed snapshots after deletion and calculates summaries', () => {
    let s = planned();
    s = command(s, 'toggle', { taskId: 't', done: true });
    s = command(s, 'deleteTask', { id: 't' });
    s = command(s, 'plan', { tasks: [] });
    expect(s.days[day].entries.t.name).toBe('Focus');
    expect(percent(s.days[day])).toBe(100);
    expect(statsFor(s.days, day, day).completed).toBe(1);
    expect(streaks(s.days, day)).toEqual({ current: 1, longest: 1 });
    expect(snapshotTask(task).done).toBe(false);
  });
});
