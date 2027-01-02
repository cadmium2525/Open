// だれかの音: 世界が黙った夜に、持ち主とはぐれた、ちいさな音。道からすこし外れた所で、かすかに鳴っている。近づいて耳をすますと、持ち主のところへ帰っていく (場所とことばは data/steps.js)
import * as T from '../../lib/three.min.js';
import { LOST, LOSTN } from '../data/steps.js';
import { P, COL } from './fx.js';
import { rand, clamp } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), R = 46;
export class Lost {
  constructor(g) { this.g = g; this.t = 0; this.pt = 0; this.near = null; this.w = 0; }
  get d() { return (this.g.save.d.ls ||= {}); }
  get n() { return Object.keys(this.d).length; }
  /** いちばん近い、まだ帰っていない音 */
  tick(dt) {
    const g = this.g, p = g.player; if ((this.t += dt) < 0.2) return; this.t = 0; this.near = null; if (!g.control || g.busy || g.menu || g.event || g.world.dun || g.world.lay || g.save.d.quest < 2 || p.pos.y > 560) return; let b = R; LOST.forEach(([x, z], i) => { if (this.d[i]) return; const d = Math.hypot(x - p.pos.x, z - p.pos.z); if (d < b) { b = d; this.near = { i, d, x, z, y: g.world.hf.h(x, z) }; } }); const q = this.near; if (!q) { this.pt = 0.4; return; }
    if (!g.tale.seen('ls') && !(p.combatT > 0) && q.d < 34) { g.tale.mark('ls'); g.tale.queue([['mio', '……待って。いま、ちいさな音がしませんでしたか？', 'p'], ['sora', 'どこから……？ 近くだ。耳をすまそう。']]); }
    if ((this.pt -= 0.2) > 0) return; const k = 1 - q.d / R; this.pt = 2.5 - k * 1.3; const o = v(q.x, q.y + 0.9, q.z); g.fx.ground(v(q.x, q.y, q.z), 0.3, 2 + k * 2.4, 1.5, [0.9, 0.86, 0.72], 1, 0.5 + k * 0.5); if (p.combatT > 0) return; g.audio.se('ls' + q.i, { pos: o, vol: 0.5 + k * 0.5, vary: 0 }); for (let i = 0; i < 2; i++) g.fx.emit(P.note, o.x + rand(-0.3, 0.3), o.y, o.z + rand(-0.3, 0.3), rand(-0.2, 0.2), rand(0.5, 0.9), rand(-0.2, 0.2), k > 0.75 ? COL.gold : [0.75, 0.74, 0.8], 0.16 + k * 0.14, 1.9);
  }
  acts(l) { const q = this.near, p = this.g.player.pos; if (q && !this.w && Math.hypot(q.x - p.x, q.z - p.z) < 2.8 && Math.abs(q.y - p.y) < 3) l.push({ id: 'ls' + q.i, t: '耳をすます', ic: 'note', fn: () => this.pick(q) }); }
  async pick(q) {
    const g = this.g, p = g.player; if (this.w || this.d[q.i]) return; this.w = 1; this.d[q.i] = 1; const n = this.n, o = v(q.x, q.y + 1, q.z); g.setControl(false); g.busy = true; p.speed = 0; g.save.write(); g.ui.acts([]); g.fx.ground(v(q.x, q.y, q.z), 0.4, 9, 2, COL.gold, 4); g.audio.se('ls' + q.i, { vol: 1.1, vary: 0, gap: 0 }); const e = g.ui.memory(LOST[q.i][2], `だれかの音　${n} / ${LOST.length}`); await sleep(1500); g.audio.se('lsgo', { vol: 0.8 });
    for (let i = 0; i < 26; i++) g.fx.after(i * 0.05, () => { const t = i / 26; g.fx.emit(i % 3 ? P.glow : P.note, o.x + Math.sin(t * 9) * 0.7, o.y + t * 3, o.z + Math.cos(t * 9) * 0.7, rand(-0.3, 0.3), 2.4 + t * 5, rand(-0.3, 0.3), i % 2 ? COL.gold : [1, 0.94, 0.8], rand(0.12, 0.3), 1.8); }); await sleep(2300); e(); g.give({ dew: 3, note: 3 }); g.busy = false; g.setControl(true); this.near = null; this.w = 0;
    const M = LOSTN.find((m) => m[0] === n); if (M) { g.tale.queue([M[1]]); g.give({ ...M[2] }); g.audio.se('step', { vol: 0.8 }); }
  }
  left() { const p = this.g.player.pos; void clamp; return LOST.filter((_, i) => !this.d[i]).map(([x, z]) => Math.hypot(x - p.x, z - p.z)).sort((a, b) => a - b)[0]; }
}
