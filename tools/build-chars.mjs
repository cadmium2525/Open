#!/usr/bin/env node
/*
 * CC0 の VRoid サンプル (VRM 0.x) を、スマホ向けの軽い独自形式 (.bin + アトラス .webp) に変換する。
 *   node tools/build-chars.mjs <vrmフォルダ> [キャラID ...]
 * - 全マテリアルを 1 枚の 2048px アトラスにまとめ、描画コールを「本体」「半透明(まつ毛など)」の 2 回にする
 * - 使わないモーフを捨て、残りは差分だけ int16 で保存
 * - 揺れもの (髪・スカート) と当たり判定は VRM の設定を引き継ぐ
 * - 髪や服の色替えもここで焼き込む
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { packTable, readTable } from './pack.mjs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { jaw, lips } from './people/face.mjs';
import { NINE, ears, lids } from './people/nine.mjs';
import { whiteSvg, hlSvg } from './people/eyes.mjs';
const HL = [[-0.42, -0.40, 0.21, 0.16, -26], [0.04, -0.62, 0.08, 0.08, 0], [0.40, 0.42, 0.10, 0.075, -30, 0.85]]; // 素体の目の光は、だいだい色や黄色のふちが付いている。小さいものは描き直す
const require = createRequire(process.env.NODE_LIBS ? process.env.NODE_LIBS + '/x.js' : import.meta.url);
const sharp = require('sharp');
const OUT = new URL('../assets/chars/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const ATLAS = 2048;

// ---- 色替えの設定 -----------------------------------------------------------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** 明るさ → 色のグラデーション */
const ramp = (...cols) => { const c = cols.map(hex); return (r, g, b) => { const l = Math.min(1, Math.max(0, r * 0.3 + g * 0.59 + b * 0.11)); const x = l * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x)), f = x - i; return [0, 1, 2].map((k) => c[i][k] * (1 - f) + c[i + 1][k] * f); }; };
/** コントラストを調整してからグラデーション */
const rampL = (lo, hi, ...cols) => { const f = ramp(...cols); return (r, g, b) => { const l = Math.min(1, Math.max(0, (r * 0.3 + g * 0.59 + b * 0.11 - lo) / (hi - lo))); return f(l, l, l); }; };
export const CHARS = {
  /* jaw: 顔の輪郭の彫り直し (people/face.mjs) */
  sora: { vrm: 'HairSample_Male', jaw: { k: 0.052, tip: 0.005, d: [[0, 0], [0.06, -0.001], [0.11, 0.002], [0.16, 0.015], [0.2, 0.030], [0.3, 0.056], [0.4, 0.069], [0.5, 0.070], [0.58, 0.062], [0.68, 0.034], [0.85, 0]], nose: { up: 0.042, z: -0.012 }, mouth: { w: 0.74 }, chin: 0.008 } }, akane: { vrm: 'Sendagaya_Shibu', jaw: { k: 0.012, tip: 0.006, d: [[0, 0], [0.06, 0.004], [0.11, 0.015], [0.16, 0.027], [0.2, 0.034], [0.3, 0.045], [0.4, 0.055], [0.5, 0.062], [0.6, 0.058], [0.7, 0.038], [0.85, 0]], nose: { up: 0.020, z: -0.006 }, chin: 0.006 } }, mio: { vrm: 'Sendagaya_Shino' },
  ciel: { vrm: 'Vita' }, nox: { vrm: 'Darkness_Shibu' }, lumiel: { vrm: 'Victoria_Rubin' },
  ren: { vrm: 'Sakurada_Fumiriya', jaw: { k: 0.012, tip: 0.002, d: [[0, 0], [0.06, -0.002], [0.11, 0.000], [0.16, 0.012], [0.2, 0.025], [0.3, 0.047], [0.4, 0.059], [0.5, 0.059], [0.58, 0.051], [0.68, 0.028], [0.85, 0]], nose: { up: 0.040, z: -0.010 }, mouth: { w: 0.74, up: 0.020 }, chin: 0.008 } }, coco: { vrm: 'Vivi' }, nel: { vrm: 'HairSample_Female' },
  lilia: { vrm: 'HairSample_Female', make: './people/lilia.mjs', lips: { angry: 0.0044, sorrow: 0.0058, low: [0.024, 0.030], lid: 0.65 } }, chrono: { vrm: 'HairSample_Male', make: './people/chrono.mjs', lips: { fun: 0.0034, lid: 0.6, neck: 1 } },
};
const recolorFile = new URL('./char-colors.mjs', import.meta.url);
/** 肌の絵にかかれた濃い桃色の影 (わき・ひざ・指・耳・首) をやわらげ、平らな塗りに近づける。k 効きめ */
const calm = (c, k) => { const [r, g, b] = c, q = g / r, p = b / r; if (!k || r < 0.80 || q < 0.56 || q > 0.855 || p < 0.45 || b > g * 1.04) return c; const t = 0.62 * k * Math.min(1, (r - 0.80) / 0.05), d = 0.855 - q, R = r + Math.max(0, 0.965 - r) * t; return [R, R * (q + d * t), R * Math.min(1, p + d * t * 0.95)]; };
let RECOLOR = {};
try { RECOLOR = (await import(recolorFile)).default({ ramp, rampL, hex }); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }

