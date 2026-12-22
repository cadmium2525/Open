// 地形・建物・木をまとめた「歩ける世界」
import { HeightField } from './heightfield.js';
import { Terrain } from './terrain.js';
import { Grass } from './grass.js';
import { Water } from './water.js';
import { Foliage } from './foliage.js';
import { Props } from './props.js';
export class World {
  constructor(eng, sky) { this.e = eng; this.sky = sky; }
  async load(tick) { const y = () => new Promise((r) => setTimeout(r, 0)); const e = this.e; const hf = (this.hf = await new HeightField().load(tick)); await y(); this.terr = new Terrain(e, hf); tick?.(); await y(); this.grass = new Grass(e, hf); tick?.(); await y(); this.water = new Water(e, hf, this.sky); this.fol = new Foliage(e, hf, this.terr); tick?.(); await y(); this.props = new Props(e, hf, this.fol, this.terr); tick?.(); await y(); return this; }
  ground(x, z, y = 1e3, step = 0.55) { return this.props.ground(x, z, y, step); }
  collide(p, r) { return this.fol.collide(p, r); }
  waterAt(x, z) { return this.hf.water(x, z); }
  region(x, z) { const d = Math.hypot(x + 560, z + 480); if (d < 190) return 'corrupt'; const m = (c) => this.hf.mask(x, z, c, true); if (m(2) > 0.4) return 'snow'; if (m(0) > 0.4) return 'sakura'; if (m(1) > 0.4) return 'autumn'; const h = this.hf.h(x, z); if (h < 6 && Math.hypot(x, z - 90) > 262) return 'coast'; return 'field'; }
}
