// はじめの 9 人の手直し。髪の束・飾り・服の絵のうち、ほかの人と作りの差が目立つ所だけを作り直す
import { Bvh } from '../zoo/bake.mjs';
import { brows } from './face.mjs';
import { Kit, add, sub, mul, dot, len, nor, cross, mix, ss, clamp, curve, min, max, abs, sin, cos, PI, TAU } from './kit.mjs';

/** 髪の束 (つながった面のかたまり) を集める: { I 頂点, y0 根元, y1 毛先, tip 毛先の中心, root } */
export function strands(c, kinds = ['hair']) {
  const { verts, mats } = c, n = verts.pos.length / 3, up = new Int32Array(n).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; const P = verts.pos, U = verts.uv;
  const at = new Map(); const key = (i) => verts.mat[i] + ':' + [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 2e4)).join();
  for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) { if (!kinds.includes(mats[verts.mat[tris[t]]].kind)) continue; for (let k = 0; k < 3; k++) { const i = tris[t + k], q = key(i); if (at.has(q)) up[find(i)] = find(at.get(q)); else at.set(q, i); up[find(tris[t])] = find(i); } }
  const G = new Map(); for (let i = 0; i < n; i++) if (kinds.includes(mats[verts.mat[i]].kind)) { const r = find(i); let g = G.get(r); if (!g) G.set(r, (g = [])); g.push(i); }
  return [...G.values()].filter((I) => I.length > 5).map((I) => { const V = I.map((i) => U[i * 2 + 1]), a = min(...V), b = max(...V); const cen = (f) => { const p = [0, 0, 0]; let k = 0; for (const i of I) if (f(U[i * 2 + 1])) { for (let q = 0; q < 3; q++) p[q] += P[i * 3 + q]; k++; } return p.map((x) => x / k); }; const A = cen((v) => v < a + (b - a) * 0.04 + 1e-6), B = cen((v) => v > b - (b - a) * 0.04 - 1e-6); const flip = A[1] < B[1]; return { I, a, b, flip, root: flip ? B : A, tip: flip ? A : B, m: verts.mat[I[0]] }; });
}

