const CACHE_NAME = 'recyind-shell-v7';
const SHELL = [
  '/css/app.css',
  '/js/servicio-form.js',
  '/js/entrega-form.js',
  '/js/offline-queue.js',
  '/manifest.webmanifest',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => event.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
    .then(() => self.clients.claim())
));

const openDb = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('recyind-offline', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('servicios-pendientes', { keyPath: 'id', autoIncrement: true });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const syncPending = async () => {
  const db = await openDb();
  const items = await new Promise((resolve, reject) => {
    const request = db.transaction('servicios-pendientes').objectStore('servicios-pendientes').getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  for (const item of items) {
    const data = new FormData();
    Object.entries(item.fields).forEach(([key, value]) => data.append(key, value));
    data.set('fecha_servicio', item.capturedAt);
    item.files.forEach((entry) => data.append(entry.name, entry.file, entry.filename));
    const response = await fetch('/servicios', { method: 'POST', body: data, credentials: 'include' });
    if (!response.ok || (response.redirected && response.url.includes('/login'))) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction('servicios-pendientes', 'readwrite');
      tx.objectStore('servicios-pendientes').delete(item.id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  db.close();
};

self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-services') event.waitUntil(syncPending());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((response) => {
      if (response.ok && new URL(response.url).pathname === '/servicios/nuevo') {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put('/servicios/nuevo', copy));
      }
      return response;
    }).catch(() => caches.match('/servicios/nuevo')));
    return;
  }
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      return response;
    }).catch(() => caches.match('/servicios/nuevo')))
  );
});
