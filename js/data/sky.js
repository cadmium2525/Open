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
/** 島ごとの空。h: 時刻 / w: 天気の悪さ / wind: 風 / rain: 雨といなずま (書いていない島は、地上と同じ空) */
export const MOOD = { i3: { h: 22.7 }, i4: { h: 16.9, w: 0.12 }, i5: { h: 16, w: 1, wind: 1.9, rain: 1, storm: 1, dim: 0.34, fog: 0.0036 }, i6: { h: 8.6, w: 0.42 },
  /* 目を覚ましたあと */ i5_: { h: 17.5, w: 0.2, wind: 0.5 }, i6_: { h: 7.1, w: 0.08 } };
/** 道の音叉。島の座標 [u, v] */
const wp = (i, u, v) => ({ id: 's' + i, isle: 'i' + i, name: ISLES[i - 1].name, x: ISLES[i - 1].x + u, z: ISLES[i - 1].z + v, sky: 1 });
export const SKYWP = [wp(1, 44, 23), wp(2, -49, -10), wp(3, -42, -9), wp(4, 3.4, 50), wp(5, 51, 10), wp(6, 0, 27)];
/** 島の住人の立つ所 [u, v] (js/game/folk.js) */
export const FOLKAT = [[40, 14.5], [-42.5, -13.5], [-39.5, 2], [-5.2, 45], [52, -4.5], [6.2, 24.5]];
/** 空のモンスターのすみか [島, u, v, Lv, [種類, 数]…] */
const nest = (id, i, u, v, lv, ...mobs) => { const I = ISLES[i - 1], f = I.flat.find((q) => Math.hypot(q[0] - u, q[1] - v) < q[2]); return { id, isle: I.id, sky: 1, x: I.x + u, z: I.z + v, y: I.y + (f ? f[3] : 4), lv, mobs }; };
export const SKYNESTS = [
  nest('y11', 1, 30, -26, 12, ['kawauta', 2], ['hasukarina', 1]), nest('y12', 1, 6, 33, 12, ['fugafugu', 2], ['tatsunooto', 1]), nest('y13', 1, -6, -34, 13, ['pelicanta', 1], ['kawauta', 1]), nest('y14', 1, -38, 30, 14, ['arpeggiorochi', 1]), nest('y15', 1, 46, 14, 12, ['sodafa', 3]),
  nest('y21', 2, 40, -20, 14, ['mokorun', 2], ['tentotam', 1]), nest('y22', 2, 4, 34, 14, ['meestro', 1], ['tamporon', 2]), nest('y23', 2, -20, -36, 15, ['baobass', 1], ['sopurari', 1]), nest('y24', 2, 40, 30, 15, ['mandoriei', 1], ['tsumidoremi', 1]), nest('y25', 2, -22, 40, 14, ['sopurari', 2], ['tamporon', 1]),
  nest('y26', 2, -48, 2, 14, ['tamburin', 2], ['takenokoto', 1]), nest('y27', 2, -36, 18, 15, ['takenokoto', 2]),
  nest('y31', 3, 16, 40, 16, ['clarabbit', 2], ['hoshizuku', 1]), nest('y32', 3, 24, -36, 17, ['musicaite', 1], ['cometron', 1]), nest('y33', 3, -24, 30, 16, ['hotalto', 3]), nest('y34', 3, -20, -34, 17, ['kotodama', 1], ['hoshizuku', 2]), nest('y35', 3, 44, 6, 18, ['drammoth', 1], ['auroralargo', 1]), nest('y36', 3, -2, -30, 16, ['encore', 2]),
  nest('y41', 4, 37, -4, 18, ['teremion', 2], ['shinseki', 1]), nest('y42', 4, -37, -4, 18, ['kakkodoki', 2], ['keradrum', 1]), nest('y43', 4, 0, -37, 19, ['halverse', 1], ['timpuru', 2]), nest('y44', 4, 24, 40, 19, ['boirappa', 1], ['dangoroll', 1]), nest('y45', 4, -26, 40, 18, ['keradrum', 1], ['dangoroll', 2]),
  nest('y51', 5, -8, 40, 20, ['abarhythm', 2], ['teruteso', 1]), nest('y52', 5, -6, -40, 21, ['altonodon', 2]), nest('y53', 5, 26, 34, 20, ['castamakiri', 1], ['teruteso', 2]), nest('y54', 5, -40, -8, 22, ['phenicello', 1]), nest('y55', 5, 30, -34, 21, ['castamakiri', 1], ['abarhythm', 1]),
  nest('y61', 6, 22, 14, 23, ['snareguard', 2]), nest('y62', 6, -22, 14, 23, ['kagechorus', 1], ['snareguard', 1]), nest('y63', 6, 18, -18, 24, ['valkylyra', 1]), nest('y64', 6, -18, -18, 24, ['solario', 1]),
];
/** 空の宝箱 [印, 島, u, v, 中身の良さ, 高さ (なければ地面)] */
export const SKYCH = [['i1a', 1, 44, -31, 0], ['i1b', 1, -38, 33, 1], ['i1c', 1, -50, -8, 1], ['i2a', 2, -21, -39, 0], ['i2b', 2, 0, 0, 2, 0], ['i2c', 2, 0, 0, 2, 0], ['i3a', 3, 18, 43, 0], ['i3b', 3, 26, -39, 1], ['i3c', 3, -27.5, 3, 2], ['i4a', 4, 40, -6, 0], ['i4b', 4, -40, -6, 1], ['i5a', 5, -9, 43, 1], ['i5b', 5, -7, -43, 1], ['i6a', 6, 0, -17.5, 2]].map(([id, i, u, v, q, y]) => ({ id, isle: 'i' + i, u, v, q, y }));
/** 五線の帯に浮かぶ音符: 帯の区間ごとに、主題のひとふし。[音 (0 ド 1 レ 2 ミ 3 ソ 4 ラ 5 高いド), つぎまでの拍] */
export const TUNE = [
  [[3, 1], [0, 1], [1, 1], [2, 1], [3, 2], [1, 2], [0, 1.5], [1, 0.75], [2, 1], [0, 2]],
  [[3, 1], [0, 1], [1, 1], [2, 1], [3, 2], [5, 2], [4, 1.5], [3, 0.75], [2, 1], [0, 2]],
  [[4, 2], [3, 1], [2, 1], [3, 2], [1, 2], [2, 2], [1, 1], [0, 1], [1, 1], [0, 2]],
  [[2, 1], [2, 1], [3, 1], [4, 1], [5, 2], [4, 2], [3, 1], [2, 1], [1, 1], [2, 2]],
  [[4, 2], [3, 1], [2, 1], [3, 2], [5, 2], [4, 1], [3, 1], [4, 1], [5, 1], [3, 2]],
  [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1.5], [3, 0.75], [4, 1], [5, 2], [4, 1], [5, 3]],
];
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
export const ST0 = -1.5, ST1 = 5.66;
export function staffAt(t, o = [0, 0, 0]) {
  const e = Math.max(0, t - 5), a = (-36 + (Math.min(5, t) - 1) * 72 + e * 110) * D, g = Math.max(0, 1 - t) / 2.5; let r = CEN.r + (62 - CEN.r) * sm(0.05, 1, e), y, x = CEN.x, z = CEN.z; if (t < 1) { r = CEN.r * (1 - 0.94 * sm(0.1, 1.02, g)); z += 26 * sm(0.35, 1, g); }
  if (t <= 1) y = ISLES[0].y + 3.5 - 128 * (g * 0.5 + sm(0, 1.35, g) * 0.72); else if (t <= 5) { const i = Math.min(3, Math.floor(t - 1)), f = t - 1 - i; y = ISLES[i].y + (ISLES[i + 1].y - ISLES[i].y) * (f * 0.5 + sm(0, 1, f) * 0.5) + 3.5; } else y = ISLES[4].y + 3.5 + (ISLES[5].y - ISLES[4].y) * (e * 0.45 + sm(0, 1, e) * 0.55);
  o[0] = x + Math.sin(a) * r; o[1] = y; o[2] = z + Math.cos(a) * r; return o;
}
/**
 * 五線の枝。a: 帯から島へ降りる枝 [帯を離れる t, 降り口 u, v, 向き(度), ふちを越えるための盛り上がり] / g: 島の乗り場から帯へ昇る枝 [帯に合わさる t, 乗り場 u, v, 向き(度)]
 * 向きは 0 = 南、90 = 東。帯は島のふちの外を通るので、かならずこの枝で乗り降りする
 */
