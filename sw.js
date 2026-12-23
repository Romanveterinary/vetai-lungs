const CACHE_NAME = "vetai-lungs-v23";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./i18n.js",
  "./vet-law-kb.js",
  "./kb/patzminy-vse.js",
  "./kb/meat-pse-dfd.js",
  "./kb/poultry-rabbits.js",
  "./kb/safety-haccp.js",
  "./expert-bot.js",
  "./ai-engine.js",
  "./declaration-export.js",
  "./app.js",
  "./manifest.json",
  "./lib/html2canvas.min.js",
  "./lib/jspdf.umd.min.js",
  "./lib/jszip.min.js",
  "./lib/qrcode.min.js",
  "./models/best.onnx",
  "./demo/demo_healthy.jpg",
  "./demo/demo_pneumonia.jpg",
  "./demo/demo_hemoaspiration.jpg",
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(resp => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(c => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached);
    })
  );
});
