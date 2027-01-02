// 戦わないモンスターの姿 (図鑑・預かり所の庭・見本)。形と動きは、戦うモンスターと同じものを使う
import * as T from '../../lib/three.min.js';
import { mat } from '../render/engine.js';
import { zooBody, paintMat, ZBODY, NBONE, EMPTY } from './body.js';
import { ZRIG } from './rig.js';
export const depthZ = (u) => mat({ u, side: T.DoubleSide, vs: ZBODY + ' void main(){ vec3 p,n; bodyV(p,n); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }', fs: 'void main(){ oC=vec4(1.); }', colorWrite: false });
/** 見た目の値ひとそろい。c: 属性の光の色, pal: 3 色 */
export function zooU(seed, c, pal) { const B = Array.from({ length: NBONE }, () => new T.Matrix4()); return { uOc: { value: 0 }, uS: { value: new T.Vector4(1, 1, 1, seed) }, uD: { value: new T.Vector4() }, uF: { value: new T.Vector4() }, uAur: { value: new T.Vector4(...c, 0) }, uC: { value: new T.Vector3(...c) }, uE: { value: new T.Vector4(1, 0, 0, 0) }, uB: { value: B }, uExt: { value: 1 }, uPal: { value: pal.map((x) => new T.Vector3(...x)) }, uEy: { value: new T.Vector4(0, 0, 0, 0) }, uEz: { value: new T.Vector4(0, 0, 0, 0) }, uTd: { value: null }, uTc: { value: null }, uTw: { value: null }, uTx: { value: new T.Vector4(1, 0, 0, 0) }, uEc: { value: [new T.Vector4(), new T.Vector4()] }, uLd: { value: [new T.Vector4(), new T.Vector4()] }, uPo: { value: pal.map((x) => new T.Vector3(...x)) }, uKey: { value: new T.Vector3() } }; }
export class Stand {
  constructor(id, { col = [1, 0.62, 0.25], pal, sz = 1, seed = Math.random() * 100 } = {}) { this.zo = zooBody(id); this.seed = seed; this.sz = sz; this.u = zooU(seed, col, pal || [[0.5, 0.5, 0.5], [0.8, 0.8, 0.8], [0.8, 0.4, 0.2]]); this.B = this.u.uB.value; this.m = new T.Mesh(EMPTY, paintMat(this.u)); this.d = depthZ(this.u); this.m.renderOrder = 5; this.pos = new T.Vector3(); this.vel = new T.Vector3(); this.yaw = 0; this.st = 'idle'; this.t = 0; this.frozen = 0; this.stunT = 0; this.joy = 0; this.mon = 1; this.ownPal = pal; }
  set(s) { this.st = s; this.t = 0; }
  update(dt) { this.t += dt; if (this.zo.H && !this.ownPal) { this.ownPal = this.zo.H.pal; this.zo.H.pal.forEach((c, i) => this.u.uPal.value[i].set(...c)); } this.zooPose(dt); this.u.uS.value.w = this.pos.y; this.m.position.copy(this.pos); this.m.scale.setScalar(this.sz); this.m.rotation.set(0, this.yaw, 0); }
  dispose() { this.m.parent?.remove(this.m); this.m.material.dispose(); this.d.dispose(); }
}
for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(ZRIG))) Object.defineProperty(Stand.prototype, k, { ...d, enumerable: false });
