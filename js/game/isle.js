// 第二章: 空の島の歌を取りもどす。島ごとに、ちがう遊びかたで目を覚ます
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { clamp, rand, TAU } from '../core/util.js';
import { homeOf } from './mons.js';
import { BELLS, STARS, SONG, RODS, TC } from '../world/skygim.js';
const v = (x, y, z) => new T.Vector3(x, y, z), sleep = (t) => new Promise((r) => setTimeout(r, t)); const EL6 = ['water', 'wind', 'ice', 'thunder', 'fire', 'light']; export const ORDER = ['i1', 'i2', 'i3', 'i4', 'i5', 'i6'];
/** 目を覚ます場面のカメラ。島の座標 [位置, 見る所, 画角] を順に */
export const VIEW = {
  i1: [[[58, 26, 26], [-10, 8, 2], 46], [[66, 44, 34], [-14, 8, 2], 50]], i2: [[[20, 24, 60], [4, 14, -8], 46], [[48, 40, 66], [4, 10, -6], 50]], i3: [[[-44, 26, 38], [2, 8, 0], 46], [[-54, 46, 46], [2, 4, 0], 50]],
  i4: [[[12, 25, 58], [0, 11, -6], 48], [[40, 46, 66], [0, 7, -4], 50]], i5: [[[88, 24, 46], [22, 11, 2], 46], [[96, 46, 58], [14, 8, 2], 50]], i6: [[[1.6, 4.4, -5], [0, 6.2, -20], 48], [[7, 5.4, 24], [0, 16.5, -12], 60]],
};
/** 目を覚ましたときの言葉 */
const SAY = { i1: '水が、うたいながら昇っていく', i2: '風が、五色のたんざくを鳴らす', i3: '星座が、もとの歌を思い出した', i4: '大きなオルゴールが、まわりだした', i5: '嵐がやんで、竜の骨が夕日に鳴る', i6: '空じゅうの声が、それぞれの音にもどった' };
/** 雷の柱を守る者 (柱ごと) */
const ROD_W = [[['teremion', 2], ['keradrum', 1]], [['timpuru', 2], ['kakkodoki', 1]], [['halverse', 1], ['shinseki', 1]]];
export class IsleQ {
  constructor(up) { this.up = up; this.g = up.g; this.hint = 0; this.cur = -1; this.n = 0; }
  S(id) { return this.up.is.land.S[id]; }
  pr(id) { return ((this.up.d.p ||= {})[id] ||= []); }
  cnt(id) { return this.pr(id).filter(Boolean).length; }
  won(id) { return !!this.up.d.a[id]; }
  /** セーブの進みぐあいを、景色に反映する */
  sync() { const a = this.pr('i1'), b = this.pr('i2'), c = this.pr('i4'), S = this.up.is.land.S; for (let i = 0; i < 4; i++) S.i1.fg[i] = a[i] ? 1 : 0; const w1 = this.won('i2'); S.i2.hoops.forEach((h, i) => { h.on.value = w1 || b[i] ? 1 : 0; }); const M = [[3, 4], [2], [0, 1]]; M.forEach((q, i) => q.forEach((k) => (S.i2.mk[k] = b[i] ? 1 : 0))); S.i4.chg.forEach((k, i) => { k.g = this.won('i4') ? 0.45 : c[i] ? 1 : 0; }); S.i5.heart.g = this.won('i5') ? 0 : 1; if (this.won('i3')) { S.i3.pg.fill(0.55); S.i3.lg.fill(1); } const ch = this.up.chs?.find((q) => q.i === 'i3c'); if (ch && !ch.gone) { ch.g.visible = this.won('i3'); ch.hid = !this.won('i3'); } }
  near(x, y, z, r) { const p = this.g.player.pos; return Math.hypot(x - p.x, z - p.z) < r && Math.abs(y - p.y) < 4.5; }
  // ---------------- 調べる ----------------
  acts(l) {
    const I = this.up.isle, g = this.g; if (I?.id === 'i6') g.king.acts(l); if (!I || g.event || this.won(I.id)) return; const s = this.S(I.id), a = this.pr(I.id);
    if (I.id === 'i1') { s.bells.forEach((b, i) => { if (a[i] || !this.near(b.x, b.wy - 1.6, b.z, 3.2)) return; l.push(i && !a[i - 1] ? { id: 'bl', t: '下の池の鈴を、先に鳴らそう', ic: 'lock', fn: () => g.ui.toast('ここまで、まだ水が昇ってきていない') } : { id: 'b' + i, t: '水の鈴を鳴らす', ic: 'note', fn: () => this.bell(i, b) }); }); const [u, w, r, y] = I.pool[4]; if (this.cnt('i1') === 4 && Math.hypot(g.player.pos.x - I.x - u, g.player.pos.z - I.z - w) < r + 4 && Math.abs(g.player.pos.y - I.y - y) < 4) l.push({ id: 'orb', t: '水の玉に触れる', ic: 'note', fn: () => this.serpent(I) }); }
    else if (I.id === 'i3') { if (!this.demo && this.near(I.x - 27, I.y + 1.4, I.z - 4, 7)) l.push({ id: 'st', t: '星の歌を聞く', ic: 'note', fn: () => this.show(s) }); }
    else if (I.id === 'i4') RODS.forEach((j, i) => { const c = s.chg[i]; if (!a[i] && this.near(c.x, I.y + 4, c.z, 5.6)) l.push({ id: 'r' + i, t: '雷の柱に触れる', ic: 'note', fn: () => this.rod(i, c, I) }); });
    else if (I.id === 'i5') { const h = s.heart; if (this.near(h.x, h.y, h.z, 4.2) && (g.tale.seen('l_i5') || !g.up.folk.s)) /* てるてるぼうずの話を聞いてから */ l.push({ id: 'ht', t: '嵐の芯に触れる', ic: 'boss', fn: () => this.storm(h) }); }
  }
  /** いまの依頼の、つぎにすること [言葉, 場所] */
  goal(id) {
    const up = this.up, I = up.is?.list.find((o) => o.I.id === id)?.I, on = up.isle?.id === id; if (!I) return ['', null]; const s = this.S(id), a = this.pr(id), w = up.wpOf(id), S = up.is.staff, n = ORDER.indexOf(id) + 1, gt = (i) => { const q = S.gate(i); return q?.lit ? { x: q.x, y: q.y + 1.9, z: q.z } : null; };
    if (this.won(id)) return ['この島の歌が、もどってきた', null];
    if (!on || this.g.player.riding) { const c = up.isle, q = c && !this.g.player.riding && ORDER.indexOf(c.id) + 1 < n ? gt(ORDER.indexOf(c.id) + 1) : null; if (q) return [`乗り場から五線に乗って、${I.name}へ`, q]; return !c && this.g.player.pos.y < 120 ? ['湖の、昇る水から空の島へ', { ...up.rise, y: up.rise.y0 + 2 }] : [`${I.name}へ行く`, w]; }
    { const F = up.folk, T = this.g.tale; if (F.s && F.id === id && this.g.q?.isle === id && !T.seen('l_' + id) && !this.cnt(id)) return ['島の住人に話を聞く', { x: F.s.pos.x, y: F.s.pos.y + F.s.H, z: F.s.pos.z }]; }
    if (id === 'i1') { const k = [0, 1, 2, 3].find((i) => !a[i]); return k === undefined ? ['水の玉に触れる', { x: I.x + I.pool[4][0], z: I.z + I.pool[4][1], y: I.y + 15 }] : [`水の鈴を鳴らす ${k}/4`, { x: s.bells[k].x, z: s.bells[k].z, y: s.bells[k].wy }]; }
    if (id === 'i2') { const k = [0, 1, 2].find((i) => !a[i]) ?? 0, h = s.hoops[k]; return [`風の輪をくぐる ${this.cnt(id)}/3`, h]; }
    if (id === 'i3') return [this.n ? `星の歌のとおりに葉をふむ ${this.n}/7` : '星の歌を聞いて、葉をふむ', this.n ? null : { x: I.x - 27, y: I.y + 1.5, z: I.z - 4 }];
    if (id === 'i4') { const k = [0, 1, 2].find((i) => !a[i]) ?? 0, c = s.chg[k]; return [`雷の柱に音をためる ${this.cnt(id)}/3`, { x: c.x, y: I.y + 4, z: c.z }]; }
    if (id === 'i5') return ['嵐の芯に触れる', { x: s.heart.x, y: s.heart.y + 1, z: s.heart.z }]; return ['玉座の前へ進む', { x: I.x, y: I.y + 4, z: I.z - 14 }];
  }
  // ---------------- 1. のぼり滝: 鈴を鳴らすと、水が 1 段ずつ昇る ----------------
  bell(i, b) { const g = this.g, a = this.pr('i1'); a[i] = 1; b.k = 1; g.audio.tone(EL6[i], { vol: 1 }); g.audio.se('splash', { vol: 0.6, rate: 0.9 }); const q = v(b.x, b.wy, b.z), c = TC[i]; g.fx.burst(P.note, q, 10, c, { sp: 3, up: 2, size: 0.3, life: 1.5, drag: 1.4 }); g.fx.ringBurst(P.drop, v(b.x, b.wy - 1.8, b.z), 20, COL.ice, { R: 0.8, sp: 3.4, up: 5, size: 0.1, g: 8 }); this.sync(); g.save.write(); g.cam.shake(0.25); g.ui.toastBuff(i < 3 ? '池の水が、上の池へ昇りはじめた' : '水が、いちばん上の池にとどいた', 'water'); this.goalUp(); }
  serpent(I) { const c = v(I.x - 33, 0, I.z + 26); c.y = this.g.world.ground(c.x, c.z, 1e3); this.g.player.place(c.x + 6, c.z + 6, -2.3, c.y + 3); this.fight({ id: 'i1', c, r: 12, lv: 14, t: '三つの頭の歌い手', s: 'アルペジオロチ', sp: ['fan', 'rain'], say2: '三つの頭が、いっせいに歌いだした！', wave: [['arpeggiorochi', 1, { elite: true, sz: 1.35, boss: 2.5 }]], done: () => this.wake('i1') }); }
  // ---------------- 3. 星あかり: 鳴った順に、星の葉をふむ ----------------
  async show(s) { const g = this.g; this.demo = true; g.setControl(false); this.off(s); g.ui.show(false); const I = s.I; g.cam.play([{ t: 0, p: [I.x - 30, I.y + 15, I.z + 12], l: [I.x + 1, I.y + 1, I.z], f: 54 }, { t: 6, p: [I.x - 27, I.y + 17, I.z + 17], l: [I.x + 2, I.y + 1, I.z], f: 54 }], { abs: true, len: 1e6, blend: 0.8 }); await g.gsleep(1); for (let i = 0; i < 7; i++) { const k = STARS[i]; s.pg[k] = 1; if (i) s.lg[i - 1] = 1; g.audio.tone(EL6[SONG[i]], { vol: 0.9, oct: i === 0 ? -12 : 0 }); const [u, w, y] = s.pads[k]; g.fx.burst(P.star, v(I.x + u, I.y + y + 0.5, I.z + w), 6, TC[SONG[i]], { sp: 2.4, up: 1.4, size: 0.26, drag: 2.4 }); await g.gsleep(0.62); } await g.gsleep(0.9); this.off(s); g.cam.stop(0.5); g.ui.show(true); g.setControl(true); this.demo = false; this.heard = 1; g.ui.toastBuff('鳴った順に、星の葉をふもう', 'light'); }
  off(s) { this.n = 0; this.cur = -1; this.idle = 0; s.pg.fill(0); s.lg.fill(0); }
  pad(dt, s, p) {
    const I = s.I; let k = -1; if (p.mode === 'ground') s.pads.forEach(([u, w, y], i) => { if (Math.hypot(p.pos.x - I.x - u, p.pos.z - I.z - w) < 1.5 && p.pos.y > I.y + y - 0.25) k = i; }); this.idle = (this.idle || 0) + dt;
    if (this.n && this.idle > 9) { const q = STARS[this.n]; s.pg[q] = 0.25 + 0.2 * Math.sin(this.idle * 4); } /* 止まっていると、つぎの星がまたたく */ if (k < 0 || k === this.cur) { if (k < 0 && p.mode === 'ground') this.cur = -1; return; } this.cur = k; const at = STARS.indexOf(k), g = this.g; if (at < this.n) return; this.idle = 0; const q = v(I.x + s.pads[k][0], I.y + s.pads[k][2] + 0.4, I.z + s.pads[k][1]);
    if (at !== this.n) { if (!this.n && !this.heard) { g.audio.tone(EL6[SONG[at]], { vol: 0.5 }); s.pg[k] = 0.5; setTimeout(() => { if (!this.n) s.pg[k] = 0; }, 700); return; } g.audio.se('mute', { vol: 0.7 }); g.fx.burst(P.smoke, q, 8, [0.4, 0.5, 0.8], { sp: 1.6, size: 0.4, drag: 2.4 }); this.off(s); this.cur = k; g.ui.toastBuff('星の歌とちがう葉。はじめからふみなおそう', '#c9c3e6'); this.goalUp(); return; }
    s.pg[k] = 1; if (at) s.lg[at - 1] = 1; this.n++; g.audio.tone(EL6[SONG[at]], { vol: 1, oct: at === 0 ? -12 : 0 }); g.fx.burst(P.star, q, 10, TC[SONG[at]], { sp: 3, up: 2, size: 0.28, drag: 2.4 }); this.goalUp(); if (this.n === 7) { this.n = 0; this.wake('i3'); }
  }
  // ---------------- 4. いかずち機関: 柱のそばで和音を鳴らして、雷をためる ----------------
  rod(i, c, I) { const y = this.g.world.ground(c.x, c.z, 1e3), k = 0.86; this.fight({ id: 'i4', c: v(I.x + (c.x - I.x) * k, y, I.z + (c.z - I.z) * k), r: 11.5, lv: 18 + i, t: '雷の柱', s: 'そばで和音を2回鳴らして、柱に音をためよう', wave: ROD_W[i], need: 2, q: 0, rod: c, more: [['timpuru', 2], ['teremion', 2]], done: () => { this.pr('i4')[i] = 1; this.sync(); this.g.save.write(); this.end(); this.g.give({ dew: 5, note: 8 }); this.goalUp(); if (this.cnt('i4') === 3) this.wake('i4'); else this.g.ui.toastBuff(`柱に音がたまった（${this.cnt('i4')}/3）`, 'thunder'); } }); }
  /** 和音が鳴った (chord.js から) */
  chord(q) { const g = this.g, e = g.event; if (e?.k !== 'isle' || !e.on || !e.need || e.q >= e.need || Math.hypot(q.x - e.c.x, q.z - e.c.z) > e.r + 4) return; e.q++; const c = e.rod, top = v(c.x, c.y, c.z), col = COL.thunder; e.rod.g = e.q / e.need * 0.9; for (let i = 0; i < 14; i++) { const s = v(q.x + rand(-1.4, 1.4), q.y + rand(0.4, 2), q.z + rand(-1.4, 1.4)), t = 0.7; g.fx.emit(P.note, s.x, s.y, s.z, (top.x - s.x) / t, (top.y - s.y) / t, (top.z - s.z) / t, col, 0.34, t); } g.audio.se('charge', { vol: 0.6, rate: 0.9 + e.q * 0.25 }); if (e.q < e.need) { g.ui.toastBuff(`柱に音がたまっていく（${e.q}/${e.need}）`, 'thunder'); return; }
    g.fx.after(0.75, () => { if (g.event !== e) return; e.rod.g = 1; g.eng.look.flash.set(1, 0.95, 0.8, 0.5); g.cam.shake(0.8); g.audio.se('el_thunder', { vol: 0.9, rate: 0.7 }); g.fx.bolt(v(top.x + 6, top.y + 60, top.z - 4), top, [1, 0.9, 0.6], 1, 0.4, 0.08); for (const f of g.foes.list) { if (f.dead || f.camp !== 'ev') continue; const p = v(f.pos.x, f.pos.y + f.h * 0.5, f.pos.z); g.fx.bolt(top, p, col, 0.5, 0.4, 0.1); g.fx.ground(f.pos, 0.4, 3, 0.6, col); f.hp = Math.max(1, Math.round(f.hp - f.max * 0.45)); g.combat.hit(f, { k: 1.4, el: 'thunder', heavy: true, chord: true, x: top.x, z: top.z, knock: 5 }); } g.fx.after(0.4, () => this.clear()); }); }
  // ---------------- 5. あらしの竜骨 ----------------
  storm(h) { const g = this.g, I = this.S('i5').I; this.S('i5').heart.g = 0; g.audio.se('boss_roar', { vol: 0.8 }); g.cam.shake(0.6); const c = v(I.x + 6, 0, I.z + 6); c.y = g.world.ground(c.x, c.z, 1e3); void h; this.fight({ id: 'i5', c, r: 17, lv: 22, t: '嵐の主', s: 'テンペスタ', sp: ['cross', 'home', 'rain'], say2: '嵐が、いっそう激しくなる……', music: 'boss', wave: [['tempesta', 1, { elite: true, sz: 1.5, boss: 2.3 }]], fail: () => { this.S('i5').heart.g = 1; }, done: () => this.wake('i5') }); }
  // ---------------- 戦いの場 ----------------
  fight(o) {
    const g = this.g; if (g.event) return; g.foes.clear(); g.foes.camps.clear(); g.pals.unoffer(); g.event = Object.assign(o, { k: 'isle', on: false }); g.fence = { x: o.c.x, z: o.c.z, r: o.r }; g.audio.se('warn'); g.cam.shake(0.4); g.fx.ground(o.c, 1, o.r, 1.2, COL.dark); g.ui.banner(o.t, o.s); this.goalUp();
    g.fx.after(0.8, () => { if (g.event !== o) return; this.send(o, o.wave); o.on = true; });
  }
  send(o, W) { const g = this.g, N = W.reduce((a, m) => a + m[1], 0); let i = 0; for (const [k, n, x] of W) for (let j = 0; j < n; j++) { const a = (i++ / N) * TAU + g.player.yaw, R = N > 1 ? o.r * 0.62 : o.r * 0.3; const f = g.foes.spawn(homeOf(k), o.c.x + Math.sin(a) * R, o.c.z + Math.cos(a) * R, o.lv, { camp: 'ev', y: o.c.y + 1, ...(x || {}), ...(x?.boss ? { lord: { n: o.s, sp: o.sp, say2: o.say2 }, ar: { x: o.c.x, z: o.c.z, r: o.r * 0.8 } } : {}) }); if (x?.boss) { f.name = o.s; f.max = f.hp = Math.round(f.max * x.boss); } f.bossy = !!x?.boss; f.alert(true); f.cd = rand(1.1, 2.2); g.fx.column(0, f.pos, 1 + f.r, 9, 0.7, f.cl || f.col); } }
  /** 'ev' の敵がいなくなった (main.onKill から) */
  clear() { const e = this.g.event; if (e?.k !== 'isle' || !e.on || this.g.foes.alive('ev')) return; if (e.need && e.q < e.need) { this.send(e, e.more); this.g.ui.toastBuff('まだ来る！ 和音を鳴らして、柱に音をためよう', 'thunder'); return; } e.on = false; this.g.player.inv = Math.max(this.g.player.inv, 2.5); /* 勝ったあとに、残った弾でたおれないように */ this.g.fx.after(0.5, () => e.done()); }
  end() { const g = this.g; g.fence = null; g.event = null; g.player.revive(); }
  /** 負けた・途中でやめた */
  abort(e) { e?.fail?.(); this.sync(); this.goalUp(); }
  goalUp() { this.g.ui.quest(); this.g.questTarget(); }
  // ---------------- 毎フレーム ----------------
  tick(dt) {
    const g = this.g, p = g.player, I = this.up.isle; this.py ??= p.pos.y; if (I && !g.event && !g.busy && g.control && !this.won(I.id)) { const s = this.S(I.id); /* 仕掛けが全部すんだのに目を覚ましていない (直後に閉じたとき) は、ここから続ける */ this.wt = I.id === 'i6' ? (g.king.D.kw && g.king.S ? (this.wt || 0) + dt : 0) : (I.id === 'i2' || I.id === 'i4') && this.cnt(I.id) === 3 ? (this.wt || 0) + dt : 0; if (this.wt > 1.6) { this.wt = 0; if (I.id === 'i6') g.king.resume(); else this.wake(I.id); return; }
      if (I.id === 'i2') { const a = this.pr('i2'); s.hoops.forEach((h, i) => { if (a[i]) return; const lo = Math.min(this.py, p.pos.y) + 0.6, hi = Math.max(this.py, p.pos.y) + 1.5; if (h.y > lo - 0.3 && h.y < hi && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < h.R + 0.35) { a[i] = 1; h.ph = 1; g.audio.tone(EL6[[0, 2, 4][i]], { vol: 1 }); g.audio.se('g_star', { vol: 0.5 }); g.fx.ringBurst(P.star, v(h.x, h.y, h.z), 26, TC[[0, 2, 4][i]], { R: h.R, sp: 5, up: 2, size: 0.34, drag: 2 }); g.fx.burst(P.petal, v(h.x, h.y, h.z), 18, TC[[0, 2, 4][i]], { sp: 6, up: 3, size: 0.16, life: 2, drag: 1.4, g: 1.5 }); p.sta = 100; this.sync(); g.save.write(); this.goalUp(); const n = this.cnt('i2'); if (n === 3) g.fx.after(0.8, () => this.wake('i2')); else g.ui.toastBuff(`風車がまわりだした（${n}/3）`, 'wind'); } }); }
      else if (I.id === 'i3') this.pad(dt, s, p); } if (this.up.isle?.id !== 'i3' && (this.n || this.heard)) { this.heard = 0; if (!this.won('i3')) this.off(this.S('i3')); } this.py = p.pos.y; const id = (I?.id || '') + (p.riding ? 'r' : '') + (!I && p.pos.y < 120 ? 'g' : ''); if (id !== this.lid) { this.lid = id; this.goalUp(); }
  }
  // ---------------- 島が目を覚ます ----------------
  async wake(id) {
    const g = this.g, up = this.up, s = this.S(id), I = s.I, i = ORDER.indexOf(id); g.setControl(false); g.busy = true; g.combat.clear(); g.pals.unoffer(); g.foes.clear(); g.foes.camps.clear(); up.calm = 9; await sleep(420); g.ui.show(false); g.audio.play(null, 0.9); const w = ([a, b, f], t) => ({ t, p: [I.x + a[0], I.y + a[1], I.z + a[2]], l: [I.x + b[0], I.y + b[1], I.z + b[2]], f }); const V = VIEW[id], n = Math.min(5, i + 1), tt = 6.2;
    const next = up.is.list[i + 1]?.I, o = { P: v(), T: v(), W: v(), N: v() }; g.cam.play([w(V[0], 0), w(V[1], tt)], { abs: true, len: 1e6, blend: 0 }); await sleep(620); up.d.a[id] = 1; const rw = g.bank({ dew: 20, coin: 2000 + i * 500, note: 16 + i * 4 }); this.sync(); s.go = 1; g.audio.se('tower'); g.eng.look.flash.set(1, 1, 1, 0.8); g.cam.shake(0.4); const c = TC[i], q = v(I.x + V[0][1][0], I.y + 2, I.z + V[0][1][2]); g.fx.ground(q, 1, 40, 2.4, c); for (let k = 0; k < 6; k++) g.fx.after(k * 0.35, () => { g.fx.ringBurst(P.note, v(q.x, q.y + 2 + k * 2.4, q.z), 14, c, { R: 5, sp: 6, up: 2.5, size: 0.6, life: 2.6, drag: 1 }); g.audio.tone(EL6[(SONG[k] ?? 5) % 6], { vol: 0.55 }); }); g.ui.hud.hidden = false; await sleep(700); g.ui.banner(I.name, SAY[id]); await sleep(3900);
    // 五線の帯が、つぎの島へのびる
    if (next && id !== 'i6') { const S = up.is.staff, t0 = S.open; up.sync(); const open = S.open; S.open = t0; const mid = v((I.x + next.x) / 2, (I.y + next.y) / 2, (I.z + next.z) / 2), C = v(0, 0, 70), d = v(mid.x - C.x, 0, mid.z - C.z).normalize(), P0 = i === 4 ? v(I.x - 34, I.y + 96, I.z + 96) : mid.clone().addScaledVector(d, 118).add(v(0, 74, 0)); g.cam.play([{ t: 0, p: P0.toArray(), l: [I.x, I.y + 4, I.z], f: 56 }, { t: 3.6, p: P0.clone().add(v(0, 8, 0)).toArray(), l: [next.x, next.y + 4, next.z], f: 56 }], { abs: true, len: 1e6, blend: 0 }); await sleep(500); g.audio.se('g_start', { vol: 0.6 }); const a0 = performance.now(); await new Promise((r) => { const f = () => { const k = clamp((performance.now() - a0) / 2600), e = k * k * (3 - 2 * k); S.open = Math.min(open, t0 + (Math.min(open, S.cap(i + 1) > 90 ? S.t[S.n] + 0.03 : S.cap(i + 1)) - t0) * e); if (k < 1) requestAnimationFrame(f); else { S.open = open; r(); } }; f(); }); g.audio.tone(EL6[n], { vol: 0.9 }); await sleep(900); } else up.sync();
    g.foes.clear(); g.foes.camps.clear(); up.calm = 9; if (id === 'i6') await g.king.finale(); g.cam.stop(0.6); g.fence = null; g.event = null; g.player.revive(); g.busy = false; g.ui.show(true); g.setControl(true); g.ui.got(rw); this.goalUp(); up.woke?.(id);
  }
}
void BELLS; void rand;
