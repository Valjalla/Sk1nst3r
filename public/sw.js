// Primero la red (así siempre abre la última versión) y, sin conexión, la copia guardada.
importScripts('config.js');
const P = APP.id + '-', C = P + APP.cache;
const F = ['./', 'index.html', 'app.css', 'config.js', 'logic.js', 'portada.js', 'foto.js', 'app.js', 'recomendaciones.json', 'biblioteca.json', 'manifest.webmanifest', 'icon-180.png', 'logo.svg', 'titulos.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F))); });
// Solo se borran cachés propias: otras apps de la misma dirección usuario.github.io comparten este almacén
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith(P) && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /version\.json$/.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(C);
    // El lector de fotos pesa unos 28 MB y no cambia: se baja una vez, la primera que se usa
    if (u.pathname.includes('/ia/')) { const m = await c.match(e.request.url); if (m) return m; const r = await fetch(e.request.url); if (r.ok) await c.put(e.request.url, r.clone()); return r; }
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch(e.request.url, { cache: 'no-cache', signal: ctl.signal }); clearTimeout(t);
      if (r.ok) await c.put(e.request.url, r.clone());
      return r;
    } catch (err) {
      const m = await c.match(e.request.url) || (e.request.mode === 'navigate' && await c.match('./'));
      if (m) return m; throw err;
    }
  })());
});
