// 歩き・走りの生成: 足裏のどこを床に残すかを先に決め、そこへ届くように骨盤と両脚を一緒に動かす。
// 足裏の転がり・膝角の目標・浮遊中の放物線・骨盤と胸郭の逆回旋などの考え方と式は
// Gait Motion Lab (MIT License, Copyright (c) 2026 Gait Motion contributors) https://github.com/na-bey/gait-motion-lab を
// この骨格 (IK リグ) と実時間の計算に合わせて書き直したもの。全文は licenses/gait-motion-lab-MIT.txt
// 座標: 本人から見て +X 左、+Y 上、+Z 前。長さ m、角度 度。位相 0 = 左足の接地、0.5 = 右足の接地
import { KI } from './rig.js';
import { clamp, lerp } from '../core/util.js';
const { sin, cos, sqrt, acos, atan2, hypot, min, max, abs, PI } = Math; const TAU = PI * 2, R = PI / 180, G9 = 9.80665; const fr = (x) => x - Math.floor(x);
const ease = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const softmax = (a, b, r) => max(a, b) + max(r - abs(a - b), 0) ** 2 / (4 * r);
/** 行き過ぎない 3 次補間。両端の傾きは m0, m1 (指定しなければ 0)。k = [x0, y0, x1, y1, …] */
function arc(k, x, m0 = 0, m1 = 0) { const n = k.length / 2; if (x <= k[0]) return k[1]; if (x >= k[2 * n - 2]) return k[2 * n - 1]; let i = 0; while (k[2 * i + 2] < x) i++; const X = (j) => k[2 * j], Y = (j) => k[2 * j + 1]; const h = X(i + 1) - X(i), s = (x - X(i)) / h; const tan = (j) => { if (j <= 0) return m0; if (j >= n - 1) return m1; const u = (Y(j) - Y(j - 1)) / (X(j) - X(j - 1)), v = (Y(j + 1) - Y(j)) / (X(j + 1) - X(j)); return u * v > 0 ? (2 * u * v) / (u + v) : 0; }; return lerp(Y(i), Y(i + 1), s * s * (3 - 2 * s)) + h * s * (1 - s) * ((1 - s) * tan(i) - s * tan(i + 1)); }

/** 1 周ぶんの表 q を位置 x (0〜1) でなめらかに読む */
function loop(q, x) { const N = q.length; x = fr(x) * N; const i = x | 0, z = x - i, c = (j) => q[(i + j + N) % N]; return c(0) + 0.5 * z * (c(1) - c(-1) + z * (2 * c(-1) - 5 * c(0) + 4 * c(1) - c(2) + z * (3 * (c(0) - c(1)) + c(2) - c(-1)))); }

