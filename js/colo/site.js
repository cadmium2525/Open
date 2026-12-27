// フィールドに建つ闘技場。形と材質は試合の舞台と同じ物を使い、見える所だけを描く
import * as T from '../../lib/three.min.js';
import { G, mat } from '../render/engine.js';
import { clamp, lerp, smooth, TAU } from '../core/util.js';
import { COLO } from '../data/world.js';
import { MOOD } from './stage.js';
import { RANKS } from '../game/mons.js';
import { kit, crowd, crowdMeshes, rankTex } from './kit.js';
import { profile, court, kinds, POLES, FR } from './build.js';
const HI = 21.6, WALL = 41.1, GF = 43.1, GW = 6.2, GP = 2.6, SEC = 8; // 壁の高さ・外周・大門の前面 / 半幅 / 通路の半幅
const lin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((x) => (x / 255) ** 2.2); };
export class Site {
  constructor(eng, hf, fol, base) {
    this.e = eng; const K = (this.K = kit(eng, base)), u = (this.u = K.mk()); this.M = K.mats(u); const c = (this.c = Math.cos(COLO.a)), s = (this.s = -Math.sin(COLO.a)); u.uOrg.value.set(COLO.x, COLO.z, c, s); u.uOy.value = COLO.y; u.uIn.value = 1; u.uGust.value.x = 1; this.y = COLO.y;
    const R = (this.root = new T.Object3D()); R.position.set(COLO.x, COLO.y, COLO.z); R.rotation.y = COLO.a; eng.scene.add(R); const add = (g, m, o) => { const x = new T.Mesh(g, m); x.renderOrder = o; R.add(x); return x; }; const st = this.M.stone;
    // 外壁は 8 つに分け、こちらを向いた所だけ描く。影は、近い所は実物、全体は筒で落とす
    this.fc = cut(K.facade(), SEC).map((g, i) => { const m = add(g, st, 12); m.userData.a = ((i + 0.5) / SEC) * TAU; eng.cast(m, K.dep); m.userData.sh = 1; return m; }); this.ct = add(court(), st, 12); eng.cast(this.ct, K.dep);
    const px = new T.CylinderGeometry(37, 37, HI, 48, 1, true); px.translate(0, HI / 2, 0); const no = mat({ common: false, vs: 'in vec3 position; void main(){ gl_Position=vec4(2.,2.,2.,1.); }', fs: 'void main(){ oC=vec4(0.); }' }); no.visible = false; this.px = add(px, no, 0); this.px.frustumCulled = false; eng.cast(this.px, K.dep);
    this.ms = add(K.masts(), st, 14); this.cl = add(K.cloth(), st, 13); this.sl = add(K.sails(), st, 13); for (const m of [this.ms, this.cl, this.sl]) m.frustumCulled = true; this.inn = [add(K.bowl(), st, 12), add(K.braz(), st, 12), add(K.sand(), this.M.sand, 10), add(K.flames(), this.M.flame, 950)]; this.cw = null;
    { const g = new T.InstancedBufferGeometry(), b = K.flames(); g.index = b.index; for (const k of ['position', 'uv']) g.setAttribute(k, b.attributes[k]); g.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array([7.6, 2.1, 45.2, 0.3, -7.6, 2.1, 45.2, 0.8]), 4)); g.instanceCount = 2; g.boundingSphere = new T.Sphere(new T.Vector3(0, 2, 45), 12); this.fl = add(g, this.M.flame, 951); }
    for (const [x, d, r, h] of POLES) { const [a, b] = this.wd(-x, d); fol.addCol(a, b, r, this.y + h); } this.rank('E', '#3f6fb5'); void hf; }
  /** 世界 → 闘技場の座標 [横, 門の向き] */
  lc(x, z) { const a = x - COLO.x, b = z - COLO.z; return [a * this.c + b * this.s, -a * this.s + b * this.c]; }
  wd(x, z) { return [COLO.x + x * this.c - z * this.s, COLO.z + x * this.s + z * this.c]; }
  /** 門の前の立ち位置 */
  front(d = 47.5) { return this.wd(0, d); }
  /** 旗を、いちばん高い階級の色と紋にする */
  rank(id, col) { if (this.rid === id) return; this.rid = id; this.u.uBa.value.set(...lin(col)); this.u.uRk.value?.dispose(); this.u.uRk.value = rankTex(id, col); }
  // --- 当たり判定 ---
  /** 足もとの高さ。y から step まで登れる */
  ground(x, z, y, step) { const r = Math.hypot(x - COLO.x, z - COLO.z); if (r > 58) return -1e9; const Y = this.y, ok = (h) => (Y + h <= y + step ? Y + h : -1e9); if (r < 36) return ok(profile(r)); const [u, d] = this.lc(x, z), a = Math.abs(u); if (r < WALL && !(a < GP && d > 0)) return ok(HI); let h = r < 45.5 || (a < 5.4 && d > 0 && d < 57) ? 0.05 : -1e9; if (d > 0) { if (a < 4.4 && d < 43.68) h = 0.16; if ((a < 3.9 && d < 43.23) || (a < GP && d < 42.2)) h = 0.32; if (d < GF && a > GP && a < GW && y > Y + 6) h = 9; } return ok(h); }
  collide(p, r) {
    const ax = p.x - COLO.x, az = p.z - COLO.z, q = Math.hypot(ax, az); if (q > 52) return false; const y = p.y - this.y; if (y > HI - 0.7) return false; const out = (nx, nz) => { const [a, b] = this.wd(nx, nz); p.x = a; p.z = b; return true; };
    if (q < 36) { const R = y < 2.9 ? FR - r : 33.2 - r; if (q > R) { p.x = COLO.x + (ax * R) / q; p.z = COLO.z + (az * R) / q; return true; } return false; }
    const [u, d] = this.lc(p.x, p.z), a = Math.abs(u), sg = Math.sign(u) || 1; if (d > 0 && a < GW + r && d < GF + r && y < 9) { if (a < GP) { const nu = Math.min(a, d < GF - 0.2 ? GP - r : a) * sg, nd = Math.max(d, 38 + r); return nu !== u || nd !== d ? out(nu, nd) : false; } const pf = GF + r - d, ps = GW + r - a, pi = a - (GP - r); return pi < pf && pi < ps ? out(sg * (GP - r), d) : ps < pf && d < WALL + 0.6 + r ? (q < WALL + r ? this._rad(p, ax, az, q, r) : out(sg * (GW + r), d)) : ps < pf ? out(sg * (GW + r), d) : out(u, GF + r); }
    return q < WALL + r ? this._rad(p, ax, az, q, r) : false; }
  _rad(p, ax, az, q, r) { const k = (WALL + r) / q; p.x = COLO.x + ax * k; p.z = COLO.z + az * k; return true; }
  /** カメラがめりこまないための高さ */
  top(x, z) { const r = Math.hypot(x - COLO.x, z - COLO.z); if (r > 46) return -1e9; if (r < 36) return this.y + profile(r); const [u, d] = this.lc(x, z), a = Math.abs(u); if (d > 0 && a < GW + 0.3 && d < GF + 0.35) return a < GP - 0.25 && d > 38 ? this.y : this.y + 9.2; return r < WALL + 0.3 ? this.y + HI : -1e9; }
  /** 門の前にいるか / 中に落ちたか */
  at(p) { const [u, d] = this.lc(p.x, p.z), r = Math.hypot(u, d); return r < 36 ? 'in' : d > 38 && d < 48.5 && Math.abs(u) < 4.6 ? 'gate' : null; }
  update(g, dt) {
    if (window.__bare) { /* 調査ページから: 闘技場を出さずに遊ぶ */ this.root.visible = false; for (const m of [...this.fc, this.ct, this.px]) m.visible = false; return; }
    const c = this.e.camera.position, dx = c.x - COLO.x, dz = c.z - COLO.z, r = Math.hypot(dx, dz); this.root.visible = r < 1400; if (!this.root.visible) return; const [u, d] = this.lc(c.x, c.z), A = Math.atan2(d, u), h = c.y - this.y, near = r < 125, q = this.e.qk; const see = r < 42 || (h - HI) / Math.max(1, r - 40) > 0.035;
    for (const m of this.fc) { let k = Math.abs(Math.atan2(Math.sin(A - m.userData.a), Math.cos(A - m.userData.a))) - Math.PI / SEC; k = Math.max(0, k); m.visible = Math.cos(k) * r > 36.5; m.userData.shFar = false; }
    for (const m of this.inn) m.visible = see; this.cl.visible = see || r < 420; this.fl.visible = r < 260; this.ct.visible = r < 420; this.px.visible = r < 190; if (this.cw) for (const m of this.cw) m.visible = see && r < 100; else if (see && r < 100 && q !== 'low') { this.cw = crowdMeshes(crowd(q === 'mid' ? 0.26 : 0.42), this.M.crowd); for (const m of this.cw) this.root.add(m); } this.u.uIn.value = this.cw && r < 100 ? 0 : 1;
    const tm = G.uTime.value, s = g.sky, sy = Math.sin(((s.hour - 6) / 12) * Math.PI); this.u.uTor.value.w = lerp(0.1, 1, smooth(0.6, 0.1, sy)); this.u.uGust.value.x = 1.05 + 0.35 * Math.sin(tm * 0.31) + 0.2 * Math.sin(tm * 0.83); this.u.uCh.value.set(0.3 + 0.25 * Math.sin(tm * 0.21), 0, 0, 0);
    // 歓声: 近づくほど大きく。ときどきわっと沸く
    this.at_ = (this.at_ || 0) - dt; if (this.at_ <= 0) { this.at_ = 0.2; const id = RANKS[g.save.d.mon.col.best || 0].id; this.rank(id, MOOD[id][0]); const pd = Math.hypot(g.player.pos.x - COLO.x, g.player.pos.z - COLO.z); const v = clamp(1 - (pd - 30) / 95) ** 2 * 0.3; if (v > 0.002 || this.av) { g.audio.amb('amb_crowd', v); this.av = v > 0.002; } if (v > 0.03 && (this.ch = (this.ch ?? 9) - 0.2) <= 0) { this.ch = 14 + Math.random() * 16; g.audio.se('cheer', { vol: v * 1.1 }); } } void near; }
  hush(g) { g.audio.amb('amb_crowd', 0); this.av = false; }
}
/** 三角形を、中心から見た向きで n つに分ける (頂点は共有する) */
function cut(g, n) { const P = g.attributes.position.array, I = g.index.array, L = Array.from({ length: n }, () => []); for (let i = 0; i < I.length; i += 3) { const x = P[I[i] * 3] + P[I[i + 1] * 3] + P[I[i + 2] * 3], z = P[I[i] * 3 + 2] + P[I[i + 1] * 3 + 2] + P[I[i + 2] * 3 + 2]; L[Math.floor((((Math.atan2(z, x) + TAU) % TAU) / TAU) * n) % n].push(I[i], I[i + 1], I[i + 2]); } return L.map((l) => { const o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); kinds(o, l); const b = new T.Box3(), v = new T.Vector3(); for (const i of l) b.expandByPoint(v.fromArray(P, i * 3)); o.boundingSphere = b.getBoundingSphere(new T.Sphere()); return o; }); }
