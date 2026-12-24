// 親の印 (tools/zoo/marks.mjs) を焼いて、assets/zoo/mk_<族>.bin に書き出す
//   node tools/build-marks.mjs [族…]
import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path'; import L from './zoo/marks.mjs'; import { Model, pack, hex } from './zoo/lib.mjs';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/zoo'); let n = 0;
for (const k of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(L)) { const S = L[k], z = new Model({ fly: 1 }); z.bone('body', null, [0, 0, 0]); S.build(z); const r = await pack(z, { id: 'mk_' + k, mv: S.mv, ...(S.tilt ? { tilt: S.tilt } : {}), ...(S.ax ? { ax: S.ax } : {}), rig: {}, pal: ['#c98b52', '#f6e8cf', '#e0603c'].map((c) => hex(c).map((x) => Math.round(x * 1e4) / 1e4)) }, S.tri || 2600); writeFileSync(path.join(OUT, 'mk_' + k + '.bin'), r.gz); n += r.gz.length; console.log(k.padEnd(8), '頂点', r.nv, '面', r.tri, (r.gz.length / 1024).toFixed(0) + ' KB', r.lo.map((x) => x.toFixed(2)).join(), r.hi.map((x) => x.toFixed(2)).join()); }
console.log((n / 1024).toFixed(0) + ' KB');
