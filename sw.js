const CACHE_NAME = 'life-ai-shell-v10';
const APP_SHELL = ['./', './index.html', './styles.css', './manifest.webmanifest', './src/main.js', './src/storage.js', './src/i18n.js', './src/task-domain.js', './src/followup-domain.js', './src/context-domain.js', './src/search-domain.js', './src/backup-domain.js', './src/markdown-export-domain.js', './src/reminder-domain.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
  )));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});