/** 動きの個性。長さは cm、角度は度。cad: 歩調 / hop: 走りの弾み / post: 立ち姿の癖 [胸, 首, 首の傾き, 腕の開き (スカートに手が埋まらない広さ)] / head: 1 = 腰は振っても頭は揺らさない */
const BASE = { cad: 1, width: 9, toe: 5, sweep: 1.4, yaw: 5, roll: 3, sway: 2.5, tilt: 3, lean: 4, twist: 5.5, side: 1, lag: 0.03, gaze: 1, arm: 17, bias: 0, elbow: 22, spread: 8, flex: 61, hop: 1, rlean: 0, rarm: 0, relbow: 0, rspread: 0, rback: 0, rtilt: 0, head: 0, post: [0, 0, 0] };
export const STYLES = {
  sora: { width: 11, toe: 7, roll: 2.1, sway: 2.2, lean: 4.5, twist: 7, arm: 18, elbow: 15, bias: 1.5 }, // 自然体
  akane: { cad: 0.96, width: 10, roll: 3.8, yaw: 6.5, lean: 6, twist: 8.5, arm: 27, elbow: 30, spread: 19, flex: 65, hop: 1.12, rlean: 2, rarm: 6, rspread: 8, post: [-3, -1, 0, 0.23] }, // 大股で勢いよく
  mio: { cad: 1.05, width: 6.5, toe: 3, roll: 2.6, sway: 2, lean: 2.5, twist: 3.5, arm: 11, elbow: 30, spread: 19, hop: 0.9, rarm: -7, relbow: 6, rspread: 12, post: [1, 2, 0, 0.23] }, // 静かな小股
  ciel: { width: 5, toe: 2, roll: 1.3, yaw: 3.4, sway: 1.3, side: 0.4, lean: 1.2, twist: 2.4, lag: 0, gaze: 0, arm: 8, elbow: 13, spread: 14, flex: 57, hop: 0.72, rlean: 3, rarm: -6, relbow: 12, rspread: 4, post: [-2, 0, 0, 0.22] }, // 無駄がなく揺れない
  nox: { cad: 0.95, width: 3, toe: 4, sweep: 2.6, roll: 5.4, yaw: 7.5, sway: 3.3, side: 2, lean: 0.8, twist: 5, lag: 0.07, gaze: -2, arm: 14, elbow: 17, spread: 12, hop: 0.86, rlean: -2, rarm: -10, relbow: -30, rspread: 12, rback: 8, head: 1, post: [-3, -2, 3] }, // 腰で歩く (頭は揺らさない)
  lumiel: { cad: 1.04, width: 6, toe: 3, roll: 3.4, sway: 2.6, lean: 2, twist: 5, arm: 15, elbow: 36, spread: 24, flex: 64, hop: 1.1, rarm: -5, relbow: 6, rspread: 22, post: [-1, 0, 2, 0.35] }, // 軽やかに弾む
  lilia: { cad: 0.98, width: 5, toe: 7, sweep: 2.0, roll: 2.6, yaw: 5.5, sway: 2.2, side: 0.8, lean: 1.6, twist: 4.6, lag: 0.04, gaze: 1, arm: 11, elbow: 20, spread: 19, hop: 1.12, rlean: 8, rtilt: 3, rarm: 4, relbow: 14, rspread: 12, rback: 7, head: 1, post: [-3, 1, 1, 0.30] }, // 踊り手の、すべるような足どり
  chrono: { cad: 1.02, width: 5, toe: 2, sweep: 1.0, roll: 1.4, yaw: 3.8, sway: 1.4, side: 0.5, lean: 3, twist: 4, lag: 0.02, gaze: -1, arm: 11, elbow: 18, spread: 17, hop: 0.74, rlean: 17, rtilt: 5, rarm: 0, relbow: 12, rspread: 8, rback: 13, post: [1, 2, 0, 0.27] }, // 足音を立てない、低い走り。腕は後ろへ流す
  ren: { cad: 0.97, width: 10, toe: 6, roll: 1.6, yaw: 4, sway: 1.8, side: 0.6, lean: 2, twist: 4.5, gaze: -1, arm: 13, elbow: 14, spread: 6, hop: 0.86, rlean: 2, post: [-3, -1, 0] }, // 背筋を伸ばして
  coco: { cad: 1.08, width: 8, toe: 4, roll: 4.4, yaw: 6, sway: 2.6, side: 1.8, lean: 5, twist: 9, arm: 28, elbow: 42, spread: 25, flex: 70, hop: 1.2, rarm: 4, relbow: 8, rspread: 19, head: 1, post: [0, -2, 0, 0.35] }, // 元気な小走り
  nel: { width: 7, toe: 1, roll: 3, sway: 2.8, side: 1.6, lean: 6, twist: 4, lag: 0.07, gaze: 5, arm: 9, elbow: 15, spread: 20, flex: 58, hop: 0.84, rlean: 5, rarm: -14, relbow: -42, rspread: 13, rback: 20, post: [5, 6, -2, 0.41] }, // 眠そうに少し猫背
};
const RUN0 = 2.05, RUN1 = 2.75; // この間で歩きから走りへ移る
export class Gait {
  /** g: { l1, l2 大腿・下腿, hw 股関節の左右, hy, hz 骨盤から見た股関節の高さ・前後, hipY, a 足首の高さ, ball, hj 前足部の関節の前後・高さ, s 体格 } */
  constructor(id, g) { this.g = g; const st = (this.st = { ...BASE, ...STYLES[id] }); this.L = g.l1 + g.l2; this.k = sqrt(this.L / 0.8); this.heel = g.ball * 0.48; this.tip = g.ball * 0.5; this.pose = [new Float64Array(24), new Float64Array(24)]; this.leg = [{ s: 1 }, { s: -1 }]; void st; }
  /** 速さ → 1 周期の秒数・接地の割合 */
  timing(v, o = {}) { const k = this.k, c = this.st.cad; const wT = lerp(1.16, 0.93, clamp(v / 1.6)) - max(0, v - 1.6) * 0.16, rT = lerp(0.68, 0.565, clamp((v - 2.6) / 3)) - clamp((v - 5.6) / 2.4) * 0.07; o.run = ease((v - RUN0) / (RUN1 - RUN0)); o.wT = (wT * k) / c; { const q = (v * o.wT) / 2 / this.L; if (q > 0.8) o.wT *= (0.8 + (q - 0.8) * 0.55) / q; /* 歩幅が脚の長さの割に大きくなりすぎたら、歩調で補う */ } o.rT = (rT * k) / sqrt(c); o.T = lerp(o.wT, o.rT, o.run); o.dbl = lerp(0.17, 0.1, clamp(v / 1.5)); o.end = min(0.44, (lerp(0.86, 1.02, clamp((v - 2.6) / 3)) * this.L) / (v * o.rT)); return o; }
  // 足裏の転がり。踵 → 前足部 → つま先へ支点を移し、床に残る点は動かさない → [前後, 高さ, つま先の角度]
  sole(p, f, run, o) { const { a, ball, hj } = this.g; const c = cos(p * R), s = sin(p * R); if (p < 0) { o.z = -this.heel + a * s + this.heel * c; o.y = a * c - this.heel * s; o.toe = p; return o; } const t0 = run ? 35 * ease((p - 14) / 67) : 27 * ease((p - 20) / 50); const toe = lerp(t0, p, ease(f / 0.43)); const ct = cos(toe * R), sn = sin(toe * R); o.z = ball + this.tip - this.tip * ct + hj * sn + (a - hj) * s - ball * c; o.y = hj * ct + this.tip * sn + (a - hj) * c + ball * s; o.toe = toe; return o; }
  /** 膝をこの角度に曲げたとき、足首の上に来る股関節の高さ */
  height(l, deg) { const { l1, l2 } = this.g; const x = l.x - l.hx, z = l.z - l.hz; const q = l1 * l1 + l2 * l2 + 2 * l1 * l2 * cos(deg * R) - x * x - z * z; return l.y - l.hy + sqrt(max(q, 0.01)); }
  /** 骨盤の高さが y のときの膝の角度 */
  knee(l, y) { const { l1, l2 } = this.g; const d = hypot(l.x - l.hx, l.y - l.hy - y, l.z - l.hz); return acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)) / R; }
  pelvis(w, t, run) { const a = t * TAU, S = this.st; let yaw, roll, tilt; if (run) { yaw = -w.yaw * (0.96 * cos(a + 0.52) + 0.31 * cos(3 * a + 0.91)); roll = ((1.85 * cos(a + 0.06) + 0.67 * sin(3 * a - 0.32)) * w.roll) / 2.46; tilt = w.tilt + 3.7 * cos(2 * a + 1.48) + 1.26 * cos(4 * a - 0.39); } else { yaw = -w.yaw * 0.99 * cos(a + 0.17) - 2.9 * w.quick * cos(a + 0.21); roll = ((2.46 * sin(a + 0.43) + 0.55 * sin(3 * a - 0.64)) * w.roll) / 3; tilt = w.tilt + 1.29 * cos(2 * a + 0.15) + 0.35 * cos(4 * a + 0.04); } void S; w.py = yaw; w.pr = roll; w.pt = tilt; w.bx = 0.01 * w.sway * (run ? 0.76 : 0.68) * (sin(a - 0.2) + 0.019 * sin(3 * a - 0.4)); w.bz = -0.0043 * cos(2 * a - 0.56); const hw = this.g.hw, cr = cos(roll * R); for (const l of this.leg) { l.hx = w.bx + l.s * hw * cos(yaw * R) * cr; l.hy = l.s * hw * sin(roll * R); l.hz = w.bz - l.s * hw * sin(yaw * R) * cr; } }
  walkFoot(w, l, t) { const u = (l.u = fr(l.s > 0 ? t : t - 0.5)), end = w.end; const f = (l.f = max(0, (u - end) / (1 - end))); const { reach, slow, step, push, land, heel } = w; const flat = 0.092 - 0.02 * slow, roll = (0.5 + 0.113 * slow) * 0.5; let p; if (u < flat) p = -(land + 4.25 * reach) * (1 - u / flat) ** 1.83; else if (u < roll) p = 0; else { const m = 0.5 - roll, D = 1 - roll, dl = w.dbl; const at = (i) => (m + dl + i * (1 - end)) / D; /* 歩幅が広いほど踵を早く上げる。後ろ足が届いて腰が下がらない */ p = arc([0, 0, (0.3 * m) / D, (0.014 + 0.008 * heel) * push, (0.63 * m) / D, (0.033 + 0.1 * heel) * push, (0.83 * m) / D, (0.098 + 0.15 * heel) * push, m / D, (0.278 - 0.08 * slow + 0.06 * reach + 0.19 * heel) * push, (m + 0.57 * dl) / D, (0.78 - 0.15 * slow + 0.017 * reach + 0.1 * heel) * push, at(0), 1.22 * push, at(0.112), 1.315 * push, at(0.265), 1.04 * push, at(0.41), 0.56 * push, at(0.55), 0.21 * push, at(0.71), -0.53 * land, at(0.92), -1.17 * (land + 4.25 * reach), 1, -(land + 4.25 * reach)], (u - roll) / D); }
    const o = this.sole(p, f, false, l); l.p = p; l.yo = l.s * w.toe; const az = l.yo * R; let z = (0.435 + 0.016 * reach) * step - 2 * step * u + 2 * step * arc([0, 0, 0.12, 0.043, 0.28, 0.228, 0.49, 0.535, 0.69, 0.805, 0.85, 0.951, 1, 1], f); z += 0.015 * step * w.quick * ease(f / 0.25) * ease((0.8 - f) / 0.42); l.rx = o.z * sin(az); l.rz = o.z * cos(az); l.x = l.s * (w.width * 0.5 + w.sweep * sin(PI * f) ** 2) + l.rx; l.z = z + l.rz; return l; }
  walkY(w, t) {
    const [A, B] = this.leg; const load = 16, bend = 5, ic = 6; for (const l of this.leg) this.walkFoot(w, l, t); this.pelvis(w, t, false); for (const l of this.leg) l.goal = this.height(l, arc([0, ic, 0.23, load, 0.32, 0.96 * load, 0.56, bend + 2, 0.705, bend, 0.85, bend + 2, 1, bend + 8], min(1, l.u / 0.5)));
    // 支持脚の膝角から骨盤の高さを決め、次の接地の高さへなめらかにつなぐ
    const lead = A.u < B.u ? A : B; let y = lead.goal; if (lead.u > 0.4075) { const c = 0.5 - lead.u; y = lerp(y, w.strike + 0.07 * c, ease(1 - c / 0.0925)); } if (lead.u < 0.042) y = lerp(min(y, w.strike - 0.07 * lead.u), y, ease(lead.u / 0.042));
    for (const l of this.leg) if (l.u > 0.41 && l.f < 0.17) { const q = l.u / 0.5; const ramp = ease((q - 0.82) / 0.13) * (1 - ease(l.f / 0.17)); const cap = this.height(l, 4 + 9 * ease((q - 0.87) / 0.21) + 13 * ease((l.u - 0.5) / w.dbl)); y = lerp(y, -softmax(-y, -cap, 0.004), ramp); } for (const l of this.leg) if (!l.f) y = min(y, this.height(l, 4)); return y;
  }
  /** 歩き: 骨盤の高さは半周期ぶんを先に求め、周期のままならして急な加速を消す */
  walk(w, t) {
    const N = 24, key = Math.round(w.v * 20); let q = (this.yt ||= new Map()).get(key); if (!q) { const top = []; const a = Array.from({ length: N }, (_, i) => { const y = this.walkY(w, (i / N) * 0.5); top[i] = min(...this.leg.map((l) => (l.f ? 9 : this.height(l, 5)))); return y; }); const m = a.reduce((x, y) => x + y) / N; const soft = (a, i) => { let n = 0, d = 0; for (let j = -6; j <= 6; j++) { const g = Math.exp((-j * j) / 9.5); n += g * a[(i + j + N) % N]; d += g; } return n / d; }; const b = a.map((_, i) => m + (soft(a, i) - m) * 0.92 - 0.002);
      // ならした後も、支える脚の膝が伸び切らない高さに収める
      const ex = b.map((y, i) => max(0, y - top[i])), wide = ex.map((_, i) => max(...[-2, -1, 0, 1, 2].map((j) => ex[(i + j + N) % N]))); q = b.map((y, i) => y - soft(wide, i)); this.yt.set(key, q);
      // 離地の瞬間の膝の角度。振り出しはここから曲げ始める
      const te = w.end; this.walkFoot(w, this.leg[0], te); this.pelvis(w, te, false); q.k0 = this.knee(this.leg[0], q[Math.round(fr(te * 2) * N) % N]); }
    this.walkY(w, t); const y = loop(q, t * 2);
    for (const l of this.leg) if (l.f) { const f = l.f, k = w.flex - 3.2 * w.quick; const ph = f + 0.027 * w.quick * w.quick * ease(f / 0.18) * ease((1 - f) / 0.55); const want = y - this.height(l, arc([0, q.k0, 0.095, max(k * 0.81, q.k0 + 5), 0.26, k, 0.4, k * 0.9, 0.62, k * 0.55, 0.86, 10, 0.96, 5, 1, 6], ph)); const floor = (0.0155 + 0.002 * ease((f - 0.24) / 0.22) * ease((0.77 - f) / 0.23)) * arc([0, 0, 0.2, 1.28, 0.48, 1, 0.63, 1.03, 0.82, 0.56, 1, 0], f); l.y += softmax(floor, want, 0.0045 * ease(f * 10) * ease((1 - f) * 10) + 1e-7); }
    w.y = y;
  }
  runFoot(w, l, t) { const u = (l.u = fr(l.s > 0 ? t : t - 0.5)), end = w.end, sp = w.sprint; const f = (l.f = max(0, (u - end) / (1 - end))); const land = w.land; const p = arc([0, -land, 0.165 * end, 0, (0.5 - 0.135 * sp) * end, 0, (0.63 - 0.135 * sp) * end, 4 + 4 * sp, (0.81 - 0.045 * sp) * end, 26 + 3 * sp, 0.915 * end, 44, end, w.push + 7, end + 0.139 * (1 - end), w.push + 24, end + 0.3 * (1 - end), w.push + 13, end + 0.5 * (1 - end), 30, end + 0.72 * (1 - end), 4, end + 0.92 * (1 - end), -land - 3, 1, -land], u); const o = this.sole(p, f, true, l); l.p = p; l.yo = l.s * w.toe * 0.72; const az = l.yo * R; let z = 2 * w.step * ((0.327 + 0.042 * ease((w.v - 3.25) / 0.53) + 0.01 * sp) * end - u + arc([0, 0, 0.12, 0.014 + 0.039 * sp, 0.28, 0.115 - 0.01 * sp, 0.48, 0.457, 0.7, 0.793, 0.88, 0.955, 1, 1], f)); z += this.L * 1.15 * (0.063 + 0.0013 * (w.flex - 85)) * ease(f / 0.284) * ease((0.62 - f) / 0.3); l.rx = o.z * sin(az); l.rz = o.z * cos(az); l.x = l.s * (w.width * 0.5 + w.sweep * sin(PI * f) ** 2) + l.rx; l.z = z + l.rz; return l; }
  /** 走りの重心の高さ。接地中は床反力の山、浮遊中は重力だけの放物線。骨盤は、脚の振りで重心がずれるぶん (com) を足した高さに置く */
  runY(w, t) { return this.runC(w, t) + (w.com ? loop(w.com, t * 2) : 0); }
  runC(w, t) { const T = w.T, tc = T * w.end, air = T * 0.5 - tc, dt = fr(t * 2) * 0.5 * T, hop = 0.67 * w.hop * G9; return w.strike + (dt <= tc ? hop * ((-air * dt) / 2 - (dt * dt) / 2 + (T / 4) * (dt - (tc / PI) * sin((PI * dt) / tc))) : hop * 0.5 * (dt - tc) * (T * 0.5 - dt)); }
  /** 脚の重さで決まる、骨盤から見た重心の高さ (体重を 1 として) */
  legs(y) { const { l1, l2 } = this.g; let m = 0; for (const l of this.leg) { const k = this.knee(l, y), a = l.y - l.hy - y, th = atan2(l.z - l.hz, -a) + atan2(l2 * sin(k * R), l1 + l2 * cos(k * R)), kn = -l1 * cos(th); m += 0.1615 * l.hy + 0.1043 * kn + 0.0264 * kn + 0.0346 * a; } return m; }
  run(w, t) {
    const key = Math.round(w.v * 10); w.com = (this.ct ||= new Map()).get(key); if (!w.com) { const N = 24, m = new Float64Array(N); w.com = null; for (let n = 0; n < 4; n++) { this.runEnds(w); const q = Array.from({ length: N }, (_, i) => { this.runPose(w, (i / N) * 0.5); return this.legs(w.y); }); for (let i = 0; i < N; i++) m[i] += (q[0] - q[i] - m[i]) * (n ? 0.8 : 1); w.com = m; } /* 接地の衝撃で足が急に止まるぶんまで骨盤に返すとカクつくので、ならす */ const g = [0.36, 0.24, 0.08]; const s = m.map((_, i) => g.reduce((a, k, j) => a + k * (j ? m[(i + j) % N] + m[(i - j + N) % N] : m[i]), 0)); w.com = s.map((x) => 0.9 * (x - s[0])); this.ct.set(key, w.com); }
    this.runEnds(w); this.runPose(w, t);
  }
  runPose(w, t) {
    for (const l of this.leg) this.runFoot(w, l, t); this.pelvis(w, t, true); const y = this.runY(w, t);
    // 遊脚は足の位置ではなく、太ももと膝の角度で振る。離地と接地の角度・速さにつなぐので、脚だけが跳ね上がらない
    for (const l of this.leg) if (l.f) { const f = l.f, e = w.ends, o = (this._o ||= {}); const kn = arc([0, e.k0, 0.13, max(e.k0 + 4, 0.44 * w.flex), 0.33, 0.83 * w.flex, 0.49, w.flex, 0.66, 0.8 * w.flex, 0.82, 0.47 * w.flex, 0.945, 14, 1, e.k1], f, e.dk0, 70), th = arc([0, e.t0, 0.67, w.knee, 1, e.t1], f, e.dt0, -3.6 * (w.knee - e.t1)); this.swing(l, y, th, kn);
      // 足首は軽く伸ばす。つま先が床に触れない範囲で
      const want = this.shin(l, y) + arc([0, 6, 0.33, 9, 0.7, 1, 1, 0], f); const b = ease(f / 0.19) * ease((1 - f) / 0.26); l.p = lerp(l.p, want, b); this.sole(l.p, f, true, o); l.toe = o.toe; l.y = max(o.y + this.L * 0.05 * ease(f / 0.1) * ease((1 - f) / 0.13), l.y); }
    w.y = y;
  }
  /** 太ももの前後の角度 (前 = 正) と膝の角度から足首を置く。左右の位置は変えない */
  swing(l, y, th, kn) { const { l1, l2 } = this.g; const d2 = l1 * l1 + l2 * l2 + 2 * l1 * l2 * cos(kn * R), x = l.x - l.hx, h = sqrt(max(d2 - x * x, 0.01)), a = th * R - atan2(l2 * sin(kn * R), l1 + l2 * cos(kn * R)); l.y = y + l.hy - h * cos(a); l.z = l.hz + h * sin(a); }
  /** 走りの離地・接地の瞬間の太ももと膝の角度。離地は、そのとき動いている速さも (遊脚 1 回ぶんを 1 とした傾き) */
  runEnds(w) { const [l] = this.leg, { l1, l2 } = this.g, e = (w.ends ||= {}), h = 0.004; const at = (u) => { this.runFoot(w, l, u); this.pelvis(w, u, true); const y = this.runY(w, u), k = this.knee(l, y); return [k, atan2(l.z - l.hz, y + l.hy - l.y) / R + atan2(l2 * sin(k * R), l1 + l2 * cos(k * R)) / R]; }; const a = at(w.end - h), b = at(w.end - 1e-5), c = at(0), q = (1 - w.end) / h; e.k0 = b[0]; e.t0 = b[1]; e.dk0 = (b[0] - a[0]) * q; e.dt0 = (b[1] - a[1]) * q; e.k1 = c[0]; e.t1 = c[1]; }
  /** 脛の前後の傾き (後ろへ流れる = 正) */
  shin(l, y) { const { l1, l2 } = this.g; const X = l.x - l.hx, Y = l.y - l.hy - y, Z = l.z - l.hz; const h = hypot(X, Y), D = min(hypot(h, Z), l1 + l2 - 1e-4); return (acos(clamp((l2 * l2 + D * D - l1 * l1) / (2 * l2 * D), -1, 1)) - atan2(Z, h)) / R; }
  set(v, run) {
    const S = this.st, w = ((this.w ||= [{}, {}])[run ? 1 : 0]), T = (this.tm = this.timing(v, this.tm)); const j = clamp((v - 2.6) / 3), q = clamp((v - 5.6) / 2.4); w.v = v; w.lag = S.lag; w.side = S.side; if (run) { w.T = T.rT; w.end = T.end; w.sprint = ease((v - 6) / 2) * 0.8; w.width = 0.01 * max(5, S.width * 0.75); w.sweep = 0.01 * S.sweep; w.toe = S.toe; w.land = max(1, 10 - 4 * j - 4 * q) + 8.55 - 5.2 * ease((lerp(88, 112, j) - 80) / 27); w.push = 48 + 4 * j; w.flex = lerp(82, 98, j) + 9 * q + 0.38 * (S.flex - 60); w.knee = lerp(46, 64, j) + 10 * q + 0.7 * (S.flex - 61); w.sway = 0.62 * S.sway; w.roll = 0.82 * S.roll; w.yaw = 0.7 * S.yaw + 2.8 + 1.4 * q; w.tilt = 5 + 2 * j + 3 * q + S.rtilt; w.lean = lerp(7, 12.5, j) + 7.5 * q + (S.lean - 4) * 0.46 + S.rlean; w.twist = 0.65 * S.twist + 3.6 + 1.6 * q; w.arm = lerp(24, 34, j) + 9 * q + 0.31 * (S.arm - 16) + S.rarm; w.elbow = lerp(68, 82, j) + 6 * q + 0.18 * (S.elbow - 20) + S.relbow; w.spread = 8 + 0.21 * S.spread + S.rspread; w.gaze = S.gaze * 0.48 + 1; w.hop = S.hop; }
    else { w.T = T.wT; w.dbl = T.dbl; w.end = 0.5 + T.dbl; w.width = 0.01 * S.width; w.sweep = 0.01 * S.sweep; w.toe = S.toe; const a = clamp(v / 1.3); w.flex = lerp(48, S.flex, a); w.sway = S.sway; w.roll = S.roll * lerp(0.5, 1, a); w.yaw = S.yaw * a; w.tilt = S.tilt; w.lean = S.lean; w.twist = S.twist * a; w.arm = S.arm * a; w.elbow = S.elbow; w.spread = S.spread; w.gaze = S.gaze; }
    w.step = (v * w.T) / 2; if (!run) { const r = w.step / this.L, vs = v / this.k; w.reach = ease((r - 0.67) / 0.21); w.heel = ease((r - 0.5) / 0.32); w.slow = ease((1.04 - vs) / 0.32); w.quick = ease((r - 0.77) / 0.27) * ease((vs - 1.08) / 0.45); w.land = 15 * (1 - 0.37 * ease((0.66 - r) / 0.098)); w.push = 48 * lerp(0.55, 1, ease(r / 0.6)); }
    // 接地の瞬間の骨盤の高さ (1 周期ごとに同じ値へ戻す基準)
    const [A] = this.leg; if (run) this.runFoot(w, A, 0); else this.walkFoot(w, A, 0); this.pelvis(w, 0, run); w.strike = this.height(A, run ? 18.2 : 6); return w;
  }
  /** 走りの背骨の横の曲げ。骨盤の傾き・ひねり・前傾で頭が横へ振れるぶんを、骨盤から頭まで積み上げて求め、背骨で少しずつ打ち消す */
  steady(w, tw, lean) { const q = this.g.sp, n = q.length - 1; let u = -sin(w.pr * R) + sin(w.pt * R) * sin(w.py * R), x = q[0] * u, d = 0; for (let k = 1; k <= n; k++) { u += (((lean - w.pt) * R) / n) * sin(lerp(w.py, tw, k / n) * R); x += q[k] * u; d += (q[k] * k) / n; } return (x + 0.15 * w.bx - 0.0035 * this.st.side * clamp(w.bx / (0.01 * w.sway), -1, 1)) / d / R; }
  /** 腰をよく振るキャラ用。背骨の骨の前後のずれと、腰の骨そのものの横の動き hx も入れて、頭の横の動きを腰の振りの k 倍に収める曲げを求める */
  still(w, tw, lean, hx, k = 0.8) { const q = this.g.sv, n = q.length - 1; let u = -sin(w.pr * R) + sin(w.pt * R) * sin(w.py * R), x = hx + q[0][0] * u + q[0][1] * sin(w.py * R), d = 0; for (let i = 1; i <= n; i++) { const a = sin(lerp(w.py, tw, i / n) * R); u += (((lean - w.pt) * R) / n) * a; x += q[i][0] * u + q[i][1] * a; d += (q[i][0] * i) / n; } return (x - k * w.bx) / d / R; }
  /** 上半身と結果を姿勢の配列へ。o[0..] は一時置き場 */
  emit(w, t, run, p) {
    const g = this.g, s = g.s, S = this.st, a = t * TAU; const tw = w.twist * cos(a - TAU * w.lag); const lean = w.lean + (run ? -3.25 * cos(2 * a + 0.88) : 0.65 * cos(2 * a - 0.92)); const side = -w.side * sin(a - 0.22);
    const cp = cos(w.pt * R), sp = sin(w.pt * R), oy = g.hy * cp - g.hz * sp, oz = g.hy * sp + g.hz * cp; p[KI.hx] = (w.bx + oy * sin(w.pr * R) - oz * sin(w.py * R)) / s; p[KI.hy] = (w.y - oy - g.hipY) / s; p[KI.hz] = (w.bz - oz) / s; p[KI.hrx] = w.pt; p[KI.hry] = w.py; p[KI.hrz] = w.pr; p[KI.sx] = lean - w.pt + S.post[0]; p[KI.sy] = tw - w.py; p[KI.sz] = S.head ? this.still(w, tw, lean + S.post[0], p[KI.hx] * s) : run ? this.steady(w, tw, lean + S.post[0]) : side - w.pr; p[KI.nx] = w.gaze + 0.68 * sin(2 * a - 0.56) + S.post[1]; p[KI.ny] = 0; p[KI.nz] = -0.7 * (w.pr + p[KI.sz]) + S.post[2];
    for (const l of this.leg) { const L = l.s > 0; p[L ? KI.lfx : KI.rfx] = l.x / s; p[L ? KI.lfy : KI.rfy] = (l.y - g.a - sin(clamp(l.p * R, 0, 1.3)) * 0.115 * s) / s; p[L ? KI.lfz : KI.rfz] = l.z / s; p[L ? KI.lfp : KI.rfp] = l.p; p[L ? KI.lfo : KI.rfo] = l.yo; p[L ? KI.lft : KI.rft] = l.toe - l.p + clamp(l.p, 0, 55) * 0.75;
      // 腕: 上腕と前腕の振りを別々の位相で決め、手の位置へ直す。肘は振り戻しで遅れて伸びる
      const b = TAU * l.u, amp = w.arm + l.s * S.bias; let arm, el; if (run) { arm = 19 + S.rback + amp * cos(b + 0.14) + 2.4 * sin(2 * b - 0.25); el = w.elbow - min(14, 0.3 * w.elbow) * cos(b - 0.16) - 4 * sin(2 * b); } else { arm = 4 + 0.08 * w.elbow + amp * cos(b - 0.22) + 0.066 * amp * sin(2 * b - 0.65); el = w.elbow - min(0.43 * w.elbow, 0.59 * amp) * cos(b - 0.55) - 1.1 * sin(2 * b - 0.6); }
      const th = (arm - lean) * R, ph = (arm - lean - el) * R, [u1, u2] = g.arm; const ou = (w.spread - 1.4 * cos(2 * b)) * R, inn = (run ? 11 : 3) * R; const y = -u1 * cos(th) - u2 * cos(ph), z = -u1 * sin(th) - u2 * sin(ph), x = u1 * sin(ou) + u2 * (sin(ou * 0.5) * cos(ph) - sin(inn) * max(0, -sin(ph))); const m = hypot(y, z) || 1e-3; const P = L ? 'l' : 'r'; p[KI[P + 'a']] = 0; p[KI[P + 'e']] = atan2(y, z) / R; p[KI[P + 'as']] = x / m; p[KI[P + 'r']] = hypot(m, x) / (u1 + u2); p[KI[P + 'ba']] = -20 * l.s; p[KI[P + 'be']] = clamp(atan2(-cos(ph), -sin(ph)) / R + (run ? 112 : 78), -40, run ? 168 : 80); p[KI[P + 'c']] = run ? 0.96 : 0.44; }
    return p;
  }
  /** 姿勢 p を位相 t・速さ v の歩き/走りにする。tmp は同じ長さの作業用 */
  sample(p, tmp, t, v, base) { v = max(v, 0.35); const k = this.timing(v, this.tm ||= {}).run; if (k < 1) { const w = this.set(v, false); this.walk(w, t); p.set(base); this.emit(w, t, false, p); } if (k > 0) { const q = k < 1 ? tmp : p; const w = this.set(v, true); this.run(w, t); q.set(base); this.emit(w, t, true, q); if (q === tmp) for (let i = 0; i < p.length; i++) p[i] += (q[i] - p[i]) * k; } return p; }
  /** その位相で足が床に着いているか */
  contact(i, t, v) { const T = this.timing(v, this.tm ||= {}); const u = fr(i ? t - 0.5 : t); return u < (T.run > 0.5 ? T.end : 0.5 + T.dbl); }
}
