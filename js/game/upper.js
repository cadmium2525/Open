// 第二章: 空の上のできごと。島ごとの空模様、昇る水とはずむ雲、五線の帯の音符、雨といなずま
import * as T from '../../lib/three.min.js';
import { G, mat, BLEND } from '../render/engine.js';
import { P, COL } from './fx.js';
import { MOOD, SKYWP, SKYCH, RISE } from '../data/sky.js';
import { IsleQ, ORDER } from './isle.js';
import { Folk } from './folk.js';
import { clamp, damp, rand, smooth, TAU } from '../core/util.js';
const sleep = (t) => new Promise((r) => setTimeout(r, t)); const v = (x, y, z) => new T.Vector3(x, y, z); const EL6 = ['water', 'wind', 'ice', 'thunder', 'fire', 'light'];
export class Upper {
  constructor(g) { this.g = g; this.base = null; this.k = 0; this.M = null; this.ph = 0; this.wt = 0; this.bT = 4; this.run = 0; this.dim = 0; this.q = new IsleQ(this); this.folk = new Folk(this); this.calm = 0; }
  get is() { return this.g.world.isles; }
  get d() { return this.g.save.d.sky; }
  /** 地上の時刻。島の上で夜や嵐に見えていても、地上の時間はふつうに進んでいる */
  get hour() { return this.base ?? this.g.sky.hour; }
  pass(h) { if (this.base !== null) this.base = h; else this.g.sky.setTime(h); }
  /** いまいる島 (いなければ null) */
  get isle() { return this.g.world.dun ? null : this.g.world.lay?.I || null; }
  /** 空の景色を読みこみ、道の音叉を置き、進みぐあいを反映する */
  async open(tick) { if (this.is) return; const W = this.g.world; await W.openSky(tick); for (const w of SKYWP) { const o = this.is.list.find((q) => q.I.id === w.isle); w.y = o.F.top(w.x, w.z); W.props._wp(w); }
    // 宝箱: 雲の上のものは、乗れる雲の高さに置く
    const E = this.is.land.S.i2.ends; this.rise = { x: RISE.x, z: RISE.z, y0: RISE.y0 }; this.chs = SKYCH.map((c) => { const o = this.is.list.find((q) => q.I.id === c.isle), e = c.id === 'i2b' ? E[0] : c.id === 'i2c' ? E[1] : null, x = o.I.x + (e ? e[0] : c.u), z = o.I.z + (e ? e[1] : c.v), b = W.props._chest([x, z, c.q, e ? o.I.y + e[2] : o.F.top(x, z)], c.id); if (this.g.save.d.chests[c.id]) W.props.openChest(b, true); return b; }); this.sync(true); }
  /** 迷宮や芽吹きの場面へ移る前に、空をふつうに戻す。back() で島の空へ */
  away() { this.folk.clear(); if (this.base === null) return; const S = this.g.sky; S.weather = S.storm = 0; S.setTime(this.base); S.need = true; this.base = null; this.k = this.dim = 0; this.M = null; G.uWind.value.z = this.wz; if (this.rm) this.rm.visible = false; }
  back() { if (this.is) { this.g.world.layerAt(this.g.player.pos); this.mood(0, true); } }
  sync(now) { const D = this.g.save.d, L = this.is.land, A = this.d.a; let n = 0; for (const k in L.S) { const on = A[k] ? 1 : 0; L.S[k].go = on; if (now) L.S[k].awk.value = on; if (on) n++; } this.is.staff.open = this.is.staff.cap(n); for (const w of SKYWP) if (D.wps[w.id]) this.g.world.props.wps[w.id].on = 1; if (this.chs) { this.q.sync(); if (now) L.S.i1.fa.forEach((f, i) => (f.value = L.S.i1.go || L.S.i1.fg[i] ? 1 : 0)); } }
  /** いちばん近い、鳴らした道の音叉 (空の島では、高さもふくめて) */
  get wps() { return this.d.on ? SKYWP : []; }
  wpOf(id) { return SKYWP.find((w) => w.isle === id); }
  /** その島の宝箱 [開けた数, ぜんぶの数] */
  chests(id) { const L = SKYCH.filter((c) => !id || c.isle === id), D = this.g.save.d.chests; return [L.filter((c) => D[c.id]).length, L.length]; }
  /** 島の仕掛けのほかに、調べられるもの */
  acts(l) {
    this.q.acts(l); this.folk.acts(l); const g = this.g, I = this.isle; if (!I || g.event) return; const S = this.is.staff, i = ORDER.indexOf(I.id) + 1, q = S.gate(i), p = g.player.pos; if (!q || Math.hypot(q.x - p.x, q.z - p.z) > 2.9 || Math.abs(q.y - p.y) > 2.5) return; const N = this.is.list[i]?.I;
    l.push(q.lit ? { id: 'gt', t: `${N.name}へ昇る`, ic: 'note', fn: () => this.board(i) } : { id: 'gl', t: '五線は、まだ眠っている', ic: 'lock', fn: () => g.ui.toast('この島の歌がもどると、ここから五線が光る') });
  }
  /** 乗り場から、五線に乗る */
  board(i) { const g = this.g, p = g.player; if (p.mode !== 'ground' || !this.is.staff.board(p, i)) return; p.cur.a.an.stop(0.1); g.audio.tone(EL6[i - 1], { vol: 0.9 }); g.audio.se('g_start', { vol: 0.4 }); if (!this.d.hr) { this.d.hr = 1; g.ui.toast('左右で音符に触れる。横へ倒して跳ぶと、離れる'); } }
  /** 帯の上でえらべること: 先の島で降りる */
  rideActs() { const S = this.is.staff, R = S.on, o = S.ahead(); if (!o) return []; return [R.want === o.i ? { id: 'rn' + o.i, t: `${o.I.name}で降ります`, ic: 'note', fn: () => { R.want = 0; } } : { id: 'ry' + o.i, t: `${o.I.name}で降りる`, ic: 'note', fn: () => { R.want = o.i; this.g.audio.se('ui_ok'); } }]; }
  /** 目を覚ましたすぐあとは、野生のモンスターも聞き入っている */
  nest() { return !this.g.event && !this.g.talking && !(this.calm > 0) && !this.g.busy; }
  /** 名前を出す場所 */
  spot() { const I = this.isle; return I && { id: I.id, name: I.name, sub: this.d.a[I.id] ? '歌のもどった島' : '眠れる空の島' }; }
  /** 依頼の印と言葉 (main / hud から) */
  goal(id) { return this.is ? this.q.goal(id) : ['', null]; }
  woke() { this.g.save.write(); }
  /** 第二章のはじまり: 歌の木が空へ呼びかけ、五線の帯と、昇る水があらわれる */
  async dawn() {
    const g = this.g, D = g.save.d, W = g.world, ui = g.ui; if (g.busy) return; g.setControl(false); g.busy = true; g.pals.unoffer(); ui.show(false); g.lookTalk(true); await ui.talk([['mio', '歌の木が……空に向かって、呼びかけています。'], ['sora', '返事がある。……でも、ひとつだけだ。ずっと同じ高さの、ひとつだけの音。'], ['akane', '空の上に、だれかいるってこと！？']]); g.lookTalk(false);
    await ui.white(true, 700); ui.wait?.('空の扉をひらいています…'); await sleep(60); await this.open(); D.sky.on = 1; this.sync(true); const L = this.is.land, S = this.is.staff, top = S.open; S.open = -1; L.rise.go = 0; L.rise.awk.value = 0; g.save.write(); ui.wait?.(null); const hour = g.sky.hour; g.sky.setTime(16.4); g.sky.need = true; const y = W.ground(0, 96, 200), c = v(0, y, 96); g.focus.copy(c); g.focusLock = true; g.audio.play(null, 0.5); g.audio.se('heal', { vol: 0.8 });
    g.cam.play([{ t: 0, p: [36, y + 6, 190], l: [0, y + 15, 96], f: 48 }, { t: 5.5, p: [24, y + 9, 200], l: [0, y + 30, 96], f: 56 }], { abs: true, len: 1e6, blend: 0 }); await ui.white(false, 900); g.audio.play('dawn', 0.4); for (let i = 0; i < 9; i++) g.fx.after(0.3 + i * 0.42, () => { const e = EL6[[3, 0, 1, 2, 3, 1, 0, 4, 5][i]]; g.audio.tone(e, { vol: 0.5, oct: i ? 0 : -12 }); g.fx.ringBurst(P.note, v(0, y + 6 + i * 2, 96), 16, COL[e], { R: 3, sp: 3, up: 9, size: 0.8, life: 3, drag: 0.5 }); }); await sleep(1500); const beam = g.fx.column(0, c, 6, 150, 4.5, COL.gold, 0.9); g.audio.se('tower'); g.cam.shake(0.5); g.eng.look.flash.set(1, 1, 1, 0.6); await sleep(3000);
    // 空: 五線が、いちばん下の島までのびる
    const I = this.is.list[0].I; g.cam.play([{ t: 0, p: [58, y + 10, 372], l: [-64, 84, 250], f: 62 }, { t: 3.4, p: [70, y + 24, 384], l: [-66, 118, 244], f: 62 }, { t: 9, p: [96, y + 52, 404], l: [-30, 168, 210], f: 64 }], { abs: true, len: 1e6, blend: 0 }); await sleep(500); L.rise.go = 1; g.audio.se('splash', { vol: 0.9, rate: 0.6 }); g.audio.se('g_start', { vol: 0.8 }); const a0 = performance.now(); await new Promise((r) => { const f = () => { const k = clamp((performance.now() - a0) / 3600); S.open = -1 + (top + 1) * k * k * (3 - 2 * k); k < 1 ? requestAnimationFrame(f) : r(); }; f(); }); await sleep(300);
    // 空の上: いちばん下の島の緑ごしに、五線の音符のようにならぶ島々
    await ui.white(true, 420); const ox = I.x / Math.hypot(I.x, I.z - 70), oz = (I.z - 70) / Math.hypot(I.x, I.z - 70), at = (r, y, s = 0) => [I.x + ox * r - oz * s, I.y + y, I.z + oz * r + ox * s]; g.focus.set(I.x, I.y, I.z); g.cam.play([{ t: 0, p: at(66, 15, 10), l: at(-30, 12, 4), f: 60 }, { t: 7.5, p: at(92, 50, -6), l: at(-150, 66, 0), f: 62 }, { t: 12, p: at(98, 56, -10), l: at(-150, 72, 0), f: 62 }], { abs: true, len: 1e6, blend: 0 }); await ui.white(false, 520); g.audio.se('g_star', { vol: 0.5 }); await sleep(3400);
    await ui.chapter('第二章', '空の五線譜'); await ui.white(true, 500); if (beam.h === 150) beam.t = beam.l; g.cam.stop(); g.focusLock = false; g.sky.setTime(hour); g.sky.need = true; g.cam.snap(); await ui.white(false, 500); g.busy = false; ui.show(true); g.setControl(true); this.q.goalUp(); g.audio.play(null, 1);
  }
  // ---------------- 毎フレーム (歩きまわっているあいだ) ----------------
  tick(dt) { if (!this.is) return; this.mood(dt); this.notes(dt); this.q.tick(dt); this.folk.tick(dt); if (this.g.control && !this.g.busy) this.calm = Math.max(0, this.calm - dt); if (this.k > 0.02 && this.M?.rain) this.storm(dt); else if (this.rm) this.rm.visible = false; }
  /** いまいる空の曲。まだ王の歌に染まっている上の 2 島は、ひとつの声だけ。島から島へ渡っているあいだは、前の島の曲のまま */
  song(nt) { const id = (this.sg = this.isle?.id || this.sg || 'i1'), on = this.d.a[id]; return id === 'i3' ? 'star' : (id === 'i5' || id === 'i6') && !on ? 'hush' : nt ? 'star' : 'sky'; }
  /** 島に近づくほど、その島の空の色になる。snap: すぐに切りかえる (移動のあと) */
  mood(dt, snap) {
    if (!this.is) return; const g = this.g, S = g.sky, p = g.player.pos; let b = null, k = 0; for (const o of this.is.list) { const M = (this.d.a[o.I.id] && MOOD[o.I.id + '_']) || MOOD[o.I.id]; if (!M) continue; const q = smooth(o.I.R + 82, o.I.R + 8, Math.hypot(p.x - o.I.x, p.z - o.I.z)) * smooth(78, 30, Math.abs(p.y - o.I.y - 6)); if (q > k) { k = q; b = M; } }
    if (b && b !== this.M) { if (this.k > 0.05 && this.M) k = 0; else this.M = b; } this.k = snap ? k : damp(this.k, k, 1.9, dt); if (!k && this.k < 0.004) { this.k = 0; if (this.base !== null) { S.weather = S.storm = 0; S.setTime(this.base); this.base = null; this.dim = 0; G.uWind.value.z = this.wz; } return; }
    if (this.base === null) { this.base = S.hour; this.wz = G.uWind.value.z; } const M = this.M; let h = this.base; if (M.h !== undefined) { let d = (((M.h - h) % 24) + 24) % 24; if (d > 20) d -= 24; h += d * this.k; } h = ((h % 24) + 24) % 24; const w = (M.w || 0) * this.k; this.dim = (M.dim || 0) * this.k; G.uWind.value.z = this.wz * (1 + (M.wind || 0) * this.k);
    if (snap || (++this.ph % 2 === 0 && (Math.abs(h - S.hour) > 0.012 || Math.abs(w - S.weather) > 0.004))) { S.weather = w; S.storm = (M.storm || 0) * this.k; S.setTime(h); this.fg = G.uFog.value.x; } if (M.fog && this.fg) G.uFog.value.x = this.fg + M.fog * this.k; if (snap) S.need = true;
  }
  /** 帯の音符: 触れた順に鳴る。1 区間をぜんぶ鳴らすと、はじめてのときは朝露がもらえる */
  notes() {
    const g = this.g, S = this.is.staff, R = S.on; if (!R) { this.run = 0; this.rk = -1; return; } const n = S.pick(R); if (!n) return; if (n.k !== this.rk) { this.rk = n.k; this.run = 0; } this.run++; const el = EL6[n.d], c = COL[el]; g.audio.tone(el, { vol: 0.9, oct: n.d === 3 && n.i === 0 ? -12 : 0 }); g.fx.burst(P.star, n.p, 9, c, { sp: 4, size: 0.26, drag: 3 }); g.fx.burst(P.note, n.p, 3, c, { sp: 2, up: 1.5, size: 0.26, life: 1, drag: 1.6 }); g.player.sta = 100;
    const N = S.notes.filter((q) => q.k === n.k).length; if (this.run === N) { this.run = 0; const first = !(this.d.nt ||= {})[n.k]; g.audio.se('g_star', { vol: 0.7 }); g.fx.ringBurst(P.star, g.player.pos, 20, COL.gold, { R: 0.6, sp: 5, up: 1, size: 0.3, drag: 2.4 }); if (first) { this.d.nt[n.k] = 1; g.give({ dew: 8, coin: 400 }); } g.ui.toastBuff('ひとふし、歌いきった！', 'light'); }
  }
  // ---------------- 嵐 ----------------
  _rain() {
    const n = 700, A = new Float32Array(n * 4).map(() => Math.random()), q = new T.InstancedBufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('iR', new T.InstancedBufferAttribute(A, 4)); q.instanceCount = n; q.boundingSphere = new T.Sphere(v(0, 0, 0), 1e9);
    this.ru = { uK: { value: 0 } }; const m = (this.rm = new T.Mesh(q, mat({ ...BLEND, u: this.ru, side: T.DoubleSide, vs: `in vec3 position; in vec4 iR; uniform float uK; out vec2 vQ; out float vA; void main(){ vec3 B=vec3(34.,20.,34.),dir=normalize(vec3(uWind.x*.42,-1.,uWind.y*.42)); float sp=22.+iR.w*8.; vec3 p=iR.xyz*B+dir*uTime*sp; p=mod(p-uCam+B*.5,B)-B*.5+uCam; float d=length(p-uCam); vec3 V=(uCam-p)/max(d,.01),X=normalize(cross(dir,V)); float w=.0030+d*.00080,L=.42+.36*iR.w+d*.022; vec3 q=p+X*position.x*w-dir*position.y*L; vQ=position.xy; vA=uK*step(iR.w,uK*1.1)*smoothstep(3.6,7.5,d)*smoothstep(17.,11.,d); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`, fs: `in vec2 vQ; in float vA; void main(){ float a=vA*(1.-abs(vQ.x))*sin(vQ.y*3.14)*.62; vec3 c=(uAmbUp*1.9+uSunCol*.3+vec3(.10,.12,.18)); oC=vec4(c,a); }` }))); m.frustumCulled = false; m.renderOrder = 955; (this.g.world.out || this.g.eng.scene).add(m);
  }
  storm(dt) {
    if (!this.rm) this._rain(); const g = this.g, k = this.k; this.rm.visible = k > 0.05; this.ru.uK.value = clamp(k * 1.15 - 0.15); if (k < 0.6 || (this.bT -= dt) > 0) return; this.bT = rand(4.5, 10); const I = this.is.list[4].I, p = g.player.pos, a = rand(TAU), r = rand(26, 78), x = I.x + Math.sin(a) * r, z = I.z + Math.cos(a) * r, on = this.is.at(x, z), y1 = on ? on.F.top(x, z) : I.y - 90, d = Math.hypot(x - p.x, z - p.z); if (d < 9) return;
    const top = v(x + rand(-14, 14), I.y + 120, z + rand(-14, 14)), end = v(x, y1, z), c = [0.75, 0.7, 1]; for (const [dl, w] of [[0, 1.1], [0.07, 0.6], [0.16, 1.3]]) g.fx.after(dl, () => { g.fx.bolt(top, end, c, w, 0.2, 0.09); for (let i = 0; i < 2; i++) { const q = top.clone().lerp(end, rand(0.25, 0.7)); g.fx.bolt(q, q.clone().add(v(rand(-26, 26), rand(-30, -10), rand(-26, 26))), c, w * 0.4, 0.16, 0.14); } }); const near = clamp(1.2 - d / 90); g.eng.look.flash.set(0.8, 0.82, 1, 0.10 + near * 0.26); if (on) { g.fx.burst(P.spark, end, 16, c, { sp: 9, up: 5, size: 0.14, g: 12 }); g.fx.ground(end, 0.4, 4, 0.5, c); } g.fx.after(0.12 + d / 160, () => { g.audio.se('el_thunder', { vol: 0.3 + near * 0.5, rate: 0.5 + near * 0.18 }); if (near > 0.5) g.cam.shake(near * 0.3); });
  }
  // ---------------- 動き (player から) ----------------
  /** 昇る水の中: 羽衣がひらいて、上へ運ばれる。中心へ引きよせ、出口では島のほうへ押し出す */
  lift(p, dt, l, mag) {
    if (p.mode !== 'glide') { const w = p.mode === 'swim' || p.mode === 'ground'; p.mode = 'glide'; p.dash = null; p.vel.y = Math.max(p.vel.y, w ? 3 : 0); if (p.cur.a.an.busy) p.cur.a.an.stop(0.15); if (this.lc !== l || !(this.lt > 0)) { this.g.audio.se('splash', { vol: 0.5, rate: 1.25 }); this.g.audio.se('glide', { vol: 0.6 }); this.g.fx.ringBurst(P.drop, p.pos, 14, COL.ice, { R: 0.5, sp: 2.5, up: 5, size: 0.09, g: 6 }); } this.lc = l; }
    this.lt = 0.6; const up = l.y1 - p.pos.y, E = l.big ? 9 : 1.6, out = up < E; p.vel.y = damp(p.vel.y, out ? l.v * (0.35 + 0.65 * clamp(up / E)) + 1.5 : l.v, l.big ? 1.8 : 4, dt); p.sta = Math.min(100, p.sta + dt * 30); if (out) { p.gl.x = damp(p.gl.x, l.px, 4, dt); p.gl.z = damp(p.gl.z, l.pz, 4, dt); p.yaw += Math.atan2(Math.sin(Math.atan2(l.px, l.pz) - p.yaw), Math.cos(Math.atan2(l.px, l.pz) - p.yaw)) * Math.min(1, dt * 3); } else { p.pos.x = damp(p.pos.x, l.x, 1.5 * (1 - mag * 0.6), dt); p.pos.z = damp(p.pos.z, l.z, 1.5 * (1 - mag * 0.6), dt); }
    if (Math.random() < dt * (l.big ? 40 : 18)) { const a = rand(TAU), r = l.r * rand(0.3, 0.9); this.g.fx.emit(P.drop, p.pos.x + Math.cos(a) * r, p.pos.y + rand(-2, 2), p.pos.z + Math.sin(a) * r, 0, l.v * rand(0.9, 1.5), 0, COL.ice, rand(0.05, 0.12), 0.7); }
  }
  /** はずむ雲: 高く跳ねかえる。雲ごとに音の高さがちがう */
  boing(p, b) { const g = this.g; p.vel.y = b.v * (p.mode === 'plunge' ? 1.18 : 1); if (p.mode === 'plunge') p.cur.a.an.stop(0.1); p.mode = 'air'; p.air = 0.3; p.fallY = p.pos.y; p.sta = Math.min(100, p.sta + 40); p.pos.y = b.y + 0.05; g.audio.tone(EL6[b.i % 6], { vol: 0.8 }); g.audio.se('jump', { rate: 1.5 }); g.audio.se('slime1', { vol: 0.5, rate: 0.7 }); g.fx.ringBurst(P.smoke, v(p.pos.x, b.y, p.pos.z), 12, [0.95, 0.98, 1], { R: 0.6, sp: 3.4, up: 1, size: 0.5, drag: 3, end: 2.2 }); g.fx.burst(P.note, p.pos, 4, COL[EL6[b.i % 6]], { sp: 2, up: 3, size: 0.26, life: 1.1, drag: 1.5 }); }
}
