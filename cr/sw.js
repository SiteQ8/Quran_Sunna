// يحفظ صفحات الموقع وصوره على الهاتف ليفتح بسرعة ويعمل دون إنترنت، عدا الفيديوهات
const V = "childreads-v27";
const CORE = ["./", "index.html", "idea.html", "ali.html", "sun.html", "fish.html", "stories.html", "play.html", "family.html",
  "assets/site.css?v=21", "assets/site.js?v=10", "assets/extras.css?v=2", "assets/extras.js?v=2", "assets/logo.webp", "assets/favicon.png",
  "assets/fonts/cairo-arabic-900-normal.woff2", "assets/fonts/cairo-arabic-700-normal.woff2",
  "assets/fonts/tajawal-arabic-700-normal.woff2", "assets/fonts/tajawal-arabic-800-normal.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".mp4")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })));
});