const KEEP_MORPHS = { blink: 'EYE_Close', joy: 'ALL_Joy', angry: 'ALL_Angry', sorrow: 'ALL_Sorrow', surprised: 'ALL_Surprised', fun: 'ALL_Fun', a: 'MTH_A', o: 'MTH_O' };
const kindOf = (n) => /FaceMouth/.test(n) ? 'mouth' : /EyeWhite/.test(n) ? 'eyewhite' : /EyeIris/.test(n) ? 'iris' : /EyeHighlight|EyeExtra/.test(n) ? 'eyehl' : /Eyeline|Eyelash|Brow/.test(n) ? 'lash' : /_Face_/.test(n) ? 'face' : /Body/.test(n) ? 'body' : /HairBack/.test(n) ? 'hairback' : /Hair/i.test(n) ? 'hair' : /Shoes/.test(n) ? 'shoes' : /Bottoms|Pants|Skirt/.test(n) ? 'bottoms' : /Accessory|Ribbon|Tie|Neck/i.test(n) ? 'acc' : 'tops';
// シェーダーに渡す材質番号: 0 肌 1 布 2 髪 3 目(陰影なし) 4 靴など
const TYPE = { face: 0, body: 0, mouth: 0, eyewhite: 3, iris: 3, eyehl: 3, lash: 3, hair: 2, hairback: 2, tops: 1, bottoms: 1, acc: 1, shoes: 4 };
const OUTL = { face: 0.55, body: 0.7, mouth: 0, eyewhite: 0, iris: 0, eyehl: 0, lash: 0, hair: 0.8, hairback: 0, tops: 1, bottoms: 1, acc: 0.8, shoes: 1 };
const SCALE = { face: 1, mouth: 0.5, eyewhite: 0.5, iris: 1, eyehl: 0.8, lash: 0.8, body: 0.62, tops: 0.62, bottoms: 0.45, acc: 0.6, shoes: 0.5, hair: 0.5, hairback: 0.4 };

const SHORTS = { akane: ['#1c0f12', '#5a2a2c'], mio: ['#101a33', '#3a5486'], nel: ['#101a33', '#3a5486'], nox: ['#0b0a14', '#3a2f66'], lumiel: ['#e8dfe9', '#ffffff'], coco: ['#2c3a22', '#7f9a55'], lilia: ['#17141c', '#4a4452', 0.085] };
function readGlb(p) {
  const b = readFileSync(p); const jl = b.readUInt32LE(12); const g = JSON.parse(b.subarray(20, 20 + jl)); const bin = b.subarray(28 + jl);
  const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = (i) => { const a = g.accessors[i], n = NC[a.type], T = CT[a.componentType]; if (a.bufferView == null) return new T(a.count * n); const v = g.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0), es = T.BYTES_PER_ELEMENT, st = v.byteStride || es * n; const out = new T(a.count * n); const dv = new DataView(bin.buffer, bin.byteOffset + o); const rd = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType]; for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[rd](k * st + c * es, true); if (a.sparse) throw new Error('sparse'); return out; };
  const img = (i) => { const v = g.bufferViews[g.images[i].bufferView]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
  return { g, acc, img };
}

/** 透明部分に周囲の色をにじませる (縁の黒ずみ防止) */
function bleed(px, w, h) {
  const lv = [{ w, h, c: new Float32Array(w * h * 4) }];
  for (let i = 0; i < w * h; i++) { const a = px[i * 4 + 3] > 24 ? 1 : 0; for (let k = 0; k < 3; k++) lv[0].c[i * 4 + k] = px[i * 4 + k] * a; lv[0].c[i * 4 + 3] = a; }
  while (lv.at(-1).w > 1 && lv.at(-1).h > 1) { const p = lv.at(-1), nw = p.w >> 1, nh = p.h >> 1, c = new Float32Array(nw * nh * 4); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 4; k++) c[(y * nw + x) * 4 + k] = p.c[(2 * y * p.w + 2 * x) * 4 + k] + p.c[(2 * y * p.w + 2 * x + 1) * 4 + k] + p.c[((2 * y + 1) * p.w + 2 * x) * 4 + k] + p.c[((2 * y + 1) * p.w + 2 * x + 1) * 4 + k]; lv.push({ w: nw, h: nh, c }); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (px[i + 3] > 24) continue; for (let l = 1; l < lv.length; l++) { const p = lv[l], j = (Math.min(p.h - 1, y >> l) * p.w + Math.min(p.w - 1, x >> l)) * 4; if (p.c[j + 3] > 0) { for (let k = 0; k < 3; k++) px[i + k] = p.c[j + k] / p.c[j + 3]; break; } } }
}

