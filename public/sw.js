// Service Worker: App-Dateien offline verfügbar machen (Daten kommen live von Supabase).
const CACHE = 'essensplan-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Update-Prüfung: immer frisch aus dem Netz
  if (url.pathname.endsWith('/version.json')) return;
  // Seiten: erst Netz, sonst gespeicherte Startseite
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          caches.open(CACHE).then((c) => c.put('/app/index.html', res.clone()));
          return res;
        })
        .catch(() => caches.match('/app/index.html')),
    );
    return;
  }
  // Skripte, Bilder, Schriften: aus dem Cache, im Hintergrund aktualisieren
  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
