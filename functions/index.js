import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldPath } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

initializeApp();
const db = getFirestore();
function localParts(zone, now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(now).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour)*60 + Number(parts.minute) };
}
function shift(day, n) {
  const d = new Date(day+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
function isDue(task, day, days) {
  if (task.createdOn && task.createdOn > day) return false;
  const schedule = task.schedule || { type: 'Daily' };
  const date = new Date(day+'T12:00:00Z');
  if (schedule.type === 'Daily') return true;
  if (schedule.type === 'Weekly') {
    if (schedule.days?.length) return schedule.days.includes(date.getUTCDay());
    const start = shift(day, -((date.getUTCDay()+6)%7));
    return Object.entries(days).filter(([d,r]) => d >= start && d < day && r.entries?.[task.id]?.done).length < (schedule.target || 1);
  }
  if (schedule.monthDay) return date.getUTCDate() === Number(schedule.monthDay);
  return !Object.entries(days).some(([d,r]) => d.slice(0,7) === day.slice(0,7) && d < day && r.entries?.[task.id]?.done);
}
function inWindow(time, minute) {
  if (!time) return false;
  const [h,m] = time.split(':').map(Number), delta = minute - (h*60+m);
  return delta >= 0 && delta < 5;
}
export const sendActivityReminders = onSchedule('* * * * *', async () => {
  const users = await db.collection('users').where('settings.reminders', '==', true).get();
  for (const user of users.docs) {
    const settings = user.data().settings || {};
    const tokens = [...new Set(settings.tokens || [])];
    if (!tokens.length) continue;
    let local;
    try { local = localParts(settings.timezone || 'UTC', new Date()); }
    catch { local = localParts('UTC', new Date()); }
    const { day, minute } = local;
    const [tasksSnap, daysSnap] = await Promise.all([
      user.ref.collection('tasks').get(),
      user.ref.collection('days').orderBy(FieldPath.documentId()).startAt(shift(day,-31)).endAt(day).get()
    ]);
    const days = Object.fromEntries(daysSnap.docs.map(d => [d.id,d.data()]));
    for (const doc of tasksSnap.docs) {
      const task = doc.data();
      if (!isDue(task, day, days) || days[day]?.entries?.[task.id]?.done) continue;
      const times = [task.reminder];
      if (settings.priorityReminders && ['Critical','High'].includes(task.priority)) times.push(settings.priorityTime || '18:00');
      for (const time of new Set(times.filter(t => inWindow(t, minute)))) {
        const tag = `${day}-${task.id}-${time}`;
        const delivery = user.ref.collection('deliveries').doc(tag);
        const claimed = await db.runTransaction(async tx => {
          if ((await tx.get(delivery)).exists) return false;
          tx.set(delivery, { at: Date.now() }); return true;
        });
        if (!claimed) continue;
        let sent = 0;
        try {
          for (let i=0;i<tokens.length;i+=500) {
            const result = await getMessaging().sendEachForMulticast({
              tokens: tokens.slice(i,i+500),
              data: { title: 'Noctis · Activity reminder', body: task.name, tag }
            });
            sent += result.successCount;
          }
        } finally {
          if (!sent) await delivery.delete();
        }
      }
    }
  }
});
