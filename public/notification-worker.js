self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { return; }
  const data = payload.data || {};
  const title = data.title || payload.notification?.title || 'Noctis reminder';
  const body = data.body || payload.notification?.body || 'An activity is waiting for you.';
  event.waitUntil(self.registration.showNotification(title, { body, tag: data.tag || undefined }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    const existing = windows.find(w => new URL(w.url).origin === self.location.origin);
    return existing ? existing.focus() : clients.openWindow('/');
  }));
});
