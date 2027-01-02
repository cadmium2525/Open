// 依頼のなかの「節」を動かす: 住人と話す・印のものを調べる・支度をする・毛糸をたどる・焚き火の夜。目的地、調べるボタン、置く物、終わったあとの会話まで (中身は data/steps.js)
import * as T from '../../lib/three.min.js';
import { STEPS, FIRE, VEIL } from '../data/steps.js';
import { LOCALS } from '../data/tale.js';
import { WAYPOINTS, GATE, ARENA, NIWA } from '../data/world.js';
import { GUEST } from './data.js';
import { P, COL } from './fx.js';
import { G } from '../render/engine.js';
import { card, yarn, fire, stone, veil } from '../world/mono.js';
import { kami, freePics } from '../world/pics.js';
import { rand, clamp, smooth } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), hyp = Math.hypot, VR = 58;
const WN = Object.fromEntries(WAYPOINTS.map((w) => [w.id, w])), LAMP = STEPS.q4.find((s) => s.id === 'lamps');
/** クマの子まで続く毛糸の道 (シロさんの足もとから) */
const YARN = [[106, -331], [116, -333], [127, -335], [138, -338], [150, -339], [163, -341], [177, -341], [190, -343], [203, -343], [214, -348], [226, -349], [238, -353], [252, -353], [266, -353], [280, -351], [293, -349], [302, -347]];
export const LAMPS = LAMP.at;
/** ふり返る景色: [カメラ, 見る所, おわりのカメラ, おわりの見る所] (x, z, 地面からの高さ) */
const VIEW = { lamps: [[632, -34, 7], [556, 58.4, 2], [628, -28, 8.5], [545, 74, 2]] };
export class Steps {
  constructor(g) { this.g = g; this.in = ''; this.t = 0; this.o = []; this.k = ''; this.w = 0; this.vl = null; this.near = null; }
  get D() { return this.g.save.d; }
  get st() { return (this.D.st ||= {}); }
  /** いまの節 (なければ null)。もう要らない節は、だまって飛ばす */
  cur() {
    const D = this.D, q = this.g.q; if (!q || D.talked < D.quest) return null; const L = STEPS[q.id]; if (!L) return null; let n = this.st[q.id] || 0; const n0 = n; while (n < L.length && L[n].skip?.(D) && !(this.in === L[n].id && L[n].done?.(D))) n++;
    if (n !== n0) { this.st[q.id] = n; this.in = ''; } const s = L[n] || null; if (s && this.in !== s.id) { this.in = s.id; this.t = 0; } if (!s) this.in = ''; return s;
  }
  /** 節 id を終えたか */
  past(qid, id) { const L = STEPS[qid], i = L.findIndex((s) => s.id === id), D = this.D, qi = +qid.slice(1); return D.quest > qi || (D.quest === qi && (this.st[qid] || 0) > i); }
  got(s) { return (this.st['_' + s.id] ||= []); }
  /** 依頼の帯に出す、いまの目的 */
  goal() { const s = this.cur(); if (!s) return null; const n = s.k === 'find' && s.at.length > 1 ? `（${this.got(s).length}/${s.at.length}）` : ''; return s.g + n; }
  who(id) { return LOCALS.find((q) => q.id === id); }
  /** 目印を出す所 */
  target() {
    const s = this.cur(), g = this.g, p = g.player.pos; if (!s) return undefined; const at = (x, z, near) => ({ x, z, y: g.world.hf.h(x, z), near }); if (s.k === 'talk') { const q = this.who(s.who); return at(q.at[0], q.at[1]); } if (s.k === 'dun') return at(GATE.x, GATE.z); if (s.k === 'go') return s.to === 'niwa' ? at(NIWA.x, NIWA.z) : at(WN[s.to].x, WN[s.to].z); if (s.k === 'fire') return at(...s.at[0]);
    if (s.k === 'tame') { const o = g.pals.off; return o && o.life > 0 ? { x: o.pos.x, z: o.pos.z, y: o.pos.y } : null; } if (s.k === 'yarn') { let b = 0, bd = 1e9; YARN.forEach(([x, z], i) => { const d = hyp(x - p.x, z - p.z); if (d < bd) { bd = d; b = i; } }); const q = YARN[Math.min(YARN.length - 1, b + 2)]; return at(...q); }
    if (s.k === 'find') { const D = this.got(s), l = s.at.map((q, i) => [q, i]).filter(([, i]) => !D.includes(i)); if (!l.length) return null; if (!s.order) l.sort(([a], [b]) => hyp(a[0] - p.x, a[1] - p.z) - hyp(b[0] - p.x, b[1] - p.z)); return at(...l[0][0], s.what === 'card' ? 24 : 0); } return null;
  }
  /** 依頼の帯をタップしたとき、じかに開ける画面 */
  open() { const s = this.cur(); return s?.k === 'menu' ? s : null; }
  // ---------------- 調べる ----------------
  acts(l) {
    const s = this.cur(), g = this.g, p = g.player; if (!s || g.event || g.busy) return; if (s.k === 'find') { const D = this.got(s), i = s.at.findIndex(([x, z], j) => !D.includes(j) && hyp(x - p.pos.x, z - p.pos.z) < (s.what === 'card' ? 2.4 : 3)); if (i < 0) return; if (s.foe && this.guard(i)) return; if (s.order && i !== D.length) { l.push({ id: 'sx' + i, t: s.act, ic: 'star', fn: () => g.ui.toast(s.ord) }); return; } l.push({ id: 'st' + i, t: s.act, ic: s.what === 'card' ? 'sheet' : s.what === 'lamp' ? 'star' : 'note', fn: () => this.pick(s, i) }); }
    if (s.k === 'fire' && hyp(s.at[0][0] - p.pos.x, s.at[0][1] - p.pos.z) < 5) l.push({ id: 'fire', t: s.act, ic: 'star', fn: () => this.night(s) });
  }
  guard(i) { return this.g.foes.list.some((f) => f.camp === 'st' + i && !f.dead); }
  /** 印のもの i を調べた */
  async pick(s, i) {
    const g = this.g, D = this.got(s), n = D.length, [x, z] = s.at[i]; if (D.includes(i) || this.w) return; this.w = 1; const E = s.each[n], talk = Array.isArray(E[0]), y = g.world.hf.h(x, z); D.push(i); g.save.write();
    try {
      if (s.what === 'card') { g.audio.se('g_star', { vol: 0.7 }); this.o[i]?.off(); this.o[i] = null; g.fx.burst(P.glow, v(x, y + 0.5, z), 14, COL.gold, { sp: 2, up: 1.4, size: 0.2, life: 0.9, drag: 2 }); await g.tale.play('st_' + s.id + i, async () => { const e = g.ui.epic(kami(i)); await g.tale.talk(E); e(); }); }
      if (s.what === 'lamp') { g.setControl(false); g.player.cur.a.an.play('chest', { fade: 0.2 }); await sleep(380); g.world.marks.light(i); g.audio.se('lamp', { vol: 0.9 }); const q = v(x, y + 2.9, z); g.fx.burst(P.glow, q, 22, COL.fire, { sp: 2.2, up: 1.2, size: 0.26, life: 1.1, drag: 2 }); g.fx.burst(P.note, q, 6, COL.gold, { sp: 1.2, up: 1.8, size: 0.28, life: 1.6, drag: 1.2 }); g.fx.ground(v(x, y, z), 0.4, 7, 1.4, COL.fire, 1); await sleep(700); g.setControl(true); if (talk) await g.tale.play('st_' + s.id + i, () => g.tale.talk(E)); else g.tale.queue([E]); }
      if (s.what === 'stone') { const o = this.o[i]; this.ring = { o, t: 0 }; g.audio.se('stone', { vol: 0.9 }); g.fx.ground(v(x, y, z), 0.6, 16, 1.8, COL.gold, 4); g.fx.burst(P.note, v(x, y + 1.4, z), 16, COL.gold, { sp: 2.4, up: 2.6, size: 0.34, life: 2, drag: 1.2 }); g.world.hush.ring(x, z, 60, 3, 1); await sleep(500); await g.tale.play('st_' + s.id + i, () => g.tale.talk(E, { noct: this.seat(x, y, z), _: this.seat(x, y, z) })); }
    } finally { this.w = 0; } if (D.length >= s.at.length) await this.finish(s); else { g.ui.quest(); g.questTarget(); g.ui.toast(`${{ card: '絵', lamp: '提灯', stone: '石' }[s.what]} ${D.length} / ${s.at.length}`); }
  }
  /** 石を写すカメラ */
  seat(x, y, z) { const p = this.g.player.pos; return { pos: v(x, y, z), H: 2.1, yaw: Math.atan2(p.x - x, p.z - z), k: 1.15 }; }
  // ---------------- 節のおわり ----------------
  async finish(s) {
    const g = this.g, D = this.D, q = g.q, L = STEPS[q.id], i = L.indexOf(s); if (i < 0 || (this.st[q.id] || 0) > i || this.fin) return; this.fin = 1; this.st[q.id] = i + 1; this.in = ''; delete this.st['_' + s.id]; if (/talk|find|fire/.test(s.k)) g.tale.mark('sl_' + s.id); g.save.write(); this.clear(); g.audio.se('step', { vol: 0.8 }); if (s.rw) g.give({ ...s.rw });
    if (s.id === 'dun' && !D.gear.length) { g.save.newGear(3, 3, { s: 1 }); g.ui.toast('門のわきに、古い衣が一着、残っていた'); } g.ui.quest(); g.questTarget(); if (s.a) { await sleep(700); await g.until(() => g.control && !g.busy && !g.menu, 6e4); await g.tale.play('sa_' + s.id, () => g.tale.talk(s.a)); } this.fin = 0; if (s.r) g.tale.queue(s.r);
    const c = this.cur(); g.save.write(); if (!c) { await g.gift?.(); if (q.type !== 'free' && g.q === q && !g.questDone()) { g.ui.banner(q.n, q.goal); g.audio.se('ui_quest'); } } g.ui.quest(1); g.questTarget();
  }
  // ---------------- 焚き火の夜 ----------------
  async night(s) {
    const g = this.g, p = g.player, W = g.world, [fx, fz] = s.at[0]; if (this.w) return; this.w = 1; g.setControl(false); g.busy = true; g.pals.unoffer(); g.tale.hide(); g.ui.show(false); const h0 = g.up.hour, nt = g.noTime, P0 = g.pals.list.map((c) => c.m.visible); await g.ui.white(true, 700); g.noTime = 1; g.up.pass(20.4); g.sky.need = true; const a = Math.atan2(-fx, 96 - fz) + Math.PI, px = fx + Math.sin(a) * 2, pz = fz + Math.cos(a) * 2; p.place(px, pz, a + Math.PI); for (const c of g.pals.list) c.m.visible = false; g.audio.play('night', 1.2);
    let f = null, T0 = 0, q = null; const U = []; this.fx = (dt) => { if (!f) return; T0 += dt; for (let i = 0; i < 2; i++) if (Math.random() < dt * 42) g.fx.emit(P.flame, q.x + rand(-0.16, 0.16), q.y + 0.16, q.z + rand(-0.16, 0.16), rand(-0.12, 0.12), rand(0.9, 1.7), rand(-0.12, 0.12), [1, rand(0.4, 0.6), 0.14], rand(0.28, 0.46), rand(0.45, 0.75), { end: 0.1 }); if (Math.random() < dt * 9) g.fx.emit(P.glow, q.x + rand(-0.2, 0.2), q.y + 0.5, q.z + rand(-0.2, 0.2), rand(-0.3, 0.3), rand(1, 2), rand(-0.3, 0.3), [1, 0.6, 0.2], rand(0.03, 0.06), rand(1.2, 2.4)); const k = 0.9 + 0.1 * Math.sin(T0 * 9.3) + 0.07 * Math.sin(T0 * 15.1); for (const u of U) u.value.set(0.62 * k, 0.33 * k, 0.12 * k); if ((this.ck = (this.ck || 0) - dt) < 0) { this.ck = rand(0.5, 1.6); g.audio.se('crackle', { vol: 0.35, vary: 0.2 }); } };
    const lay = () => { const y = p.yaw, x = p.pos.x + Math.sin(y) * 1.5, z = p.pos.z + Math.cos(y) * 1.5; q = v(x, W.ground(x, z, p.pos.y + 1), z); f = fire(g, q.x, q.y, q.z); for (const o of g.stage) { U.push(o.m.c.u.uKey); } g.onSpeak?.('_'); return Promise.resolve(g.ui.white(false, 900)); };
    for (const m of p.party) m.hp = m.stats.hp; await g.tale.talk([lay, ...FIRE.L]); await g.ui.white(true, 1100); f?.off(); f = null; this.fx = null; for (const u of U) u.value.set(0, 0, 0); g.up.pass(6.6); g.noTime = nt; g.sky.need = true; void h0; g.cam.stop(); g.pals.list.forEach((c, i) => { c.m.visible = P0[i] ?? true; }); p.place(fx + Math.sin(a) * 2, fz + Math.cos(a) * 2, a + Math.PI); g.cam.yaw = a; g.cam.snap(); g.audio.play(null, 0.8); await sleep(900); await g.ui.white(false, 1100); g.busy = false; g.ui.show(true); g.setControl(true); this.w = 0; g.tale.mark('fire'); await this.finish(s); g.tale.queue(FIRE.m);
  }
  // ---------------- 会話のあいだの芝居 ----------------
  /** lamps: 灯した提灯の道を、ふり返る夕暮れ / veil: 幕がひらく */
  async scene(k, off) {
    const g = this.g, W = g.world; if (off()) return; const at = async (pos, look, pos2, look2, sec, f = 42) => { for (const m of g.player.party) m.a.visible = false; g.spk = null; g.focusLock = true; g.focus.copy(look); g.cam.play([{ t: 0, p: pos.toArray(), l: look.toArray(), f }, { t: sec, p: pos2.toArray(), l: look2.toArray(), f, lin: true }], { abs: true, len: 1e6, blend: 0 }); g.cam.snap?.(); g.eng.look.dof = 0; await g.ui.white(false, 700); this.sc = 0; for (const t0 = performance.now(); this.sc < sec && performance.now() - t0 < sec * 4000 && !off();) await sleep(80); await g.ui.white(true, 420); g.focusLock = false; for (const o of g.stage || []) o.m.a.visible = true; };
    await g.ui.white(true, 420); if (k === 'lamps') { g.up.pass(18.75); g.sky.need = true; const H = (x, z, y) => v(x, W.hf.h(x, z) + y, z); await at(...VIEW.lamps.map(([x, z, y]) => H(x, z, y)), 6.5, 44); } if (k === 'veil') { const V = this.vl, c = v(ARENA.x, W.hf.h(ARENA.x, ARENA.z), ARENA.z), port = g.eng.camera.aspect < 1, q = (d, y, a) => { const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; return v(x, Math.max(W.hf.h(x, z) + 8, c.y + y), z); }; if (V) g.fx.after(2.8, () => { V.on = false; this.open_ = 1; g.audio.se('veil', { vol: 1 }); W.hush.ring(c.x, c.z, 120, 5, 1); }); await at(q(132, 124, 0.42), c.clone().setY(c.y + 4), q(112, 100, 0.18), c.clone().setY(c.y + 6), 7.4, port ? 66 : 44); }
    await g.ui.white(false, 420);
  }
  // ---------------- 置く物 ----------------
  clear() { for (const o of this.o) o?.off(); this.o = []; this.k = ''; if (this.yn) { this.yn.off(); this.yn = null; } for (const id of [...this.g.foes.camps.keys()]) if (/^st/.test(id)) this.g.foes.uncamp(id); freePics(); }
  /** いまの節に合わせて、置く物をそろえる */
  lay(s) {
    const g = this.g, k = s ? s.id : ''; if (k !== this.k) { const ring = this.ring; if (ring) this.ring = null; this.clear(); this.k = k; if (s?.what === 'card') this.o = s.at.map(([x, z], i) => (this.got(s).includes(i) ? null : card(g, x, z, i))); if (s?.what === 'stone') this.o = s.at.map(([x, z], i) => { const o = stone(g, x, z); if (this.got(s).includes(i)) o.material.uniforms.uOn.value = 1; return o; }); if (k === 'yarn' || k === 'kuma') this.yn = yarn(g, YARN); }
    const M = g.world.marks, nl = this.past('q4', 'lamps') && !(s?.id === 'lamps') ? 5 : s?.id === 'lamps' ? this.got(s).length : 0; if (M && nl) for (let i = 0; i < nl; i++) if (i < nl - 1 || !this.w) M.light(i, M.seg[i].on !== 1 && !this.w);
    // しじまの庭の幕
    const D = this.D, on = D.quest === 6 && D.talked >= 6 && !D.boss && !!s && !g.event; if (on && !this.vl) this.vl = { ...veil(g, ARENA.x, ARENA.z, VR, 58), k: 0 }; if (this.vl) this.vl.on = on && !this.open_;
  }
  /** 幕の中へは、まだ入れない */
  block(dt) { const V = this.vl, g = this.g, p = g.player.pos; if (!V) return; V.k = clamp(V.k + (V.on ? dt * 0.7 : -dt * 0.35)); V.u.uK.value = smooth(0, 1, V.k); if (!V.on) { if (V.k <= 0) { V.off(); this.vl = null; } return; } const d = hyp(p.x - ARENA.x, p.z - ARENA.z), r = VR + 2.2; if (d < r && this.vd > r - 1 && !g.world.dun && !g.world.lay && p.y < 130) { const k = r / Math.max(d, 1); p.x = ARENA.x + (p.x - ARENA.x) * k; p.z = ARENA.z + (p.z - ARENA.z) * k; if ((this.vt || 0) <= 0) { this.vt = 6; g.ui.toast('幕がおりていて、進めない。三つの石に、息を返そう'); g.audio.se('mute', { vol: 0.4 }); } } this.vt = (this.vt || 0) - dt; this.vd = hyp(p.x - ARENA.x, p.z - ARENA.z); }
  /** しじまの庭に挑めるか */
  ready() { return !(this.D.quest === 6 && this.cur()); }
  // ---------------- 毎フレーム ----------------
  tick(dt) {
    const g = this.g, D = this.D, p = g.player; this.sc += dt; this.fx?.(dt); this.block(dt); if (this.ring) { const r = this.ring; r.t += dt; if (r.o?.material) r.o.material.uniforms.uOn.value = Math.min(1, r.t / 1.2); if (r.t > 1.3) this.ring = null; } this.show?.(dt); if ((this.ac = (this.ac || 0) + dt) < 0.25) return; const h = this.ac; this.ac = 0; if (!g.playing) return;
    const s = D.talked >= D.quest ? this.cur() : null; const free = g.control && !g.busy && !g.menu && !g.talking && p.alive && !g.event && !g.world.dun && !g.world.lay && !this.w && !this.fin; if (!this.w) this.lay(s); if (!s || !free) return; this.t += h;
    if (s.what === 'card') s.at.forEach(([x, z], i) => { if (this.o[i] && hyp(x - p.pos.x, z - p.pos.z) < 70) { const y = this.o[i].position.y; g.fx.emit(P.glow, x + rand(-0.5, 0.5), y + rand(0, 0.5), z + rand(-0.5, 0.5), 0, rand(0.4, 0.9), 0, COL.gold, rand(0.08, 0.2), 1.8); } });
    if (s.what === 'stone') s.at.forEach(([x, z], i) => { const d = hyp(x - p.pos.x, z - p.pos.z); if (!this.got(s).includes(i)) { if (d < 80) g.fx.emit(P.smoke, x + rand(-0.6, 0.6), this.o[i].position.y + rand(0.2, 1.8), z + rand(-0.6, 0.6), 0, rand(0.1, 0.4), 0, [0.16, 0.12, 0.3], rand(0.5, 1), 2.4); const G1 = (this.gd ||= {}); if (d > 110) G1[i] = 0; if (d < 46 && !G1[i]) { G1[i] = 1; g.foes.camp({ id: 'st' + i, x, z, lv: s.lv, mobs: s.foe[i] }, false); } } });
    if (s.k === 'yarn') { const e = YARN.at(-1), d = hyp(e[0] - p.pos.x, e[1] - p.pos.z); if (d < 62 && !g.foes.camps.has('stk') && !this.kd) { g.foes.camp({ id: 'stk', x: e[0] - 2, z: e[1], lv: 8, mobs: [['wisp_ice', 2], ['slime_ice', 2]] }, false); } if (g.foes.camps.has('stk')) this.kd = 1; if (d < 30 && !g.tale.seen('yn')) { g.tale.mark('yn'); g.tale.queue([['akane', 'いた！ ……かこまれてる。急いで！']]); } if (this.kd && d < 40 && !g.foes.list.some((f) => f.camp === 'stk' && !f.dead)) { this.kd = 0; this.finish(s); return; } if (d > 130) this.kd = 0; }
    if (s.k === 'tame' && this.t > 1.6 && !g.pals.off && !g.pals.pend && !g.pals.scene && !(p.combatT > 0) && p.mode === 'ground') { this.t = 0; const m = g.save.newMon('suzudori', 2), a = g.cam.yaw + Math.PI + rand(-0.35, 0.35), x = p.pos.x + Math.sin(a) * 5.5, z = p.pos.z + Math.cos(a) * 5.5; if (Math.abs(g.world.ground(x, z, p.pos.y + 2) - p.pos.y) < 1.6) { g.pals.offCd = 0; g.pals.appear(m, x, z); if (g.pals.off) g.pals.off.life = 1e5; } }
    if (s.done?.(D)) { this.finish(s); return; } if ((this.qk = (this.qk || 0) + h) > 0.9) { this.qk = 0; if (s.k === 'yarn' || s.k === 'find' || s.k === 'tame') g.questTarget(); }
  }
}
void G; void GUEST; void VEIL;
