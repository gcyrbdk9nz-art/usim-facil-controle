// Usim Fácil Controle: funciona sem internet. Troque VERSION a cada publicação. PESADOS só muda quando os modelos mudarem.
// O site github.io pode ter outros apps: este só mexe nos caches com o prefixo "ufc-".
const VERSION = "ufc-4", PESADOS = "ufc-modelos-1";
const CORE = ["./","index.html","app.css","tema.js","etiqueta.js","manuscrito.js","planilha.js","geo.js","leitor.js","leitor-worker.js","qualidade.js","scanner.js","tabela.js","ocr.js","ocr-worker.js","app.js","manifest.webmanifest",
  "vendor/zxing-reader.js","vendor/zxing_reader.wasm","icons/icon-192-v2.png","icons/icon-512-v2.png","icons/apple-touch-icon-v2.png",
  "fonts/plus-jakarta-sans-latin-400-normal.woff2","fonts/plus-jakarta-sans-latin-500-normal.woff2","fonts/plus-jakarta-sans-latin-600-normal.woff2","fonts/plus-jakarta-sans-latin-700-normal.woff2","fonts/plus-jakarta-sans-latin-800-normal.woff2"];
const pesado = u => /\/(modelos|vendor)\//.test(u.pathname) && !/zxing/.test(u.pathname);
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ufc-") && k !== VERSION && k !== PESADOS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url); if (req.method !== "GET" || u.origin !== location.origin) return;
  if (pesado(u)) { e.respondWith(caches.open(PESADOS).then(async c => { const h = await c.match(req, { ignoreSearch: true }); if (h) return h; const r = await fetch(req); if (r.ok) e.waitUntil(c.put(req, r.clone())); return r; })); return; }
  e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); } return r; })
    .catch(() => caches.match(req, { cacheName: VERSION, ignoreSearch: true }).then(h => h || (req.mode === "navigate" ? caches.match("index.html", { cacheName: VERSION }) : Response.error()))));
});
