// 空の島の住人: 王に声をそろえられてしまった者。島の歌がもどると、自分の声で話しだす
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { GUEST } from './data.js';
import { LAND, AFTER, LATER } from '../data/tale.js';
import { Stand } from '../zoo/stand.js';
import { ZSIZE } from '../zoo/size.js';
import { ISLES, FOLKAT } from '../data/sky.js';
import { rand } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), GRAY = [0.62, 0.62, 0.68];
/** k: 種類 / el: その人の音 (話す言葉は data/tale.js) */
export const FOLK = {
  i1: { k: 'hasukarina', el: 'light', n: 'ナナばあ', t: '池の番人' },
  i2: { k: 'meestro', el: 'wind', n: 'メイ先生', t: '合唱隊の先生' },
  i3: { k: 'hotalto', el: 'ice', n: 'ポルカ', t: '夜ふかしの子' },
  i4: { k: 'kakkodoki', el: 'thunder', n: 'ゼンさん', t: '時計番' },
  i5: { k: 'teruteso', el: 'water', n: 'ヒヨリ', t: 'てるてるぼうず' },
  i6: { k: 'kagechorus', el: 'fire', n: 'いち・に・さん', t: '三人の影' },
};
const ID = { i1: 'nana', i2: 'mei', i3: 'polka', i4: 'zen', i5: 'hiyori', i6: 'kage' }; for (const i in FOLK) { const F = FOLK[i]; GUEST[ID[i]] = { n: F.n, t: F.t, el: F.el }; }
/** かなしい台詞のあいだは、目をふせて、動きを止める (s.sad) */
export const downcast = (s, dt) => { s.sk = (s.sk || 0) + ((s.sad ? 1 : 0) - (s.sk || 0)) * Math.min(1, dt * 5); if (s.sk > 0.02) { const E = s.u.uEy.value; E.x = Math.max(E.x, 0.14 * s.sk); E.w *= 1 - s.sk; E.y = E.y * (1 - s.sk) - 0.62 * s.sk; } if (s.hush || s.hk > 0.02) { /* 目をとじて、聞いている */ s.hk = (s.hk || 0) + ((s.hush ? 1 : 0) - (s.hk || 0)) * Math.min(1, dt * 4); const E = s.u.uEy.value; E.x = Math.max(E.x, s.hk); E.w *= 1 - s.hk; E.y *= 1 - s.hk; } };
export class Folk {
  constructor(up) { this.up = up; this.g = up.g; this.s = null; this.id = null; this.nt = 1; }
  get who() { return ID[this.id]; }
  /** 3 人のそばへ来る (島の歌がもどったあと、お礼を言いに) */
  come() { const s = this.s, g = this.g, p = g.player; if (!s || Math.hypot(s.pos.x - p.pos.x, s.pos.y - p.pos.y, s.pos.z - p.pos.z) < 8) return; const D = 3.2 + s.H * 0.3; let b = null, bs = 1e9; for (let i = 0; i < 24; i++) { const a = p.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262, x = p.pos.x + Math.sin(a) * D, z = p.pos.z + Math.cos(a) * D, y = g.world.ground(x, z, p.pos.y + 2), c = Math.abs(y - p.pos.y) + i * 0.02 + (g.world.waterAt(x, z) > y ? 3 : 0); if (y > -1e8 && c < bs) { bs = c; b = [x, y, z]; } } if (!b || bs > 2.4) return; s.pos.set(...b); s.y0 = b[1]; s.vel.set(0, 0, 0); s.air = false; s.yaw = Math.atan2(p.pos.x - b[0], p.pos.z - b[2]); g.fx.burst(P.note, s.pos, 8, COL[FOLK[this.id].el], { sp: 2, up: 2, size: 0.3, life: 1.2 }); }
  won(id) { return !!this.up.d.a[id]; }
  clear() { const s = this.s; if (!s) return; this.g.eng.uncast(s.m); s.dispose(); this.s = this.id = null; }
  /** いちばん近い島の住人だけを出しておく */
  tick(dt) {
    const g = this.g, p = g.player.pos, I = g.event?.k === 'king' ? null : this.up.isle; if (I?.id !== this.id && !(this.s && !I && Math.hypot(this.s.pos.x - p.x, this.s.pos.y - p.y, this.s.pos.z - p.z) < 70 && g.event?.k !== 'king')) { this.clear(); if (I && FOLK[I.id]) this.make(I); }
    const s = this.s; if (!s) return; const w = this.won(this.id), d = Math.hypot(p.x - s.pos.x, p.z - s.pos.z), near = d < 9 && Math.abs(p.y - s.pos.y) < 4; if (near) { const a = Math.atan2(p.x - s.pos.x, p.z - s.pos.z) - s.yaw; s.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 2.6); s.look = g.player.pos; } else s.look = null;
    // 声をとられているあいだは色がうすく、もどると自分の色になる
    if (s.zo.H) { s.gk = (s.gk ?? (w ? 1 : 0)) + ((w ? 1 : 0) - (s.gk ?? 0)) * Math.min(1, dt * 1.2); const U = s.u.uPal.value; s.zo.H.pal.forEach((c, i) => { const m = (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1) * 0.86 + 0.04, k = 0.24 + 0.76 * s.gk; U[i].set(m + (c[0] - m) * k, m + (c[1] - m) * k, m * 1.06 + (c[2] - m * 1.06) * k); }); }
    if (d < 0.8 && Math.abs(p.y - s.pos.y) < 1.4 && !g.busy) { const k = (0.8 - d) / Math.max(d, 0.05); p.x += (p.x - s.pos.x) * k; p.z += (p.z - s.pos.z) * k; }
    if (s.air) { s.vel.y -= 14 * dt; s.pos.y += s.vel.y * dt; if (s.pos.y <= s.y0) { s.pos.y = s.y0; s.vel.y = 0; s.air = false; } }
    if ((this.nt -= dt) < 0) { this.nt = w ? rand(1.4, 3) : 1.6; if (d < 34 && !g.busy) { const F = FOLK[this.id]; g.fx.emit(P.note, s.pos.x, s.pos.y + s.H + 0.25, s.pos.z, w ? rand(-0.4, 0.4) : 0, w ? 1.1 : 0.6, w ? rand(-0.4, 0.4) : 0, w ? COL[F.el] : GRAY, w ? 0.36 : 0.3, 1.5); if (w && !s.air && Math.random() < 0.5) { s.joy = 1; s.vel.y = 2.8; s.air = true; } if (d < 12) g.audio.tone(w ? F.el : 'light', { vol: w ? 0.2 : 0.12, oct: w ? 0 : -12, pos: s.pos }); } }
    s.update(dt); downcast(s, dt);
  }
  make(I) { const g = this.g, F = FOLK[I.id], at = FOLKAT[ISLES.findIndex((q) => q.id === I.id)], s = new Stand(F.k, { col: COL[F.el], seed: 5, sz: 1.3 }); s.pos.set(I.x + at[0], 0, I.z + at[1]); s.pos.y = s.y0 = g.world.ground(s.pos.x, s.pos.z, 1e3); s.H = (ZSIZE[F.k]?.[0] || 1) * 1.3; s.yaw = Math.atan2(at[0], at[1]); s.m.frustumCulled = true; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); this.s = s; this.id = I.id; }
  acts(l) { const g = this.g, s = this.s, p = g.player.pos; if (!s || g.event || g.busy || Math.hypot(s.pos.x - p.x, s.pos.z - p.z) > 3.4 || Math.abs(s.pos.y - p.y) > 2.5) return; l.push({ id: 'fk', t: `${FOLK[this.id].n}と話す`, ic: 'note', fn: () => this.talk() }); }
  async talk() {
    const g = this.g, id = this.id, s = this.s, F = FOLK[id], w = this.won(id), K = (this.up.d.fk ||= {}), T = g.tale; if (g.busy || !s) return; if (!w && !T.seen('l_' + id)) return T.land(id); g.setControl(false); g.busy = true; g.pals.unoffer(); g.ui.show(false); T.hide();
    await T.talk(w ? (this.won('i6') && LATER[id]) || AFTER[id] : LAND[id].slice(-1), T.folkCast()); g.busy = false; g.ui.show(true); g.setControl(true); if (w && !K[id]) { K[id] = 1; g.fx.burst(P.note, v(s.pos.x, s.pos.y + s.H, s.pos.z), 10, COL[F.el], { sp: 2.6, up: 2, size: 0.32, life: 1.4, drag: 1.3 }); g.audio.se('g_star', { vol: 0.6 }); g.give({ dew: 10, note: 10 }); g.ui.toastBuff(`${F.n}からのお礼`, 'light'); g.save.write(); }
  }
}