/** 最大長方形法で詰める。並べ順を変えて、入るものを採用する */
function pack(rects, S) {
  for (const key of [(r) => r.w * r.h, (r) => Math.max(r.w, r.h), (r) => r.h, (r) => r.w, (r) => r.w + r.h]) for (const mode of [0, 1]) {
    let free = [[0, 0, S, S]], ok = true;
    for (const r of [...rects].sort((a, b) => key(b) - key(a))) {
      let best = null; for (const [x, y, w, h] of free) { if (r.w > w || r.h > h) continue; const a = Math.min(w - r.w, h - r.h), b = Math.max(w - r.w, h - r.h), q = mode ? [y + r.h, x] : [a, b]; if (!best || q[0] < best.q[0] || (q[0] === best.q[0] && q[1] < best.q[1])) best = { q, x, y }; }
      if (!best) { ok = false; break; } r.x = best.x; r.y = best.y; const nf = [];
      for (const [x, y, w, h] of free) { if (r.x >= x + w || r.x + r.w <= x || r.y >= y + h || r.y + r.h <= y) { nf.push([x, y, w, h]); continue; } if (r.x > x) nf.push([x, y, r.x - x, h]); if (r.x + r.w < x + w) nf.push([r.x + r.w, y, x + w - r.x - r.w, h]); if (r.y > y) nf.push([x, y, w, r.y - y]); if (r.y + r.h < y + h) nf.push([x, r.y + r.h, w, y + h - r.y - r.h]); }
      free = nf.filter((a, i) => !nf.some((b, k) => k !== i && b[0] <= a[0] && b[1] <= a[1] && b[0] + b[2] >= a[0] + a[2] && b[1] + b[3] >= a[1] + a[3] && (k < i || b[2] * b[3] > a[2] * a[3])));
    }
    if (ok) return rects;
  }
  return null;
}

