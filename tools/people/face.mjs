// 顔の輪郭を、設定画に合わせて彫り直す (素体の頬〜あごは、まっすぐな V 字に近いため)
import { ss, mix, tab, cross, nor, sub, mul, abs, min, max } from './kit.mjs';
/** 以下の長さは「目〜あごの長さ」を 1 とする。nose { up }: 鼻先を上げる / eye { w, h, z0, tilt, iris }: 目頭を動かさずに横へ、上下へ広げる割合・下まぶただけの割合・目じりを上げる量・虹彩の大きさ・wrap 目じりを奥へ回りこませる量 (横顔で目が細くならないように) / mouth { w, up }: 口の横幅の割合・上げる量 / chin: 横から見たあご先を前へ
 *  d: 正面から見た横の位置 (単位 = 目〜あごの長さ) ごとに、えらの線を下げる量 / k: 頬骨から上の横幅をせばめる割合 / tip: あご先の丸み */
export function jaw(c, { d, k = 0, tip = 0, nose = {}, eye = {}, mouth = {}, chin = 0, back = [1.0, 1.5] /* えらの奥で、下げるのをやめる所 */ }) {
  const v = c.verts, P = v.pos, kd = (i) => c.mats[v.mat[i]].kind, n = P.length / 3, N = c.g.nodes, par = new Map(); N.forEach((x, i) => (x.children || []).forEach((q) => par.set(q, i)));
  const hi = N.findIndex((x) => x.name === 'J_Bip_C_Head'), HD = N.map((_, i) => { while (i != null) { if (i === hi) return true; i = par.get(i); } return false; }), W = []; for (let i = 0; i < n; i++) { let w = 0, s = 0; for (let q = 0; q < 4; q++) { s += v.wgt[i * 4 + q]; if (HD[v.jnt[i * 4 + q]]) w += v.wgt[i * 4 + q]; } W.push(w / (s || 1)); }
  const T = []; for (const l of v.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) if (kd(tris[t]) === 'face') T.push([tris[t], tris[t + 1], tris[t + 2]]);
  let e0 = 9, e1 = -9, ch = 9, zc = -9; for (let i = 0; i < n; i++) if (kd(i) === 'iris') { e0 = min(e0, P[i * 3 + 1]); e1 = max(e1, P[i * 3 + 1]); } for (const t of T) for (const i of t) if (P[i * 3 + 2] > 0.05 && abs(P[i * 3]) < 0.012 && P[i * 3 + 1] < ch) { ch = P[i * 3 + 1]; zc = P[i * 3 + 2]; }
  // 目・口・鼻の位置
  const ey = (e0 + e1) / 2, box = (g) => { const l = [9, 9, 9], u = [-9, -9, -9]; for (let i = 0; i < n; i++) if (P[i * 3] > 0 && g(i)) for (let a = 0; a < 3; a++) { l[a] = min(l[a], P[i * 3 + a]); u[a] = max(u[a], P[i * 3 + a]); } return [l, u]; }, [wl, wu] = box((i) => kd(i) === 'eyewhite'), [il, iu] = box((i) => kd(i) === 'iris'), ew = (wu[0] - wl[0]) * 0.40, eh = (wu[1] - wl[1]) * 0.42, ex = (wl[0] + wu[0]) / 2, ic = [(il[0] + iu[0]) / 2, (il[1] + iu[1]) / 2];
  const IK = Array.isArray(eye.iris) ? eye.iris : [eye.iris, eye.iris]; if (eye.iris) for (let i = 0; i < n; i++) if (/iris|eyehl/.test(kd(i))) { const s = P[i * 3] > 0 ? 1 : -1; P[i * 3] = s * (ic[0] + (abs(P[i * 3]) - ic[0]) * IK[0]); P[i * 3 + 1] = ic[1] + (P[i * 3 + 1] - ic[1]) * IK[1]; }
  const E = ey - ch, NX = 60, LOW = Array.from({ length: NX + 1 }, (_, j) => { const x = (j / NX) * E; let m = 9; for (const t of T) for (let q = 0; q < 3; q++) { const a = t[q], b = t[(q + 1) % 3], xa = P[a * 3], xb = P[b * 3]; if ((xa - x) * (xb - x) > 0 || xa === xb) continue; m = min(m, P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * (x - xa) / (xb - xa)); } return m > 5 ? null : (m - ch) / E; }); for (let j = 1; j <= NX; j++) LOW[j] ??= LOW[j - 1];
  const low = (x) => { const j = min(NX - 1e-6, x * NX), i = Math.floor(j); return mix(LOW[i], LOW[i + 1], j - i); }, D = tab(d);
  let ny = 0, nz = -9; for (const t of T) for (const i of t) if (abs(P[i * 3]) < 0.006 && P[i * 3 + 1] > ch + E * 0.45 && P[i * 3 + 1] < ey - E * 0.15 && P[i * 3 + 2] > nz) { nz = P[i * 3 + 2]; ny = P[i * 3 + 1]; }
  const my = ch + E * 0.35, hy = (a, b) => Math.sqrt(a * a + b * b);
  /** 目鼻口の動き [横, 縦, 前後]。kind: 顔の皮だけは、輪郭の手前で止める */
  const feat = (p, skin) => { const s = p[0] < 0 ? -1 : 1, x = abs(p[0]), y = p[1], fr = ss(0.02, 0.045, p[2]); let dx = 0, dy = 0, dz = 0; if (!fr) return [0, 0, 0];
    { const u = (x - ex) / ew, q = (y - ey) / eh, w = (1 - ss(1.05, 2.1, hy(u, q * 0.8))) * (skin ? 1 - ss(0.70, 0.88, x / E) : 1), m = ((eye.w || 0) * (x - (ex - ew)) + (eye.dx || 0) * ew) * w; dx += m; dz -= 0.43 * m * ss(-0.6, 0.6, u); dy += ((eye.h || 0) + (q < 0 ? (eye.lo || 0) * ss(0, -0.8, q) - (eye.inn || 0) * ss(-0.25, -1.1, u) : 0)) * (y - ey) * w + (eye.tilt || 0) * E * u * w; if (!skin && eye.out && u > 0.9) { const o = eye.out * (u - 0.9) * ew * ss(2.0, 1.4, q); dx += o; dy += o * 0.45; } }
    if (eye.wrap) dz -= eye.wrap * E * ss(-0.5, 1.6, (x - ex) / ew) * (1 - ss(1.4, 3.8, abs(y - ey) / eh));
    { const w = (1 - ss(0.05, 0.20, x / E)) * Math.exp(-(((y - ny) / (0.115 * E)) ** 2)); dy += (nose.up || 0) * E * w; dz += (nose.z || 0) * E * w * (1 - ss(0, 0.08, x / E)); }
    { const w = 1 - ss(0.9, 2.1, hy(x / (0.21 * E), (y - my) / (0.15 * E))); dx += ((mouth.w ?? 1) - 1) * x * w; dy += (mouth.up || 0) * E * w; }
    { const h = (y - ch) / E, w = 1 - ss(0.08, 0.30, x / E); dz += chin * E * w * (ss(-0.10, 0.02, h) * (1 - ss(0.07, 0.20, h)) - 0.45 * Math.exp(-(((h - 0.235) / 0.05) ** 2))); }
    return [s * dx * fr, dy * fr, dz * fr]; };
  const f = (p, skin, hair) => { if (hair) return [p[0] * (1 - k * ss(0.22, 0.75, (p[1] - ch) / E)), p[1], p[2]]; /* 髪は、横幅だけ合わせる */ const x = abs(p[0]) / E, h = (p[1] - ch) / E, z = (zc - p[2]) / E, wy = 1 - ss(0.02, mix(0.20, 0.55, ss(0.24, 0.48, x)), h - low(min(1, x))) /* 口もとは動かさない */, bk = 1 - ss(back[0], back[1], z); const y = p[1] - E * D(x) * wy * bk + E * tip * (1 - ss(0, 0.09, x)) * (1 - ss(-0.02, 0.10, h)); const q = feat(p, skin); return [p[0] * (1 - k * ss(0.22, 0.75, h)) + q[0], y + q[1], p[2] + q[2]]; };
  const SK = (i) => !/iris|eyehl|eyewhite|lash/.test(kd(i)), go = (p, w, i) => { const q = f(p, SK(i), /hair/.test(kd(i))); return [0, 1, 2].map((a) => mix(p[a], q[a], w)); }, at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], h = 4e-4;
  for (const m in c.morphs) c.morphs[m] = c.morphs[m].map(([i, x, y, z]) => { const p = at(i), a = go(p, W[i], i), b = go([p[0] + x, p[1] + y, p[2] + z], W[i], i); return [i, b[0] - a[0], b[1] - a[1], b[2] - a[2]]; });
  const Q = []; for (let i = 0; i < n; i++) { const p = at(i), w = W[i]; Q.push(go(p, w, i)); if (w < 0.01) continue; const J = [0, 1, 2].map((a) => { const u = [...p], q = [...p]; u[a] += h; q[a] -= h; return mul(sub(go(u, w, i), go(q, w, i)), 0.5 / h); }), o = [v.nor[i * 3], v.nor[i * 3 + 1], v.nor[i * 3 + 2]], C = [cross(J[1], J[2]), cross(J[2], J[0]), cross(J[0], J[1])], g = nor([0, 1, 2].map((a) => C[0][a] * o[0] + C[1][a] * o[1] + C[2][a] * o[2])); for (let a = 0; a < 3; a++) v.nor[i * 3 + a] = g[a]; }
  Q.forEach((q, i) => { for (let a = 0; a < 3; a++) P[i * 3 + a] = q[a]; });
}
const lin = (k, x) => { if (x <= k[0][0]) return k[0][1]; for (let i = 0; i < k.length - 1; i++) if (x <= k[i + 1][0]) return mix(k[i][1], k[i + 1][1], (x - k[i][0]) / (k[i + 1][0] - k[i][0])); return k.at(-1)[1]; };
/** 仕上がりの寸法 (m) で、目・眉・鼻・口を動画の位置へ動かす。輪郭 (あご・ほお) は動かさない
 *  y: [[今の高さ, 移す高さ] …] (下から順) / eye { x, y 移したあとの目の中心, w, h 目のひらきの倍率, iris: [横, 縦], idx 瞳を外へ } / brow { rot 外がわを上げる量 (rad), dy } / mouth { w 横幅, flat 唇のふくらみを消す割合 } / nose { z 鼻先を引く } / side・low 目の横と口の横の、効きめが消える所 [始, 終] / kx 高さごとの横幅の倍率 / slim [x, 倍率] 目じりより外の頬をせばめる / prof 横顔の線 [[高さ, 前後] …] */
