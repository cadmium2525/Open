// 地形・建物・木をまとめた「歩ける世界」
import * as T from '../../lib/three.min.js';
import { G, layer } from '../render/engine.js';
import { HeightField } from './heightfield.js';
import { Terrain } from './terrain.js';
import { Grass } from './grass.js';
import { Water } from './water.js';
import { Foliage } from './foliage.js';
import { Props } from './props.js';
import { Site } from '../colo/site.js';
import { Fest } from './fest.js';
import { STEPS } from '../data/steps.js';
import { Marks } from './mono.js';
import { Niwa, HUT, POND } from './niwa.js';
import { PAD } from './cradle.js';
import { Hush } from './hush.js';
import { Isles } from './isles.js';
export class World {
  constructor(eng, sky) { this.e = eng; this.sky = sky; }
  async load(tick) { const y = () => new Promise((r) => setTimeout(r, 0)); const e = this.e; const hf = (this.hf = await new HeightField().load(tick)); this.hush = new Hush(hf); await y(); this.terr = new Terrain(e, hf); tick?.(); await y(); this.grass = new Grass(e, hf); tick?.(); await y(); this.water = new Water(e, hf, this.sky); this.fol = new Foliage(e, hf, this.terr); tick?.(); await y(); this.props = new Props(e, hf, this.fol, this.terr); tick?.(); await y(); this.site = new Site(e, hf, this.fol, this.props.base); this.niwa = new Niwa(e, hf, this.fol, this.props); this.fest = new Fest(e, hf, this.fol, this.props); { /* 道ばたの目印。道の記録が読めなくても、遊べる */ const R = await fetch(new URL('../../assets/world/roads.json', import.meta.url)).then((r) => (r.ok ? r.json() : [])).catch(() => []); this.marks = new Marks(e, hf, this.fol, this.props, R, STEPS.q4.find((s) => s.id === 'lamps').at); } { /* ゆりかご・台・小屋・池からは、野の花が生えない */ const n = this.grass.u.uNo.value, C = this.niwa.cr, set = (i, x, z, r) => n[i].set(x, z, r); set(0, C.x, C.z, 2.15); for (const s of [1, -1]) { const p = C.w(s * PAD.x, 0, PAD.z); set(s > 0 ? 1 : 2, p.x, p.z, 0.85); } set(3, ...this.niwa.wd(HUT.x, HUT.z), HUT.r + 0.3); set(4, ...this.niwa.wd(POND.x, POND.z), POND.r + 0.2); } tick?.(); await y(); return this; }
  /** 第二章: 空島を読みこんで、湖の上に浮かべる */
  async openSky(tick) { if (this.isles) return this.isles; const I = await new Isles(this).load(tick); this.isles = I; return I; }
  /** 操作キャラのいる層を選ぶ (空島の上では、草や足もとの高さが島のものになる) */
  layerAt(p) { const f = this.isles && !this.dun ? this.isles.pick(p) : null; if (f === this.lay) return; this.lay = f; this.gnd ||= this.hf; this.hf = f || this.gnd; this.grass.hf = this.hf; layer.cur = f?.u || null; }
  /** y を省くと、いまいる層の地面 */
  ground(x, z, y = 1e3, step = 0.55) { if (this.dun) return this.dun.ground(x, z); const s = this.isles && (y < 1e3 || this.lay) ? this.isles.ground(x, z, y, step) : -1e9; return s > -1e8 ? s : Math.max(this.props.ground(x, z, y, step), this.site.ground(x, z, y, step), this.niwa.ground(x, z, y, step)); }
  /** 立っていられないほど急な斜面なら、その向き (法線) を返す。足場の石や建物の上は含まない */
  steep(x, z, y = 1e3, out = this._st || (this._st = new T.Vector3())) { if (this.dun) return null; const n = this.hf.normal(x, z, out, 1); return n.y < 0.62 && this.ground(x, z, y) < this.hf.h(x, z) + 0.1 ? n : null; }
  collide(p, r) { return this.dun ? this.dun.collide(p, r) : (this.isles ? this.isles.collide(p, r) : 0) | this.fol.collide(p, r) | this.site.collide(p, r) | this.niwa.collide(p, r); }
  waterAt(x, z) { return this.dun ? -Infinity : this.lay ? this.lay.water(x, z) : Math.max(this.hf.water(x, z), this.niwa ? this.niwa.water(x, z) : -Infinity); }
  /** 屋外の物をひとまとめにする (迷宮の中では丸ごと隠す) */
  wrap() { const s = this.e.scene; this.out = new T.Object3D(); for (const c of [...s.children]) if (c !== this.sky.mesh) this.out.add(c); s.add(this.out); this.props.out = this.out; }
  /** 迷宮の階に入る / 屋外へ戻る */
  enter(st) { const e = this.e; if (this.lay) this.layerAt({ x: 0, y: -99, z: 0 }); if (!this.dun) { this._sv = { hf: this.hf, uHeight: G.uHeight.value, uTerrShadow: G.uTerrShadow.value, uSkyLUT: G.uSkyLUT.value, fog: G.uFog.value.clone(), tint: G.uFogTint.value.clone() }; const tx = (n, v) => { const t = new T.DataTexture(new Uint8Array(n * n).fill(v), n, n, T.RedFormat); t.needsUpdate = true; return t; }; this._flat ||= tx(1024, 0); this._lit ||= tx(4, 255); this.hf = { h: (x, z) => this.dun.h(x, z), normal: (x, z, o) => o.set(0, 1, 0), mask: () => 0, water: () => -Infinity }; G.uHeight.value = this._flat; G.uTerrShadow.value = this._lit; this.out.visible = false; e.indoor = true; } this.dun = st; G.uHide.value = st.cov || 0; e.openAir = !!st.open; this.sky.mesh.visible = !!st.open; st.env(1); }
  leave() { if (!this.dun) return; const v = this._sv; this.dun = null; G.uHide.value = 0; this.hf = v.hf; for (const k of ['uHeight', 'uTerrShadow', 'uSkyLUT']) G[k].value = v[k]; G.uFog.value.copy(v.fog); G.uFogTint.value.copy(v.tint); this.out.visible = true; this.e.indoor = this.e.openAir = false; this.sky.mesh.visible = true; }
  region(x, z) { if (this.dun) return 'dungeon'; if (this.lay) return 'sky';  const d = Math.hypot(x + 560, z + 480); if (d < 190 && !this.hush?.healed) return 'corrupt'; const m = (c) => this.hf.mask(x, z, c, true); if (m(2) > 0.4) return 'snow'; if (m(0) > 0.4) return 'sakura'; if (m(1) > 0.4) return 'autumn'; const h = this.hf.h(x, z); if (h < 6 && Math.hypot(x, z - 90) > 262) return 'coast'; return 'field'; }
}
