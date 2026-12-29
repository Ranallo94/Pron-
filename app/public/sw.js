/* Service worker di Pronò!: riceve le notifiche push e apre la pagina giusta. Non mette nulla in cache. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json().data || {}; } catch { /* messaggio senza contenuto leggibile */ }
  e.waitUntil(self.registration.showNotification(d.titolo || 'Pronò!', {
    body: d.testo || '', icon: '/icon-192.png', tag: d.tag || undefined, data: { url: d.url || '/' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async finestre => {
    const aperta = finestre[0];
    if (!aperta) return self.clients.openWindow(url);
    await aperta.focus();
    return aperta.navigate(url).catch(() => self.clients.openWindow(url));
  }));
});
