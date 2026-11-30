/* ZenouMath, retire the old offline shell.
 *
 * An older build registered a service worker that cached the arcade. This
 * version deliberately keeps no fetch handler: every request goes straight to
 * the network. On activation it claims the open pages, clears the old cache
 * storage and unregisters itself, so returning visitors get the live site
 * instead of a stale shell.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      await self.clients.claim();
    } catch (e) { /* no window clients to claim */ }

    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch (e) { /* storage blocked: nothing else can be cleared */ }

    try {
      await self.registration.unregister();
    } catch (e) { /* already unregistered */ }
  })());
});