export const DOCK = [
  { a: [0.72, 34, -37, 5, 2.5], g: [1.22, 46, -26, 58] }, { a: [1.73, -48, -26, 25, 5], g: [2.2, -36, -43, 126] }, { a: [2.9, -48, -3.5, 92, 6.5], g: [3.28, -52, -19, 205] },
  { a: [3.84, 0, 53, 180, 3], g: [4.21, -12, 53, 268] }, { a: [4.74, 56, 6, 270, 3], g: [5.17, 54, 20, 342] }, { a: [ST1, 0, 42, 180, 4] },
];
/** 枝の中心線 (raw: 点・tw: 0 立った五線 → 1 寝た帯・w: 幅)。top(u, v): 島の地面の高さ */
export function dockLine(n, k, top, N = 90) {
  const I = ISLES[n - 1], [t, u, v, deg, bu = 0] = DOCK[n - 1][k], q = staffAt(t), r = staffAt(t - 0.01), L = [], gy = I.y + top(u, v), E = [I.x + u, gy + (k === 'g' ? 1.75 : 0.25), I.z + v], up = k === 'g';
  const T = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], tl = Math.hypot(...T), d = Math.hypot(q[0] - E[0], q[2] - E[2]), H = [Math.sin(deg * D), Math.cos(deg * D)], m = d * 1.12, mt = T.map((x) => (x / tl) * m), my = up ? d * 0.34 : -d * 0.16;
  const [A, B, MA, MB] = up ? [E, q, [H[0] * m, my, H[1] * m], mt] : [q, E, mt, [H[0] * m, my, H[1] * m]];
  for (let i = 0; i <= N; i++) { const s = i / N, s2 = s * s, s3 = s2 * s, a = 2 * s3 - 3 * s2 + 1, b = s3 - 2 * s2 + s, c = 3 * s2 - 2 * s3, e = s3 - s2, p = [0, 1, 2].map((j) => A[j] * a + MA[j] * b + B[j] * c + MB[j] * e); p[1] += bu * 6.75 * s * s * (1 - s); L.push({ p, tw: up ? sm(0.06, 0.8, s) : 1, w: up ? 0.24 + 0.76 * sm(0.05, 0.9, s) : 1 - 0.55 * sm(0.35, 1, s) }); }
  return L;
}
/** 湖から島 1 へ水が昇る所 */
export const RISE = { x: -61, z: 257, r: 5, y0: 16, y1: 176 };
/** その点の真上・真下にある島 */
export const isleAt = (x, z, m = 0) => ISLES.find((I) => { const u = x - I.x, v = z - I.z, d = Math.hypot(u, v); return d < I.R * 1.3 + m && d < rim(I, Math.atan2(u, v)) + m; });
