const PWA_SHARE_CACHE = 'munshi-shared-receipt-v1';
const PWA_SHARE_IMAGE_KEY = '/__shared-receipt-image';
const PWA_SHARE_TEXT_KEY = '/__shared-receipt-text';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const cache = await caches.open(PWA_SHARE_CACHE);
          await cache.delete(PWA_SHARE_IMAGE_KEY);
          await cache.delete(PWA_SHARE_TEXT_KEY);

          const file = formData.get('screenshot');
          if (file instanceof File && file.size > 0) {
            await cache.put(
              PWA_SHARE_IMAGE_KEY,
              new Response(file, { headers: { 'Content-Type': file.type || 'image/png' } }),
            );
          }

          const sharedText = [formData.get('title'), formData.get('text')]
            .filter((v) => typeof v === 'string' && v.trim().length > 0)
            .join('\n')
            .trim();
          if (sharedText) {
            await cache.put(PWA_SHARE_TEXT_KEY, new Response(sharedText));
          }
        } catch {
          // Fall through cleanly to the app
        }
        return Response.redirect('./#/?shared=pwa', 303);
      })(),
    );
  }
});
