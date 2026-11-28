// Service worker mínimo: solo sirve para mostrar avisos (necesario en Android)
// y para abrir la web al tocar un aviso.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (abiertas[0]) return abiertas[0].focus();
    return self.clients.openWindow(e.notification.data?.url || '/');
  })());
});
