// 第二章「空の五線譜」の設計データ。ゲーム本体と tools/build-sky.mjs の両方から使う。
// 湖の上に、五線の帯がらせんを描いて昇り、そのまわりに島が音符のように浮かぶ。島の中の座標は、島の真ん中から u = 東、v = 南。
export const CEN = { x: 0, z: 70, r: 134 }; // らせんの軸と、五線の半径
export const SZ = 160, SN = 384; // 1 つの島の図の広さ (m) と細かさ
const D = Math.PI / 180, at = (a, r) => ({ x: CEN.x + Math.sin(a * D) * r, z: CEN.z + Math.cos(a * D) * r });
/**
 * y: 島の基準の高さ / R: 半径 / dep: 裏側の深さ / ang: らせんの上の角度 (0 = 南、正 = 東まわり)
 * flat: 平らな所 [u, v, 半径, 高さ] / hill: 盛り上がり [u, v, 半径, 高さ] / path: 道 [[u, v, 高さ]…] / pool: 池 [u, v, 半径, 水面の高さ, 深さ]
 * ta, tb: 草の色 (暗い, 明るい) / rk: 岩の色 / tone: 島の音
 */
export const ISLES = [
  { id: 'i1', name: 'のぼり滝の島', tone: 'water', ang: -36, r: 205, y: 168, R: 62, dep: 50, und: 'twin', seed: 11, ta: [0.07, 0.25, 0.085], tb: [0.2, 0.4, 0.11], rk: [1.0, 0.98, 0.94],
    base: (u, v, n) => 7.4 - 7.2 * sm(-34, 26, u + n * 9) + n * 1.1, flat: [[42, 20, 11, 0.9], [30, -26, 10, 1.5], [6, 33, 10, 3.6], [-6, -34, 10, 6.4], [-38, 30, 9, 9.2]],
    pool: [[19, 1, 12.5, 1.15, 1.5], [0, -11, 9.5, 4.1, 1.3], [-13, 8, 9.5, 7.1, 1.3], [-28, -9, 8.5, 10.1, 1.2], [-42, 3, 8, 13.4, 1.6]],
    path: [[[58, 22, 0.8], [42, 20, 0.9], [31, 18, 1.2], [17, 22, 2.2], [6, 25, 3.6], [-5, 24, 5.2], [-19, 23, 7.2], [-30, 17, 9.2], [-33, 9, 11.2], [-34, 3, 12.9]], [[31, 18, 1.2], [35, 6, 1.1], [34, -10, 1.3], [30, -26, 1.5], [44, -31, 1.2]], [[30, -26, 1.5], [18, -27, 2.8], [6, -28, 4.6], [-6, -34, 6.4]]], pw: 1.5 },
  { id: 'i2', name: '雲の牧野', tone: 'wind', ang: 36, r: 205, y: 210, R: 66, dep: 34, und: 'soft', seed: 23, ta: [0.1, 0.3, 0.12], tb: [0.3, 0.47, 0.17], rk: [1.06, 1.0, 0.95],
    base: (u, v, n) => 1.6 + n * 1.6 + 1.6 * Math.sin(u * 0.055 + 0.6) * Math.cos(v * 0.05), hill: [[4, -8, 30, 8.5], [-34, 22, 20, 4.5], [36, 26, 18, 3.6]], flat: [[-46, -8, 9, 1.4], [40, -20, 10, 2], [4, 34, 11, 2.4], [-20, -36, 9, 3], [4, -8, 7, 10.2]],
    path: [[[-60, -6, 0.9], [-46, -8, 1.4], [-28, 2, 2.6], [-12, 14, 4.2], [4, 34, 2.4]], [[-28, 2, 2.6], [-14, -14, 6], [4, -8, 10.2]], [[-12, 14, 4.2], [18, 14, 4.6], [32, -2, 3.4], [40, -20, 2]]], pw: 1.3 },
  { id: 'i3', name: '星あかりの島', tone: 'ice', ang: 108, r: 205, y: 252, R: 62, dep: 52, seed: 37, ta: [0.05, 0.16, 0.19], tb: [0.13, 0.33, 0.36], rk: [0.78, 0.84, 1.08],
    base: (u, v, n) => 1.4 + n * 1.3 + 9 * sm(20, 46, Math.hypot(u * 0.94, v)) * (0.72 + 0.28 * Math.sin(Math.atan2(v, u) * 3 + 1)), flat: [[0, 0, 25, 1.2], [-44, -4, 9, 2.2], [16, 40, 9, 6.4], [24, -36, 9, 7]], pool: [[2, 0, 20, 1.05, 1.1]],
    path: [[[-58, -4, 1], [-44, -4, 2.2], [-30, -4, 1.5], [-26, 14, 1.4], [-6, 26, 1.8], [16, 40, 6.4]], [[-30, -4, 1.5], [-24, -18, 1.5], [0, -27, 2.4], [24, -36, 7]]], pw: 1.3 },
  { id: 'i4', name: 'いかずち機関', tone: 'thunder', ang: 180, r: 205, y: 294, R: 60, dep: 54, seed: 41, ta: [0.17, 0.2, 0.06], tb: [0.4, 0.36, 0.13], rk: [0.98, 0.84, 0.74],
    base: (u, v, n) => { const r = Math.hypot(u, v); return 0.8 + n * 0.5 + 3.2 * sm(46, 43.5, r) + 3.2 * sm(30, 27.5, r); }, bare: 27, flat: [[0, 0, 24, 7.2], [0, 48, 8, 0.9], [-37, -4, 7, 4], [37, -4, 7, 4], [0, -37, 7, 4]],
    path: [[[0, 57, 0.6], [0, 48, 0.9], [0, 41, 4], [0, 35, 4], [0, 26, 7.2]], [[0, 35, 4], [26, 25, 4], [37, -4, 4], [22, -30, 4], [0, -37, 4], [-22, -30, 4], [-37, -4, 4], [-26, 25, 4], [0, 35, 4]]], pw: 1.7 },
  { id: 'i5', name: 'あらしの竜骨', tone: 'fire', ang: 252, r: 205, y: 336, R: 66, dep: 60, und: 'claw', seed: 53, ta: [0.12, 0.13, 0.07], tb: [0.3, 0.27, 0.11], rk: [0.74, 0.66, 0.7],
    base: (u, v, n) => 1.2 + n * 2.2 + 12 * sm(27, 47, Math.hypot(u + 6, v)) * sm(0.2, -0.6, (u + 6) / (Math.hypot(u + 6, v) + 0.1)), flat: [[48, 6, 9, 1.4], [6, 2, 18, 1.8], [-8, 40, 9, 5], [-6, -40, 9, 6]],
    path: [[[60, 8, 0.8], [48, 6, 1.4], [30, 4, 1.6], [6, 2, 1.8], [-4, 20, 2.6], [-8, 40, 5]], [[6, 2, 1.8], [-2, -20, 3], [-6, -40, 6]]], pw: 1.4 },
  { id: 'i6', name: 'ひとつ声の宮', tone: 'light', ang: 0, r: 0, y: 392, R: 50, dep: 66, und: 'bell', seed: 67, ta: [0.3, 0.3, 0.27], tb: [0.55, 0.54, 0.48], rk: [1.2, 1.18, 1.16],
    base: (u, v, n) => 0.6 + n * 0.3 + 1.6 * sm(38, 36, Math.hypot(u, v)), bare: 36, flat: [[0, 0, 34, 2.2]], path: [], pw: 1.5 },
].map((q) => ({ hill: [], flat: [], pool: [], path: [], ...q, ...at(q.ang, q.r) }));
export function sm(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
// --- ノイズ ---
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10); const g = (i, j) => { const a = h2(X + i, Y + j, s) * 6.28318; return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); }; return ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v) * 1.5; };
export const fbm = (x, y, o, s = 0) => { let a = 0.5, v = 0, n = 0; for (let i = 0; i < o; i++) { v += a * noise(x, y, s + i); n += a; x = x * 2 + 1.7; y = y * 2 + 9.2; a *= 0.5; } return v / n; };
/** 島のふちまでの距離 (角度 a: 0 = 南、正 = 東まわり) */
export function rim(I, a) { const c = Math.cos(a), s = Math.sin(a); return I.R * (1 + 0.13 * fbm(c * 1.3 + I.seed, s * 1.3, 2, I.seed) + 0.075 * fbm(c * 4.2, s * 4.2 + I.seed, 3, I.seed + 5)) + 0.9 * noise(c * 15 + 3, s * 15 + I.seed, I.seed + 9); }
/** 島の上の点のふちからの割合 (0 = 真ん中, 1 = ふち) */
export const rho = (I, u, v) => Math.hypot(u, v) / rim(I, Math.atan2(u, v));
/** 裏側の、ふちから下がる深さ (m)。k = rho, a = 角度 */
export function under(I, k, a) {
  const c = Math.cos(a), s = Math.sin(a), x = c * k * I.R, z = s * k * I.R; const q = Math.max(0, 1 - k);
  // ふちのすぐ下は切り立ち、中ほどから、いくつもの岩の柱になって垂れさがる
  let d = 5.5 * sm(0, 0.05, q) + I.dep * 0.34 * sm(0.02, 0.5, q) + I.dep * 0.5 * Math.pow(sm(0.16, 1, q), 1.35); const w = sm(0.03, 0.35, q);
  const n1 = fbm(x * 0.05 + I.seed, z * 0.05, 3, I.seed + 20), rg = 1 - Math.abs(noise(x * 0.085, z * 0.085 + I.seed, I.seed + 31)) * 1.7, r2 = 1 - Math.abs(noise(x * 0.21, z * 0.21, I.seed + 41)) * 1.7;
  if (I.und === 'bell') { /* 逆さの鐘 */ const b = 5 * sm(0, 0.06, q) + 7 * sm(0.03, 0.5, q) + (I.dep - 17) * Math.pow(sm(0.42, 0.74, q), 0.8) + 5 * Math.sqrt(Math.max(0, 1 - (k / 0.3) ** 2)); return Math.max(0.4 * sm(0, 0.02, q), b + 0.5 * Math.sin(b * 0.9) * w); }
  const [am, sk] = I.und === 'claw' ? [1.9, 0.5] : I.und === 'soft' ? [0.5, 0] : I.und === 'twin' ? [1.15, 0] : [1, 0.12];
  if (I.und === 'twin') { /* 大小ふたつの根 */ const g1 = Math.exp(-((x + 17) ** 2 + (z - 6) ** 2) / 420), g2 = Math.exp(-((x - 23) ** 2 + (z + 14) ** 2) / 260); d = 5.5 * sm(0, 0.05, q) + I.dep * 0.3 * sm(0.02, 0.5, q) + I.dep * (0.62 * g1 + 0.36 * g2); }
  if (I.und === 'claw') d = d * 0.72 + I.dep * 0.5 * Math.exp(-((x + 24) ** 2 + (z + 8) ** 2) / 300) + I.dep * 0.2 * Math.exp(-((x - 20) ** 2 + (z - 20) ** 2) / 120);
  d *= 1 + sk * Math.cos(a - I.seed) * k; d += w * am * (n1 * 13 + Math.pow(Math.max(0, rg), 3) * 13 * (0.35 + q) + Math.pow(Math.max(0, r2), 3) * 4.2 - 3); return Math.max(0.4 * sm(0, 0.02, q), d);
}
/** らせんの五線の中心線。t: -1.5 歌の木 → 島 1 = 1 → … → 島 6 = 6 */
export const ST0 = -1.5, ST1 = 5.86;
export function staffAt(t, o = [0, 0, 0]) {
  const e = Math.max(0, t - 5), a = (-36 + (Math.min(5, t) - 1) * 72 + e * 110) * D, g = Math.max(0, 1 - t) / 2.5; let r = CEN.r + (62 - CEN.r) * sm(0.05, 1, e), y, x = CEN.x, z = CEN.z; if (t < 1) { r = CEN.r * (1 - 0.94 * sm(0.1, 1.02, g)); z += 26 * sm(0.35, 1, g); }
  if (t <= 1) y = ISLES[0].y + 3.5 - 128 * (g * 0.5 + sm(0, 1.35, g) * 0.72); else if (t <= 5) { const i = Math.min(3, Math.floor(t - 1)), f = t - 1 - i; y = ISLES[i].y + (ISLES[i + 1].y - ISLES[i].y) * (f * 0.5 + sm(0, 1, f) * 0.5) + 3.5; } else y = ISLES[4].y + 3.5 + (ISLES[5].y - ISLES[4].y) * (e * 0.45 + sm(0, 1, e) * 0.55);
  o[0] = x + Math.sin(a) * r; o[1] = y; o[2] = z + Math.cos(a) * r; return o;
}
/** 湖から島 1 へ水が昇る所 */
export const RISE = { x: -61, z: 257, r: 5, y0: 16, y1: 176 };
/** その点の真上・真下にある島 */
export const isleAt = (x, z, m = 0) => ISLES.find((I) => { const u = x - I.x, v = z - I.z, d = Math.hypot(u, v); return d < I.R * 1.3 + m && d < rim(I, Math.atan2(u, v)) + m; });
