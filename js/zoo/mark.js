// 親の印: 合体で生まれた子の頭に付く、親の族のおもかげ (形は tools/zoo/marks.mjs)。載せる所は頭かざりと同じ
import * as T from '../../lib/three.min.js';
import { zooBody, zooMat, wear, micro, EMPTY } from './body.js';
import { zooU, depthZ } from './stand.js';
import { palOf } from './fuse.js';
const H = { matrix: new T.Matrix4() }, R = new T.Matrix4(), A = new T.Matrix4(), B = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3();
export class Mark {
  /** c: 付ける相手 (Foe / Pal) */
  constructor(c, fam) {
    this.fam = fam; this.c = c; this.b = zooBody('mk_' + fam); const pal = c.mon?.mc || c.mon?.pal || palOf(c.mon?.k || c.type || c.kind), q = 0.95 / Math.max(0.05, ...pal[0]); const u = (this.u = zooU(c.seed || 0, pal[0].map((x) => x * q), pal)); for (const k of ['uF', 'uD', 'uAur', 'uOc']) if (c.u[k]) u[k] = c.u[k]; u.uEz = { value: new T.Vector4() }; u.uE.value.set(1, 0, 0, 0);
    this.m = new T.Mesh(EMPTY, zooMat(u)); this.m.renderOrder = 5; this.m.frustumCulled = false; this.d = this.m.userData.depth = depthZ(u); /* 影は、体といっしょに描かれる */ this.t = Math.random() * 9; this.sw = 0; c.m.add(this.m); this.at = [0, 0, 0];
  }
  /** 体の動きのあとで: 載せる所を写し、動く部分をまわす。seat: js/game/hats.js の seat */
  update(dt, seat) {
    const b = this.b, c = this.c, u = this.u; if (!b.geo) return; if (this.m.geometry === EMPTY) { this.m.geometry = b.geo; u.uExt.value = b.H.ext; micro(u, b.H); } wear(u, b);
    this.t += dt; u.uS.value.w = c.pos.y; seat(c, H, ''); /* 頭の小さな子には、飾りだけを大きめに */ this.k ||= Math.min(1.7, Math.max(1, (0.235 * (c.zo ? c.K.h * c.sz : c.h || 1)) / Math.max(0.05, S.setFromMatrixScale(H.matrix).x))); const O = u.uB.value; O[0].copy(H.matrix); const N = b.H.bones, t = this.t, k = b.H.mv; const mv = c.mv || 0, air = c.air ? 1 : 0; this.sw += ((mv * 0.6 + air * 0.5) - this.sw) * Math.min(1, dt * 5);
    for (let i = 1; i < N.length; i++) { const q = N[i], s = q.n === 'eL' ? -1 : 1; let x = 0, y = 0, z = 0; const K = this.k || 1; if (k === 'orbit') y = t * 0.75; else if (k === 'key') { if (q.n === 'spin') y = t * 1.5 + Math.sin(t * 6) * 0.12; } else if (k === 'ear') { const f = Math.max(0, Math.sin(t * 0.9 + s) - 0.94) * 9; x = -this.sw * 0.35; z = s * (0.06 * Math.sin(t * 1.7 + s) - this.sw * 0.18 - f * 0.4); } else if (k === 'flap') { const a = 0.14 + this.sw * 0.5; z = s * a * Math.sin(t * (3 + this.sw * 9)); y = -s * 0.1 * Math.sin(t * 2.1); } else if (k === 'sway') { x = 0.07 * Math.sin(t * 2.3 + s) - this.sw * 0.22; z = 0.06 * Math.sin(t * 1.9 + s * 1.3); }
      R.makeRotationFromEuler(E.set(x, y, z, 'YXZ')); A.compose(P.set(...q.at), Q.setFromEuler(E.set(b.H.tilt || 0, 0, (b.H.tilt || 0) * 0.5)), S.setScalar(K)); const ax = b.H.ax; /* ななめの軸でまわす */ if (ax) A.multiply(B.makeRotationX(ax)).multiply(R).multiply(B.makeRotationX(-ax)); else A.multiply(R); A.multiply(B.makeTranslation(-q.at[0], -q.at[1], -q.at[2])); O[i].multiplyMatrices(O[0], A); }
    if (k === 'orbit') { const bob = Math.sin(t * 1.7) * 0.05; O[1].multiply(B.makeTranslation(0, bob, 0)); }
  }
  dispose() { this.c.m.remove(this.m); this.m.material.dispose(); this.d.dispose(); }
}
