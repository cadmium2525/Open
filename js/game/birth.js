// 誕生の場面: 声のゆりかごで、2 体の声が五線のリボンになってまゆを編み、花のように開いて、新しい子が生まれる。
// 親は「還り種」になって、選んだ土地へ飛んでいく。庭の子たちは、まわりで見守っている
import * as T from '../../lib/three.min.js';
import { G, mat } from '../render/engine.js';
import { P, COL } from './fx.js';
import { PAD } from '../world/cradle.js';
import { Kit, note, BR } from '../world/kit.js';
import { split, colOf, spName, MK } from './mons.js';
import { preload } from '../zoo/body.js';
import { isZoo, DEX } from '../zoo/data.js';
import { LANDS } from '../data/world.js';
import { rand, clamp, lerp, damp, dampAngle, easeInOut, easeOut, TAU } from '../core/util.js';
const V3 = T.Vector3, v = (x, y, z) => new V3(x, y, z), HERO = [[-0.7, 5.4], [-3.1, 3.3]], KID = 2.75;
const lite = (c, k = 0.95) => { const q = k / Math.max(0.05, ...c); return c.map((x) => x * q); };
/** その子らしい色: 体の色。くすんでいるときは、いちばんあざやかな色。f: はっきり違う色にしたい相手 */
const sat = (c) => { const M = Math.max(...c), n = Math.min(...c); return M < 0.02 ? 0 : (M - n) / M; }, vivid = (c) => { const m = (c[0] + c[1] + c[2]) / 3; return lite(c.map((x) => Math.max(0.01, m + (x - m) * 1.45))); }, gap = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
export const hueOf = (m, f) => { const L = colOf(m).map((c, i) => ({ c: vivid(c), s: Math.min(sat(c), 0.75) * (c[0] + c[1] + c[2] > 0.12 ? 1 : 0.5) + [0.34, 0, 0.1][i] })).sort((a, b) => b.s - a.s); return ((f && L.find((x) => gap(x.c, f) > 0.55)) || L[0]).c; };
const hex = (c) => '#' + c.map((x) => Math.round(clamp(x) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
/** 還り種: 音符の形の種に、綿毛がついている */
function seedGeo(col) {
  const K = new Kit(5), c = hex(lite(col, 0.8)); K.paint(c, 1).ball(0, -0.05, 0, 0.075, 1.15, 0.92, 0.9, 0, 0, -0.35, 14, 10); K.paint(BR, 4).at(0, 0, 0).tube([[0.062, -0.03, 0], [0.066, 0.1, 0], [0.05, 0.2, 0], [0, 0.27, 0]], (t) => 0.012 * (1 - t * 0.5), 6); K.paint(c, 1).tube([[0.066, 0.1, 0], [0.12, 0.07, 0.01], [0.15, 0.005, 0.02], [0.13, -0.05, 0.02]], (t) => 0.02 * (1 - t) + 0.003, 6);
  for (let i = 0; i < 26; i++) { const y = 1 - (i + 0.5) / 26 * 1.12, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * r, y * 0.8 + 0.18, Math.sin(a) * r], L = 0.2; K.paint('#fff8e6').at(0, 0, 0).tube([[0, 0.27, 0], [d[0] * L * 0.6, 0.27 + d[1] * L * 0.66, d[2] * L * 0.6], [d[0] * L, 0.27 + d[1] * L, d[2] * L]], 0.0036, 3); K.paint(i % 3 ? '#fffdf4' : hex(lite(col, 1).map((x) => x * 0.5 + 0.5))).ball(d[0] * L, 0.27 + d[1] * L, d[2] * L, 0.021, 1, 1, 1, 0, 0, 0, 6, 4); }
  void note; return K.build();
}
/** 綿毛は光をすかし、種はほのかに光る */
const seedMat = () => mat({ vs: 'in vec3 position,normal; in vec4 aC; out vec3 vP,vN; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }', fs: 'in vec3 vP,vN; in vec4 vC; void main(){ vec3 n=normalize(vN),V=normalize(uCam-vP); vec3 a=vC.rgb; float nl=dot(n,uSunDir)*.5+.5; vec3 c=a*(uSunCol*(.16+.36*nl*nl)+ambient(n)*.9); c+=(a*.30+vec3(1.,.93,.78)*pow(1.-sat(dot(n,V)),2.)*.16)/max(uExposure,.4); oC=vec4(fog(c,vP),length(uCam-vP)); }' });
const PRE = ['fz_str', 'fz_weave', 'fz_beat', 'fz_birth', 'fz_seed', 'tame3', 'tower'];
export class Birth {
  constructor(g) { this.g = g; this.X = null; this.due = null; /* これから生まれる子。誕生の場面が終わるまで、庭には出さない */ }
  get on() { return !!this.X; }
  get C() { return this.g.world.niwa.cr; }
  // ---------------- 道具 ----------------
  /** 待つ。「とばす」を押すと、すぐ先へ進む */
  wait(t) { const X = this.X; return X.skip ? Promise.resolve() : new Promise((r) => { X.w = { t, r }; }); }
  tw(d, f, e = easeInOut) { const X = this.X; if (X.skip) { f(1); return; } X.tw.push({ t: 0, d, f, e }); }
  shot(k, blend = 0) { const C = this.C; this.g.cam.play(k, { root: v(C.x, C.y, C.z), ry: C.a, len: 1e6, blend }); }
  se(n, o = {}) { if (!this.X.skip) this.g.audio.se(n, { vary: 0, rate: this.g.audio.tune(), ...o }); }
  say(t) { const e = this.X.ui?.cap; if (!e) return; e.classList.remove('in'); if (t) { void e.offsetWidth; e.innerHTML = t; e.classList.add('in'); } }
  /** 台に立つ役。s: -1 左の親 / 1 右の親 / 0 子 */
  actor(m, s) {
    const C = this.C, q = s ? C.w(s * PAD.x, 0, PAD.z) : C.bed(), c = this.g.pals.make(m, q.x, q.z, { ally: 1 }); c.hc = m.hc; c.born = s ? 1 : 0.02; c.s = s; c.vs = 1; c.pin = q; c.ay = s ? PAD.y : 0; c.wy = C.a + (s ? -s * 0.9 : 0); c.yaw = c.wy; c.jT = 9; c.pos.y = C.y + c.ay;
    c.think = (dt) => { c.st = 'chase'; c.tgt = null; c.still(dt); c.yaw = dampAngle(c.yaw, c.wy, 5, dt); }; if (!s) { c.fade = 1; c.phys = () => {}; } this.X.cs.push(c); return c;
  }
  mouth(c) { const z = c.r * 0.55; return v(c.pos.x + Math.sin(c.yaw) * z, c.pos.y + c.mid * 1.25, c.pos.z + Math.cos(c.yaw) * z); }
  /** ひと声: はねて鳴き、音が巣へ飛んでいき、弦がふるえる */
  sing(c, i, vol = 0.9) { const X = this.X, g = this.g; if (X.skip) return; g.pals.hop(c, 2.7); c.voice(vol); const a = this.mouth(c), b = this.C.bed(); for (let k = 0; k < 3; k++) g.fx.after(k * 0.13, () => { if (this.X !== X) return; const t = 0.75; g.fx.emit(P.note, a.x, a.y + 0.05, a.z, (b.x - a.x) / t + rand(-0.4, 0.4), (b.y + 0.5 - a.y) / t + 0.6, (b.z - a.z) / t + rand(-0.4, 0.4), c.hu, 0.27, t, { g: 1.2 }); }); g.fx.after(0.62, () => { if (this.X !== X) return; this.C.ring(i, 1); this.C.ring(4 - i, 0.7); this.se('fz_str', { vol: 0.8 }); }); }
  // ---------------- 通しの流れ ----------------
  /** r: Save.fuse の戻り値 */
  async play(r) {
    const g = this.g, p = g.player, W = g.world.niwa, C = this.C, L = g.eng.look, [a, b] = r.pa, m = r.m; if (this.X) return; this.due = m; g.busy = true; g.setControl(false); g.ui.acts([]); g.ui.show(false); document.querySelector('.toast')?.remove(); p.speed = 0; p.combatT = 0; p.inv = 600; const rd = preload([...new Set([a, b, m].map((q) => split(q.k).kind).filter(isZoo))]); this.C.shade(DEX.indexOf(split(m.k).kind)).catch(() => {}); g.audio.preload(PRE); g.audio.play('cradle', 0.9); await g.ui.white(true, 380);
    const back = W.d > 24 ? { x: p.pos.x, z: p.pos.z, yaw: p.yaw, cy: g.cam.yaw, y: g.world.lay ? p.pos.y + 0.5 : undefined } : null, X = (this.X = { r, t: 0, tw: [], cs: [], sd: [], gl: 0 }); if (back) { g.pals.unoffer?.(); g.foes.clear(); g.foes.camps.clear(); g.combat.clear(); } g.pals.solo = true; g.up.away(); this.hero(0); await rd.catch(() => {}); C.reset(); C.busy = true; const ca = hueOf(a), cb = hueOf(b, ca); C.col(ca, cb);
    const A = this.actor(a, -1), B = this.actor(b, 1), K = this.actor(m, 0); A.hu = ca; B.hu = cb; K.hu = hueOf(m); X.A = A; X.B = B; X.K = K; this.crowd(true); X.ui = g.ui.birthUi(() => this.skip()); g.cutGrass(6); g.sky.need = true; await g.gsleep(0.25);
    const port = () => g.eng.camera.aspect < 1, n = (q) => `<b style="--c:${hex(lite(q.hu, 0.9).map((x) => x * 0.75 + 0.2))}">${q.mon.nm}</b>`;
    // 1. ゆりかごの前に、2 体が立つ
    { const q = port(); this.shot(q ? [{ t: 0, p: [1.5, 2.9, 11.2], l: [0, 1.5, 0.3], f: 46 }, { t: 3, p: [0.5, 2.3, 9.4], l: [0, 1.45, 0.3], f: 46 }] : [{ t: 0, p: [2.4, 2.7, 8.6], l: [0, 1.5, 0.2], f: 44 }, { t: 3, p: [1.0, 2.1, 7.4], l: [0, 1.4, 0.2], f: 44 }]); L.dof = 0; } g.ui.white(false, 520); await this.wait(2.1);
    // 2. ひとりずつ、うたう
    this.hero(1); for (const [c, i] of [[A, 0], [B, 1]]) { const H = Math.max(0.75, c.mid * 2), D = (1.45 + H * 1.25) * (port() ? 1.5 : 1), y = PAD.y + H * 0.52 + (port() ? 0.05 : 0), x = c.s * PAD.x; c.wy = C.a - c.s * 0.55; c.yaw = c.wy; this.shot([{ t: 0, p: [x - c.s * D * 0.5, y + 0.25, PAD.z + D * 0.92], l: [x - c.s * 0.1, y, PAD.z], f: 34 }, { t: 1.8, p: [x - c.s * D * 0.38, y + 0.18, PAD.z + D * 0.84], l: [x - c.s * 0.1, y, PAD.z], f: 34 }]); L.dof = 0.35; L.focus = D; this.say(`${n(c)}の声`); await this.wait(0.35); this.sing(c, i * 3); await this.wait(1.35); }
    // 3. ふたつの声が流れこみ、まゆを編む。親の体は、少しずつ音になる
    A.wy = C.a + 1.75; B.wy = C.a - 1.75; L.dof = 0; { const q = port(); this.shot(q ? [{ t: 0, p: [0.5, 2.7, 11.4], l: [0, 1.5, 0.3], f: 46 }, { t: 4.6, p: [0, 2.35, 10.2], l: [0, 1.5, 0.2], f: 44 }] : [{ t: 0, p: [0.9, 2.0, 6.5], l: [0, 1.5, 0.2], f: 42 }, { t: 4.6, p: [0.2, 1.9, 5.0], l: [0, 1.62, 0], f: 40 }]); }
    this.say(''); await this.wait(0.15); this.sing(A, 0, 0.7); await this.wait(0.18); this.sing(B, 3, 0.7); await this.wait(0.3); C.r.visible = C.c.visible = true; C.K.set(0, 0, 0.3, 0); this.tw(1.25, (k) => { C.H.x = C.H.y = k * 1.02; }, (t) => t); await this.wait(0.75); this.se('fz_weave'); this.say('ふたつの声が、とけあっていく'); this.tw(3.3, (k) => { C.K.x = k; C.K.z = 0.3 + 0.25 * k; }, (t) => t); X.wv = 1; await this.wait(0.7); this.tw(2.2, (k) => { A.fade = B.fade = k; X.gone = k; }, (t) => t ** 1.4); await this.wait(0.8); X.sd = [A, B].map((c) => this.seed(c)); await this.wait(0.7); this.tw(1.1, (k) => { C.H.z = C.H.w = k * 1.1; }); await this.wait(1.1); C.r.visible = false; X.wv = 0;
    // 4. まゆの中で、鼓動がはじまる
    this.say(''); { const D = port() ? 1.42 : 1; this.shot([{ t: 0, p: [0.75 * D, 2.05, 3.0 * D], l: [0, 1.83, -0.25], f: 36 }, { t: 3, p: [0.2 * D, 1.98, 2.35 * D], l: [0, 1.84, -0.25], f: 34 }]); L.dof = 0.3; L.focus = 3 * D; } await this.wait(0.45); for (let i = 0; i < 3; i++) { if (i === 1) this.say('だれかが、まゆの中で動いた'); this.se('fz_beat', { vol: 0.75 + i * 0.12, rate: 1 + i * 0.05 }); this.beat(i); await this.wait([0.86, 0.74, 0.62][i]); }
    // 5. 生まれる
    X.beat = 0; this.se('fz_birth'); g.audio.dip?.(); this.tw(0.4, (k) => { C.K.z = 0.8 + k * 0.9; }); await this.wait(0.4); const top = MK[split(m.k).kind].top; this.say(''); if (!X.skip) { L.flash.set(1, 0.96, 0.82, 0.75); this.burst(K); if (top) { /* 主が生まれるとき: 金の光の柱が立つ */ const q = C.w(0, 0, 0); g.fx.column(0, q, 1.35, 12, 2.4, [1, 0.74, 0.26], 0.3); g.fx.ground(q, 0.6, 7, 1.4, [1, 0.8, 0.4], 1); g.cam.shake(0.35); this.se('tower', { vol: 0.7 }); } } this.tw(0.95, (k) => { C.K.y = k; }, easeOut); this.tw(1.6, (k) => { C.K.z = 1.7 - 1.45 * k; }, easeOut); K.fade = 0; K.born = 1; K.vs = 0.1; K.up = 0.1; this.tw(0.7, (k) => { K.vs = 0.1 + 0.5 * (k + Math.sin(k * Math.PI) * 0.22); K.up = 0.1 + Math.sin(k * Math.PI) * 0.34; K.yaw = K.wy = C.a - (1 - k) * 4.4; }, easeOut);
    { const D = port() ? 1.42 : 1; this.shot([{ t: 0, p: [0, 2.05, 2.5 * D], l: [0, 1.86, -0.25], f: 36 }, { t: 1.2, p: [0, 2.12, 3.0 * D], l: [0, 1.74, -0.2], f: 36 }]); L.dof = 0; } await this.wait(0.75); this.cheer(); if (top) this.say('新しい主が、目をさました'); if (!X.skip) { K.joy = 1.4; K.voice(0.9, { rate: 1.16 }); } await this.wait(0.95); this.say('');
    // 6. 目の前へ、とびおりる
    if (!X.skip) { const D = port() ? 1.25 : 1; this.shot([{ t: 0, p: [1.5 * D, 1.35, KID + 2.9 * D], l: [0, 1.35, 0.6], f: 40 }, { t: 0.9, p: [0.9 * D, 0.95, KID + 2.5 * D], l: [0, 0.62, KID - 0.3], f: 40 }]); const f = C.bed(); f.y += 0.1; X.leap = { t: 0, d: 0.78, a: f, b: C.w(0, 0, KID) }; g.audio.se('jump', { vol: 0.5, rate: 1.25 }); await this.wait(0.82); this.land(K); await this.wait(0.55); [A, B].forEach((c, i) => g.fx.after(0.05 + i * 0.32, () => c.voice(0.16, { rate: 0.94, pos: undefined }))); await this.wait(0.55); } else { await g.ui.white(true, 160); X.leap = null; K.pin = C.w(0, 0, KID); this.settle(K); this.still(); }
    // 7. 顔を見ながら、名前をつける
    X.ui.end(); { const c = K, H = Math.max(0.8, c.mid * 2), dl = (1.45 + H * 1.15) * (port() ? 1.55 : 1), q = port(); K.wy = C.a + 0.08; this.shot([{ t: 0, p: [q ? 0.1 : dl * 0.2, c.mid + 0.32, KID + dl], l: [q ? 0 : dl * 0.23, c.mid * 0.95 - (q ? dl * 0.13 : 0), KID], f: 38 }]); L.dof = 0.4; L.focus = dl; } p.cur.a.visible = false; X.jump = 1; if (X.skip) g.ui.white(false, 300); X.skip = false; await g.gsleep(0.35); const nm = await g.ui.monName(m, { born: r }); if (nm) m.nm = nm; K.name = m.nm; g.save.write();
    // 8. 2 つの還り種を、土地へ見送る
    await this.farewell(r, port());
    // 9. もとの暮らしへ
    const id = p.cur.id, mine = r.id === id, far = !!back; if (far) { await g.ui.white(true, 380); }
    X.cs.splice(X.cs.indexOf(K), 1); if (mine && !far) { delete K.phys; K.pin = null; K.vs = 1; g.pals.solo = false; if (g.pals.cur) g.pals.leave(true); if (!g.pals.list.includes(K)) g.pals.list.push(K); g.pals.adopt(K); } else K.dispose(); this.end(); if (far) { g.foes.clear(); g.foes.camps.clear(); p.place(back.x, back.z, back.yaw, back.y); if (back.y !== undefined) g.up.back(); g.cam.yaw = back.cy; g.cam.snap(); g.sky.need = true; await g.gsleep(0.15); await g.ui.white(false, 420); }
    g.busy = false; p.inv = 1.5; g.ui.c = {}; g.ui.show(true); g.setControl(true); g.save.write(); g.ui.banner(m.nm, `${spName(m.k)}が、${mine ? 'いっしょに歩きだした' : r.id === 'box' ? '庭の仲間になった' : g.ui.cname(r.id) + 'のもとへ'}`); g.audio.se('fanfare', { vol: 0.6 }); g.garden.renew(); if (r.dx) g.fx.after(2.6, () => g.ui.toast(`図鑑に「${spName(m.k)}」がのった`)); else if (r.nw) g.fx.after(2.6, () => g.ui.toast('系譜に、新しい組み合わせが書きこまれた'));
  }
  /** 見送り: 土地を選ぶ → 綿毛が風にのって、空へ */
  async farewell(r, q) {
    const g = this.g, X = this.X, C = this.C, p = g.player, L = g.eng.look, K = X.K; const to = await g.ui.seedTo(r); to.forEach((l, i) => g.save.reseed(r.sd[i], l)); X.jump = 0;
    // 主人公と新しい子が、ならんで空を見上げる
    p.cur.a.visible = true; const Z = 5.1, h = C.w(-0.62, 0, Z); p.place(h.x, h.z, C.a); K.pin = C.w(0.42 + K.r * 0.5, 0, Z + 0.1); C.c.visible = false; K.wy = K.yaw = C.a; this.fadeOut = 1; X.sd.forEach((s, i) => { const l = LANDS.find((o) => o.id === to[i]), d = Math.atan2(l.x - C.x, l.z - C.z), e = clamp(Math.atan2(Math.sin(d - C.a), Math.cos(d - C.a)), -0.5, 0.5); s.go = { t: -i * 0.4, a: C.w(i ? 0.42 : -0.3, 1.2 + i * 0.16, Z + 0.95), dir: C.a + e * (q ? 0.1 : 0.55) + (i ? 0.05 : -0.05) }; s.o.visible = true; });
    this.shot(q ? [{ t: 0, p: [0.0, 1.25, Z - 4.3], l: [0, 1.7, Z + 1], f: 42 }, { t: 4.2, p: [0.0, 1.05, Z - 4.5], l: [0, 2.75, Z + 2], f: 42 }] : [{ t: 0, p: [0.2, 1.2, Z - 3.3], l: [0, 1.5, Z + 1], f: 42 }, { t: 4.2, p: [0.2, 1.0, Z - 3.6], l: [0, 2.3, Z + 2], f: 44 }]); L.dof = 0; X.watch = 1; this.se('fz_seed'); await g.gsleep(1.5); K.joy = 1; K.voice(0.5, { rate: 1.1 }); await g.gsleep(2.5); const n = (i) => r.pa[i].nm; g.ui.toast(`${n(0)}と${n(1)}は、還り種になって旅立った`); await g.gsleep(0.7);
  }
  // ---------------- 小さな動き ----------------
  hero(i) { const p = this.g.player, C = this.C, q = C.w(HERO[i][0], 0, HERO[i][1]); p.place(q.x, q.z, Math.atan2(C.x - q.x, C.z - q.z)); p.cur.a.visible = true; }
  /** 庭の子たちは、ゆりかごを囲んで見守る */
  crowd(on) { const S = [[-3.5, 3.9], [3.4, 3.8], [-4.4, 2.4], [4.3, 2.3], [-3.3, 5.6], [3.4, 5.5], [4.9, 4.3], [-5.2, 3.6]], l = this.g.garden.list; if (!on) { for (const c of l) if (c.gn.m === 'see') c.gn = { m: 'stay', t: rand(0.5, 3), j: rand(1, 4), g: rand(8, 20) }; return; } const M = new Set(this.X.r.pa); let k = 0; for (const c of [...l]) { if (M.has(c.mon) || c.mon === this.X.r.m) { this.g.garden.drop(c); continue; } const s = S[k++]; if (!s) { this.g.garden.drop(c); continue; } const q = this.C.w(s[0], 0, s[1]); c.pos.set(q.x, q.y, q.z); c.gn = { m: 'see', a: Math.atan2(this.C.x - q.x, this.C.z - q.z), j: rand(1, 4), x: q.x, z: q.z }; c.yaw = c.gn.a; } }
  cheer() { for (const c of this.g.garden.list) if (c.gn.m === 'see') this.g.fx.after(rand(0, 0.5), () => { this.g.pals.hop(c, 3.4); c.voice(0.16); this.g.fx.emit(P.note, c.pos.x, c.pos.y + c.h + 0.3, c.pos.z, 0, 0.9, 0, c.cl, 0.26, 1.3); }); }
  beat(i) { const X = this.X, C = this.C, g = this.g; if (X.skip) return; X.bt = 1; X.gl = 0.55 + i * 0.12; C.ring(undefined, 0.25 + i * 0.15); const q = C.bed(); q.y += 0.5; g.fx.emit(P.ring, q.x, q.y, q.z, 0, 0, 0, [1, 0.86, 0.6], 0.5, 0.7, { end: 3.2 }); }
  burst(K) { const g = this.g, X = this.X, q = this.C.bed(); q.y += 0.45; this.C.ring(undefined, 1); for (const c of [X.A.hu, X.B.hu]) { g.fx.burst(P.petal, q, 22, c, { sp: 3.1, up: 3.2, size: 0.14, life: 2.3, drag: 1.3, g: 1.7 }); g.fx.burst(P.note, q, 7, c, { sp: 2.2, up: 2.6, size: 0.3, life: 1.7, drag: 1.2 }); } g.fx.burst(P.star, q, 20, COL.gold, { sp: 3.6, up: 1.6, size: 0.24, life: 1.2, drag: 1.7 }); g.fx.emit(P.ring, q.x, q.y, q.z, 0, 0, 0, K.hu, 0.5, 0.65, { end: 6 }); g.fx.ground(v(this.C.x, this.C.y + 0.13, this.C.z), 0.4, 3.4, 1.4, [1, 0.88, 0.6], 4, 0.9); }
  land(K) { const g = this.g, q = K.pos; this.settle(K); K.sq = 1; g.audio.se('land', { vol: 0.4, rate: 1.3 }); g.fx.ground(v(q.x, q.y, q.z), 0.2, 1.7 + K.r, 0.9, K.hu, 4, 0.8); g.fx.burst(P.petal, v(q.x, q.y + 0.15, q.z), 12, K.hu, { sp: 2, up: 1.7, size: 0.11, life: 1.4, drag: 1.6, g: 2 }); g.fx.ringBurst(P.smoke, q, 7, [0.8, 0.76, 0.66], { R: 0.3, sp: 1.8, size: 0.26, drag: 4, end: 2 }); }
  settle(K) { const X = this.X; K.vs = 1; K.up = 0; K.pin ||= this.C.w(0, 0, KID); K.pin.copy(this.C.w(0, 0, KID)); K.pos.copy(K.pin); K.flr = 1; X.leap = null; }
  /** 親がいた台に残る、還り種 */
  seed(c) { const o = new T.Mesh(seedGeo(c.hu), (this.sm ||= seedMat())); o.position.set(c.pin.x, c.pin.y + PAD.y + 0.75, c.pin.z); o.scale.setScalar(0.01); o.renderOrder = 13; this.g.eng.scene.add(o); this.tw(0.8, (k) => o.scale.setScalar(Math.max(0.01, 1.25 * k)), easeOut); return { o, hu: c.hu, y: o.position.y, s: rand(9) }; }
  /** とばしたあとの、できあがった形 */
  still() { const X = this.X, C = this.C; C.r.visible = false; C.c.visible = true; C.K.set(1, 1, 0.25, 0); X.A.fade = X.B.fade = 1; X.K.fade = 0; if (!X.sd.length) X.sd = [X.A, X.B].map((c) => this.seed(c)); X.beat = 0; this.g.eng.look.dof = 0; }
  skip() { const X = this.X; if (!X || X.skip) return; X.skip = true; for (const t of X.tw.splice(0)) t.f(1); const w = X.w; X.w = null; w?.r(); }
  end() { const X = this.X, g = this.g; this.X = null; this.due = null; g.garden.q = null; X.ui.end(); for (const c of X.cs) c.dispose(); for (const s of X.sd) { s.o.removeFromParent(); s.o.geometry.dispose(); } this.C.reset(); this.fadeOut = 0; this.C.busy = false; g.pals.solo = false; g.player.lookAt = null; g.player.cur.a.visible = true; g.cutGrass(0); g.cam.stop(); g.eng.look.dof = 0; const q = {}; for (const c of g.garden.list) if (c.gn.m === 'see') q[c.mon.u] = 1; g.garden.list.forEach((c) => { if (q[c.mon.u]) c.gn = { m: 'stay', t: rand(0.5, 3), j: rand(1, 4), g: rand(8, 20) }; }); }
  // ---------------- 毎フレーム ----------------
  update(dt) {
    const X = this.X, g = this.g, C = this.C, fx = g.fx; if (!X) return; X.t += dt; for (const t of [...X.tw]) { t.t += dt; const k = clamp(t.t / t.d); t.f(t.e(k)); if (k >= 1) X.tw.splice(X.tw.indexOf(t), 1); } if (X.w && (X.w.t -= dt) <= 0) { const w = X.w; X.w = null; w.r(); }
    // 鼓動: ふくらんで、光る
    if (X.bt !== undefined) { X.bt = Math.max(0, X.bt - dt * 2.1); C.K.w = Math.sin(X.bt * Math.PI) * 2.4 * (X.bt > 0 ? 1 : 0); if (!C.K.y && X.gl) C.K.z = (X.gl + Math.sin(X.bt * Math.PI) * 0.75) * 1.25; if (X.gl) { const b = Math.sin(X.bt * Math.PI); X.sk = damp(X.sk || 0, C.K.y > 0 ? 0 : 0.6 + X.gl * 0.5, C.K.y > 0 ? 14 : 3.4, dt); C.shadow(X.sk * (0.66 + 0.34 * b), Math.sin(X.t * 9) * 0.07 * b, 0.74 + 0.07 * b); } }
    if (this.fadeOut) C.fd.value = Math.min(1, C.fd.value + dt / 1.2);
    for (const c of X.cs) {
      const J = c === X.K && X.leap; if (J) { J.t += dt; const u = clamp(J.t / J.d); c.pin = v(lerp(J.a.x, J.b.x, u), lerp(J.a.y, J.b.y, u) + 4 * 0.62 * u * (1 - u), lerp(J.a.z, J.b.z, u)); c.vs = lerp(0.6, 1, easeOut(u)); c.up = 0; if (u > 0.25 && Math.random() < dt * 40) fx.emit(P.star, c.pin.x, c.pin.y + 0.3, c.pin.z, rand(-0.5, 0.5), rand(-0.2, 0.4), rand(-0.5, 0.5), c.hu, 0.16, 0.7); }
      if (c === X.K && c.u?.uOc) c.u.uOc.value = -G.uNight.value * 1.1; // 夜に生まれた子も、顔がよく見えるように
      if (c.fade < 1 || c === X.K) c.update(dt); else c.m.visible = false; if (c.pin) { c.pos.x = c.pin.x; c.pos.z = c.pin.z; if (c === X.K && (J || !c.flr)) { const b = J ? c.pin : C.bed(); c.pos.set(b.x, b.y + (c.up || 0), b.z); } } const k = c.vs * (c.sz !== 1 && c.B ? c.sz : 1); c.place(); c.m.scale.setScalar(k);
      if (c === X.K && c.flr) { if (X.jump && (c.jT -= dt) <= 0) { c.jT = rand(1.4, 2.8); c.vel.y = 3; c.hh = 0.001; if (c.zo) c.joy = 0.9; } if (c.hh) { c.vel.y -= 20 * dt; c.hh += c.vel.y * dt; if (c.hh <= 0) { c.hh = 0; c.vel.y = 0; c.sq = 0.7; } c.pos.y = C.y + c.hh; c.place(); c.m.scale.setScalar(k); } }
      // 親の体が、音になっていく
      if (c.s && X.gone > 0 && X.gone < 0.97 && Math.random() < dt * 26) { const b = C.bed(), x = c.pos.x + rand(-1, 1) * c.r, y = c.pos.y + rand(0.1, 1) * c.mid * 1.9, z = c.pos.z + rand(-1, 1) * c.r, t = rand(0.9, 1.3); fx.emit(Math.random() < 0.4 ? P.note : P.glow, x, y, z, (b.x - x) / t, (b.y + 0.4 - y) / t + 0.5, (b.z - z) / t, c.hu, rand(0.14, 0.24), t, { g: 0.8 }); }
    }
    if (C.r.visible) C.flow(this.mouth(X.A), this.mouth(X.B)); if (X.wv) { X.rs = (X.rs || 0) - dt; if (X.rs < 0) { X.rs = 0.2; C.ring((X.ri = ((X.ri || 0) + 1) % 5), 0.85); } } if (X.wv && Math.random() < dt * 14) { const b = C.bed(), a = rand(TAU), k = C.K.x; fx.emit(P.star, b.x + Math.sin(a) * 0.5, b.y + k * 1.1, b.z + Math.cos(a) * 0.5, 0, 0.35, 0, Math.random() < 0.5 ? X.A.hu : X.B.hu, 0.14, 0.7); }
    // 還り種: ゆらゆら浮かぶ → 風にのって空へ
    for (const s of X.sd) { const o = s.o, G = s.go; if (G) { G.t += dt; const u = Math.max(0, G.t), w = u * u * 0.26 + u * 0.32, sw = Math.sin(u * 1.9 + s.s) * 0.2 * Math.min(1, u); o.scale.setScalar(1.25 + Math.min(1, u) * 0.5); o.position.set(G.a.x + Math.sin(G.dir) * w * 1.5 + Math.cos(G.dir) * sw, G.a.y + w * 0.92 + Math.sin(u * 3 + s.s) * 0.06, G.a.z + Math.cos(G.dir) * w * 1.5 - Math.sin(G.dir) * sw); o.rotation.set(Math.sin(u * 1.7) * 0.25, o.rotation.y + dt * 1.2, Math.sin(u * 2.1 + s.s) * 0.3); if (Math.random() < dt * 16) fx.emit(P.star, o.position.x + rand(-0.1, 0.1), o.position.y + rand(-0.1, 0.1), o.position.z, 0, -0.15, 0, s.hu, 0.13, 1.1); } else { s.s += dt; o.position.y = s.y + Math.sin(s.s * 1.5) * 0.06; o.rotation.set(0, o.rotation.y + dt * 0.7, Math.sin(s.s * 1.1) * 0.12); } fx.sprite(P.glow, o.position, 0.62 * o.scale.x, s.hu, 0.3); }
    if (X.watch) g.player.lookAt = X.sd[X.t % 5 < 2.5 ? 0 : 1].o.position;
  }
}
