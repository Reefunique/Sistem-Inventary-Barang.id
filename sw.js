const CACHE_NAME = "sistem-inventaris-barang-v2.1";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./logo.png"
];

// Install: simpan aset inti aplikasi ke cache
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

// Activate: hapus cache versi lama yang sudah tidak dipakai
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch: selalu ambil data Google Apps Script langsung dari jaringan (tanpa cache API dinamis),
// gunakan Network First untuk navigasi/halaman, dan Cache First untuk aset statis lokal.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET") {
    return;
  }

  // Jangan pernah men-cache respons dari Google Apps Script agar data transaksi, stok, & login selalu fresh
  if (url.hostname.includes("script.google.com") || url.hostname.includes("script.googleusercontent.com")) {
    event.respondWith(fetch(request));
    return;
  }

  // Navigasi halaman: utamakan jaringan, fallback ke index.html di cache jika offline
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match("./index.html").then((cached) => cached || caches.match("./")))
    );
    return;
  }

  // Aset lokal (same-origin): Cache First, lalu perbarui di latar belakang
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const networkFetch = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || networkFetch;
      })
    );
  }
});
