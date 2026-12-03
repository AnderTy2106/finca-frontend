const CACHE_NAME = 'finca314-app-v1'
const APP_SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/logo-finca314.jpg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') {
    return
  }

  const url = new URL(request.url)

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return
  }

  // Nunca cachear peticiones hacia /api/ (siempre network-only)
  if (url.pathname.startsWith('/api/')) {
    return
  }

  // Solo cachear recursos del mismo origen de la app con estrategia network-first
  if (url.origin !== self.location.origin) {
    return
  }

  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok) {
          const responseClone = networkResponse.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone))
        }
        return networkResponse
      })
      .catch(async () => {
        const cached = await caches.match(request)
        if (cached) {
          return cached
        }
        if (request.mode === 'navigate') {
          const fallback = await caches.match('/index.html')
          if (fallback) {
            return fallback
          }
        }
        return new Response('Sin conexión y recurso no disponible en caché.', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      })
  )
})
