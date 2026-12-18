// Service worker mínimo: guarda los archivos de la app para que abra sin conexión.
// Primero intenta la red (así siempre ves la última versión) y, si no hay, usa la copia.
// Nunca toca las llamadas a api.github.com: solo atiende peticiones de este mismo sitio.
const CACHE = 'casa-v2';
const FILES = [
  './', 'index.html', 'manifest.json', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/logic.js', 'js/ui.js',
  'js/views/setup.js', 'js/views/tasks.js', 'js/views/history.js', 'js/views/shopping.js',
  'js/views/recipes.js', 'js/views/notes.js', 'js/views/more.js', 'js/views/purchases.js',
  'js/views/stats.js', 'js/seeds.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // la API va directa a la red
  e.respondWith(fetch(e.request)
    .then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
