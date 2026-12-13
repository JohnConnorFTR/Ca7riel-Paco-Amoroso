/* CA7RIEL & PACO — Modo Papota: Service Worker offline (PWA).
   Cada vez que hay red, el juego busca la versión nueva en el servidor:
   sw.js y las páginas se piden siempre sin caché; los demás archivos se sirven
   al instante si están en caché y se actualizan en segundo plano. */
const VERSION = 48;
const CACHE = 'papota-v' + VERSION;
const START_URL = './jugar.html?v=' + VERSION;

// Estos archivos definen qué versión corre: nunca se sirven desde caché si hay red.
const ALWAYS_NEW = ['/sw.js', '/', '/index.html', '/jugar.html'];

const ASSETS = [
  './',
  './index.html',
  './jugar.html?v=' + VERSION,
  './style.css?v=' + VERSION,
  './manifest.json',
  './icon-512.png',
  './js/core.js?v=' + VERSION,
  './js/audio.js?v=' + VERSION,
  './js/sprites.js?v=' + VERSION,
  './js/levels.js?v=' + VERSION,
  './js/narrative.js?v=' + VERSION,
  './js/world.js?v=' + VERSION,
  './js/entities.js?v=' + VERSION,
  './js/scenes.js?v=' + VERSION,
  './js/play.js?v=' + VERSION,
  './js/main.js?v=' + VERSION,
  './js/net.js?v=' + VERSION,
  './js/peerjs.min.js?v=' + VERSION
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

function isLocalGameFile(url) {
  // solo mismo origen: las llamadas externas (PeerJS 0.peerjs.com, STUN, etc.) no se cachean
  if (url.origin !== self.location.origin) return false;
  return ASSETS.some((path) => {
    const assetUrl = new URL(path, self.location.href);
    const samePath = url.pathname === assetUrl.pathname;
    // la raíz './' cubre también una navegación a index.html
    if (path === './') return samePath || url.pathname.endsWith('/index.html');
    return samePath;
  });
}

const isVersionFile = (url) => ALWAYS_NEW.includes(url.pathname) || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/jugar.html');

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // nunca cachear señalización de PeerJS/WebRTC ni orígenes externos
  if (url.hostname.includes('peerjs')) return;
  if (!isLocalGameFile(url)) return;

  // Navegación sin red: entra directo a la página del juego de esta versión,
  // para que una segunda visita cargue siempre la versión sincronizada.
  if (request.mode === 'navigate' && !navigator.onLine) {
    event.respondWith(
      fetch(START_URL)
        .catch(() => caches.match(START_URL, { ignoreSearch: true }))
        .then((r) => r || caches.match('./jugar.html', { ignoreSearch: true }))
    );
    return;
  }

  // sw.js y las páginas: siempre desde la red si hay conexión (nunca versión vieja);
  // sin red, caen a la última copia guardada.
  if (isVersionFile(url)) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      // Cache-First: si está en caché, se sirve al instante y se actualiza en segundo plano.
      // Si no estaba, se espera la red (primer uso) y cae a caché ante un fallo.
      return cached || network;
    }).catch(() => fetch(request))
  );
});
