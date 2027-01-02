// mkbin.mjs : p/ID/ の生の列を、ゲームの体のファイル (assets/zoo/ID.bin) にする。使い方: OUT=出力先 node mkbin.mjs [id…]
import fs from 'node:fs'; import path from 'node:path'; import { seal, unpack } from '../../zoo/lib.mjs';
const D = new URL('./p/', import.meta.url).pathname, O = process.env.OUT; let sum = 0, n = 0;
for (const id of process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(D)) {
  const rd = (k, C) => { const b = fs.readFileSync(D + id + '/' + k); return new C(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, H = JSON.parse(fs.readFileSync(D + id + '/h.json')); const S = { P: [rd('P', Int16Array), 4], N: [rd('N', Int8Array), 4], F: [rd('F', Uint8Array), 4], K: [rd('K', Uint8Array), 4], U: [rd('U', Uint16Array), 2], B: [rd('B', Uint8Array), 4] }, I0 = rd('I', Uint16Array), to = new Map(), I = I0.map((v) => { if (!to.has(v)) to.set(v, to.size); return to.get(v); }); /* 使わない点を捨て、出てくる順に並べる */
  const nv = to.size, g = { I, nf: 1 }; for (const k in S) { const [a, m] = S[k], q = (g[k] = new a.constructor(nv * m)); for (const [v, w] of to) for (let j = 0; j < m; j++) q[w * m + j] = a[v * m + j]; }
  const img = ['d', 'c', 'w'].map((k) => fs.readFileSync(D + id + '/' + k + '.webp')); const r = seal({ ...H, nv, ni: I.length }, g, img); fs.writeFileSync(path.join(O, id + '.bin'), r.file); const q = unpack(r.file); if (q.P.length !== nv * 4) throw new Error(id); sum += r.file.length; n++; if (process.argv.length > 2) console.log(id, nv, I.length / 3, [r.gz.length, ...img.map((x) => x.length)].map((x) => (x / 1024).toFixed(0)).join('+'), (r.file.length / 1024).toFixed(0) + 'KB');
}
console.log(n, '種類', (sum / 1048576).toFixed(1), 'MB');
