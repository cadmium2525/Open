// はじめからいる敵 (遺跡守・影コウモリ・鎧騎士・ミミック) と、物語・迷宮の主の体。
// 動きは js/game の「部位ごとの行列」(f.B) のまま。焼いた体 (assets/zoo) には立ち姿 (H.pt) が書いてあるので、その逆をかけて着せる
import * as T from '../../lib/three.min.js';
import { G } from '../render/engine.js';
import { zooBody, paintMat, wear, fur, micro, EMPTY } from './body.js';
import { zooU, depthZ } from './stand.js';
import { damp } from '../core/util.js';
const ID = { golem: 'o_golem', bat: 'o_bat', knight: 'o_knight', mimic: 'o_mimic', slime: 'o_slime', wisp: 'o_wisp', boss: 'nocturne' }, LORD = new Set(['nocturne', 'fine', 'glaciel', 'reverie', 'sakuya', 'alba', 'ambros', 'machine', 'grimoire']);
/** 先に取りよせておく体 */
export const OLDS = ['o_slime', 'o_wisp', 'o_golem', 'o_bat', 'o_knight', 'o_mimic'];
/** 種類と、主の形の名前から、焼いた体の名前を決める */
export const oldId = (k, mdl, lord) => (k === 'slime' && lord ? null : mdl ? (LORD.has(mdl) ? mdl : null) : ID[k] || null);
/** 敵の種類の並び (と、その階の主) から、使う体の名前を集める */
export const bodies = (kinds, L) => { const S = new Set(), one = (t) => { const k = t.split('_')[0]; S.add(oldId(k) || k); }; kinds.forEach(one); if (L) { const k = L.foe[0].split('_')[0], q = oldId(k, L.mdl, 1); if (q) S.add(q); if (L.minions) one(L.minions[0]); } return [...S]; };
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1);
const SNOW = [0.80, 0.87, 0.95], c01 = (x) => Math.max(0, Math.min(1, x));
/** 部位の行列を持たないもの (はねるしずく・ただようあかり) の、のびちぢみ */
const puff = { o_slime: (U, m) => m.makeScale(U.x * U.z, U.y * U.z, U.x * U.z), o_wisp: (U, m) => { m.makeScale(U.x * U.z, U.y * U.z, U.x * U.z); m.elements[13] = 1.15 * U.z * (1 - U.y); return m; } };
/** 部位の立ち姿の逆 */
function plan(H) { const o = new Array(H.bones.length).fill(null), s = H.pt.s; for (const [i, w] of Object.entries(H.pt.W)) { const k = H.ix[w[0]], r = w.slice(1, 10), t = w.slice(10); if (k !== undefined) o[k] = { i: +i, inv: new T.Matrix4().set(r[0] * s, r[1] * s, r[2] * s, t[0], r[3] * s, r[4] * s, r[5] * s, t[1], r[6] * s, r[7] * s, r[8] * s, t[2], 0, 0, 0, 1).invert() }; } return o; }
/** 体を着せる: f.u に値を足し、[形, 材質, 影の材質] を返す */
export function dress(f, id) { const u = f.u, z = zooU(f.seed, f.col, [[0.5, 0.5, 0.5], [0.8, 0.8, 0.8], [0.8, 0.4, 0.2]]); for (const k of ['uB', 'uExt', 'uPal', 'uEy', 'uEz', 'uTd', 'uTc', 'uTw', 'uTx', 'uEc', 'uLd', 'uPo', 'uKey']) u[k] = z[k]; f.bk = zooBody(id); f.Z = u.uB.value; return [EMPTY, paintMat(u), depthZ(u)]; }
/** 毎こま、部位の動きのあとに呼ぶ */
export function fit(f, dt) {
  const bk = f.bk, u = f.u; if (!bk.geo) return; const H = bk.H, own = (H.own ||= plan(H)), P = u.uPal.value, old = bk.id.startsWith('o_');
  if (f.m.geometry !== bk.geo) { f.m.geometry = bk.geo; u.uExt.value = H.ext; micro(u, H); H.pal.forEach((c, i) => P[i].set(...c)); if (old && u.uE.value.y > 0.5) P[1].set(...SNOW); }
  /* 迷宮の石は、少し青く暗い */ if (bk.id === 'o_golem') { const k = u.uF.value.w > 0.5; P[0].set(H.pal[0][0] * (k ? 0.70 : 1), H.pal[0][1] * (k ? 0.74 : 1), H.pal[0][2] * (k ? 0.82 : 1)); } if (old) { const c = u.uC.value, nat = Math.abs(c.x - 1) + Math.abs(c.y - 0.55) + Math.abs(c.z - 0.2) < 0.03; /* 色ちがいでない子は、絵のままの色 */ if (puff[bk.id]) { P[0].copy(c).multiplyScalar(0.95); P[1].set(c01(0.62 + c.x * 0.4), c01(0.62 + c.y * 0.4), c01(0.62 + c.z * 0.4)); if (bk.id === 'o_slime') P[2].set(0.10 + c.y * 0.55, 0.06 + c.z * 0.42, 0.12 + c.x * 0.62); else P[2].copy(c); (f.Y ||= [new T.Matrix4()]); puff[bk.id](u.uS.value, f.Y[0]); } else P[2].copy(c); if (nat) for (let i = bk.id === 'o_golem' ? 1 : 0; i < (u.uE.value.y > 0.5 ? 1 : 3); i++) P[i].set(...H.pal[i]); if (bk.id === 'o_wisp') u.uEz.value.w = 0.40 * u.uE.value.x; }
  wear(u, bk); fur(f.m, u, bk, f.sz); if (f.frozen > 0 && f.fz1) return; f.fz1 = 1; const tm = G.uTime.value + f.seed, Z = f.Z;
  /* まばたきと、怒った目 */ if ((f.blT = (f.blT ?? 2) - dt) < -0.12) f.blT = 1.5 + Math.random() * 3.5; const E = u.uEy.value; E.x = damp(E.x, f.dead || f.st === 'stun' ? 0.75 : f.blT < 0 ? 1 : 0, 30, dt); E.y = damp(E.y, f.aggro && !f.mon ? 0.7 : 0.12, 8, dt); E.z = damp(E.z, f.st === 'dive' || f.st === 'cry' ? 0.8 : 0, 12, dt);
  /* はねる・進むのに遅れてゆれる */ { const W = (f.wv1 ||= { x: 0, v: 0 }), a = (f.vel?.y || 0) * 0.045 + Math.hypot(f.vel?.x || 0, f.vel?.z || 0) * 0.03, h = Math.min(dt, 0.033); W.v += ((a - W.x) * 130 - W.v * 9) * h; W.x = Math.max(-0.7, Math.min(0.7, W.x + W.v * h)); f.wx1 = W.x; f.wz1 = W.v * 0.01; }
  H.bones.forEach((b, i) => { const o = own[i]; if (o) { Z[i].multiplyMatrices((f.B || f.Y)[o.i], o.inv); return; } if (b.p < 0) { Z[i].identity(); return; } const s = b.n.endsWith('L') ? -1 : 1, a = b.at; let x = 0, y = 0, z = 0; if (/^wing/.test(b.n)) { z = s * (Math.sin(tm * 1.7) * 0.10 - 0.03); y = s * Math.sin(tm * 1.1) * 0.05; } else if (/^fan/.test(b.n)) z = s * Math.sin(tm * 1.7 - 0.9) * 0.13; else if (/^t\d/.test(b.n)) { x = Math.sin(tm * 2.0 - i * 0.8) * 0.13 + u.uD.value.z * 0.22; z = Math.cos(tm * 1.7 - i * 0.9) * 0.14; } else if (/^ear/.test(b.n)) { x = Math.sin(tm * 4.3 + i * 1.9) * 0.14 - u.uD.value.z * 0.35; z = Math.sin(tm * 3.6 + i * 2.6) * 0.17; } else { const k = b.k ?? 0.5; x = (Math.sin(tm * 1.3 + i) * 0.07 + 0.02) * k - f.wx1 * k; z = Math.sin(tm * 1.05 + i * 2) * 0.08 * k + f.wz1 * k; } _m.compose(_p.set(a[0], a[1], a[2]), _q.setFromEuler(_e.set(x, y, z)), _s); const e = _m.elements; e[12] -= e[0] * a[0] + e[4] * a[1] + e[8] * a[2]; e[13] -= e[1] * a[0] + e[5] * a[1] + e[9] * a[2]; e[14] -= e[2] * a[0] + e[6] * a[1] + e[10] * a[2]; Z[i].multiplyMatrices(Z[b.p], _m); });
}