export function fit(c, { y: Y, eye = {}, brow = {}, mouth = {}, nose = {}, side = [0.040, 0.062], low = [0.006, 0.052], kx, slim, prof, front = [0.0, 0.03] }) {
  const v = c.verts, P = v.pos, n = P.length / 3, nm = (i) => c.mats[v.mat[i]].name || '', kd = (i) => c.mats[v.mat[i]].kind, map = tab(Y.map(([a, b]) => [a, b - a])), inv = (y) => { let a = y - 0.03, b = y + 0.03; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (m + map(m) < y) a = m; else b = m; } return (a + b) / 2; };
  const parts = new Set(['iris', 'eyewhite', 'lash', 'face']), F = []; for (let i = 0; i < n; i++) F.push(parts.has(kd(i)) || /Eye|Brow|Face|Mouth/.test(nm(i)) ? (/Brow/.test(nm(i)) ? 3 : kd(i) === 'iris' || /EyeHighlight/.test(nm(i)) ? 2 : /Eye|white/i.test(nm(i) + kd(i)) || kd(i) === 'lash' ? 1 : /Mouth/.test(nm(i)) ? 4 : 5) : 0);
  const iz = []; for (let i = 0; i < n; i++) if (F[i] === 2) iz.push(P[i * 3 + 2]); const z0 = iz.length ? iz.reduce((a, b) => a + b) / iz.length : 0.05, ey0 = inv(eye.y), my = Y.find((k) => k[2] === 'm')?.[0], ny = Y.find((k) => k[2] === 'n')?.[0];
  const f = (p, k) => { const s = p[0] < 0 ? -1 : 1, x = abs(p[0]), fr = ss(z0 - 0.055 + front[0], z0 - 0.055 + front[1], p[2]), dn = ss(ey0 - 0.012, ey0 - 0.030, p[1]), lw = my ? ss(my + 0.034, my - 0.004, p[1]) : 0, q = k === 5 || k === 4 ? (k === 4 ? 1 : fr) * (1 - ss(mix(side[0], low[0], lw), mix(side[1], low[1], lw), x) * dn) : 1; const sl = slim && k === 5 ? ss(ey0 + 0.034, ey0 + 0.012, p[1]) * ss(z0 - 0.085, z0 - 0.050, p[2]) : 0; let X = (x > slim?.[0] ? mix(x, slim[0] + (x - slim[0]) * slim[1], sl) : x) * (kx && k === 5 ? mix(1, kx(p[1]), ss(z0 - 0.10, z0 - 0.055, p[2])) : 1), y = p[1] + map(p[1]) * q, z = p[2];
    if (k === 3) { y += (brow.dy || 0) + (brow.rot || 0) * (x - eye.x); return [p[0], y, z]; }
    if (k === 2) return [s * (eye.x + (eye.idx || 0) + (x - eye.x) * (eye.iris?.[0] ?? 1)), eye.y + (eye.idy || 0) + (y - eye.y) * (eye.iris?.[1] ?? 1), z];
    { const w = k === 1 ? 1 : k === 5 ? (1 - ss(0.9, 1.9, Math.hypot((x - eye.x) / 0.021, (y - eye.y) / 0.013))) * fr : 0; X += (x - eye.x) * ((eye.w ?? 1) - 1) * w; y += (y - eye.y) * ((eye.h ?? 1) - 1) * w; }
    if (my && (k === 5 || k === 4)) { const w = 1 - ss(0.9, 2.2, Math.hypot(x / 0.014, (p[1] - my) / 0.009)); X += x * ((mouth.w ?? 1) - 1) * w; }
    if (ny && k === 5) z += (nose.z || 0) * Math.exp(-((x / 0.007) ** 2) - ((p[1] - ny) / 0.010) ** 2);
    return [s * X, y, z]; };
  const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (const m in c.morphs) c.morphs[m] = c.morphs[m].map(([i, x, y, z]) => { if (!F[i]) return [i, x, y, z]; const p = at(i); if (F[i] >= 4 && my && p[1] < my + 0.022) return [i, x * (mouth.w ?? 1), y, z]; /* 口は、形を変えずに運ぶだけ */ const a = f(p, F[i]), b = f([p[0] + x, p[1] + y, p[2] + z], F[i]); return [i, b[0] - a[0], b[1] - a[1], b[2] - a[2]]; });
  for (let i = 0; i < n; i++) if (F[i]) { const q = f(at(i), F[i]); for (let a = 0; a < 3; a++) P[i * 3 + a] = q[a]; }
  if (prof) { // 横顔: 唇やあごの細かい凹凸をならし、鼻先からあごまでを、決めた線にのせる (影ではなく、線で見せる顔にする)
    const C = []; for (const l of v.tri) for (const { tris } of l) for (let t = 0; t < tris.length; t += 3) if (kd(tris[t]) === 'face') for (let q = 0; q < 3; q++) { const a = tris[t + q], b = tris[t + ((q + 1) % 3)], xa = P[a * 3], xb = P[b * 3]; if ((xa * xb > 0 && min(abs(xa), abs(xb)) > 0.0012) || P[a * 3 + 2] < z0 - 0.045) continue; const k = xa * xb >= 0 ? (abs(xa) < abs(xb) ? 0 : 1) : xa / (xa - xb); C.push([mix(P[a * 3 + 1], P[b * 3 + 1], k), mix(P[a * 3 + 2], P[b * 3 + 2], k)]); }
    const H = (y) => { let m = -9; for (const [cy, cz] of C) if (abs(cy - y) < 0.0016) m = max(m, cz); return m; }, L = [], y0 = prof[0][0], y1 = prof.at(-1)[0]; for (let y = y0; y <= y1 + 1e-6; y += 0.0006) { const h = H(y); const e = lin(prof, y) - h; L.push([y, h > -8 && abs(e) < 0.012 ? e : null]); } for (let i = 0; i < L.length; i++) L[i][1] ??= (L.slice(i).find((q) => q[1] != null) || L[i - 1] || [0, 0])[1]; for (let r = 0; r < 2; r++) for (let i = 1; i < L.length - 1; i++) L[i][1] = (L[i - 1][1] + 2 * L[i][1] + L[i + 1][1]) / 4;
    for (let i = 0; i < n; i++) if ((F[i] === 5 || F[i] === 4 || kd(i) === 'mouth') && P[i * 3 + 2] > z0 - 0.035) { const x = abs(P[i * 3]), y = P[i * 3 + 1]; P[i * 3 + 2] += lin(L, y) * (1 - ss(0.006, 0.030, x)) * ss(y0 - 0.006, y0, y) * ss(y1 + 0.006, y1, y); } }
  for (const x of c.g.nodes) if (/FaceEye$/.test(x.name) && x.translation) x.translation = [x.translation[0], x.translation[1] + eye.y - ey0, x.translation[2]]; // 目の骨も一緒に
}

/** 目を閉じる表情では、瞳と光を、閉じたまつ毛の線の高さまでたたむ (大きくした瞳が、まぶたの下からのぞかないように)。ex 目の中心の x */
export function shut(c, ex, names = ['blink', 'joy']) {
  const v = c.verts, P = v.pos, n = P.length / 3, nm = (i) => c.mats[v.mat[i]].name || '', kd = (i) => c.mats[v.mat[i]].kind;
  for (const m of names) {
    const M = c.morphs[m]; if (!M) continue; let s = 0, k = 0; for (const [i, x, y] of M) if (kd(i) === 'lash' && !/Brow/.test(nm(i)) && abs(abs(P[i * 3] + x) - ex) < 0.006) { s += P[i * 3 + 1] + y; k++; }
    if (!k) continue; s /= k; const is = (i) => kd(i) === 'iris' || kd(i) === 'eyehl'; c.morphs[m] = M.filter(([i]) => !is(i)); for (let i = 0; i < n; i++) if (is(i)) c.morphs[m].push([i, 0, (s - P[i * 3 + 1]) * 0.94, -0.003]);
  }
}
