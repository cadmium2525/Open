// 一度読み込んだデータを端末に残し、2 回目からの起動を速くする (通信が切れていても遊べる)
// 素材 (assets/) を差し替えたら VER を上げること
const VER = 'echoria-24';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('echoria-') && n !== VER).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  const keep = (res) => { if (res.ok && res.status === 200) { const c = res.clone(); e.waitUntil(caches.open(VER).then((k) => k.put(r, c)).catch(() => {})); } return res; };
  // 素材は端末のものを優先、プログラムは最新を優先
  if (/\/(assets|lib)\//.test(u.pathname)) e.respondWith(caches.match(r).then((h) => h || fetch(r).then(keep)));
  else e.respondWith(fetch(r).then(keep).catch(() => caches.match(r, { ignoreSearch: true })));
});
