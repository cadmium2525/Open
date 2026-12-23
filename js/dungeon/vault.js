// 迷宮の天井: 柱と壁の柱形から肋骨が広がる「リブ・ヴォールト」。
// 部屋を東西と南北の帯 (strip) に分け、天井の高さを max(東西のアーチ, 南北のアーチ) で決める。
// 2 つのアーチがぶつかる稜線にも肋骨を通すので、実物の交差ヴォールトと同じ形になる。
import { clamp } from '../core/util.js';
const C = 5, E = 0.24, Q0 = Math.sqrt(1 + 2 * E), TH0 = Math.acos(E / (1 + E));
/** 少し尖ったアーチ。t: 0 頂点 〜 1 付け根 → 1〜0 */
export const prof = (t) => Math.sqrt(Math.max(0, (1 + E) ** 2 - (Math.min(1, Math.abs(t)) + E) ** 2)) / Q0;
const inv = (y) => clamp(Math.sqrt(Math.max(0, (1 + E) ** 2 - (y * Q0) ** 2)) - E, 0, 1);
const slope = (t) => -(t + E) / Math.sqrt(Math.max(4e-3, (1 + E) ** 2 - (t + E) ** 2)) / Q0;
/** 弧の長さがそろうように 0→1 を分ける */
const arcT = (k) => clamp((1 + E) * Math.cos(TH0 * (1 - k)) - E, 0, 1);
export const arcPts = (n) => { const o = []; for (let i = -n; i <= n; i++) o.push(Math.sign(i) * arcT(Math.abs(i) / n)); return o; };

/** 部屋の寸法を決める: 付け根の高さ ys、頂点の高さ H、帯の割りかた */
export function planRoom(R) {
  const big = R.type === 'boss' || R.type === 'horde'; R.piers = R.w >= 4 && R.h >= 4;
  [R.ys, R.H] = R.type === 'boss' ? [6.4, 18] : R.type === 'horde' ? [5.4, 13.6] : R.piers ? [4.5, 9.8] : [4.1, 8.1];
  const mk = (edges, tops) => edges.slice(1).map((e, i) => ({ c: ((edges[i] + e) / 2) * C, a: ((e - edges[i]) / 2) * C, top: tops(e - edges[i]) }));
  const rise = R.H - R.ys; const seq = (n) => Array.from({ length: n + 1 }, (_, i) => i);
  if (R.piers) { const zs = [0]; if (big) { for (let v = 1; v < R.h; v += 2) zs.push(v); if (R.h - zs.at(-1) < 1) zs.pop(); zs.push(R.h); } else zs.push(1, R.h - 1, R.h); const t = (n) => R.ys + (n >= 3 ? rise : n >= 2 ? rise * (big ? 0.72 : 1) : Math.min(rise * 0.7, 3.9)); R.sx = mk([0, 1, R.w - 1, R.w], t); R.sz = mk(zs, t); } else { const long = R.w > R.h; const m = (n) => mk([0, n], () => R.H), s = (n) => mk(seq(n), () => R.ys + rise * 0.72); R.sx = long ? s(R.w) : m(R.w); R.sz = long ? m(R.h) : s(R.h); }
}
const hi = (S, u, ys) => { for (const s of S) if (u <= s.c + s.a) return ys + (s.top - ys) * prof((u - s.c) / s.a); return ys; };
/** その場所の天井の高さ (カメラが突き抜けないように使う) */
export const ceilAt = (R, x, z) => Math.max(hi(R.sx, clamp(x - R.cx + R.rx, 0, R.rx * 2), R.ys), hi(R.sz, clamp(z - R.cz + R.rz, 0, R.rz * 2), R.ys));

