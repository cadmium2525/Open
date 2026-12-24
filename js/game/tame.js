// テイムと育成の流れ: たおした敵がなつく → 近づいて、鳴き声に同じ音で返す → 名前をつける。経験値・入れ替えもここで扱う (Pals に混ぜて使う)
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { MK, MMAX, MLV, foeXp, tameRate, tameLv, spName, SK, split } from './mons.js';
import { rand, pick, clamp, dampAngle, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
const WAIT = 22; // 待っていてくれる秒数 (戦っているあいだは、ゆっくり減る)
export const TAME = {
  /** 敵をたおしたとき */
  onKill(f) { if (f.gone) return; this.gain(foeXp(f)); this.tryTame(f); },
  /** 冒険の経験値。連れている子に全部、同じ人のほかの子に半分、控えの仲間の子に 4 分の 1 */
  gain(x) { const g = this.g, D = this.d, S = g.save, me = g.player.cur.id; if (!x) return; for (const c of g.player.party) { const l = D.list[c.id]; if (!l) continue; const a = D.act[c.id] || 0; l.forEach((m, i) => { if (m.lv >= MLV) return; const r = S.monXp(m, Math.max(1, x * (c.id === me ? (i === a ? 1 : 0.5) : 0.25))); if (r.up) this.leveled(m, r); }); } },
  leveled(m, r) { const g = this.g, c = this.cur; if (c && c.mon === m) { c.load(g.save.mgWorn(m)); if (!c.dead) { c.hp = c.max; if (!c.hide) { const q = v(c.pos.x, c.pos.y, c.pos.z); g.fx.ground(q, 0.2, 2, 0.8, COL.gold, 1); g.fx.column(0, q, 0.7, 3.4, 0.7, COL.gold, 0.5); g.fx.burst(P.note, v(q.x, q.y + c.h + 0.2, q.z), 5, COL.gold, { sp: 1.2, up: 2, size: 0.26, life: 1.3, drag: 1.4 }); } } g.audio.se('ui_level', { vol: 0.5 }); } if ((c && c.mon === m) || r.sk.length) g.ui.monUp(m, r); },
  // ---------------- なつく ----------------
  tryTame(f) { const g = this.g, D = this.d; if (this.off || this.scene || this.pend || f.minion || f.lord || !MK[f.kind] || g.event?.k === 'boss' || (this.offCd || 0) > 0 || (f.camp === 'c1' && !g.save.d.quest)) return; const n = g.save.owned; const p = tameRate(f, { miss: D.miss, lure: D.lure > 0, luck: g.dun.on ? g.dun.luck() : 0, n }); if (Math.random() >= p) { D.miss++; return; } D.miss = 0; const m = g.save.newMon(f.type, tameLv(f.lv)); if (f.elite) m.tl = Math.max(m.tl, 2); const x = f.pos.x, z = f.pos.z, k = (this.pend = {}); g.fx.after(1.15, () => { if (this.pend !== k) return; this.pend = null; if (g.playing && !this.off && !this.scene) this.appear(m, x, z); }); },
  /** たおした場所に、もう一度あらわれて こちらを見る */
  appear(m, x, z) { const g = this.g, p = g.player; const S = g.world.dun; if (S?.solid?.(x, z)) { x = p.pos.x + Math.sin(p.yaw) * 1.8; z = p.pos.z + Math.cos(p.yaw) * 1.8; } const c = this.make(m, x, z, { ally: 1 }); c.offer = true; c.life = WAIT; c.yaw = Math.atan2(p.pos.x - x, p.pos.z - z); c.born = 0.02; c.jT = 0.9; c.think = (dt) => this.wait(c, dt); this.off = c; this.list.push(c); const q = v(x, c.pos.y, z); g.fx.ground(q, 0.3, 2.2, 0.9, c.cl, 1); g.fx.burst(P.glow, v(x, q.y + 0.5, z), 16, c.cl, { sp: 2.4, up: 1, size: 0.24, life: 1, drag: 2 }); g.fx.burst(P.note, v(x, q.y + 0.6, z), 4, COL.gold, { sp: 1, up: 2, size: 0.26, life: 1.4, drag: 1.2 }); g.audio.se('tame1', { vol: 0.8 }); g.ui.toast(this.d.got < 4 ? `${spName(m.k)}が、鳴いている。近づいて「音を返す」` : `${spName(m.k)}が、こちらを見て鳴いている`); },
  /** 待っているあいだ: こちらを見て、はねたり鳴いたりする */
  wait(c, dt) { const g = this.g, p = g.player, dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, d = Math.hypot(dx, dz); c.st = 'chase'; if (c.come) { const R = 1.15 + c.r; if (d > R + 0.15) c.move(dx, dz, clamp((d - R) * 3, 1, 4.6), dt, 8); else c.still(dt); c.yaw = dampAngle(c.yaw, Math.atan2(dx, dz), 9, dt); return; } c.still(dt); if (d < 16) c.yaw = dampAngle(c.yaw, Math.atan2(dx, dz), 5, dt); c.life -= dt * (p.combatT <= 0 ? 1 : 0.3); if ((c.jT -= dt) <= 0) { c.jT = d < 6 ? rand(0.8, 1.6) : rand(1.4, 2.8); this.hop(c, d < 6 ? 3.6 : 3); if (Math.random() < 0.6) g.fx.emit(P.note, c.pos.x + rand(-0.2, 0.2), c.pos.y + c.h + 0.25, c.pos.z, rand(-0.3, 0.3), 0.9, 0, c.cl, 0.26, 1.4); }
    if (c.life <= 0 || d > (g.dun.on ? 45 : 60)) { c.fade = Math.min(1, c.fade + dt * 1.4); if (!c.bye) { c.bye = 1; if (d < 30) g.ui.toast(`${spName(c.mon.k)}は、どこかへ行ってしまった`); g.fx.burst(P.glow, v(c.pos.x, c.pos.y + c.mid, c.pos.z), 10, c.cl, { sp: 1.6, up: 1, size: 0.2, drag: 2 }); } if (c.fade >= 1) { this.drop(c); this.off = null; this.offCd = 40; } } },
  /** 小さくはねる (飛ぶ種類は くるりとゆれる) */
  hop(c, y = 3.2) { if (c.zo) c.joy = 0.9; if (c.K.fly) { c.hv0 = 1; c.sq = 0.6; return; } if (c.air) return; c.vel.y = c.K.w === 3 ? y * 0.7 : y; c.air = true; c.pos.y += 0.04; this.g.audio.se({ slime: 'slime1', mimic: 'jar', golem: 'golem_step', knight: 'step3' }[c.kind] || (c.hopper ? 'slime1' : c.K.w === 3 ? 'golem_step' : 'step3'), { pos: c.pos, vol: 0.2, rate: 1.1 }); },
  /** 調べるボタン */
  act() { const c = this.off, g = this.g, p = g.player; if (!c || this.scene || c.life <= 0 || p.combatT > 0 || c.born < 0.6 || Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) > 4.8 || Math.abs(c.pos.y - p.pos.y) > 3) return null; return { id: 'tame', t: '音を返す', ic: 'note', fn: () => this.tame() }; },
  // ---------------- 仲間になる場面 ----------------
  async tame() {
    const g = this.g, S = g.save, D = this.d, p = g.player, c = this.off, m = c?.mon, id = p.cur.id; if (!c || this.scene) return; this.scene = true; document.querySelector('.toast')?.remove(); g.busy = true; g.setControl(false); g.ui.acts([]); g.ui.show(false); p.speed = 0; p.inv = 60; let to = id, free = null, box = null;
    const end = () => { this.solo = false; g.cutGrass(0); g.cam.stop(); g.eng.look.dof = 0; this.scene = false; g.busy = false; p.inv = 1.5; g.ui.c = {}; g.ui.show(true); g.setControl(true); S.write(); };
    if (S.mons(id).length >= MMAX) { const r = await g.ui.monDest(m, id); if (!r) { c.life = Math.max(c.life, 8); end(); return; } to = r.to; free = r.free || null; box = r.box || null; }
    // ふたりを横から映す。壁のある場所では、広い側から
    const a = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z), port = g.eng.camera.aspect < 1, R = 1.15 + c.r, mx = p.pos.x + Math.sin(a) * R * 0.55, mz = p.pos.z + Math.cos(a) * R * 0.55, X = g.world.dun; p.yaw = a; const free1 = (y) => { if (!X?.solid) return 9; let d = 0; while (d < 6 && !X.solid(mx + Math.sin(y) * (d + 0.4), mz + Math.cos(y) * (d + 0.4))) d += 0.3; return d; }; const s = free1(a + 2) >= free1(a - 2) ? 1 : -1, ry = a + 2 * s, room = Math.min(free1(ry), 9), H = Math.max(1.55, c.h + c.mid * 0.5), W = Math.min(port ? 6.4 + c.r : 3.4 + c.r * 0.3, room + 0.4);
    const dx = port ? 0 : 1.15, ly = H * 0.5 - (port ? W * 0.14 : 0); this.solo = true; c.come = 1; g.cutGrass(4.5); g.cam.play([{ t: 0, p: [dx + 0.3 * s, 1.25, W + 0.4], l: [dx, ly, 0], f: 40 }, { t: 2.6, p: [dx - 0.1 * s, 1.1, W], l: [dx, ly, 0], f: 38 }], { root: v(mx, p.pos.y, mz), ry, len: 1e6, blend: 0.45 }); await g.gsleep(0.7); const q = c.pos; if (!(await this.reply(c, a))) { c.come = 0; c.life = Math.max(c.life, 12); end(); return; }
    // なついた瞬間
    this.hop(c, 4.4); g.audio.se('tame3', { vary: 0, rate: g.audio.tune() }); g.fx.ground(v(q.x, q.y, q.z), 0.3, 2.4 + c.r, 1.3, c.cl, 4); g.eng.look.flash.set(1, 0.95, 0.8, 0.35); const o = v(q.x, q.y + c.mid, q.z); g.fx.emit(P.ring, o.x, o.y, o.z, 0, 0, 0, c.cl, 0.4, 0.5, { end: 5 }); g.fx.burst(P.star, o, 18, COL.gold, { sp: 3.4, up: 2, size: 0.26, life: 1.1, drag: 1.8 }); g.fx.burst(P.petal, o, 14, c.cl, { sp: 2.6, up: 3, size: 0.13, life: 1.8, drag: 1.2, g: 2 }); await g.gsleep(0.75);
    // 顔を見ながら名前をつける
    g.cutGrass(5);
    const yk = Math.atan2(p.pos.x - q.x, p.pos.z - q.z), cy = yk - 1.2 * s, dl = Math.min((1.5 + c.h * 1.15) * (port ? 1.5 : 1), Math.max(1.8, room)); c.come = 0; c.life = 99; c.think = (dt) => { c.st = 'chase'; c.still(dt); c.yaw = dampAngle(c.yaw, cy + 0.12, 6, dt); if ((c.jT -= dt) <= 0) { c.jT = rand(1.5, 3); this.hop(c, 3); } }; g.cam.play([{ t: 0, p: [port ? 0 : dl * 0.2, c.mid + 0.3, dl], l: [port ? 0 : dl * 0.23, c.mid * 0.95 - (port ? dl * 0.13 : 0), 0], f: 38 }], { root: v(q.x, q.y, q.z), ry: cy, len: 1e6, blend: 0 }); g.eng.look.dof = 0.5; g.eng.look.focus = dl; /* 顔だけを見せる: 後ろに写りこむ人と、連れている子は隠す */ this.solo = true; p.cur.a.visible = false; await g.gsleep(0.3); const nm = await g.ui.monName(m, { join: 1 }); this.solo = false; p.cur.a.visible = true; if (nm) m.nm = nm; c.name = m.nm;
    if (free) S.freeMon(free); if (box) S.handMon(box, 'box'); const f1 = !D.got, nw = S.d.mon.dex[split(m.k).kind] !== 2; S.addMon(to, m); this.off = null; this.offCd = 60; g.audio.se('fanfare', { vol: 0.8 }); if (to === id) { D.act[id] = S.mons(id).indexOf(m); if (this.cur) this.leave(true); this.adopt(c); } else { g.fx.burst(P.glow, v(q.x, q.y + c.mid, q.z), 16, c.cl, { sp: 3, size: 0.24, drag: 3 }); this.drop(c); } S.write(); end(); g.ui.banner(m.nm, `${spName(m.k)}が、${to === id ? '仲間になった' : to === 'box' ? '預かり所の庭へ向かった' : g.ui.cname(to) + 'のもとへ'}`); g.garden.renew(); if (nw && !f1) g.ui.toast(`図鑑に「${spName(m.k)}」がのった`); if (f1) { await g.gsleep(1.8); if (g.menu || g.busy) return; g.busy = true; g.setControl(false); p.inv = 60; await g.ui.monFirst(m); g.busy = false; p.inv = 1; g.setControl(true); }
  },
  /** 鳴き声に返す: 3 つ (大きな子は 4 つ) の音を、聞こえた順に鍵で返す。何度でもやり直せて、急がなくてよい */
  async reply(c, a) {
    const g = this.g, p = g.player, q = c.pos, L = p.party.map((m) => m.d.el), U = [...new Set(L)], big = c.K.w > 1, N = big ? 4 : 3; let s; do s = Array.from({ length: N }, () => pick(U)); while (U.length > 1 && (new Set(s).size < Math.min(U.length, N - 1) || s.some((x, i) => i && x === s[i - 1] && U.length > 2)));
    this.call = s; const u = g.ui.monCall(c.mon, N, p.party), nt = (el, x, y, z, vx, vy, vz, sz, t) => g.fx.emit(P.note, x, y, z, vx, vy, vz, COL[el], sz, t, { drag: 0.2 }); let miss = 0, i = 0;
    const sing = async () => { u.lock(true); u.clear(); u.say(miss ? 'もう一度、鳴いてくれた' : `${spName(c.mon.k)}が、${N}つの音で鳴いている`); i = 0; await g.gsleep(0.3); for (let k = 0; k < N; k++) { u.put(k, s[k], 'on'); this.hop(c, 2.7); g.audio.tone(s[k], { vol: 0.9, oct: big ? -12 : 12 }); nt(s[k], q.x, q.y + c.h + 0.2, q.z, 0, 1.1, 0, 0.5, 1); await g.gsleep(0.6); } await g.gsleep(0.25); s.forEach((el, k) => u.put(k, el, miss ? 'rq' : 'mem')); u.say(miss ? '音の名前のとおりに返そう' : '同じ順に、鍵で返そう'); u.lock(false); };
    await sing(); for (;;) {
      const k = await u.key(); if (k === 'no') { u.end(); this.call = null; return false; } if (k === 're') { await sing(); continue; }
      const el = L[k], ok = el === s[i], t = 0.42, bx = p.pos.x + Math.sin(a) * 0.4, bz = p.pos.z + Math.cos(a) * 0.4; g.audio.tone(el, { vol: 0.9 }); if (!i) p.cur.a.an.play('chest', { fade: 0.2 }); nt(el, bx, p.pos.y + 1.1, bz, (q.x - bx) / t, 0.5, (q.z - bz) / t, 0.42, t);
      if (ok) { u.put(i++, el, 'on'); g.fx.after(t, () => { this.hop(c, 2.2); g.fx.emit(P.ring, q.x, q.y + c.mid, q.z, 0, 0, 0, COL[el], 0.3, 0.35, { end: 5 }); }); if (i < N) continue; u.lock(true); u.say('音が、通じた'); await g.gsleep(0.55); g.audio.chord(s.slice(-3).map((x) => ({ el: x })), s.at(-1), 3); u.end(); this.call = null; return true; }
      miss++; u.lock(true); u.put(i, el, 'bad'); u.say('首をかしげている'); c.sq = 0.5; c.yaw += 0.5; await g.gsleep(0.8); await sing();
    }
  },
  /** 連れて歩く 1 体にする */
  adopt(c) { const g = this.g, m = c.mon; c.offer = false; c.come = 0; c.fade = 0; c.born = Math.max(c.born, 0.02); c.think = (dt) => this.follow(c, dt); c.onKo = () => { this.koT[m.u] = 18; this.hpK[m.u] = 0; g.ui.toast(`${m.nm}は、すこし休むようだ`); g.audio.se('down', { vol: 0.35 }); }; c.bond(); c.hp = Math.max(1, Math.round(c.max * (this.hpK[m.u] ?? 1))); this.cur = c; },
  // ---------------- 入れ替え ----------------
  /** キーボードの 4〜6 と N */
  keys(I) { for (let i = 0; i < MMAX; i++) if (I.take('mn' + i)) this.swapTo(i); if (I.take('mon')) this.g.openMenu('mon'); },
  /** 左の丸いアイコン。連れている子をタップすると、くわしい画面 */
  swapTo(i) { const g = this.g, id = g.player.cur.id, l = g.save.mons(id), D = this.d; if (this.scene || g.busy || !g.control) return; if (i >= l.length || i === (D.act[id] || 0)) { g.openMenu('mon', { id }); return; } D.act[id] = i; g.audio.se('swap', { rate: 1.15 }); const m = l[i]; if (this.koT[m.u] > 0) g.ui.toast(`${m.nm}は休んでいる（あと${Math.ceil(this.koT[m.u])}秒）`); this.sync(); const c = this.cur; if (c && c.mon === m) { g.ui.toastBuff(m.nm, '#ffe9b8'); if (g.player.combatT > 0) { c.tk = 0; c.atT = 0.1; } } },
  /** なつき笛 */
  useLure() { const g = this.g, D = this.d, p = g.player.pos; D.lure = Math.min(600, D.lure + 180); g.audio.se('tame1'); g.fx.ground(p, 0.5, 9, 1.2, COL.gold, 1); g.fx.ringBurst(P.note, v(p.x, p.y + 1, p.z), 12, COL.gold, { R: 0.6, sp: 3, up: 1.5, size: 0.3, life: 1.6, drag: 1.2 }); g.ui.toastBuff('なつきやすさ 2倍（3分）', '#ffd6ea'); },
};
void SK; void TAU;
