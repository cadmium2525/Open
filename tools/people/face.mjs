// 顔の輪郭を、設定画に合わせて彫り直す (素体の頬〜あごは、まっすぐな V 字に近いため)
import { ss, mix, tab, cross, nor, sub, mul, abs, min, max } from './kit.mjs';
/** 以下の長さは「目〜あごの長さ」を 1 とする。nose { up }: 鼻先を上げる / eye { w, h, z0, tilt, iris }: 目頭を動かさずに横へ、上下へ広げる割合・下まぶただけの割合・目じりを上げる量・虹彩の大きさ / mouth { w, up }: 口の横幅の割合・上げる量 / chin: 横から見たあご先を前へ
 *  d: 正面から見た横の位置 (単位 = 目〜あごの長さ) ごとに、えらの線を下げる量 / k: 頬骨から上の横幅をせばめる割合 / tip: あご先の丸み */
export function jaw(c, { d, k = 0, tip = 0, nose = {}, eye = {}, mouth = {}, chin = 0 }) {
  const v = c.verts, P = v.pos, kd = (i) => c.mats[v.mat[i]].kind, n = P.length / 3, N = c.g.nodes, par = new Map(); N.forEach((x, i) => (x.children || []).forEach((q) => par.set(q, i)));
  const hi = N.findIndex((x) => x.name === 'J_Bip_C_Head'), HD = N.map((_, i) => { while (i != null) { if (i === hi) return true; i = par.get(i); } return false; }), W = []; for (let i = 0; i < n; i++) { let w = 0, s = 0; for (let q = 0; q < 4; q++) { s += v.wgt[i * 4 + q]; if (HD[v.jnt[i * 4 + q]]) w += v.wgt[i * 4 + q]; } W.push(w / (s || 1)); }
  const T = []; for (const l of v.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) if (kd(tris[t]) === 'face') T.push([tris[t], tris[t + 1], tris[t + 2]]);
  let e0 = 9, e1 = -9, ch = 9, zc = -9; for (let i = 0; i < n; i++) if (kd(i) === 'iris') { e0 = min(e0, P[i * 3 + 1]); e1 = max(e1, P[i * 3 + 1]); } for (const t of T) for (const i of t) if (P[i * 3 + 2] > 0.05 && abs(P[i * 3]) < 0.012 && P[i * 3 + 1] < ch) { ch = P[i * 3 + 1]; zc = P[i * 3 + 2]; }
  // 目・口・鼻の位置
  const ey = (e0 + e1) / 2, box = (g) => { const l = [9, 9, 9], u = [-9, -9, -9]; for (let i = 0; i < n; i++) if (P[i * 3] > 0 && g(i)) for (let a = 0; a < 3; a++) { l[a] = min(l[a], P[i * 3 + a]); u[a] = max(u[a], P[i * 3 + a]); } return [l, u]; }, [wl, wu] = box((i) => kd(i) === 'eyewhite'), [il, iu] = box((i) => kd(i) === 'iris'), ew = (wu[0] - wl[0]) * 0.40, eh = (wu[1] - wl[1]) * 0.42, ex = (wl[0] + wu[0]) / 2, ic = [(il[0] + iu[0]) / 2, (il[1] + iu[1]) / 2];
  if (eye.iris) for (let i = 0; i < n; i++) if (/iris|eyehl/.test(kd(i))) { const s = P[i * 3] > 0 ? 1 : -1; P[i * 3] = s * (ic[0] + (abs(P[i * 3]) - ic[0]) * eye.iris); P[i * 3 + 1] = ic[1] + (P[i * 3 + 1] - ic[1]) * eye.iris; }
  const E = ey - ch, NX = 60, LOW = Array.from({ length: NX + 1 }, (_, j) => { const x = (j / NX) * E; let m = 9; for (const t of T) for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3], xa = P[a * 3], xb = P[b * 3]; if ((xa - x) * (xb - x) > 0 || xa === xb) continue; m = min(m, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * (x - xa) / (xb - xa)); } return m > 5 ? null : (m - ch) / E; }); for (let j = 1; j <= NX; j++) LOW[j] ??= LOW[j - 1];
  const low = (x) => { const j = min(NX - 1e-6, x * NX), i = Math.floor(j); return mix(LOW[i], LOW[i + 1], j - i); }, D = tab(d);
  let ny = 0, nz = -9; for (const t of T) for (const i of t) if (abs(P[i * 3]) < 0.006 && P[i * 3 + 1] > ch + E * 0.45 && P[i * 3 + 1] < ey - E * 0.15 && P[i * 3 + 2] > nz) { nz = P[i * 3 + 2]; ny = P[i * 3 + 1]; }
  const my = ch + E * 0.35, hy = (a, b) => Math.sqrt(a * a + b * b);
  /** 目鼻口の動き [横, 縦, 前後]。kind: 顔の皮だけは、輪郭の手前で止める */
  const feat = (p, skin) => { const s = p[0] < 0 ? -1 : 1, x = abs(p[0]), y = p[1], fr = ss(0.02, 0.045, p[2]); let dx = 0, dy = 0, dz = 0; if (!fr) return [0, 0, 0];
    { const u = (x - ex) / ew, q = (y - ey) / eh, w = (1 - ss(1.05, 2.1, hy(u, q * 0.8))) * (skin ? 1 - ss(0.70, 0.88, x / E) : 1), m = (eye.w || 0) * (x - (ex - ew)) * w; dx += m; dz -= 0.43 * m * ss(-0.6, 0.6, u); dy += ((eye.h || 0) + (q < 0 ? (eye.lo || 0) * ss(0, -0.8, q) : 0)) * (y - ey) * w + (eye.tilt || 0) * E * u * w; if (!skin && eye.out && u > 0.9) { const o = eye.out * (u - 0.9) * ew * ss(2.0, 1.4, q); dx += o; dy += o * 0.45; } }
    { const w = (1 - ss(0.05, 0.20, x / E)) * Math.exp(-(((y - ny) / (0.115 * E)) ** 2)); dy += (nose.up || 0) * E * w; dz += (nose.z || 0) * E * w * (1 - ss(0, 0.08, x / E)); }
    { const w = 1 - ss(0.9, 2.1, hy(x / (0.21 * E), (y - my) / (0.15 * E))); dx += ((mouth.w ?? 1) - 1) * x * w; dy += (mouth.up || 0) * E * w; }
    { const h = (y - ch) / E, w = 1 - ss(0.08, 0.30, x / E); dz += chin * E * w * (ss(-0.10, 0.02, h) * (1 - ss(0.07, 0.20, h)) - 0.45 * Math.exp(-(((h - 0.235) / 0.05) ** 2))); }
    return [s * dx * fr, dy * fr, dz * fr]; };
  const f = (p, skin) => { const x = abs(p[0]) / E, h = (p[1] - ch) / E, z = (zc - p[2]) / E, wy = 1 - ss(0.02, mix(0.20, 0.55, ss(0.24, 0.48, x)), h - low(min(1, x))) /* 口もとは動かさない */, bk = 1 - ss(1.0, 1.5, z); const y = p[1] - E * D(x) * wy * bk + E * tip * (1 - ss(0, 0.09, x)) * (1 - ss(-0.02, 0.10, h)); const q = feat(p, skin); return [p[0] * (1 - k * ss(0.22, 0.75, h)) + q[0], y + q[1], p[2] + q[2]]; };
  const SK = (i) => !/iris|eyehl|eyewhite|lash/.test(kd(i)), go = (p, w, i) => { const q = f(p, SK(i)); return [0, 1, 2].map((a) => mix(p[a], q[a], w)); }, at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], h = 4e-4;
  for (const m in c.morphs) c.morphs[m] = c.morphs[m].map(([i, x, y, z]) => { const p = at(i), a = go(p, W[i], i), b = go([p[0] + x, p[1] + y, p[2] + z], W[i], i); return [i, b[0] - a[0], b[1] - a[1], b[2] - a[2]]; });
  const Q = []; for (let i = 0; i < n; i++) { const p = at(i), w = W[i]; Q.push(go(p, w, i)); if (w < 0.01) continue; const J = [0, 1, 2].map((a) => { const u = [...p], q = [...p]; u[a] += h; q[a] -= h; return mul(sub(go(u, w, i), go(q, w, i)), 0.5 / h); }), o = [v.nor[i * 3], v.nor[i * 3 + 1], v.nor[i * 3 + 2]], C = [cross(J[1], J[2]), cross(J[2], J[0]), cross(J[0], J[1])], g = nor([0, 1, 2].map((a) => C[0][a] * o[0] + C[1][a] * o[1] + C[2][a] * o[2])); for (let a = 0; a < 3; a++) v.nor[i * 3 + a] = g[a]; }
  Q.forEach((q, i) => { for (let a = 0; a < 3; a++) P[i * 3 + a] = q[a]; });
}