/** 切りそろえた前髪: 毛先を、束ごとのゆるい山形に細める (四角い板が並んで見えないように)。k 細める強さ, dn 毛先を下げる */
export function fringe(c, { k = 0.62, dn = 0.004, t0 = 0.66, eye = 0.004 } = {}) {
  const P = c.verts.pos, U = c.verts.uv; let ey = 0, q = 0; for (let i = 0; i < P.length / 3; i++) if (c.mats[c.verts.mat[i]].kind === 'iris') { ey += P[i * 3 + 1]; q++; } ey /= q; let cnt = 0;
  for (const s of strands(c)) { if (s.tip[2] < 0.05 || s.tip[1] < ey - eye || abs(s.tip[0]) > 0.085) continue; const T = (i) => { const t = (U[i * 2 + 1] - s.a) / (s.b - s.a); return s.flip ? 1 - t : t; }, R = new Map(); for (const i of s.I) { const r = T(i).toFixed(3); let o = R.get(r); if (!o) R.set(r, (o = [])); o.push(i); }
    cnt++; for (const [r, I] of R) { const t = +r; if (t <= t0) continue; const m = [0, 0, 0]; for (const i of I) for (let a = 0; a < 3; a++) m[a] += P[i * 3 + a] / I.length; const x = (t - t0) / (1 - t0), f = 1 - k * x ** 1.7; for (const i of I) { for (let a = 0; a < 3; a++) P[i * 3 + a] = m[a] + (P[i * 3 + a] - m[a]) * f; P[i * 3 + 1] -= dn * x * x; } } }
  return cnt;
}
/** 蝶結び。C 中心, X 横, U 上, N 正面。L: 輪 [向き°, 長さ, はば, 高さ], T: 垂れ [向き°, 長さ, はば, 切れこみ, 曲がり] */
function bow(z, m, C, X, U, N, L, T, wt, wtT = wt) {
  const D = PI / 180, tri = (x) => { x -= Math.floor(x); return x < 0.5 ? x * 2 : 2 - x * 2; };
  const out = (p) => { if (!z.HR) { const T2 = []; for (const l of z.verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) if (/hair|face/.test(z.kd(tris[t]))) T2.push(tris[t], tris[t + 1], tris[t + 2]); z.HR = new Bvh(Float32Array.from(z.verts.pos), Uint32Array.from(T2)); } const q = add(p, mul(N, 0.14)), h = z.HR.hit(q[0], q[1], q[2], -N[0], -N[1], -N[2], 0.14, 0); return 0.14 - h; }; /* 髪の面から、どれだけ沈んでいるか */
  for (const [a, l, w, h, dn = 0] of L) { const d = nor(add(mul(X, cos(a * D)), mul(U, sin(a * D)))), b = nor(cross(N, d)); let up = 0; for (const f of [0.6, 0.85, 1]) for (const e of [-0.5, 0, 0.5]) up = max(up, (out(add(add(C, mul(d, l * f)), mul(b, e * w))) + 0.004) / f); z.grid(16, 5, (u, v) => { const q = u * TAU, t = (1 - cos(q)) / 2, e = v * 2 - 1, W = w * mix(0.24, 1, ss(0, 0.62, t)) * (1 - 0.10 * ss(0.8, 1, t)), pu = h * sin(q) * (0.55 + 0.45 * t), cr = 0.05 * w * cos(e * 7.5) * (1 - t) ** 1.4 * (sin(q) >= 0 ? 1 : -1); return add(C, add(add(mul(d, l * t ** 0.86 * (1 - 0.06 * e * e * t)), mul(b, e * W / 2)), mul(N, 0.003 + dn + up * t + h * 0.8 + pu * (1 - 0.25 * e * e) + cr))); }, { m, uv: (u, v) => [tri(u), mix(0.02, 0.98, v)], w: wt }); }
  for (const [a, l, w, cut = 0.16, bend = 0] of T) { const d = nor(add(mul(X, cos(a * D)), mul(U, sin(a * D)))), b = nor(cross(N, d)); const nv = 12, S = []; for (let j = 0; j <= nv; j++) { let q = 0; for (const e of [-1, -0.5, 0, 0.5, 1]) q = max(q, out(add(add(C, mul(d, (l * j) / nv)), mul(b, e * w * 0.55)))); S.push(q); } for (let r = 0; r < 3; r++) for (let j = 1; j < nv; j++) S[j] = max(S[j], (S[j - 1] + S[j + 1]) / 2); const lift = (v) => { const x = v * nv, i = min(nv - 1, Math.floor(x)); return mix(S[i], S[i + 1], x - i); }; z.grid(6, nv, (u, v) => { const e = u * 2 - 1, W = w * mix(0.30, 1, ss(0, 0.6, v)), y = v * l * (1 - cut * (1 - abs(e)) * v * v) + bend * e * v * v * l; return add(C, add(add(mul(d, y), mul(b, e * W / 2)), mul(N, 0.005 + lift(v) + 0.006 * (1 + sin(v * 5 + a)) * v + 0.004 * (1 + cos(e * 5.2 + a)) * (0.3 + 0.7 * v)))); }, { m, uv: (u, v) => [mix(0.04, 0.96, v), mix(0.02, 0.98, u)], w: wtT, out: N, back: { d: 0.0016 } }); }
}
const svg = (w, h, b, d = '') => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${d}</defs>${b}</svg>`);
/** 1 色の画素の地図をぼかす */
const blur = async (sharp, a, w, h, s) => { const o = await sharp(Buffer.from(a.map((x) => Math.round(clamp(x) * 255))), { raw: { width: w, height: h, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer(); return Float32Array.from(o, (x) => x / 255); };
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), tone = (C, x) => { const n = C.length - 1, q = clamp(x) * n, i = min(n - 1, Math.floor(q)), f = q - i; return [0, 1, 2].map((k) => mix(C[i][k], C[i + 1][k], f)); };

const BROW = { akane: '#8a2028', nox: '#5a4590', nel: '#54659e', ren: '#7d5540', sora: '#2f4a78', mio: '#1f4d92' };
/** 耳と眉 (9 人)。もとの耳は角ばった板なので、付け根のふたに変え、縁の丸い耳を新しく付ける。眉は、髪の色を暗くした色にそろえる */
export async function ears(c, id, set) { // set: 置き場所と大きさを決める (設定画から測った人) { C: [横, 高さ, 前のふち], hy 高さの半分, wd 奥行き }
  const { verts, mats, sharp } = c, P = verts.pos, U = verts.uv, E = [], F = []; const fm = mats.findIndex((m) => m.kind === 'face'); for (let i = 0; i < P.length / 3; i++) { if (verts.mat[i] !== fm) continue; const m = min(U[i * 2], 1 - U[i * 2]) * 1024, y = U[i * 2 + 1] * 1024; ((y < 160 && m < 246 && m * 0.62 + y < 178) || (y > 896 && m < 216) ? E : F).push(i); }
  const S = []; verts.ol ||= new Map();
  for (const s of [1, -1]) { const e = E.filter((i) => P[i * 3] * s > 0), f = F.filter((i) => P[i * 3] * s > 0), D = e.map((i) => min(...f.map((j) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2])))), A = e.filter((_, j) => D[j] < 0.0015); if (!A.length) continue; const r = (a) => A.map((i) => P[i * 3 + a]), o = [0, 1, 2].map((a) => r(a).reduce((q, x) => q + x, 0) / A.length); S.push({ s, o, y0: min(...r(1)), y1: max(...r(1)), z0: min(...r(2)), z1: max(...r(2)) }); e.forEach((i, j) => { const w = ss(0.0002, 0.0014, D[j]); for (let a = 0; a < 3; a++) P[i * 3 + a] = mix(P[i * 3 + a], o[a], w); verts.ol.set(i, 0); });
    const q = S.at(-1), xl = abs(o[0]) + 0.005; for (const i of [...e, ...f]) { const y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y > q.y0 - 0.02 && y < q.y1 + 0.04 && z < q.z1 + 0.004 && abs(P[i * 3]) > xl) { P[i * 3] = s * (xl + (abs(P[i * 3]) - xl) * 0.08); verts.ol.set(i, 0); } } /* もとの耳の根元の出っぱり */ }
  if (set) { // もとの耳の付け根が、新しい耳の面から突き出ないように、面の少し下まで沈める
    const [cx, cy, cz] = set.C, t = Math.tan(0.44); for (const i of [...E, ...F]) { const x = P[i * 3], y = P[i * 3 + 1], q = P[i * 3 + 2]; if (q > cz || q < cz - set.wd - 0.012) continue; const top = cx + (cz - q) * t - 0.0060 * ss(cz, cz - 0.008, q), w = ss(cy - set.hy - 0.004, cy - set.hy + 0.004, y) * ss(cy + set.hy + 0.012, cy + set.hy, y); if (abs(x) > top) P[i * 3] = Math.sign(x) * mix(abs(x), top, w); } }
  if (process.env.EARDBG) console.log('EAR', id, JSON.stringify(S.map((q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(3)) : +v.toFixed(3)])))));
  // 絵: 肌の色に、縁の内がわの線と、くぼみの影
  const pic = mats[fm].png || c.pic(mats[fm]), { data, info } = await sharp(pic).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, k = W / 1024, sk = [0, 0, 0]; let n = 0; for (let y = 380; y < 420; y++) for (let x = 480; x < 544; x++) { const q = (Math.round(y * k) * W + Math.round(x * k)) * 4; for (let a = 0; a < 3; a++) sk[a] += data[q + a]; n++; } const cl = (m) => `rgb(${sk.map((x, a) => Math.round((x / n) * m[a])).join()})`;
  const Q = set?.tone || [[0.985, 0.955, 0.945], [0.93, 0.76, 0.70], [0.86, 0.62, 0.56], [0.76, 0.50, 0.44], [0.80, 0.55, 0.49]]; const w = 150, h = 84, art = svg(Math.round(w * k), Math.round(h * k), `<g transform="scale(${k})"><rect width="${w}" height="${h}" fill="${cl(Q[0])}"/><path d="M34,10C52,6 100,8 118,16C112,34 96,44 82,42C72,54 46,52 36,38C30,28 30,16 34,10Z" fill="${cl(Q[1])}"/><path d="M50,10C66,8 88,10 96,16C90,28 74,32 62,28C52,26 48,16 50,10Z" fill="${cl(Q[2])}"/><path d="M22,12C16,34 26,58 52,62C80,65 98,54 106,42" fill="none" stroke="${cl(Q[3])}" stroke-width="3.4" stroke-linecap="round"/><path d="M44,40C58,46 72,42 80,30" fill="none" stroke="${cl(Q[4])}" stroke-width="2.6" stroke-linecap="round"/></g>`);
  mats[fm].png = await sharp(pic).composite([{ input: art, left: 0, top: 0 }]).png().toBuffer();
  for (const m of mats) if (/Brow/.test(m.name || '') && BROW[id]) { const { data: d, info: q } = await sharp(c.pic(m)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), t = hex(BROW[id]); for (let i = 0; i < d.length; i += 4) for (let a = 0; a < 3; a++) d[i + a] = t[a]; m.png = await sharp(d, { raw: { width: q.width, height: q.height, channels: 4 } }).png().toBuffer(); m.col = [1, 1, 1, m.col[3]]; }
  const z = new Kit(c), hd = () => [['J_Bip_C_Head', 1]];
  for (const { s, o, z1 } of S) { const sc = id === 'coco' ? 0.90 : id === 'sora' || id === 'ren' ? 1.08 : 1, hy = set?.hy ?? 0.0262 * sc, wd = set?.wd ?? (id === 'sora' || id === 'ren' ? 0.0300 : 0.0280) * sc, ph = 0.44 /* 頭の横から開く角度 */, B = nor([s * sin(ph), 0.10, -cos(ph)]), Up = nor(sub([0, 1, -0.20], mul(B, dot([0, 1, -0.20], B)))), N = nor(mul(cross(B, Up), s)), C = set ? [s * set.C[0], set.C[1], set.C[2]] : [s * (abs(o[0]) + 0.003), o[1] + 0.002, z1 - 0.010];
    const em = (f) => Math.sqrt(max(0, 1 - f * f)) * (0.86 + 0.24 * f - 0.10 * f * f); // 上が広く、耳たぶが細い
    z.grid(16, 14, (u, v) => { const f = cos(v * PI) * 0.998, back = u > 0.56, t = back ? 1 - (u - 0.56) / 0.44 : u / 0.56, e = em(f) * t, rim = ss(0.62, 0.90, t) * (1 - 0.55 * ss(0.94, 1, t)), hol = Math.exp(-(((t - 0.42) / 0.24) ** 2)) * ss(0.95, 0.5, abs(f)); return add(C, add(add(mul(B, e * wd - 0.004 * (1 - t)), mul(Up, f * hy)), mul(N, back ? -0.0052 * Math.sqrt(max(0, 1 - t ** 4)) * ss(1, 0.8, abs(f)) : 0.0030 * rim - 0.0034 * hol))); }, { m: fm, uv: (u, v) => { const t = u > 0.56 ? 0.96 : u / 0.56, f = cos(v * PI); return [(8 + 138 * (1 - f) / 2) / 1024, (9 + 68 * t * em(f)) / 1024]; }, w: hd, out: (p, u) => mul(N, u > 0.56 ? -1 : 1) }); }
  return z.n;
}
/** 顔の絵を平らにする: ひたいとほおの外側の茶色いぼかし、鼻の横の影、唇の下の白いつや、耳の中のにじんだ色をならし、線だけを残す */
function calm(D, w, h, sk) {
  const s = w / 1024, L = (r, g, b) => r * 0.3 + g * 0.55 + b * 0.15, ls = L(...sk), at = (x, y) => (Math.round(y * s) * w + Math.round(x * s)) * 4;
  // 口: もとの太い橙色の線と、下くちびるのつやを消し、上下の肌の色でうめてから、両端の細い 1 本の線を引く
  let hw = 0, yc = 0, yw = 0; for (let x = 512; x < 612; x++) { let lo = 9; for (let y = 764; y < 786; y++) { const q = at(x, y), r = D[q + 2] / D[q] / (sk[2] / sk[0]); lo = min(lo, r); if (r < 0.86) { yc += y * (1 - r); yw += 1 - r; } } if (lo < 0.86) hw = x - 512; } yc = yw ? yc / yw : 775; const MR = [];
  for (let i = 0; i < w; i++) { const x = i / s, a = at(x, 746), b = at(x, 834); MR.push([0, 1, 2].map((q) => [D[a + q], D[b + q]])); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / s, y = j / s, m = min(x, 1024 - x), dx = abs(x - 512), q = (j * w + i) * 4, c = [D[q], D[q + 1], D[q + 2]], l = L(...c) / ls; const to = (t, k) => { if (k > 0) for (let a = 0; a < 3; a++) c[a] = mix(c[a], t[a], k); };
    if ((y < 160 && m < 246 && m * 0.62 + y < 182) || (y > 896 && m < 216)) { const v = 1 - ss(1.0, 0.68, l) * 0.8; to([sk[0] * mix(0.93, 1, v), sk[1] * mix(0.76, 1, v), sk[2] * mix(0.70, 1, v)], 0.9); } // 耳: 肌の色と、その影の色だけ
    else {
      const ck = ss(110, 60, Math.hypot(dx - 200, (y - 690) * 1.1)) * ss(0.01, 0.05, c[0] / c[1] - sk[0] / sk[1] + 0.02); to(sk, 0.62 * (1 - 0.8 * ck) * ss(860, 800, y) * ss(0.80, 0.88, l) * ss(1.02, 0.94, c[2] / c[0]) /* シエルのほおの青い模様は残す */); // ほおの赤みは残す
      if (y > 600 && y < 735) to(sk, 0.9 * ss(0.74, 0.84, l) * ss(95, 40, dx) * ss(600, 650, y) * ss(735, 700, y));
      if (hw && y > 746 && y < 834 && dx < hw + 42) { const v = (y - 746) / 88; to(MR[i].map(([p, r]) => mix(p, r, v)), ss(hw + 40, hw + 18, dx) * ss(746, 754, y) * ss(834, 822, y)); const t = dx / (hw * 0.96); if (t < 1.05) { const th = (0.9 + 1.7 * (1 - t ** 3)) * (hw < 62 ? 1.65 : 1.05); to([sk[0] * 0.52, sk[1] * 0.28, sk[2] * 0.30], 0.92 * ss(th + 1.1, max(0, th - 0.7), abs(y - yc)) * ss(1.05, 0.90, t)); } }
    }
    for (let a = 0; a < 3; a++) D[q + a] = Math.round(c[a]);
  }
  // 仕上げ: 鼻と口のまわりに残る四角い塗りあとを、大きくぼかした肌の色へなじませる。鼻・口・ほおの模様はそのまま残す
  const X0 = 344, X1 = 680, Y0 = 580, Y1 = 852, G = 8, gw = (X1 - X0) / G, gh = (Y1 - Y0) / G, mark = (o) => { const l = L(D[o], D[o + 1], D[o + 2]) / ls; return max(ss(0.95, 0.86, l), ss(0.02, 0.09, D[o + 2] / D[o] - sk[2] / sk[0]), ss(0.02, 0.09, sk[2] / sk[0] - D[o + 2] / D[o])); };
  let g = []; for (let b = 0; b < gh; b++) for (let a = 0; a < gw; a++) { const t = [0, 0, 0, 1e-6]; for (let y = 0; y < G; y += 2) for (let x = 0; x < G; x += 2) { const o = at(X0 + a * G + x, Y0 + b * G + y), k = (1 - mark(o)) ** 2; for (let e = 0; e < 3; e++) t[e] += D[o + e] * k; t[3] += k; } g.push(t); }
  for (let n = 0; n < 9; n++) g = g.map((_, i) => { const a = i % gw, b = (i - a) / gw, t = [0, 0, 0, 0]; for (const [u, v, k] of [[0, 0, 2], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]]) { const o = g[max(0, min(gh - 1, b + v)) * gw + max(0, min(gw - 1, a + u))]; for (let e = 0; e < 4; e++) t[e] += o[e] * k; } return t.map((e) => e / 6); });
  for (let j = Math.round(Y0 * s); j < Y1 * s; j++) for (let i = Math.round(X0 * s); i < X1 * s; i++) { const x = i / s, y = j / s, k = ss(X0, X0 + 46, x) * ss(X1, X1 - 46, x) * ss(Y0, Y0 + 40, y) * ss(Y1, Y1 - 40, y), o = (j * w + i) * 4, m = mark(o); if (k <= 0) continue; const fa = max(0, min(gw - 1.001, (x - X0) / G - 0.5)), fb = max(0, min(gh - 1.001, (y - Y0) / G - 0.5)), a = floor(fa), b = floor(fb), u = fa - a, v = fb - b, p = [0, 1, 2, 3].map((e) => mix(mix(g[b * gw + a][e], g[b * gw + a + 1][e], u), mix(g[(b + 1) * gw + a][e], g[(b + 1) * gw + a + 1][e], u), v)); for (let e = 0; e < 3; e++) D[o + e] = Math.round(mix(D[o + e], p[e] / p[3], k * (1 - m))); }
}
/** 閉じた目を、細い 1 本の線にする: 上まつ毛の帯を閉じた線へ寄せて薄くし、瞳は線の高さへたたむ。まぶたの上に残る赤い塗りは、まわりの肌の色へ戻す */
export async function lids(c, { k = 0.36, kj = 0.55 } = {}) {
  const { verts, mats, morphs, sharp } = c, P = verts.pos, U = verts.uv, n = P.length / 3, kd = (i) => mats[verts.mat[i]].kind, nm = (i) => mats[verts.mat[i]].name || ''; let ex = 0, y0 = 9, y1 = -9, q = 0; for (let i = 0; i < n; i++) if (kd(i) === 'iris') { ex += abs(P[i * 3]); y0 = min(y0, P[i * 3 + 1]); y1 = max(y1, P[i * 3 + 1]); q++; } if (!q) return; ex /= q; const ym = (y0 + y1) / 2;
  // 上の帯: 目の線の面のうち、つながったかたまりで、瞳のまん中より上まであるもの
  const up = new Int32Array(n).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(); for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) if (/Eyeline|Eyelash/.test(nm(tris[t]))) for (let e = 0; e < 3; e++) { const i = tris[t + e], key = [0, 1, 2].map((a) => Math.round(P[i * 3 + a] * 2e4)).join(); if (at.has(key)) up[find(i)] = find(at.get(key)); else at.set(key, i); up[find(tris[t])] = find(i); }
  const G = new Map(); for (let i = 0; i < n; i++) if (/Eyeline|Eyelash/.test(nm(i))) { const r = find(i); if (!G.has(r)) G.set(r, []); G.get(r).push(i); }
  for (const [m, K] of [['blink', k], ['joy', kj]]) { const M = new Map((morphs[m] || []).map((x) => [x[0], x])); if (!M.size) continue; const Y = (i) => P[i * 3 + 1] + (M.get(i)?.[2] || 0), X = (i) => abs(P[i * 3] + (M.get(i)?.[1] || 0)); let s = 0, w = 0;
    for (const sd of [1, -1]) { const A = [...G.values()].filter((I) => max(...I.map((i) => P[i * 3 + 1])) > ym + 0.004).flat().filter((i) => P[i * 3] * sd > 0); if (!A.length) continue; const lo = (x, r = 0.0035) => { let b = 9; for (const i of A) if (abs(X(i) - x) < r) b = min(b, Y(i)); return b > 8 ? lo(x, r * 2) : b; }; const B = A.map((i) => { let b = 0; for (const d of [-0.004, 0, 0.004]) b += lo(X(i) + d) / 3; return b; }); A.forEach((i, j) => { const d = (Y(i) - B[j]) * (K - 1); const o = M.get(i); if (o) o[2] += d; else morphs[m].push([i, 0, d, 0]); if (abs(X(i) - ex) < 0.007) { s += B[j]; w++; } }); }
    if (!w) continue; s /= w; const is = (i) => kd(i) === 'iris' || kd(i) === 'eyehl'; morphs[m] = morphs[m].filter(([i]) => !is(i)); for (let i = 0; i < n; i++) if (is(i)) morphs[m].push([i, 0, (s + 0.002 - P[i * 3 + 1]) * 0.96, -0.004]); }
  brows(c);
  // まぶたの赤い塗り
  const fm = mats.findIndex((m) => m.kind === 'face'), src = c.pic(mats[fm]), { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height, mk = new Float32Array(w * h);
  const f = (i) => { const x = abs(P[i * 3]) - ex, y = P[i * 3 + 1] - y1; return ss(-0.036, -0.028, x) * ss(0.044, 0.034, x) * ss(-0.012, -0.004, y) * ss(0.034, 0.026, y); };
  for (const l of verts.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) { const V = [tris[t], tris[t + 1], tris[t + 2]]; if (verts.mat[V[0]] !== fm || P[V[0] * 3 + 2] < 0) continue; const F = V.map(f); if (max(...F) < 0.01) continue; const [A, B, C] = V.map((i) => [U[i * 2] * w, U[i * 2 + 1] * h]), D = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (abs(D) < 1e-6) continue; for (let y = max(0, Math.floor(min(A[1], B[1], C[1]))); y <= min(h - 1, Math.ceil(max(A[1], B[1], C[1]))); y++) for (let x = max(0, Math.floor(min(A[0], B[0], C[0]))); x <= min(w - 1, Math.ceil(max(A[0], B[0], C[0]))); x++) { const b = ((x + 0.5 - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y + 0.5 - A[1])) / D, g = ((B[0] - A[0]) * (y + 0.5 - A[1]) - (x + 0.5 - A[0]) * (B[1] - A[1])) / D; if (b < -0.02 || g < -0.02 || b + g > 1.02) continue; mk[y * w + x] = max(mk[y * w + x], F[0] * (1 - b - g) + F[1] * b + F[2] * g); } }
  const L = []; for (let i = 0; i < w * h; i++) if (mk[i] > 0.5) L.push(i); if (!L.length) return; const lum = (i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.55 + data[i * 4 + 2] * 0.15; L.sort((a, b) => lum(b) - lum(a)); const T = L.slice(Math.floor(L.length * 0.15), Math.floor(L.length * 0.45)), sk = [0, 1, 2].map((a) => T.reduce((s, i) => s + data[i * 4 + a], 0) / T.length);
  for (let i = 0; i < w * h; i++) if (mk[i] > 0) for (let a = 0; a < 3; a++) data[i * 4 + a] = Math.round(mix(data[i * 4 + a], sk[a], mk[i] * 0.92)); calm(data, w, h, sk); mats[fm].png = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

export const NINE = {
  /** シエル: 肩の出る服。わきのくぼみが、濃い桃色の切れ目に見えないよう、向きを前にそろえて線を消す */
  ciel: async (c) => { const v = c.verts, Q = v.pos; v.ol ||= new Map(); for (let i = 0; i < Q.length / 3; i++) { if (c.mats[v.mat[i]].kind !== 'body') continue; const x = abs(Q[i * 3]), y = Q[i * 3 + 1], q = ss(0.066, 0.082, x) * ss(0.180, 0.150, x) * ss(1.200, 1.235, y) * ss(1.335, 1.312, y) * ss(-0.045, -0.010, Q[i * 3 + 2]); if (q <= 0) continue; const m = [0, 0.15, 0.99].map((t, a) => mix(v.nor[i * 3 + a], t, 0.9 * q)), l = Math.hypot(...m) || 1; for (let a = 0; a < 3; a++) v.nor[i * 3 + a] = m[a] / l; v.ol.set(i, (v.ol.get(i) ?? 1) * (1 - q)); } return c.vbase; },
  mio: async (c) => { fringe(c, { eye: 0.014 }); return c.vbase; },
  coco: async (c) => { fringe(c, { k: 0.5 }); return c.vbase; },
  akane: async (c) => { fringe(c); return c.vbase; },
  /** ルミエル: 板のようだった緑のリボンを、蝶結びと 2 本の垂れに */
  lumiel: async (c) => {
    fringe(c, { k: 0.55 }); const z = new Kit(c), old = c.mats.findIndex((m) => /HAIR_03/.test(m.name)); z.drop((a) => c.verts.mat[a] === old);
    const art = await c.sharp(svg(512, 256, `<rect width="512" height="256" fill="#5dc4a8"/><rect width="512" height="256" fill="url(#g)"/><path d="M0,20H512M0,236H512" stroke="#e9fff6" stroke-width="9"/><path d="M0,34H512M0,222H512" stroke="#2f8f7c" stroke-width="3.5" opacity=".7"/>` + [70, 128, 186].map((y, i) => `<path d="M0,${y}Q120,${y + (i - 1) * 16} 260,${y}" stroke="#2f8f7c" stroke-width="7" opacity=".45" fill="none" stroke-linecap="round"/>`).join(''), '<linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#1f7a6c" stop-opacity=".75"/><stop offset=".35" stop-color="#1f7a6c" stop-opacity="0"/><stop offset=".8" stop-color="#c8fff0" stop-opacity=".28"/><stop offset="1" stop-color="#2f8f7c" stop-opacity=".25"/></linearGradient>')).png().toBuffer();
    const m = z.mat('N00_AccessoryRibbon', 'acc', art, 1), C = [0.094, 1.702, 0.056], N = nor([0.66, 0.22, 0.72]), U = nor(sub([0, 1, 0], mul(N, N[1]))), X = cross(U, N), hd = () => [['J_Bip_C_Head', 1]];
    bow(z, m, C, X, U, N, [[28, 0.062, 0.044, 0.013], [152, 0.062, 0.044, 0.013], [2, 0.050, 0.036, 0.009, -0.004], [178, 0.050, 0.036, 0.009, -0.004]], [], hd);
    z.grid(10, 5, (u, v) => { const a = u * TAU, b = v * PI - PI / 2, r = 0.0125; return add(add(C, mul(N, 0.013)), add(add(mul(X, cos(a) * cos(b) * r), mul(U, sin(b) * r * 1.15)), mul(N, sin(a) * cos(b) * r * 0.7))); }, { m, wrap: true, uv: (u, v) => [0.55 + 0.2 * abs(u * 2 - 1), mix(0.2, 0.8, v)], w: hd, out: (p) => sub(p, add(C, mul(N, 0.013))) });
    const P0 = add(C, mul(N, 0.004)), ch = z.chain('lribbon', 'J_Bip_C_Head', [P0, add(P0, [0.026, -0.075, 0.012]), add(P0, [0.040, -0.155, 0.010])]); void ch; z.spring('Hair ribbon', ['lribbon_0'], { st: 0.9, d: 0.4, r: 0.012 });
    const wT = (p) => { const t = clamp((P0[1] - p[1]) / 0.16) * 2; return t < 1 ? [['lribbon_0', 1 - t], ['lribbon_1', t]] : [['lribbon_1', 2 - t], ['lribbon_2', t - 1]]; };
    bow(z, m, P0, X, U, N, [], [[-58, 0.190, 0.034, 0.16, 0.10], [-84, 0.160, 0.032, 0.16, -0.10]], hd, wT);
    return z.n;
  },
  /** ノクス: 写真のようなまだらと黒い汚れの絵を、面のはっきりした塗りに描き直す (形の区切りと、すけ具合はもとの絵のまま) */
  nox: async (c) => {
    fringe(c); const { mats, sharp, g, img } = c;
    for (const m of mats) { if (!/_Tops_|_Body_/.test(m.name)) continue; const { data: d, info } = await sharp(img(g.textures[m.tex].source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, n = W * H, o = Buffer.alloc(n * 4), s = W / 1024;
      if (/_Body_/.test(m.name)) { // 長い靴下: 平らな濃い紫に
        const Lm = new Float32Array(n), M = new Float32Array(n); for (let i = 0; i < n; i++) { Lm[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.55 + d[i * 4 + 2] * 0.15) / 255; M[i] = Lm[i] < 0.42 ? 1 : 0; } const m1 = await blur(sharp, M, W, H, 1.2 * s), TG = ['#17131f', '#2a2234', '#413650'].map(hex);
        for (let i = 0; i < n; i++) { const k = i * 4, f = ss(0.38, 0.62, m1[i]), x = (i % W) / W, t = tone(TG, 0.46 + 0.10 * sin(x * 50)); for (let q = 0; q < 3; q++) o[k + q] = mix(d[k + q], t[q], f); o[k + 3] = d[k + 3]; }
      } else { const p = await sharp(Buffer.from(noxDress())).resize(W, H).ensureAlpha().raw().toBuffer(); for (let i = 0; i < n * 4; i++) o[i] = i % 4 === 3 ? d[i] : p[i]; }
      m.png = await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(); if (process.env.NOXDBG) await sharp(m.png).resize(1024).toFile(process.env.NOXDBG + (/_Body_/.test(m.name) ? 'b' : 't') + '.png'); }
    return c.vbase;
  },
};

/** ノクスの服の絵 (1024 四方): 左右の袖・胴・スカート */
function noxDress() {
  const C = { d: '#2a1c40', b: '#463063', m: '#5f4586', l: '#8a6cb4', s: '#ded3f0', sd: '#9d88c0', y: '#211633' }, f1 = (x) => x.toFixed(1); let b = '';
  const fold = (x, y, l, w, a, o = 0.75, c2 = C.d) => { const X = (u, v) => `${f1(x + u * cos(a) - v * sin(a))},${f1(y + u * sin(a) + v * cos(a))}`; return `<path d="M${X(0, 0)}Q${X(l * 0.35, -w)} ${X(l, w * 0.2)}Q${X(l * 0.45, w * 0.55)} ${X(0, 0)}Z" fill="${c2}" opacity="${o}"/>`; };
  const leaf = (x, y, r, a, c2) => { const X = (u, v) => `${f1(x + r * (u * cos(a) - v * sin(a)))},${f1(y + r * (u * sin(a) + v * cos(a)))}`; return `<path d="M${X(0, 0)}C${X(0.25, -0.34)} ${X(0.72, -0.30)} ${X(1, 0)}C${X(0.72, 0.16)} ${X(0.25, 0.22)} ${X(0, 0)}Z" fill="${c2}"/>`; };
  // 袖
  for (const X of [0, 756]) { b += `<rect x="${X}" y="60" width="268" height="475" fill="url(#sl)"/>`; const q = (x) => (X ? 1024 - x : x), F = (x, y, l, w, a, ...r) => (X ? fold(q(x), y, l, w, PI - a, ...r) : fold(x, y, l, w, a, ...r));
    b += F(38, 175, 96, 15, 0.42) + F(232, 178, 92, -15, PI - 0.42) + F(62, 205, 80, 12, 0.72, 0.5) + F(208, 208, 74, -12, PI - 0.72, 0.5) + F(30, 452, 150, 13, -1.18) + F(92, 456, 176, 12, -1.42) + F(150, 456, 132, 12, -1.60) + F(204, 455, 168, -12, -1.76) + F(244, 450, 110, -10, -1.95) + F(120, 452, 110, 10, -1.3, 0.28, C.l) + F(178, 452, 130, 9, -1.62, 0.28, C.l) + F(110, 150, 90, 12, 1.2, 0.25, C.l);
    b += `<rect x="${X}" y="462" width="268" height="66" fill="${C.b}"/><path d="M${X},466H${X + 268}M${X},516H${X + 268}" stroke="${C.s}" stroke-width="4"/>`; for (let i = 0; i < 12; i++) b += `<circle cx="${X + 13 + i * 22}" cy="491" r="3.2" fill="${C.sd}"/>`; }
  // 帯とリボン
  b += `<rect x="330" y="196" width="380" height="52" fill="${C.l}"/><path d="M330,206H710M330,222H710M330,238H710" stroke="${C.s}" stroke-width="2.5"/>`;
  // 胴: 上は細かい点のある薄布、下はつやのある布
  b += `<rect x="264" y="250" width="498" height="282" fill="${C.y}"/><rect x="264" y="250" width="498" height="282" fill="url(#dot)"/>`;
  const sw = 'M264,440L330,440Q346,452 370,455Q424,450 440,380L452,373L513,419L575,373L588,380Q604,450 660,455Q690,450 700,440L762,440';
  b += `<path d="${sw}L762,532L264,532Z" fill="url(#bd)"/>` + [[-1, 0], [1, 0]].map(([k]) => fold(513 + k * 62, 520, 96, k * 11, -PI / 2 + k * 0.25, 0.55) + fold(513 + k * 24, 522, 74, k * 8, -PI / 2 + k * 0.10, 0.45)).join('');
  for (const x of [300, 340, 400, 626, 686, 728]) b += fold(x, 526, 66, 7, -PI / 2, 0.45);
  b += `<path d="${sw}" fill="none" stroke="${C.sd}" stroke-width="10" stroke-linejoin="round"/><path d="${sw}" fill="none" stroke="${C.s}" stroke-width="4.5" stroke-linejoin="round"/>` + [['440,384', '447,280'], ['587,384', '580,280'], ['332,442', '344,284'], ['699,442', '686,284']].map(([p, q]) => `<path d="M${p}L${q}" stroke="${C.b}" stroke-width="13"/><path d="M${p}L${q}" stroke="${C.sd}" stroke-width="3.5"/>`).join('');
  b += `<rect x="264" y="258" width="498" height="22" fill="${C.b}"/><path d="M264,277H762" stroke="${C.s}" stroke-width="3.5"/><path d="M264,517H762" stroke="${C.s}" stroke-width="4"/>`;
  // 胸と背中の刺しゅう: 左右対称のつる草と、中央の星
  const emb = (X, Y, r) => { let e = ''; for (const k of [1, -1]) { const P = (u, v) => `${f1(X + k * u * r)},${f1(Y + v * r)}`; e += `<path d="M${P(0, 1.05)}C${P(0.55, 0.72)} ${P(0.98, 0.25)} ${P(0.86, -0.20)}C${P(0.76, -0.52)} ${P(0.36, -0.42)} ${P(0.44, -0.14)}M${P(0.30, 0.78)}C${P(0.62, 0.72)} ${P(0.80, 0.80)} ${P(0.92, 0.62)}M${P(0, -0.62)}C${P(0.24, -0.98)} ${P(0.62, -0.96)} ${P(0.66, -0.68)}" fill="none" stroke="${C.s}" stroke-width="${f1(r * 0.085)}" stroke-linecap="round"/>`; const L = (u, v, q, a) => leaf(X + k * u * r, Y + v * r, q * r, k > 0 ? a : PI - a, C.s); e += L(0.74, 0.40, 0.42, 0.5) + L(0.86, 0.02, 0.36, -0.4) + L(0.50, 0.66, 0.34, -1.6) + L(0.66, 0.36, 0.30, -2.4) + L(0.40, -0.86, 0.32, -1.1); } return e + `<path d="M${X},${f1(Y - r * 0.52)}L${f1(X + r * 0.10)},${f1(Y - r * 0.10)}L${f1(X + r * 0.36)},${Y}L${f1(X + r * 0.10)},${f1(Y + r * 0.10)}L${X},${f1(Y + r * 0.62)}L${f1(X - r * 0.10)},${f1(Y + r * 0.10)}L${f1(X - r * 0.36)},${Y}L${f1(X - r * 0.10)},${f1(Y - r * 0.10)}Z" fill="${C.s}"/>`; };
  b += emb(513, 338, 44) + emb(268, 358, 40) + emb(757, 358, 40);
  // スカート
  b += `<rect x="0" y="532" width="1024" height="492" fill="url(#sk)"/>`; for (let i = 0; i < 21; i++) { const x = 24 + i * 49 + sin(i * 7.3) * 10, l = 190 + 150 * abs(sin(i * 2.7)); b += fold(x, 540, l, 15 + 6 * sin(i * 4.1), PI / 2 + sin(i * 3.1) * 0.05, 0.62) + fold(x + 22, 556, l * 0.8, 6, PI / 2, 0.30, C.l); }
  for (let i = 0; i < 46; i++) { const h = (k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5; return v - Math.floor(v); }, x = h(1) * 1024, y = 600 + h(2) * 190, r = 1.6 + h(3) * 3; b += `<path d="M${f1(x)},${f1(y - r * 1.6)}L${f1(x + r * 0.5)},${f1(y)}L${f1(x)},${f1(y + r * 1.6)}L${f1(x - r * 0.5)},${f1(y)}Z" fill="${C.s}" opacity=".8"/>`; }
  const plant = (X, k, z) => { let e = ''; const Y = 938, P = (t) => [X + k * z * (22 + 96 * t + 40 * sin(t * 2.6)), Y - z * (14 + 226 * t ** 0.9)], N = 24; let p = ''; for (let i = 0; i <= N; i++) { const [x, y] = P(i / N); p += (i ? 'L' : 'M') + f1(x) + ',' + f1(y); } const cl = `url(#lf)`; e += `<path d="${p}" fill="none" stroke="${cl}" stroke-width="${f1(4.6 * z)}" stroke-linecap="round"/>`;
    for (let i = 1; i < 8; i++) { const t = i / 9.5, [x, y] = P(t), q = (54 - 26 * t) * z, a0 = -PI / 2 + k * 0.36; e += leaf(x, y, q, a0 + 0.85, cl) + leaf(x, y, q * 0.94, a0 - 0.85, cl); } const [tx, ty] = P(1); e += `<path d="M${f1(tx)},${f1(ty)}q${f1(k * 20 * z)},${f1(-24 * z)} ${f1(k * 34 * z)},${f1(-2 * z)}q${f1(k * 4 * z)},${f1(16 * z)} ${f1(-k * 9 * z)},${f1(12 * z)}" fill="none" stroke="${cl}" stroke-width="${f1(3.6 * z)}" stroke-linecap="round"/>`;
    for (let i = 0; i < 6; i++) { const t = 0.80 + i * 0.034, [x, y] = P(min(1, t)), r = (9.5 - i * 1.0) * z, u = x + (i % 2 ? 1 : -1) * r * 1.35, w = y - i * 3 * z; e += `<circle cx="${f1(u)}" cy="${f1(w)}" r="${f1(r)}" fill="${C.s}"/><circle cx="${f1(u - r * 0.25)}" cy="${f1(w - r * 0.25)}" r="${f1(r * 0.34)}" fill="${C.m}"/>`; } return e; };
  for (let i = 0; i < 8; i++) { const x = 64 + i * 128; b += plant(x, i % 2 ? -1 : 1, i % 2 ? 0.72 : 1) + leaf(x, 940, 52, -PI / 2 + 0.75, 'url(#lf)') + leaf(x, 940, 52, -PI / 2 - 0.75, 'url(#lf)') + leaf(x, 940, 40, -PI / 2, 'url(#lf)'); }
  b += `<rect x="0" y="938" width="1024" height="86" fill="${C.b}"/><path d="M0,940H1024" stroke="${C.s}" stroke-width="6"/><path d="M0,958H1024" stroke="${C.sd}" stroke-width="3"/><rect x="0" y="532" width="1024" height="16" fill="${C.d}"/>`;
  const gr = (id, y0, y1, ...st) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">` + st.map(([o, c2, a = 1]) => `<stop offset="${o}" stop-color="${c2}" stop-opacity="${a}"/>`).join('') + '</linearGradient>';
  return svg(2048, 2048, b, gr('sl', 90, 460, [0, C.l], [0.25, C.m], [1, C.b]) + gr('bd', 380, 530, [0, C.m], [1, C.b]) + gr('sk', 540, 950, [0, C.d], [0.45, C.b], [1, C.m]) + gr('lf', 690, 940, [0, C.sd], [1, C.s]) + `<pattern id="dot" width="11" height="11" patternUnits="userSpaceOnUse"><circle cx="5.5" cy="5.5" r="1.5" fill="${C.m}"/></pattern>`).toString().replace('viewBox="0 0 2048 2048"', 'viewBox="0 0 1024 1024"');
}
