/* global self, caches, fetch, URL, ["./","catalog.json","assets/index-DpCwYqmJ.js","assets/index-C_p2vN5l.css"] */
const SHELL = 'tf-shell-50471dea'
/** The same name as in offline.ts. */
const DATA = 'tf-data-v1'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(["./","catalog.json","assets/index-DpCwYqmJ.js","assets/index-C_p2vN5l.css"]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tf-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // The files of the exercises do not change: the copy kept here comes first.
  const data = /\/(clips|rigs|skins|equipment)\//.test(url.pathname)
  event.respondWith(data ? kept(request) : fresh(request))
})

async function kept(request) {
  const cache = await caches.open(DATA)
  const copy = await cache.match(request, { ignoreVary: true })
  if (copy) return copy
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone()).catch(() => {})
  return response
}

/** The page and the list: the network first, so that a new version shows up. */
async function fresh(request) {
  const cache = await caches.open(SHELL)
  try {
    const response = await fetch(request)
    if (response.ok) await cache.put(request, response.clone()).catch(() => {})
    return response
  } catch (error) {
    const copy = await cache.match(request, { ignoreSearch: true, ignoreVary: true })
    if (copy) return copy
    throw error
  }
}
