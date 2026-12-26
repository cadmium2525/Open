// iPhone と同じ描画のしくみ (WebKit + Metal) での試験用サーバー: node tools/iphone/serve.cjs ポート 記録ファイル [古い版のフォルダ]
//  /game/ = いまの版、/old/ = くらべる版。どちらの index.html にも、自動で遊ぶ play.js を足す。/log へ届いた文を、記録ファイルへ書く
const http = require('http'), fs = require('fs'), path = require('path'); const [, , port = '8123', out = 'log.txt', old = ''] = process.argv; const root = path.resolve(__dirname, '../..');
const T = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/json', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2', svg: 'image/svg+xml' };
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); if (u.pathname === '/log') { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { const l = new Date().toISOString().slice(11, 19) + ' ' + b + '\n'; fs.appendFileSync(out, l); process.stdout.write(l); r.end('ok'); }); return; }
  const m = u.pathname.match(/^\/(game|old)\/(.*)$/); if (!m) { r.writeHead(404); r.end(); return; } const base = m[1] === 'old' ? path.resolve(old) : root, f = path.join(base, decodeURIComponent(m[2] || 'index.html')); if (!f.startsWith(base) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  let d = fs.readFileSync(f); if (/index\.html$/.test(f)) d = Buffer.from(String(d).replace('<head>', '<head><script>' + fs.readFileSync(path.join(__dirname, 'play.js'), 'utf8') + '</script>')); const h = { 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' };
  const g = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (g) { const a = +g[1], b = g[2] ? Math.min(+g[2], d.length - 1) : d.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${d.length}`, 'content-length': b - a + 1 }); r.end(d.subarray(a, b + 1)); return; } r.writeHead(200, { ...h, 'content-length': d.length }); r.end(d);
}).listen(+port, () => console.log('serve', port));