async function build(id, dir) {
  const { g, acc, img } = readGlb(path.join(dir, CHARS[id].vrm + '.vrm'));
  const V = g.extensions.VRM; if (V.meta.licenseName !== 'CC0') throw new Error('CC0 ではありません: ' + id);
  const mats = g.materials.map((m, i) => { const mp = V.materialProperties[i]; return { name: m.name, kind: kindOf(m.name), tex: mp.textureProperties._MainTex, col: mp.vectorProperties._Color || [1, 1, 1, 1], shade: mp.vectorProperties._ShadeColor, blend: m.alphaMode === 'BLEND' && !/HairBack/.test(m.name), order: mp.renderQueue || 0 }; });
  // --- プリミティブを集める
  const verts = { pos: [], nor: [], uv: [], jnt: [], wgt: [], mat: [], tri: [[], []] }; const morphs = {}; const names = {};
  const skin0 = g.skins[0]; const jointNodes = [...new Set(g.skins.flatMap((s) => s.joints))]; let vbase = 0;
  const uvr = mats.map(() => [9, 9, -9, -9]);
  for (const nd of g.nodes) {
    if (nd.mesh == null) continue; const me = g.meshes[nd.mesh], sk = g.skins[nd.skin]; const cache = new Map();
    for (const pr of me.primitives) {
      const m = mats[pr.material]; const A = pr.attributes; const idx = acc(pr.indices);
      const P = cache.get(A.POSITION) || { p: acc(A.POSITION), n: acc(A.NORMAL), u: acc(A.TEXCOORD_0), j: acc(A.JOINTS_0), w: acc(A.WEIGHTS_0) }; cache.set(A.POSITION, P);
      const map = new Map(); const tl = verts.tri[m.blend ? 1 : 0]; const tn = (pr.extras?.targetNames || me.extras?.targetNames || []);
      const tg = {}; if (pr.targets) for (const [k, suf] of Object.entries(KEEP_MORPHS)) { const ti = tn.findIndex((t) => t.endsWith('Fcl_' + suf)); if (ti >= 0) { const key = 't' + pr.targets[ti].POSITION; if (!cache.has(key)) cache.set(key, acc(pr.targets[ti].POSITION)); tg[k] = cache.get(key); } }
      const tris = []; let used = false;
      for (let t = 0; t < idx.length; t++) {
        const vi = idx[t]; let ni = map.get(vi);
        if (ni == null) {
          ni = vbase++; map.set(vi, ni);
          verts.pos.push(-P.p[vi * 3], P.p[vi * 3 + 1], -P.p[vi * 3 + 2]); verts.nor.push(-P.n[vi * 3], P.n[vi * 3 + 1], -P.n[vi * 3 + 2]); const u = P.u[vi * 2], v = P.u[vi * 2 + 1]; verts.uv.push(u, v); verts.mat.push(pr.material);
          const r = uvr[pr.material]; r[0] = Math.min(r[0], u); r[1] = Math.min(r[1], v); r[2] = Math.max(r[2], u); r[3] = Math.max(r[3], v);
          for (let k = 0; k < 4; k++) { verts.jnt.push(sk.joints[P.j[vi * 4 + k]]); verts.wgt.push(P.w[vi * 4 + k]); }
          for (const k in tg) { const d = tg[k]; const x = -d[vi * 3], y = d[vi * 3 + 1], z = -d[vi * 3 + 2]; if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1e-5) (morphs[k] ||= []).push([ni, x, y, z]); }
        }
        tris.push(ni);
      }
      tl.push({ order: m.order, tris });
    }
  }
  const pic = (m) => m.png || img(g.textures[m.tex].source);
  for (const l of verts.tri) for (const o of l) { const k = []; for (let t = 0; t < o.tris.length; t += 3) { const q = o.tris.slice(t, t + 3); if (mats[verts.mat[q[0]]].kind === 'mouth' && q.every((i) => verts.uv[i * 2] < 0.51 && verts.uv[i * 2 + 1] > 0.25 && verts.uv[i * 2 + 1] < 0.51)) continue; k.push(...q); } o.tris = k; } // 下の歯は描かない (アニメの顔では、口の中の白は上の歯だけ)
  if (CHARS[id].make) vbase = await (await import(CHARS[id].make)).default({ g, V, verts, mats, uvr, vbase, sharp, img, morphs, pic }); // 服と髪を新しく作る人
  if (!CHARS[id].make) await lids({ verts, mats, morphs, sharp, pic }); // 閉じた目を細い線に
  if (!CHARS[id].make) vbase = await ears({ g, V, verts, mats, uvr, vbase, sharp, img, morphs, pic }, id); // 耳と眉
  if (NINE[id]) vbase = await NINE[id]({ g, V, verts, mats, uvr, vbase, sharp, img, morphs }); // 髪の束・飾り・服の絵の手直し
  if (process.env.STR) (await import(process.env.STR)).default(id, { g, V, verts, mats, uvr, vbase, sharp, img, morphs });
  const own = /HairSample|Fumiriya/.test(CHARS[id].vrm);
  for (const m of mats) {
    if (m.kind === 'eyewhite' && /HairSample/.test(CHARS[id].vrm)) m.png = await sharp(Buffer.from(whiteSvg(...({ lilia: ['#f8f2f6', '#cdc4da'], chrono: ['#f0e4f3', '#b3a3c6'] }[id] || [])))).png().toBuffer();
    if (!/EyeHighlight/.test(m.name) || m.png || id === 'lumiel') continue;
    if (own) m.png = await sharp(Buffer.from(hlSvg({ ...(/Female/.test(CHARS[id].vrm) ? { C: [[256, 256], [768, 256]], R: [118, 132] } : { C: [[251, 256], [772, 256]], R: [119, 133] }), hl: HL }))).png().toBuffer();
    else { const { data, info } = await sharp(pic(m)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let k = 0; k < data.length; k += 4) { data[k + 3] *= Math.min(data[k], data[k + 1], data[k + 2]) / 255; data[k] = data[k + 1] = data[k + 2] = 255; } m.png = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer(); } // 白い芯だけ残す
  }
  if (CHARS[id].jaw) jaw({ verts, mats, g, morphs }, CHARS[id].jaw);
  { const r = lips({ verts, mats, morphs }, CHARS[id].lips); if (!r || process.env.V) console.log('  口もと', id, r && Object.values(r).map((v) => +v.toFixed(4)).join(' ')); }
  // --- 服に隠れた肌を捨てる (動いた時の突き抜けを防ぎ、三角形も減らす)
  {
    const kd = (i) => mats[verts.mat[i]].kind, P = verts.pos, Nn = verts.nor, pants = id === 'sora' || id === 'ren'; const boneName = (i) => g.nodes[verts.jnt[i * 4 + [0, 1, 2, 3].reduce((m, q) => (verts.wgt[i * 4 + q] > verts.wgt[i * 4 + m] ? q : m), 0)]].name;
    // 布の絵が透けている所 (帯だけの服など) は「隠している」と数えない
    const AL = new Map(); for (const m of mats) if (['tops', 'bottoms', 'shoes'].includes(m.kind) && !AL.has(m.tex)) { const { data, info } = await sharp(pic(m)).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true }); AL.set(m.tex, { d: data, w: info.width, h: info.height }); }
    const opaque = (T, u, w) => { const A = AL.get(T.tex), x = T.uv[0][0] + T.uv[1][0] * u + T.uv[2][0] * w, y = T.uv[0][1] + T.uv[1][1] * u + T.uv[2][1] * w, i = Math.floor((x - Math.floor(x)) * A.w), j = Math.floor((y - Math.floor(y)) * A.h); return A.d[Math.min(A.h - 1, j) * A.w + Math.min(A.w - 1, i)] >= 128; };
    const CT = []; for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) { if (!['tops', 'bottoms', 'shoes'].includes(kd(tris[t]))) continue; const v = [0, 1, 2].map((q) => [0, 1, 2].map((c) => P[tris[t + q] * 3 + c])); const c = [0, 1, 2].map((k) => (v[0][k] + v[1][k] + v[2][k]) / 3); CT.push([v[0], [0, 1, 2].map((k) => v[1][k] - v[0][k]), [0, 1, 2].map((k) => v[2][k] - v[0][k]), c, Math.max(...v.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]))), (() => { const U = [0, 1, 2].map((q) => [verts.uv[tris[t + q] * 2], verts.uv[tris[t + q] * 2 + 1]]); return { tex: mats[verts.mat[tris[t]]].tex, uv: [U[0], [U[1][0] - U[0][0], U[1][1] - U[0][1]], [U[2][0] - U[0][0], U[2][1] - U[0][1]]] }; })()]); }
    const cast = (o, d, L) => { for (const [a, e1, e2, c, r, T] of L) { const px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0]; const det = e1[0] * px + e1[1] * py + e1[2] * pz; if (Math.abs(det) < 1e-12) continue; const tx = o[0] - a[0], ty = o[1] - a[1], tz = o[2] - a[2]; const u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * e1[2] - tz * e1[1], qy = tz * e1[0] - tx * e1[2], qz = tx * e1[1] - ty * e1[0]; const w = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (w < 0 || u + w > 1) continue; const t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det; if (t > -0.002 && t < 0.13 && opaque(T, u, w)) return true; } return false; };
    const hid = new Uint8Array(vbase); for (let i = 0; i < vbase; i++) { if (kd(i) !== 'body' || CHARS[id].make) continue; const b = boneName(i); if (/Hand|Index|Middle|Ring|Little|Thumb|Head|Foot|Toe/.test(b) || (!pants && /Hips|Leg/.test(b))) continue; const o = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = [Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]]; const L = CT.filter(([, , , c, r]) => Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2]) < r + 0.14); const a = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; const t = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]], tl = Math.hypot(...t); t.forEach((x, k) => (t[k] = x / tl)); const s2 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; let ok = cast(o, n, L), miss = 0; for (const [x, y] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) { if (!ok) break; const d = n.map((v, k) => v + t[k] * x + s2[k] * y), m = Math.hypot(...d); if (!cast(o, d.map((v) => v / m), L) && ++miss > (pants && !/Neck|Lower/.test(b) ? 2 : 0)) ok = false; } if (ok) hid[i] = 1; }
    // 縁は 1 周ぶん残す (同じ位置の頂点はまとめて考える)
    const wk = new Map(), wid = new Int32Array(vbase); for (let i = 0; i < vbase; i++) { const k = P[i * 3].toFixed(5) + P[i * 3 + 1].toFixed(5) + P[i * 3 + 2].toFixed(5); if (!wk.has(k)) wk.set(k, i); wid[i] = wk.get(k); }
    for (let i = 0; i < vbase; i++) if (kd(i) === 'body' && !hid[i]) hid[wid[i]] = 0; for (let r = 0; r < (pants ? 0 : 1); r++) { const show = new Set(); for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) { const a = wid[tris[t]], b = wid[tris[t + 1]], c = wid[tris[t + 2]]; if (kd(a) !== 'body') continue; if (!hid[a] || !hid[b] || !hid[c]) { show.add(a); show.add(b); show.add(c); } } for (const i of show) hid[i] = 0; }
    let cut = 0; for (const l of verts.tri) for (const o of l) { const keep = []; for (let t = 0; t < o.tris.length; t += 3) { const a = wid[o.tris[t]], b = wid[o.tris[t + 1]], c = wid[o.tris[t + 2]]; if (kd(a) === 'body' && hid[a] && hid[b] && hid[c]) { cut++; continue; } keep.push(o.tris[t], o.tris[t + 1], o.tris[t + 2]); } o.tris = keep; }
    // 使われなくなった頂点を詰める
    const used = new Int32Array(vbase).fill(-1); let m = 0; for (const l of verts.tri) for (const o of l) for (const i of o.tris) used[i] = 0; for (let i = 0; i < vbase; i++) if (used[i] === 0) used[i] = m++; for (const [k, w] of [['pos', 3], ['nor', 3], ['uv', 2], ['jnt', 4], ['wgt', 4], ['mat', 1]]) { const a = verts[k], o = new Array(m * w); for (let i = 0; i < vbase; i++) if (used[i] >= 0) for (let c = 0; c < w; c++) o[used[i] * w + c] = a[i * w + c]; verts[k] = o; } for (const l of verts.tri) for (const o of l) o.tris = o.tris.map((i) => used[i]); for (const k in morphs) morphs[k] = morphs[k].filter((x) => used[x[0]] >= 0).map((x) => [used[x[0]], ...x.slice(1)]); if (verts.ol) verts.ol = new Map([...verts.ol].filter(([i]) => used[i] >= 0).map(([i, o]) => [used[i], o])); vbase = m; build.cut = (build.cut || {}); build.cut[id] = cut;
  }
  // --- アトラス
  const byTex = new Map();
  for (let i = 0; i < mats.length; i++) { const m = mats[i], r = uvr[i]; if (r[2] < r[0]) continue; const key = m.tex + ':' + m.col.map((x) => x.toFixed(3)); let e = byTex.get(key); if (!e) byTex.set(key, e = { m, r: [...r], mats: [] }); else { e.r[0] = Math.min(e.r[0], r[0]); e.r[1] = Math.min(e.r[1], r[1]); e.r[2] = Math.max(e.r[2], r[2]); e.r[3] = Math.max(e.r[3], r[3]); } e.mats.push(i); }
  const ents = [...byTex.values()]; const PAD = 6;
  for (const e of ents) { const s = sharp(pic(e.m)).ensureAlpha(); const { data, info } = await s.raw().toBuffer({ resolveWithObject: true }); e.W = info.width; e.H = info.height; e.px = data; 
    if (e.m.kind === 'body' && SHORTS[id]) { // スカートの下にスパッツを描く (腰〜太ももの三角形を UV 上で塗る)
      const nodeY = (nm) => { let i = g.nodes.findIndex((x) => x.name === nm), y = 0; const par = new Map(); g.nodes.forEach((nd, k) => (nd.children || []).forEach((c) => par.set(c, k))); while (i != null) { y += (g.nodes[i].translation || [0, 0, 0])[1]; i = par.get(i); } return y; }; const top = nodeY('J_Bip_C_Spine') + 0.05, hem = nodeY('J_Bip_L_UpperLeg') - (SHORTS[id][2] ?? 0.2); const [c1, c2] = SHORTS[id].slice(0, 2).map(hex); e.paint = new Float32Array(e.W * e.H); const P = verts.pos;
      for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) { const v = [tris[t], tris[t + 1], tris[t + 2]]; if (!e.mats.includes(verts.mat[v[0]])) continue; const y = v.map((i) => P[i * 3 + 1]), x3 = v.map((i) => Math.abs(P[i * 3])); if (Math.max(...y) < hem || Math.min(...y) > top || Math.max(...x3) > 0.3) continue; const U = v.map((i) => [verts.uv[i * 2] * e.W, verts.uv[i * 2 + 1] * e.H]); const x0 = Math.floor(Math.min(U[0][0], U[1][0], U[2][0])) - 3, x1 = Math.ceil(Math.max(U[0][0], U[1][0], U[2][0])) + 3, y0 = Math.floor(Math.min(U[0][1], U[1][1], U[2][1])) - 3, y1 = Math.ceil(Math.max(U[0][1], U[1][1], U[2][1])) + 3; const D = (U[1][1] - U[2][1]) * (U[0][0] - U[2][0]) + (U[2][0] - U[1][0]) * (U[0][1] - U[2][1]); if (Math.abs(D) < 1e-9) continue; const ex = 3 / Math.max(8, Math.sqrt(Math.abs(D))); for (let py = Math.max(0, y0); py < Math.min(e.H, y1); py++) for (let px = Math.max(0, x0); px < Math.min(e.W, x1); px++) { const a = ((U[1][1] - U[2][1]) * (px + 0.5 - U[2][0]) + (U[2][0] - U[1][0]) * (py + 0.5 - U[2][1])) / D, b = ((U[2][1] - U[0][1]) * (px + 0.5 - U[2][0]) + (U[0][0] - U[2][0]) * (py + 0.5 - U[2][1])) / D, c = 1 - a - b; if (a < -ex || b < -ex || c < -ex) continue; const yy = a * y[0] + b * y[1] + c * y[2]; if (yy < hem || yy > top) continue; const k = py * e.W + px; if (e.paint[k]) continue; const band = yy < hem + 0.008 ? 1 : 0; e.paint[k] = 1; const li = (data[k * 4] * 0.3 + data[k * 4 + 1] * 0.6 + data[k * 4 + 2] * 0.1) / 255; const q = band ? 1 : 0.25 * li; for (let m = 0; m < 3; m++) data[k * 4 + m] = 255 * (c1[m] + (c2[m] - c1[m]) * q); data[k * 4 + 3] = 255; } }
    } e.rep = e.r[0] < -0.01 || e.r[1] < -0.01 || e.r[2] > 1.01 || e.r[3] > 1.01;
    if (e.rep) e.crop = [Math.floor(e.r[0]) * e.W, Math.floor(e.r[1]) * e.H, (Math.ceil(e.r[2]) - Math.floor(e.r[0])) * e.W, (Math.ceil(e.r[3]) - Math.floor(e.r[1])) * e.H];
    else { const x0 = Math.max(0, Math.floor(e.r[0] * e.W) - 2), y0 = Math.max(0, Math.floor(e.r[1] * e.H) - 2), x1 = Math.min(e.W, Math.ceil(e.r[2] * e.W) + 2), y1 = Math.min(e.H, Math.ceil(e.r[3] * e.H) + 2); e.crop = [x0, y0, x1 - x0, y1 - y0]; } }
  let k = 1.15; for (;;) { for (const e of ents) { const s = Math.min(1, (e.m.sc ?? SCALE[e.m.kind]) * k); e.w = Math.max(8, Math.round(e.crop[2] * s)) + PAD * 2; e.h = Math.max(8, Math.round(e.crop[3] * s)) + PAD * 2; } if (ents.every((e) => e.w <= ATLAS && e.h <= ATLAS) && pack(ents, ATLAS)) break; k *= 0.97; }
  const comps = []; const rc = RECOLOR[id] || {};
  /** 口の中の色: 舌はさんご色、奥は暗い赤紫 (元の絵の明暗だけを残す) */ const mouthTone = (e) => { const [cx, cy, cw, ch] = e.crop, S = [0, 0], N = [0, 0], L = (s) => (e.px[s] * 0.3 + e.px[s + 1] * 0.55 + e.px[s + 2] * 0.15) / 255; for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) { const u = x / e.W, v = y / e.H, s = (y * e.W + x) * 4; if (u < 0 || v < 0 || u >= 1 || v >= 1 || e.px[s + 3] < 128) continue; const q = u > 0.5 && v < 0.5 ? 0 : v > 0.5 ? 1 : -1; if (q >= 0) { S[q] += L(s); N[q]++; } } return (c, u, v) => { const q = u > 0.5 && v < 0.5 ? 0 : v > 0.5 ? 1 : -1; if (q < 0 || !N[q]) return c; const k = 1 + ((c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) / (S[q] / N[q]) - 1) * 0.35; return (q ? [0.45, 0.17, 0.20] : [0.88, 0.47, 0.46]).map((t) => Math.min(1, t * k)); }; };
  for (const e of ents) {
    const flat = e.m.kind === 'body' ? 1 : e.m.kind === 'face' ? 2 : 0; const [cx, cy, cw, ch] = e.crop; const buf = Buffer.alloc(cw * ch * 4); const f = rc[e.m.name] || rc[e.m.kind], mt = e.m.kind === 'mouth' ? mouthTone(e) : null;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const s = ((((cy + y) % e.H) + e.H) % e.H * e.W + (((cx + x) % e.W) + e.W) % e.W) * 4, d = (y * cw + x) * 4; let c = [e.px[s] / 255 * e.m.col[0], e.px[s + 1] / 255 * e.m.col[1], e.px[s + 2] / 255 * e.m.col[2]]; if (mt) c = mt(c, (cx + x) / e.W, (cy + y) / e.H); if (f && !(e.paint && e.paint[s >> 2])) c = f(c[0], c[1], c[2], (cx + x) / e.W, (cy + y) / e.H); if (flat && !(e.paint && e.paint[s >> 2])) c = calm(c, flat === 1 ? 1 : ((cx + x) / e.W - 0.5) ** 2 > 0.13 || (cy + y) / e.H > 0.87 || (cy + y) / e.H < 0.15 ? 1 : 0); for (let q = 0; q < 3; q++) buf[d + q] = Math.max(0, Math.min(255, Math.round(c[q] * 255))); buf[d + 3] = e.px[s + 3]; }
    bleed(buf, cw, ch); const iw = e.w - PAD * 2, ih = e.h - PAD * 2;
    // アルファと色を別々に縮小して、縁の色が濁らないようにする
    const rgb = await sharp(buf, { raw: { width: cw, height: ch, channels: 4 } }).removeAlpha().resize(iw, ih, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer(); const al = await sharp(buf, { raw: { width: cw, height: ch, channels: 4 } }).extractChannel(3).resize(iw, ih, { kernel: 'cubic', fit: 'fill' }).raw().toBuffer(); const o = Buffer.alloc(iw * ih * 4); for (let i = 0; i < iw * ih; i++) { o[i * 4] = rgb[i * 3]; o[i * 4 + 1] = rgb[i * 3 + 1]; o[i * 4 + 2] = rgb[i * 3 + 2]; o[i * 4 + 3] = al[i]; }
    comps.push({ input: await sharp(o, { raw: { width: iw, height: ih, channels: 4 } }).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: 'copy' }).png().toBuffer(), left: e.x, top: e.y });
  }
  const atlas = sharp({ create: { width: ATLAS, height: ATLAS, channels: 4, background: { r: 128, g: 128, b: 128, alpha: 0 } } }).composite(comps.map((c) => ({ ...c, blend: 'over' })));
  // sharp の合成は乗算済みアルファを使うため、色とアルファを別々に組む
  const A8 = Buffer.alloc(ATLAS * ATLAS * 4, 0); for (const c of comps) { const { data, info } = await sharp(c.input).raw().toBuffer({ resolveWithObject: true }); for (let y = 0; y < info.height; y++) data.copy(A8, ((c.top + y) * ATLAS + c.left) * 4, y * info.width * 4, (y + 1) * info.width * 4); }
  void atlas;
  await sharp(A8, { raw: { width: ATLAS, height: ATLAS, channels: 4 } }).webp({ quality: 88, alphaQuality: 90, effort: 5, exact: true }).toFile(OUT + id + '.webp');
  const n = vbase; const uv = new Uint16Array(n * 2);
  const matEnt = []; for (const e of ents) for (const i of e.mats) matEnt[i] = e;
  for (let i = 0; i < n; i++) { const e = matEnt[verts.mat[i]]; const u = (verts.uv[i * 2] * e.W - e.crop[0]) / e.crop[2], v = (verts.uv[i * 2 + 1] * e.H - e.crop[1]) / e.crop[3]; uv[i * 2] = Math.round((e.x + PAD + u * (e.w - PAD * 2)) / ATLAS * 65535); uv[i * 2 + 1] = Math.round((e.y + PAD + v * (e.h - PAD * 2)) / ATLAS * 65535); }
  // --- 骨 (使われている骨とその親だけ残す)
  const parent = new Array(g.nodes.length).fill(-1); g.nodes.forEach((nd, i) => (nd.children || []).forEach((c) => (parent[c] = i)));
  const need = new Set(); const up = (i) => { while (i >= 0 && !need.has(i)) { need.add(i); i = parent[i]; } };
  for (let i = 0; i < n * 4; i++) if (verts.wgt[i] > 0) up(verts.jnt[i]); for (const h of V.humanoid.humanBones) up(h.node); for (const s of V.secondaryAnimation.boneGroups) { const rec = (i) => { up(i); (g.nodes[i].children || []).forEach(rec); }; s.bones.forEach(rec); }
  const order = []; const visit = (i) => { if (!need.has(i)) return; order.push(i); (g.nodes[i].children || []).forEach(visit); }; g.scenes[g.scene || 0].nodes.forEach(visit);
  const bi = new Map(order.map((x, i) => [x, i])); if (order.length > 255) throw new Error('骨が多すぎます ' + order.length);
  const bones = order.map((i) => { const nd = g.nodes[i]; const r = nd.rotation || [0, 0, 0, 1]; if (Math.abs(r[3]) < 0.9999) console.warn('  回転つきの骨', nd.name, r); const t = nd.translation || [0, 0, 0]; return { n: nd.name, p: parent[i] >= 0 ? bi.get(parent[i]) ?? -1 : -1, t: [-t[0], t[1], -t[2]].map((x) => +x.toFixed(6)) }; });
  const human = {}; for (const h of V.humanoid.humanBones) human[h.bone] = bi.get(h.node);
  const cg = V.secondaryAnimation.colliderGroups.map((c) => c.colliders.map((k) => ({ b: bi.get(c.node), o: [-k.offset.x, k.offset.y, k.offset.z].map((x) => +x.toFixed(4)), r: +k.radius.toFixed(4) })));
  const springs = V.secondaryAnimation.boneGroups.map((s) => ({ c: /Bust/.test(s.comment) ? 'bust' : /Skirt/.test(s.comment) ? 'skirt' : /Sleeve/.test(s.comment) ? 'sleeve' : /Coat/i.test(s.comment) ? 'skirt' : 'hair', st: +s.stiffiness.toFixed(3), g: s.gravityPower, d: +s.dragForce.toFixed(3), r: +s.hitRadius.toFixed(4), b: s.bones.map((b) => bi.get(b)).filter((x) => x != null), k: s.colliderGroups }));
  // --- 書き出し
  let lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], verts.pos[i]); hi[i % 3] = Math.max(hi[i % 3], verts.pos[i]); }
  const pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), jnt = new Uint8Array(n * 4), wgt = new Uint8Array(n * 4); const PS = 32767 / 2.2;
  for (let i = 0; i < n; i++) {
    const kd = mats[verts.mat[i]].kind; for (let c = 0; c < 3; c++) { pos[i * 4 + c] = Math.round((verts.pos[i * 3 + c] - (c === 1 ? 1 : 0)) * PS); nor[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, kd === 'mouth' ? [0, 0.25, 0.968][c] /* 口の中は、左右で明るさが割れないよう、一枚の塗りにする */ : verts.nor[i * 3 + c])) * 127); }
    pos[i * 4 + 3] = TYPE[kd]; { const o = verts.ol?.get(i); nor[i * 4 + 3] = o == null ? Math.round(OUTL[kd] * 127) : o < 0.02 ? -50 /* 輪郭線を肌の内がわへ沈めて、見えなくする */ : Math.max(2, Math.round(OUTL[kd] * o * 127)); } /* ol: 頂点ごとの輪郭線の太さの倍率 */
    let w = [0, 1, 2, 3].map((q) => verts.wgt[i * 4 + q]); const s = w.reduce((a, b) => a + b, 0) || 1; w = w.map((x) => Math.round(x / s * 255)); const mx = w.indexOf(Math.max(...w)); w[mx] += 255 - w.reduce((a, b) => a + b, 0); for (let q = 0; q < 4; q++) { wgt[i * 4 + q] = w[q]; jnt[i * 4 + q] = w[q] ? bi.get(verts.jnt[i * 4 + q]) : 0; }
  }
  const flat = verts.tri.map((l) => l.sort((a, b) => a.order - b.order).flatMap((x) => x.tris)); const index = new Uint16Array([...flat[0], ...flat[1]]); if (n > 65535) throw new Error('頂点が多すぎます ' + n);
  const cols = {}, put = (k, a, c) => { cols[k] = [a, c]; };
  put('pos', pos, 4); put('nor', nor, 4); put('uv', uv, 2); put('jnt', jnt, 4); put('wgt', wgt, 4); put('idx', index, 3);
  for (const m in morphs) { const L = morphs[m]; const ix = new Uint16Array(L.map((x) => x[0])), d = new Int16Array(L.length * 3); L.forEach((x, i) => { for (let c = 0; c < 3; c++) d[i * 3 + c] = Math.round(x[c + 1] * PS); }); put('mi_' + m, ix, 1); put('md_' + m, d, 3); }
  const file = packTable({ id, src: CHARS[id].vrm, n, solid: flat[0].length, total: index.length, ps: 1 / PS, bones, human, springs, colliders: cg, morphs: Object.keys(morphs), lo, hi }, cols); writeFileSync(OUT + id + '.bin', file);
  if (CHARS[id].make) { const C = {}; for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) { const k = mats[verts.mat[tris[t]]].name; C[k] = (C[k] || 0) + 1; } console.log('  ' + Object.entries(C).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' / ')); }
  console.log(id.padEnd(7), CHARS[id].vrm.padEnd(18), `頂点 ${n} 三角形 ${index.length / 3} 骨 ${bones.length} 高さ ${hi[1].toFixed(2)}m  ${(file.length / 1024).toFixed(0)}KB  アトラス倍率 ${k.toFixed(2)} 隠れた肌 ${build.cut[id]}`, [...new Set(mats.map((m) => m.kind + (m.blend ? '*' : '')))].join(' '));
}
const [dir, ...ids] = process.argv.slice(2);
// 動画から色を写した人 (リリア・クロノ) は、ここで組み立てただけでは絵が元に戻ってしまう。tools/paint の手順から呼ばれたとき (PAINT=1) だけ作り直す
const painted = (i) => { try { return !process.env.PAINT && readTable(readFileSync(OUT + i + '.bin')).h.pt; } catch { return false; } };
await Promise.all((ids.length ? ids : Object.keys(CHARS)).filter((i) => !painted(i) || void console.log(i + ' は動画から色を写してあるので、そのままにします (作り直すときは tools/paint/README.md)')).map((i) => build(i, dir)));
