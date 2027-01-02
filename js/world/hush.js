// しじま: 鐘の塔が眠っているあいだ、野のところどころで音が消え、草も木も色をなくして風にもゆれない。
// 群れをたおす・塔を起こすと、色はずっともどる。和音を鳴らしたまわりも、しばらくのあいだ色づく
import * as T from '../../lib/three.min.js';
import { G } from '../render/engine.js';
import { CAMPS, TOWERS, SPAWN, NIWA, ARENA } from '../data/world.js';
import { clamp } from '../core/util.js';
const N = 256, W = 2048, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
export class Hush {
  constructor(hf) {
    this.d = new Uint8Array(N * N); const t = (this.t = new T.DataTexture(this.d, N, N, T.RedFormat)); t.minFilter = t.magFilter = T.LinearFilter; G.uHush.value = t; this.R = G.uHushR.value; this.L = this.R.map(() => null); this.i = 0;
    // 野に散らばる「しみ」(塔を起こすと、そのまわりから消える)
    this.b = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * W - W / 2, z = ((j + 0.5) / N) * W - W / 2; const n = noise(x / 215 + 3.7, z / 215 + 9.1) * 0.8 + noise(x / 84 + 31, z / 84 + 5) * 0.2; this.b[j * N + i] = sm(0.58, 0.7, n) * sm(58, 34, hf.h(x, z)) /* 山の斜面には出さない */ * sm(38, 80, Math.hypot(x - SPAWN.x, z - SPAWN.z)) * sm(240, 300, Math.hypot(x + 580, z + 480)); }
  }
  /** いまのセーブに合わせて塗りなおす */
  bake(D) {
    this.heal(D.sky?.a?.i6 ? 400 : -20); G.uGcl.value = D.boss ? 0.42 : 1; /* 棒がおりると、重い紫だけが引いて、うすい色の静かな庭になる */
    const C = CAMPS.map((c) => [c.x, c.z, !!D.camps[c.id]]), W3 = TOWERS.map((t) => [t.x, t.z, !!D.towers[t.id]]), all = W3.every((t) => t[2]) || D.boss > 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * W - W / 2, z = ((j + 0.5) / N) * W - W / 2; let v = all ? 0 : this.b[j * N + i]; for (const t of W3) { const d = Math.hypot(x - t[0], z - t[1]); if (t[2]) v *= sm(300, 420, d); else v = Math.max(v, sm(120, 70, d)); } for (const c of C) { const d = Math.hypot(x - c[0], z - c[1]); if (d > 90) continue; if (c[2]) v *= sm(46, 84, d); else if (!all) v = Math.max(v, sm(74, 40, d)); } if (!D.boss) v = Math.max(v, sm(232, 172, Math.hypot(x - ARENA.x, z - ARENA.z))); /* しじまの庭だけは、主の棒がおりるまで、色がもどらない */ this.d[j * N + i] = Math.round(v * sm(19, 34, Math.hypot(x - NIWA.x, z - NIWA.z)) * 255); /* 庭の中では、音がやまない */ }
    this.t.needsUpdate = true;
  }
  /** しじまの庭の紫が引いて、草の色がもどった半径 (第二章の終わりで、ぜんぶもどる) */
  heal(r) { G.uGdn.value = r; }
  get healed() { return G.uGdn.value > 300; }
  /** (x,z) の色のぬけ具合 0〜1 */
  at(x, z) { const f = (a) => clamp(Math.floor(((a + W / 2) / W) * N), 0, N - 1); let v = sm(0.4, 0.6, this.d[f(z) * N + f(x)] / 255); for (const r of this.R) v *= 1 - Math.min(r.w, 1) * sm(r.z, r.z - 3, Math.hypot(x - r.x, z - r.y)); return v; }
  /** 音がひびいて、輪のかたちに色がもどる。keep: もどったままの秒数 (0 = 塗りなおしが済むまで) */
  ring(x, z, R, keep = 14, slot) { const i = slot ?? 1 + (this.i = (this.i + 1) % 3); this.R[i].set(x, z, 0.5, 1); this.L[i] = { t: 0, R, keep, grow: 0.5 + R * 0.028 }; }
  /** 群れをたおした・塔を起こした: 大きな輪が広がり、そのまま色がのこる */
  free(D, x, z, R) { this.ring(x, z, R, 0, 0); this.L[0].D = D; }
  update(dt) { for (let i = 0; i < 4; i++) { const l = this.L[i]; if (!l) continue; l.t += dt; const r = this.R[i], k = clamp(l.t / l.grow); r.z = 0.5 + l.R * (1 - (1 - k) ** 2); if (k < 1) r.w = 1 + Math.min(1, (1 - k) * 2.2); else if (r.w > 1) r.w = 1; if (l.D && k >= 1) { this.bake(l.D); l.D = null; l.end = l.t; } const e = l.D !== undefined ? (l.D ? 1e9 : l.end + 0.1) : l.grow + l.keep; if (l.t > e) { r.w = clamp(1 - (l.t - e) / 4); if (r.w <= 0) this.L[i] = null; } } }
}
