// マントを掛ける位置の計算結果を js/char/cape-fit.js に書き出す
// 使い方: リポジトリの直下で node tools/build-cape.mjs (Playwright の Chromium が必要)
import { createServer } from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { createRequire } from 'node:module'; import { extname, join, normalize } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'); const OUT = 'js/char/cape-fit.js', MIME = { '.js': 'text/javascript', '.webp': 'image/webp', '.html': 'text/html' };
const srv = createServer(async (q, r) => { const p = normalize(new URL(q.url, 'http://x').pathname); if (p === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>'); try { const b = p === '/' + OUT ? 'export default {};' : await readFile(join('.', p)); r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r));
const b = await chromium.launch(); try {
  const pg = await b.newPage(); pg.on('pageerror', (e) => console.error(e.message)); await pg.goto(`http://127.0.0.1:${srv.address().port}/`);
  const R = await pg.evaluate(async () => { const T = await import('/lib/three.min.js'), { Character, loadCharData } = await import('/js/char/character.js'), { packFit } = await import('/js/char/cape.js'), { CHARS } = await import('/js/game/data.js'); const e = { scene: new T.Scene(), cast() {}, uncast() {} }, out = {}; for (const id in CHARS) if (CHARS[id].cape) out[id] = packFit(new Character(e, await loadCharData(id)), CHARS[id].cape); return out; });
  await writeFile(OUT, '// tools/build-cape.mjs が書き出したもの。手で直さない\nexport default {\n' + Object.entries(R).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}`).join(',\n') + '\n};\n'); console.log(Object.keys(R).join(', '), 'を書き出しました');
} finally { await b.close(); srv.close(); }
