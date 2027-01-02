// 横笛を吹く: 歌口を下唇に当て、両手の指先を穴にのせる。手首の位置は「指先が穴に届くところ」から逆に求めるので、指と笛がずれない
import * as T from '../../lib/three.min.js';
import { KI } from './rig.js';
import { clamp, damp } from '../core/util.js';
const D = Math.PI / 180, V = (...a) => new T.Vector3(...a), Q = () => new T.Quaternion(), M = () => new T.Matrix4();
/** 穴の位置 (笛の軸にそった長さ m。0 が歌口)。左手が口に近いほう */
export const HOLES = [[0.145, 0.1665, 0.188], [0.249, 0.2705, 0.292]];
export const PIPE_R = 0.0118;
const F4 = ['Index', 'Middle', 'Ring', 'Little'], J3 = ['Proximal', 'Intermediate', 'Distal'], SIDE = [['left', 1], ['right', -1]];
const _e = new T.Euler(), _q = Q(), _v = V(), _m = M(), _n = M();
const rot = (x, y, z, o) => o.setFromEuler(_e.set(x * D, y * D, z * D, 'XYZ'));
/** 下唇の中央 (頭の骨から見て)。「お」の口で下へ動く、いちばん前の面から求める */
function lip(c) {
  if (c._lip) return c._lip; const B = c.base, [id, d] = c.d.morph.o, s = [].concat(c.h.ps), S = s.at(-1), hp = V(), L = []; for (let i = c.h.human.head; i >= 0; i = c.h.bones[i].p) hp.add(_v.fromArray(c.h.bones[i].t));
  let zm = -1e9; for (let j = 0; j < id.length; j++) { const o = id[j] * 4, x = B[o] * S, z = B[o + 2] * S; if (Math.abs(x) < 0.02 && Math.hypot(d[j * 3], d[j * 3 + 1], d[j * 3 + 2]) * S > 0.0015) { L.push([B[o + 1] * S + 1, z, d[j * 3 + 1]]); zm = Math.max(zm, z); } }
  let n = 0, y = 0; for (const q of L) if (q[1] > zm - 0.022 && q[2] < 0) { n++; y += q[0]; } return (c._lip = V(0, (n ? y / n : hp.y) - hp.y, zm - 0.002 - hp.z));
}
/** 手の向き・手首の位置・指の曲げかたを、笛の座標 (x: 顔から見て前 / y: 穴のある上 / z: 右手のほう) で求める */
function grip(c, S) {
  if (c._grip?.S === S) return c._grip; const G = { S, h: [] }, r = PIPE_R * S;
  SIDE.forEach(([sd, sg], i) => {
    const b = c.b, [tilt, skew] = i ? [52, -10] : [34, 12], a = tilt * D, Y = i ? V(-Math.cos(a), Math.sin(a), 0) : V(Math.cos(a), Math.sin(a), 0), Z = V(0, 0, -1), X = V().crossVectors(Y, Z); const q = Q().setFromRotationMatrix(_m.makeBasis(X, Y, Z)); q.multiply(Q().setFromAxisAngle(V(0, 1, 0), sg * skew * D)); const P = (f, j) => b[sd + f + J3[j]].position;
    /* 指先 (腹) の位置: 手首から見て、笛の向きの座標で */
    const tip = (f, [u, w, x], sp) => { const o = V(sg * 0.013, -0.0065, 0); rot(0, 0, -sg * x, _q); o.applyQuaternion(_q).add(P(f, 2)); rot(0, 0, -sg * w, _q); o.applyQuaternion(_q).add(P(f, 1)); rot(0, sp, -sg * u, _q); return o.applyQuaternion(_q).add(P(f, 0)).applyQuaternion(q); };
    const mid = [34, 52, 26], w = V(0, r, HOLES[i][1] * S).sub(tip('Middle', mid, 0)), fg = {};
    F4.forEach((f, k) => { let p = k === 3 && !i ? [20, 40, 20] : [34, 52, 26], sp = 0; if (k !== 1 && !(k === 3 && !i)) { const t = V(0, r, (k === 3 ? HOLES[i][2] + 0.0195 : HOLES[i][k]) * S).sub(w), er = (a, s) => tip(f, a, s).distanceTo(t) + 0.00004 * Math.abs(s); let be = er(p, sp); for (let st = 8; st > 0.2; st *= 0.72) for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const a = [clamp(p[0] + x * st, 0, 82), clamp(p[1] + y * st, 8, 95), 0], s = clamp(sp + z * st, -22, 22); a[2] = a[1] * 0.5; const e = er(a, s); if (e < be) { be = e; p = a; sp = s; } } } fg[f] = { p, sp }; });
    /* 親指: 笛の下がわを、うしろから支える */
    const tt = V(-0.55 * r, -0.95 * r, (HOLES[i][0] + (i ? 0.004 : -0.004)) * S).sub(w), th = (a) => { const o = V(sg * 0.014, 0.003, 0.004); rot(0, -sg * a[3], 0, _q); o.applyQuaternion(_q).add(P('Thumb', 2)); o.applyQuaternion(_q).add(P('Thumb', 1)); rot(a[0], -sg * a[1], -sg * a[2], _q); return o.applyQuaternion(_q).add(P('Thumb', 0)).applyQuaternion(q); }; let ta = [0, 10, 0, 12]; const er = (a) => th(a).distanceTo(tt) + 0.00003 * (Math.abs(a[0]) + Math.abs(a[1] - 10) + Math.abs(a[2])); let be = er(ta); for (let st = 10; st > 0.2; st *= 0.75) for (let n = 0; n < 8; n++) { const a = ta.slice(), j = n >> 1; a[j] = clamp(a[j] + (n & 1 ? st : -st), [-30, -35, -40, -5][j], [40, 45, 40, 50][j]); const e = er(a); if (e < be) { be = e; ta = a; } }
    G.h.push({ q, w, fg, ta, err: be });
  }); return (c._grip = G);
}
export class Pipe {
  /** c: 人の体 / m: 笛のメッシュ / sc: 笛の大きさ */
  constructor(c, m, sc = 1.06) { this.c = c; this.m = m; this.S = sc * c.scale; this.g = grip(c, this.S); this.lip = lip(c); this.k = 0; this.to = 1; this.sp = 5; this.f = [0, 0, 0, 0, 0, 0]; this.ft = [0, 0, 0, 0, 0, 0]; this.br = 0; this.brT = 0; this.t = 0; this.nod = 0; this.head = [6, 7, -5]; this.sway = 1; this.fq = Q(); this.fp = V(); this.qi = Q(); }
  /** closed: ふさぐ穴の数 (6: ぜんぶ / 0: ぜんぶ開く) */
  note(closed) { for (let i = 0; i < 6; i++) this.ft[i] = i < closed ? 0 : 1; this.nod = 1; }
  breath() { this.brT = 1; }
  /** 腕を解くまえ: 息と、ゆれと、頭の向き */
  pre(P, dt, look) {
    this.t += dt; this.k = clamp(this.k + clamp(this.to - this.k, -dt * this.sp, dt * this.sp)); const k = this.k, e = (this.e = k * k * (3 - 2 * k)), t = this.t, w = this.sway * e; for (let i = 0; i < 6; i++) this.f[i] = damp(this.f[i], this.ft[i], 30, dt); this.brT = Math.max(0, this.brT - dt / 0.5); this.br = damp(this.br, this.brT > 0.25 ? 1 : 0, this.brT > 0.25 ? 11 : 3.5, dt); this.nod = damp(this.nod, 0, 5, dt);
    const s1 = Math.sin(t * 1.35), s2 = Math.sin(t * 0.83 + 1), up = (q, v) => (P[KI[q]] += v); up('hx', 0.012 * s1 * w); up('hrz', 1.5 * s1 * w); up('sz', (-2.6 * s1 - 1) * w); up('sx', (1.4 * s2 - 4.5 * this.br) * w); up('hry', 2.6 * s2 * w); up('sy', 2 * s2 * w);
    const [hx, hy, hz] = this.head, g = (q) => P[KI[q]], L = look || [0, 0], m = (q, v) => (P[KI[q]] += (v - P[KI[q]]) * e); m('nx', hx + 2.4 * s2 - 7 * this.br + 3.2 * this.nod + (g('hrx') + g('sx')) * 0.8); m('ny', hy + 3 * s1 + (g('hry') + g('sy')) * 0.88); m('nz', hz - 1.8 * s1); return [L[0] * (1 - e), L[1] * (1 - e)];
  }
  /** 腕と指を、笛に合わせる。ri: 体の座標への行列 */
  post(R, ri) {
    const e = this.e, c = this.c, b = c.b, [a, l] = R.arm, S = this.S; if (e <= 0) { this.place(b); return; } const H = b.head.matrixWorld, hq = Q().setFromRotationMatrix(_m.multiplyMatrices(ri, H)), lp = this.lip.clone().applyMatrix4(_m);
    /* 笛の向き: 頭の右へ。先を少し下げ、少し前へ */
    const lo = 1 - e, z = V(-0.975, -0.135 + 1.5 * lo, 0.17 + 0.2 * lo).normalize().applyQuaternion(hq), y = V(0, 1, -0.12).applyQuaternion(hq); y.addScaledVector(z, -y.dot(z)).normalize(); const x = V().crossVectors(y, z), fq = this.fq.setFromRotationMatrix(_n.makeBasis(x, y, z)), P0 = this.fp.copy(lp).addScaledVector(x, PIPE_R * S * 0.75).addScaledVector(y, -PIPE_R * S * 0.3).add(_v.set(0, -0.34 * lo * R.s, 0.1 * lo * R.s)); /* 上げ下げの途中は、歌口を下にして、顔の前を横切らない */
    SIDE.forEach(([sd, sg], i) => {
      const h = this.g.h[i], k = i ? clamp(e * 1.15) : clamp(e * 1.5 - 0.5), ek = k * k * (3 - 2 * k), B = (n) => b[sd + n], SH = B('Shoulder'), U = B('UpperArm'), L = B('LowerArm'), HN = B('Hand'); if (ek <= 0) return;
      const qc = Q().setFromRotationMatrix(_m.multiplyMatrices(ri, SH.parent.matrixWorld)), br = this.br * 4; rot(0, -sg * (i ? 2 : 13), sg * ((i ? 5 : 4) + br), _q); SH.quaternion.slerp(_q, ek); SH.updateMatrixWorld(true); const qs = qc.clone().multiply(SH.quaternion), sh = V().setFromMatrixPosition(U.matrixWorld).applyMatrix4(ri);
      const t = h.w.clone().applyQuaternion(fq).add(P0), qh = fq.clone().multiply(h.q), d = t.sub(sh), len = clamp(d.length(), 0.3 * (a + l), 0.998 * (a + l)); d.normalize();
      const pole = (i ? V(-0.75, -0.8, -0.1) : V(0.42, -0.9, 0.3)).applyQuaternion(qc); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = clamp((a * a + len * len - l * l) / (2 * a * len), -1, 1), u = d.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca)).normalize(), f = d.clone().multiplyScalar(len).addScaledVector(u, -a).normalize();
      const N = sg > 0 ? V().crossVectors(f, u).normalize() : V().crossVectors(u, f).normalize(), X = u.clone().multiplyScalar(sg), qu = Q().setFromRotationMatrix(_m.makeBasis(X, N, V().crossVectors(X, N))), X2 = f.clone().multiplyScalar(sg), ql = Q().setFromRotationMatrix(_m.makeBasis(X2, N, V().crossVectors(X2, N)));
      const tw = ql.clone().invert().multiply(qh), an = 2 * Math.atan2(tw.x, tw.w), a2 = clamp(((an + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -2.2, 2.2); ql.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), a2 * 0.55)); qu.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), 0)); this.bend ||= []; this.bend[i] = [Math.acos(clamp(f.dot(V(sg, 0, 0).applyQuaternion(qh)), -1, 1)) / D, a2 / D, d.length() && len / (a + l)];
      U.quaternion.slerp(qs.invert().multiply(qu), ek); L.quaternion.slerp(qu.clone().invert().multiply(ql), ek); HN.quaternion.slerp(ql.clone().invert().multiply(qh), ek);
      F4.forEach((fn, j) => { const { p, sp } = h.fg[fn], up = j < 3 ? this.f[i * 3 + j] : 0; [[sp, p[0] - 17 * up], [0, p[1] - 9 * up], [0, p[2] - 4 * up]].forEach(([y_, z_], n) => { const o = b[sd + fn + J3[n]]; if (o) o.quaternion.slerp(rot(0, y_, -sg * z_, _q), ek); }); });
      J3.forEach((n, j) => { const o = b[sd + 'Thumb' + n]; if (o) o.quaternion.slerp(j ? rot(0, -sg * h.ta[3], 0, _q) : rot(h.ta[0], -sg * h.ta[1], -sg * h.ta[2], _q), ek); });
    }); this.place(b);
  }
  /** 笛は、いつも右手の中にある */
  place(b) { const h = this.g.h[1], H = b.rightHand; H.updateWorldMatrix(true, false); const qi = this.qi.copy(h.q).invert(), q = Q().setFromRotationMatrix(H.matrixWorld), p = h.w.clone().negate().applyQuaternion(qi).applyMatrix4(H.matrixWorld); this.m.position.copy(p); this.m.quaternion.copy(q.multiply(qi)); this.m.scale.setScalar(this.S); }
}