/** 天井の面と肋骨を g にためる */
export function buildVault(g, R, o = {}) {
  const ox = R.cx - R.rx, oz = R.cz - R.rz, ys = R.ys, big = R.type === 'boss' || R.type === 'horde', bk = R.type === 'boss' ? 1.9 : big ? 1.55 : R.piers ? 1.15 : 1; const web = o.web ?? 1, keys = [];
  const hs = (x, y, z) => { const q = Math.sin(x * 12.9 + y * 4.1 + z * 78.2) * 43758.5; return q - Math.floor(q); }; const holed = (P) => { if (!o.hole) return false; if (o.hole >= 1) return true; const x = (P[0][0] + P[2][0]) / 2, y = (P[0][1] + P[2][1]) / 2, z = (P[0][2] + P[2][2]) / 2; const n = 0.5 + 0.25 * Math.sin(x * 0.55 + R.cz) * Math.cos(z * 0.47 + R.cx) + 0.25 * Math.sin(x * 0.21 - z * 0.33 + R.i * 2) + (hs(x, y, z) - 0.5) * 0.3; return n + (y - ys) / (R.H - ys) * 0.25 > 1.12 - o.hole; };
  const face = (P, ns, uv, L, op) => { const a = P[0], b = P[1], d = P[3], c = P[2]; const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const m = ns[0]; let s = 0; for (const n of ns) s += nx * n[0] + ny * n[1] + nz * n[2]; void m; if (s >= 0) g.q(P[0], P[1], P[2], P[3], uv, L, { ...op, ns, n: ns[0] }); else g.q(P[1], P[0], P[3], P[2], [uv[1], uv[0], uv[3], uv[2]], L, { ...op, ns: [ns[1], ns[0], ns[3], ns[2]], n: ns[0] }); };
  const nrm = (a, b, c) => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  // ---- 面 ----
  for (const X of R.sx) for (const Z of R.sz) {
    const sw = Z.top > X.top; const P = sw ? Z : X, Q = sw ? X : Z; const W = (p, q, y) => (sw ? [ox + Q.c + q * Q.a, y, oz + P.c + p * P.a] : [ox + P.c + p * P.a, y, oz + Q.c + q * Q.a]); const Np = (m) => (sw ? nrm(0, -1, m) : nrm(m, -1, 0)), Nq = (m) => (sw ? nrm(m, -1, 0) : nrm(0, -1, m));
    const rp = P.top - ys, rq = Q.top - ys; const qs = arcPts(Q.a > 3 ? 6 : 4), N1 = Math.round(3 + P.a * 0.42), N2 = P.a > 6 ? 3 : 2; const v = g.r();
    const col = qs.map((q) => { const y = ys + rq * prof(q); const pc = inv((y - ys) / rp); const kc = Math.acos(clamp((pc + E) / (1 + E), -1, 1)); const pts = []; for (let i = 0; i <= N1; i++) { const p = Math.max(0, (1 + E) * Math.cos(TH0 + (kc - TH0) * (i / N1)) - E); pts.push([p, ys + rp * prof(p), 0]); } for (let i = 1; i <= N2; i++) pts.push([pc + (1 - pc) * (i / N2), y, 1]); let l = 0; pts.forEach((t, i) => { if (i && i <= N1) l += Math.hypot((t[0] - pts[i - 1][0]) * P.a, t[1] - pts[i - 1][1]); t[3] = l; }); return { q, pts, dq: Math.sign(q) * slope(Math.abs(q)) * rq / Q.a }; }); let lq = 0; const lqs = col.map((c, i) => { if (i) lq += Math.hypot((c.q - col[i - 1].q) * Q.a, ys + rq * prof(c.q) - (ys + rq * prof(col[i - 1].q))); return lq; });
    for (const s of [-1, 1]) for (let j = 0; j < col.length - 1; j++) { const A = col[j], B = col[j + 1]; for (let i = 0; i < N1 + N2; i++) { const main = i < N1; const a = A.pts[i], b = A.pts[i + 1], c = B.pts[i + 1], d = B.pts[i]; if (Math.abs(b[0] - a[0]) + Math.abs(c[0] - d[0]) < 1e-5 && Math.abs(b[1] - a[1]) + Math.abs(c[1] - d[1]) < 1e-5) continue; const V = [W(s * a[0], A.q, a[1]), W(s * b[0], A.q, b[1]), W(s * c[0], B.q, c[1]), W(s * d[0], B.q, d[1])]; const m = (t) => s * slope(t[0]) * rp / P.a; const ns = main ? [Np(m(a)), Np(m(b)), Np(m(c)), Np(m(d))] : [Nq(A.dq), Nq(A.dq), Nq(B.dq), Nq(B.dq)]; const qa = (A.q * Q.a) / 2.5, qb = (B.q * Q.a) / 2.5; const uv = main ? [[qa, a[3] / 2.5], [qa, b[3] / 2.5], [qb, c[3] / 2.5], [qb, d[3] / 2.5]] : [[(a[0] * P.a) / 2.5, lqs[j] / 2.5], [(b[0] * P.a) / 2.5, lqs[j] / 2.5], [(c[0] * P.a) / 2.5, lqs[j + 1] / 2.5], [(d[0] * P.a) / 2.5, lqs[j + 1] / 2.5]]; if (!holed(V)) face(V, ns, uv, web, { k: 4, v, ao: 0.9 }); } }
    // 稜線の肋骨
    const eq = Math.abs(rp - rq) < 0.05; const rw = 0.13 * bk, rd = 0.25 * bk; for (const s of [-1, 1]) { const path = arcPts(11).map((q) => { const y = ys + rq * prof(q); return W(s * inv((y - ys) / rp), q, y); }); if (eq) { rib(path.slice(0, 12), rw, rd); rib(path.slice(11), rw, rd); } else rib(path, rw * 0.9, rd * 0.85); } if (eq) keys.push([...W(0, 0, P.top), 0.42 * bk]);
  }
  /** 肋骨 1 本。付け根では太く深くして、柱頭の縁から束になって立ち上がるようにする */
  function rib(pts, w0, d0, up) { const r0 = (R.piers ? (R.type === 'boss' ? 1.35 : big ? 1.15 : 0.82) : 0.6); const sec = (y) => { const k = clamp(1 - (y - ys) / (r0 * 3.4), 0, 1), e = k * k * (3 - 2 * k); const d = Math.max(d0, d0 + (r0 - d0) * e), w = w0 * (1 + 0.35 * e); return [[-w, -0.06], [-w, d - d0 * 0.5], [-w * 0.52, d], [w * 0.52, d], [w, d - d0 * 0.5], [w, -0.06]]; }; const n = pts.length; const fr = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; const t = nrm(b[0] - a[0], b[1] - a[1], b[2] - a[2]); let wx = up ? up[0] : t[2], wz = up ? up[1] : -t[0]; const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l; let D = [t[1] * wz, t[2] * wx - t[0] * wz, -t[1] * wx]; if (D[1] > 0) D = D.map((q) => -q); return { p, W: [wx, 0, wz], D: nrm(...D), S: sec(p[1]) }; }); let l = 0; const v = g.r(); const at = (f, s) => [0, 1, 2].map((c) => f.p[c] + f.W[c] * s[0] + f.D[c] * s[1]); for (let i = 0; i < n - 1; i++) { const A = fr[i], B = fr[i + 1]; const dl = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]); let c = 0; for (let k = 0; k < 5; k++) { const s = A.S[k], e = A.S[k + 1], s2 = B.S[k], e2 = B.S[k + 1]; const dx = e[0] - s[0], dy = e[1] - s[1], L = Math.hypot(dx, dy) || 1; const nn = (f) => nrm(...[0, 1, 2].map((q) => (f.W[q] * -dy + f.D[q] * dx) / L)); const na = nn(A), nb = nn(B); face([at(A, s), at(A, e), at(B, e2), at(B, s2)], [na, na, nb, nb], [[c / 2.5, l / 2.5], [(c + L) / 2.5, l / 2.5], [(c + L) / 2.5, (l + dl) / 2.5], [c / 2.5, (l + dl) / 2.5]], 3, { k: 4, v }); c += L; } l += dl; } }
  // ---- 帯の境目の大きなアーチと、壁ぎわのアーチ ----
  const arch = (fixed, S, alongX, w, d) => { const pts = arcPts(Math.round(9 + S.a * 0.5)).map((q) => { const y = ys + (S.top - ys) * prof(q); return alongX ? [ox + S.c + q * S.a, y, oz + fixed] : [ox + fixed, y, oz + S.c + q * S.a]; }); rib(pts, w, d, alongX ? [0, 1] : [1, 0]); return pts; };
  const bw = 0.25 * bk, bd = 0.42 * bk; R.sx.forEach((X, i) => { if (i) for (const Z of R.sz) arch(X.c - X.a, Z, false, bw, bd); }); R.sz.forEach((Z, i) => { if (i) for (const X of R.sx) { arch(Z.c - Z.a, X, true, bw, bd); if (!R.piers || X.a > 6) keys.push([ox + X.c, X.top, oz + Z.c - Z.a, 0.36 * bk]); } });
  if (!R.piers && R.sx.length > 1) R.sx.forEach((X, i) => { if (i) keys.push([ox + X.c - X.a, R.sz[0].top, oz + R.sz[0].c, 0.36 * bk]); });
  for (const q of [0.1, R.rx * 2 - 0.1]) for (const Z of R.sz) arch(q, Z, false, 0.2 * bk, 0.2 * bk); for (const q of [0.1, R.rz * 2 - 0.1]) for (const X of R.sx) arch(q, X, true, 0.2 * bk, 0.2 * bk);
  if (o.void) { const X0 = R.cx - R.rx - 3, X1 = R.cx + R.rx + 3, Z0 = R.cz - R.rz - 3, Z1 = R.cz + R.rz + 3, Y = R.H + 2.5, y = ys + 0.6, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], K = { k: o.void }; g.q([X0, Y, Z0], [X1, Y, Z0], [X1, Y, Z1], [X0, Y, Z1], uv, 3, { ...K, n: [0, -1, 0] }); g.q([X0, y, Z0], [X1, y, Z0], [X1, Y, Z0], [X0, Y, Z0], uv, 3, { ...K, n: [0, 0, 1] }); g.q([X1, y, Z1], [X0, y, Z1], [X0, Y, Z1], [X1, Y, Z1], uv, 3, { ...K, n: [0, 0, -1] }); g.q([X0, y, Z1], [X0, y, Z0], [X0, Y, Z0], [X0, Y, Z1], uv, 3, { ...K, n: [1, 0, 0] }); g.q([X1, y, Z0], [X1, y, Z1], [X1, Y, Z1], [X1, Y, Z0], uv, 3, { ...K, n: [-1, 0, 0] }); }
  // ---- 要石 ----
  for (const [x, y, z, r] of keys) { if (o.sky && Math.hypot(x - R.cx, z - R.cz) < 0.5) continue; g.lathe(x, z, [[y - 0.62 * r / 0.42, 0.01], [y - 0.6 * r / 0.42, r * 0.35], [y - 0.48 * r / 0.42, r * 0.5], [y - 0.42 * r / 0.42, r * 0.95], [y - 0.24 * r / 0.42, r]], 12, 2, { rep: 2, k: 4 }); }
  return keys;
}
/** 天井は床の灯りの地図では照らせないので、頂点ごとに灯りからの光を計算しておく */
export function bakeVault(g, geo, lights, amb, BA) { const n = g.p.length / 3, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = g.p[i * 3], y = g.p[i * 3 + 1], z = g.p[i * 3 + 2], nx = g.n[i * 3], ny = g.n[i * 3 + 1], nz = g.n[i * 3 + 2]; let r = 0, gg = 0, b = 0; for (const L of lights) { const dx = L.x - x, dy = L.y - y, dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 700) continue; const d = Math.sqrt(d2) + 1e-3; const nl = (nx * dx + ny * dy + nz * dz) / d; const e = (L.I * Math.max(0, nl * 0.8 + 0.2) * (1 - d2 / 700) ** 2) / (0.35 + d2 / L.s); r += e * L.c[0]; gg += e * L.c[1]; b += e * L.c[2]; } const u = Math.max(0, -ny) * 0.5 + 0.5; out[i * 3] = r + amb[0] * u; out[i * 3 + 1] = gg + amb[1] * u; out[i * 3 + 2] = b + amb[2] * u; } geo.setAttribute('aL', new BA(out, 3)); }
