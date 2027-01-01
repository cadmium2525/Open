// 物語を動かす: 鐘の塔に残った音・しじまの庭・島の住人との出会い・歩きながらの会話・地の島の住人・依頼の記録から見なおす場面
import * as T from '../../lib/three.min.js';
import { TALK, ECHO, NOX, BOSS, DAWN, LAND, NIGHT, KING, LOCALS, ROAD, HELLO } from '../data/tale.js';
import { TOWERS, ARENA, WAYPOINTS, TREE_OF_ECHO, NIWA } from '../data/world.js';
import { QUESTS } from './data.js';
import { Tool } from './tools.js';
import { singer } from './king.js';
import { P, COL } from './fx.js';
import { Stand } from '../zoo/stand.js';
import { zooBody } from '../zoo/body.js';
import { ZSIZE } from '../zoo/size.js';
import { rand, smooth } from '../core/util.js';
import { G } from '../render/engine.js';
const v = (x, y, z) => new T.Vector3(x, y, z), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), EL = ['fire', 'water', 'wind'], GOLD = [1, 0.82, 0.5];
const WN = Object.fromEntries([...WAYPOINTS, ...TOWERS, ARENA].map((w) => [w.id, w])), TOP = { tower: 24, tree: 18 };
const hyp = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** 台詞の表情 (台本の 3 つめ): j 大きく笑う / f ほほえむ / a 怒る / s かなしむ / p おどろく / なし まじめ。聞いている人も、すこしだけつられる */
const MD = { j: 'joy', f: 'fun', a: 'angry', s: 'sorrow', p: 'surprised' }, MK = { joy: 0.9, fun: 0.4, angry: 0.75, sorrow: 0.8, surprised: 0.7 }, ML = { joy: ['fun', 0.34], fun: ['fun', 0.26], sorrow: ['sorrow', 0.4], surprised: ['surprised', 0.25] };
export function faceOf(m, me, talk) { const k = MD[(m || '').toLowerCase()], o = {}; /* 大文字: かならず寄りの絵で */ if (!me) { const l = ML[k]; if (l) o[l[0]] = l[1]; return o; } if (k) o[k] = MK[k]; if (talk) o.a = (0.25 + 0.45 * Math.abs(Math.sin(G.uTime.value * 11))) * (k === 'joy' || k === 'surprised' ? 0.5 : 1); return o; }
const M1 = new T.Matrix4(), M2 = new T.Matrix4();
/** 指揮棒だけを、手のところで回す (a = 0: 上向き) */
function baton(s, a) { const H = s.zo.H, i = H?.ix.x7; if (i === undefined || !a) return; const o = H.bones[i].v; M1.makeTranslation(o.x, o.y, o.z).multiply(M2.makeRotationX(a)).multiply(M2.makeTranslation(-o.x, -o.y, -o.z)); s.B[i].multiply(M1); }
/** 「星奏」の節 [ハ (高いほう) から数えた半音, 拍]。おわりの 1 音は、ない */
const HO = [[-5, 1], [0, 1], [2, 1], [4, 1], [7, 2], [2, 2], [5, 1], [4, 1], [2, 1], [0, 1], [2, 4]];
/** 楽譜の裏に書く、つづき。[半音, 拍, だれ] と、下の段 */
const NU = [[4, 1, 'water'], [7, 1, 'water'], [9, 2, 'water'], [7, 1, 'fire'], [4, 1, 'fire'], [2, 2, 'fire'], [0, 1, 'wind'], [2, 1, 'wind'], [4, 1, 'wind'], [7, 1, 'wind'], [4, 4, 'all']], NL = [[-24, 0], [-15, 4], [-19, 8], [-24, 12]], BS = { water: 0, wind: 2, fire: 9, light: 12 };
export class Tale {
  constructor(g) { this.g = g; this.rq = []; this.rt = 0; this.ct = 0; this.qt = 0; this.s = null; this.L = null; }
  get D() { return (this.g.save.d.tl ||= {}); }
  seen(k) { return !!this.D[k]; }
  mark(k) { this.D[k] = 1; this.g.save.write(); }
  // ---------------- 会話の舞台 ----------------
  /** 3 人と、ほかの人の会話。cast: { 話す人: { pos, H 背の高さ, yaw, s } }。語り ('_') は cast._ があれば、そこを写す */
  async talk(L, cast = {}) {
    const g = this.g; L = this.mp(L); g.lookTalk(true); const f0 = g.onSpeak; let n = 0; g.onSpeak = (id) => { const c = cast[id]; if (c) { this.shot(c, n++); return true; } if (id === '_') { g.spk = null; return true; } return f0(id); };
    if (L[0][0] === '_' && !cast._) f0('_'); await g.ui.talk(L); g.lookTalk(false);
  }
  /** 音だけの行を、鳴らす関数にかえる */
  mp(L) { return L.map((l) => (l[0] === '♪' ? (off) => this.song(l[1], off) : l)); }
  /** 音だけの行。stop: ソラが笛で、とちゅうまで / wrong: 歌の木が歌い、席からずれた返事が来る / full: 低い声で、曲がとじる / new: 3 人で、つづきを書く */
  async song(k, off = () => false) {
    const sleep = async (ms) => { /* 「スキップ」で、とちゅうでもやめる */ for (const t = performance.now(); ;) { if (off()) throw 0; const r = ms - (performance.now() - t); if (r <= 0) return; await new Promise((q) => setTimeout(q, Math.min(r, 80))); } }; const g = this.g, A = g.audio, was = this.mute, N = k === 'new' ? NU : HO, fast = k === 'full' && !!this.L, S = g.ui.score(N, k === 'new' ? NL : []), T = k === 'stop' ? 430 : 400, tone = (e, s, vol = 0.8) => A.tone(e, { vol, oct: s - BS[e] }); this.mute = 1; g.ui.mood = ''; if (!this.L) A.play(null, 0.6); let t = 0; const P = k === 'stop' ? this.flute() : null; if (k === 'new') g.onSpeak?.('_');
    try { await sleep(P ? 700 : 450);
    for (let i = 0; i < N.length; i++) { const [s, d, e] = N[i]; S.hit(i); const l = NL.findIndex((q) => q[1] === t); if (k === 'new' && l >= 0) { S.low(l); if (NL[l][1] < 12) A.tone('water', { vol: 0.55, oct: NL[l][0] + 12 }); else A.voice(0, 0.9); } if (e === 'all') { tone('water', 4); tone('fire', 7); tone('wind', 12); } else if (!fast) tone(e || (k === 'stop' ? 'wind' : 'light'), s); t += d; await sleep(fast ? 70 : d * T); }
    if (k === 'stop') { S.seat(); await sleep(1300); P?.stop(); await sleep(800); } else if (k === 'wrong') { S.seat(); await sleep(900); S.wrong(); for (let i = 0; i < 3; i++) { tone('light', 12, 0.5); await sleep(260); } await sleep(1500); } else if (k === 'full') { S.seat(); this.L?.end?.(); await sleep(900); A.voice(fast ? 2 : 0); S.fill(); await sleep(2700); A.once('hoshi2', { vol: 1.1, st: fast ? 0 : -2 }); await sleep(3600); } else await sleep(2200); } catch (e) { if (e) throw e; P?.cut(); }
    S.off(); this.mute = was; if (!off()) await sleep(200);
  }
  /** 会話の舞台にいるソラが、横笛をかまえて吹く。いなければ、なにもしない */
  flute() {
    const g = this.g, s = g.stage?.find((q) => q.m.id === 'sora'); if (!s) return null; const t = new Tool(g, 'flute', [0.5, 1, 0.8], 0), ch = s.m.c, h = v(), b = v(), an = s.m.a.an, port = g.cam.c.aspect < 1; for (const o of g.stage) o.m.a.visible = o === s; g.spk = null; an.play('flute', { fade: 0.25 }); an.evI = 99; /* 技の効き目 (鳥) は出さない */ let T0 = 0, done = 0;
    g.cam.play([{ t: 0, p: [port ? -0.5 : -0.7, 1.5, port ? 2.5 : 2.2], l: [0, port ? 1.02 : 1.2, 0], f: 34 }, { t: 9, p: [port ? 0.5 : 0.7, 1.46, port ? 2.2 : 1.9], l: [0, port ? 1.06 : 1.24, 0], f: 34, lin: true }], { root: v(s.x, s.y, s.z), ry: s.ry, len: 1e6, blend: 0 }); g.eng.look.focus = 2.4;
    this.fl = (dt) => { T0 += dt; if (!done) { an.rate = an.ct > 0.4 ? 0 : 1; if (an.ct > 0.4) an.ct = 0.46 + 0.05 * Math.sin(T0 * 1.9); } t.to = done ? 1.2 : 0; t.up(dt, done ? 9 : 14); ch.wp('head', h); ch.wp('rightHand', b); const f = ch.root.rotation.y, k = ch.scale; h.set(h.x + Math.sin(f) * 0.108 * k, h.y - 0.046 * k, h.z + Math.cos(f) * 0.108 * k); t.m.position.copy(h); t.aim(b.sub(h).setY(b.y + 0.02).normalize()); t.m.scale.setScalar(1.18 * k); if (!done && Math.random() < dt * 5) g.fx.emit(P.note, h.x + rand(-0.2, 0.2), h.y + 0.15, h.z + rand(-0.2, 0.2), rand(-0.3, 0.3), 0.7, rand(-0.3, 0.3), COL.wind, 0.16, 1.6); if (done && (done += dt) > 1.6) { t.drop(); this.fl = null; } };
    return { stop: () => { done = 1e-3; an.rate = 1; an.ct = 0.7; }, cut: () => { an.rate = 1; if (this.fl) { t.drop(); this.fl = null; } } };
  }
  /** カメラ (x, y, z) から、高さ H の相手 p まで、地面と柱にさえぎられずに見えるか */
  open(x, y, z, p, H) { const W = this.g.world, K = W.fol.col, r = Math.hypot(p.x - x, p.z - z), ty = p.y + H * 0.7; if (y < W.ground(x, z, y + 3) + 0.25) return false; for (let d = 0; d < r - H * 0.3 - 0.2; d += 0.22) { const k = d / r, a = x + (p.x - x) * k, b = y + (ty - y) * k, c = z + (p.z - z) * k; for (const q of K.get(Math.floor(a / 8) * 4096 + Math.floor(c / 8)) || []) if (b < q[3] && b > q[4] && Math.hypot(a - q[0], c - q[1]) < q[2] + 0.3) return false; } return true; }
  shot(c, n) {
    const g = this.g, port = g.cam.c.aspect < 1, H = c.H, D = H * (port ? 2.5 : 2.2) * (c.k || 1) + 0.9, up = H > 3 ? -0.3 : 0.12, ay = H * 0.8 + up * H * 0.4; let sd = (n % 2 ? -0.32 : 0.3) * D, ry = c.yaw; /* 柱や壁が手前に入らない向きをさがす */ const pk = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5].flatMap((o) => [[o, sd], [o, -sd]]).find(([o, q]) => { const s = Math.sin(c.yaw + o), k = Math.cos(c.yaw + o); return this.open(c.pos.x + q * k + D * s, c.pos.y + ay, c.pos.z - q * s + D * k, c.pos, H); }); if (pk) { ry += pk[0]; sd = pk[1]; } g.spk = null; for (const o of g.stage || []) o.m.a.visible = false;
    g.cam.play([{ t: 0, p: [sd, H * 0.8 + up * H * 0.4, D], l: [0, H * (port ? 0.42 : 0.52), 0], f: 34 }, { t: 9, p: [sd * 0.7, H * 0.82 + up * H * 0.4, D * 0.95], l: [0, H * (port ? 0.42 : 0.52), 0], f: 34, lin: true }], { root: c.pos, ry, len: 1e6, blend: 0 }); g.eng.look.focus = D; c.say?.();
  }
  /** 場面ひとつ: 操作を止めて話し、記録して、操作を返す */
  async play(k, f) { const g = this.g; if (g.busy || g.talking) return; g.setControl(false); g.busy = true; g.pals.unoffer(); g.ui.show(false); this.hide(); await f(); this.mark(k); g.busy = false; g.ui.show(true); g.setControl(true); g.ui.quest(); g.questTarget(); }
  /** 依頼のはじまりの会話。空の島の住人が話すときは、その人を写す */
  async quest(q) { const D = this.g.save.d, F = this.g.up?.folk; this.hide(); if (q.type === 'tower' && D.towers[q.tower]) return; /* もう起こした塔へは、向かわない */ if (F?.s && TALK[q.id].some((l) => l[0] === F.who)) F.come(); await this.talk(q.type === 'wp' && D.wps[q.wp] ? TALK[q.id].slice(0, -1) : TALK[q.id], this.folkCast()); }
  folkCast() { const g = this.g, F = g.up?.folk, s = F?.s; if (!s) return {}; const c = { pos: s.pos, H: s.H, yaw: s.yaw, say: () => { const w = F.won(F.id); g.audio.tone(w ? F.el : 'light', { vol: 0.4, oct: w ? 0 : -12 }); if (w) s.joy = 1; } }; return { [F.who]: c, _: c }; }
  // ---------------- 鐘の塔に残った音 ----------------
  echoAt(p) { const D = this.g.save.d; return TOWERS.find((t) => D.towers[t.id] && !this.seen('e_' + t.id) && Math.hypot(t.x - p.x, t.z - p.z) < 17); }
  async echo(t) {
    const g = this.g, E = ECHO[t.id], k = 'e_' + t.id; if (!E || this.seen(k)) return; const first = !TOWERS.some((q) => q !== t && this.seen('e_' + q.id)), other = t.id === 'tw' ? this.seen('e_te') : first;
    g.ui.hud.hidden = false; g.ui.show(false); await this.talk(E.a); await g.ui.white(true, 620); const end = await this.memory(t, E); await g.ui.white(false, 900); await g.ui.talk(this.mp(E.m)); await g.ui.white(true, 700); end(); await g.ui.white(false, 700); await this.talk(other && E.x ? E.x : E.b); this.mark(k);
  }
  /** 残っていた音の景色: しじまの庭の、あの夜。戻り値は片づける関数 */
  async memory(t, E) {
    const g = this.g, W = g.world, hour = g.up.hour, nt = g.noTime, fest = t.id === 'te', snow = t.id === 'tn', o = W.props.towers[t.id], L = g.eng.look, lk = L.vig, ho = W.hush, FD = W.fest; await Promise.race([zooBody('nocturne').p, sleep(4500)]); g.noTime = 1; g.up.pass(E.h); g.sky.need = true; g.audio.play(null, 0.6); L.dof = 0; L.vig = 0.55; if (snow) L.dh = 0.45; else L.tint.set(fest ? 1.06 : 1.1, 1, fest ? 0.9 : 0.86); const ro = snow || fest ? 0 : Math.PI / 2; /* 夕日のほうを向く */
    ho.L[1] = ho.L[2] = null; if (!snow) ho.R[1].set(ARENA.x, ARENA.z, 300, 1); if (fest) ho.R[2].set(o.x, o.z, 130, 1); /* あの夜には、まだ色があった */
    const s = new Stand('nocturne', { col: GOLD, sz: 1.15, seed: 2 }), q = s.pos; q.set(ARENA.x, W.ground(ARENA.x, ARENA.z, 400), ARENA.z); s.yaw = Math.PI + ro; s.st = 'cast'; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); const mob = fest ? this.crowd(o) : [], P0 = g.player.party.map((m) => m.a.visible), ak = fest ? g.player.party.find((m) => m.id === 'akane') : null; for (const m of g.player.party) m.a.visible = m === ak; for (const c of g.pals.list) c.m.visible = false; const look = (x, z, y) => { g.focusLock = true; g.focus.set(x, y, z); }, R = v(q.x, q.y, q.z); fest ? look(FD.x, FD.z, FD.y) : look(q.x, q.z, q.y); let on = fest, n = 0, T0 = 0, sn = 0; if (ak) { const [x, z] = FD.front(1.42); ak.c.root.position.set(x, FD.y, z); ak.c.root.rotation.y = FD.ry + Math.PI; ak.c.u.uFade.value.set(1, 0); ak.c.resetSprings(); ak.a.an.stop(0.05); }
    const tone = (e, oct = 0, vol = 0.5) => g.audio.tone(e, { vol, oct }), cam = (k, root = R, ry = ro) => g.cam.play(k, { root, ry, len: 1e6, blend: 0 }), dr = (k) => cam(k, v(FD.x, FD.y, FD.z), FD.ry), A = (t0, p, l, f, t1, p1, l1, f1) => [{ t: t0, p, l, f }, { t: t1, p: p1, l: l1, f: f1 ?? f, lin: true }];
    this.L = { s, up: (dt) => { T0 += dt; s.st = 'cast'; s.t = 0.3 + 0.12 * Math.sin(T0 * 1.4); s.update(dt); for (const f of mob) { if (f.air) { f.vel.y -= 16 * dt; f.pos.y += f.vel.y * dt; if (f.pos.y <= f.y0) { f.pos.y = f.y0; f.vel.y = 0; f.air = false; } } f.update(dt); } if (ak) { ak.c.setFace({ fun: on ? 0.5 : 0 }, 12); ak.a.tick(dt, { speed: 0, vy: 0, mode: 'ground', yaw: 0, combat: false }, () => FD.y, { hand: false, glow: 0, draw: 0, hide: true }, false, [0, 0]); ak.c.root.position.y = FD.y; }
      if (snow) { sn += dt * 70; for (; sn > 1; sn--) g.fx.emit(P.glow, q.x + rand(-11, 11), q.y + rand(6.5, 10), q.z + rand(-11, 13), rand(-0.4, 0.4), -rand(1, 1.6), rand(-0.3, 0.3), [0.95, 1, 1.1], rand(0.09, 0.2), 7); } else if (!fest && Math.random() < dt * 7) g.fx.emit(P.note, q.x + rand(-7, 7), q.y + rand(0.5, 4), q.z + rand(-7, 7), 0, rand(0.8, 1.6), 0, Math.random() < 0.3 ? COL.gold : COL[EL[(Math.random() * 3) | 0]], 0.3, 3.2); else if (on && Math.random() < dt * 8) g.fx.emit(P.note, FD.x + rand(-5, 5), FD.y + rand(1, 4), FD.z + rand(-5, 5), 0, rand(0.8, 1.8), 0, Math.random() < 0.5 ? COL.gold : COL.fire, 0.3, 2.6); } };
    const F = snow ? [() => cam(A(0, [5, 1.1, 17], [0, 4.2, 0], 48, 14, [1, 1.2, 14], [0, 4.6, 0], 46)), () => cam(A(0, [2.4, 4.6, -4.4], [0, 4.5, 0], 36, 12, [1.6, 4.8, -3.8], [0, 4.6, 0])), () => cam(A(0, [-9, 2, 8], [0, 4, 0], 44, 14, [-7, 2, 9], [0, 4, 0])), () => cam(A(0, [0.5, 0.7, 5.5], [0.4, 6.4, 0], 46, 12, [0.4, 0.7, 5], [0.4, 7, 0])), () => cam(A(0, [4, 7, 20], [0, 5, 0], 48, 12, [7, 16, 34], [0, 4, 0], 50))]
      : fest ? [() => { this.fair(o, 1); dr(A(0, [5.4, 3, 13], [0.2, 2.1, 0], 46, 12, [4.2, 2.8, 11.4], [0.2, 2.1, 0])); }, () => { ak?.a.an.play('ch', { rate: 0.2 }); dr(A(0, [-3, 1.7, 3.6], [0, 1.3, 1.1], 44, 9, [-2.6, 1.6, 3.2], [0, 1.35, 1.1])); }, () => { on = false; look(q.x, q.z, q.y); this.fair(o, 0); cam(A(0, [3.4, 3.4, -9], [0, 4.6, 0], 42, 12, [2.4, 3.6, -7.8], [0, 4.8, 0])); }, () => cam(A(0, [-1.9, 4.5, -4.6], [0, 4.5, 0], 36, 12, [-1.4, 4.7, -4], [0, 4.6, 0])), () => { look(FD.x, FD.z, FD.y); o.on = 0; ho.R[2].w = 0; ak?.a.an.play('ch', { rate: 0.9, at: 0.3 }); g.audio.se('mute', { vol: 1 }); L.dh = 0.85; g.cam.shake(0.3); dr(A(0, [1.9, 1.7, 5.6], [0, 1.5, 0], 42, 10, [3.4, 3.2, 12.5], [0, 2, 0], 46)); }]
        : [() => cam(A(0, [6, 1.4, 21], [0, 5, 0], 50, 14, [2, 1.6, 17], [0, 5.4, 0])), () => cam(A(0, [3.4, 3.8, 6.4], [0, 4.6, 0], 40, 12, [2.6, 4, 5.8], [0, 4.7, 0])), () => cam(A(0, [-2.2, 2.2, -7.4], [0, 4.8, 0], 42, 12, [-1.4, 2.2, -6.8], [0, 5, 0])), () => cam([{ t: 0, p: [3.2, 7, 22], l: [0, 6, 0], f: 48 }, { t: 12, p: [5, 13, 32], l: [0, 6, 0], f: 50, lin: true }])];
    if (!fest && !snow) { this.mute = 1; let off = null; g.audio.once('hoshi', { vol: 1.1 }).then((f) => { off = f; if (this.L?.s !== s) f(); }); this.L.end = () => { off?.(); for (let i = 0; i < 60; i++) g.fx.after(0.9 + i * 0.07, () => g.fx.emit(P.note, q.x - 12 + rand(-5, 5), q.y + 26 + rand(0, 8), q.z + rand(-5, 5), rand(0.5, 1.5), -rand(5, 7), 0, COL.gold, rand(0.3, 0.6), 3.4)); cam([{ t: 0, p: [0.5, 1, 9], l: [0, 7, -2], f: 54 }, { t: 7, p: [0.3, 1, 11], l: [0, 20, -14], f: 58 }]); }; this.L.fin = () => off?.(); }
    const beat = () => { if (!on || this.L?.s !== s) return; const k = n++ % 8, lo = k === 0 || k === 4 || k === 7; g.audio.se(lo ? 'drum2' : 'drum1', { vol: lo ? 0.85 : 0.5, rate: lo ? 0.9 : 1.1 }); for (const f of mob) if (!f.air) { f.vel.y = lo ? 3.4 : 2; f.air = true; f.joy = 1; } setTimeout(beat, k === 6 || k === 5 ? 210 : 420); }; beat(); let i = 0; g.onSpeak = () => { F[Math.min(i++, F.length - 1)](); return true; }; F[0]();
    return () => { on = false; this.L?.fin?.(); this.mute = 0; this.L = null; g.onSpeak = null; for (const f of [s, ...mob]) { g.eng.uncast(f.m); f.dispose(); } if (fest) { o.on = 1; this.fair(o, 0); } ho.R[1].w = ho.R[2].w = 0; L.dof = 0; L.vig = lk; L.dh = 0; L.tint.set(1, 1, 1); g.noTime = nt; g.up.pass(hour); g.sky.need = true; g.focusLock = false; g.player.party.forEach((m, j) => { m.a.visible = P0[j]; }); for (const c of g.pals.list) c.m.visible = true; g.cam.stop(); g.cam.snap(); g.audio.play(null, 1.2); };
  }
  /** 祭りに集まった、みんな (大太鼓のまえに、半円にならぶ) */
  crowd(o) { const g = this.g, d = g.world.fest; return [['haratsuzumi', 1.6, 3.1, 2.7], ['otogitsune', 1.4, 5.2, -2.9], ['timpuru', 1.4, 5.6, -1.2], ['haratsuzumi', 1.1, 5.4, 0.7], ['tsuzumigame', 1.5, 6.2, 3.4], ['pokodama', 1.5, 7.2, -2.1], ['suzunari', 1.5, 7.4, 0.1], ['otogitsune', 1.1, 7.1, 2]].map(([k, sz, b, a], i) => { const s = new Stand(k, { seed: i * 7 + 1, sz }), c = Math.cos(d.ry), n = Math.sin(d.ry); s.pos.set(d.x + a * c + b * n, 0, d.z - a * n + b * c); s.pos.y = s.y0 = g.world.ground(s.pos.x, s.pos.z, o.y + 20); s.yaw = i ? Math.atan2(d.x - s.pos.x, d.z - s.pos.z) : d.ry; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); return s; }); }
  /** 第二章の終わり: その夜、しじまの庭で、最後の和音が鳴る (king.js の finale から。片づけは lastEnd) */
  async lastChord() {
    const g = this.g, W = g.world, up = g.up, tr = TREE_OF_ECHO, FD = W.fest; await sleep(4200); this.mute = 1; g.audio.play(null, 2.4); await g.ui.white(true, 700); up.away(); up.off = 1; this.hr = [g.sky.hour, g.noTime]; g.noTime = 1; g.sky.setTime(17.7); g.sky.need = true; await Promise.race([zooBody('nocturne').p, sleep(4000)]); const s = new Stand('nocturne', { col: GOLD, sz: 1.15, seed: 2 }), q = s.pos, gy = (x, z) => (W.gnd ? W.gnd.h(x, z) : W.hf.h(x, z)); q.set(ARENA.x, gy(ARENA.x, ARENA.z), ARENA.z); s.yaw = Math.PI; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); const look = (x, y, z) => { g.focusLock = true; g.focus.set(x, y, z); }; look(q.x, q.y, q.z); let T0 = 0, fall = 0, at = R0(q); function R0(p) { return v(p.x, p.y, p.z); }
    const nt = (x, y, z, r, n, vy = rand(0.8, 1.6)) => g.fx.emit(P.note, x + rand(-r, r), y + rand(0.5, 4), z + rand(-r, r), 0, vy, 0, n ? COL.gold : COL[EL[(Math.random() * 3) | 0]], 0.3, 3.2); this.L = { s, up: (dt) => { T0 += dt; s.st = 'cast'; s.t = 0.3 + 0.12 * Math.sin(T0 * 1.4); const rs = this.L.rs; if (rs) { this.L.rs += dt; s.st = 'rest'; s.t = 0.5; } s.update(dt); if (rs) baton(s, smooth(0.1, 2, rs) * 2.5); for (const f of mob) { f.hop = (f.hop ?? rand(0, 1)) - dt; if (f.air) { f.vel.y -= 16 * dt; f.pos.y += f.vel.y * dt; if (f.pos.y <= f.y0) { f.pos.y = f.y0; f.vel.y = 0; f.air = false; } } else if (f.hop < 0) { f.hop = 0.968; f.vel.y = 1.8; f.air = true; f.joy = 1; } f.update(dt); } if (Math.random() < dt * 8) nt(at.x, at.y, at.z, 8, Math.random() < 0.3); if (fall && Math.random() < dt * 26) g.fx.emit(P.note, q.x + rand(-7, 7), q.y + 24 + rand(0, 8), q.z - 12 + rand(-6, 6), 0, -rand(4, 6), rand(0.5, 1.5), COL.gold, rand(0.3, 0.7), 4); } };
    const cam = (root, k) => g.cam.play(k, { root, ry: 0, len: 1e6, blend: 0 }), B = 60 / 62 * 1000, Q = R0(q); let off = null, t0 = 0, mob = []; const drop = (this.L.drop = () => { for (const f of mob) { g.eng.uncast(f.m); f.dispose(); } mob = []; }); const until = (b) => sleep(Math.max(0, t0 + b * B - performance.now())); await g.audio.load('hoshi').catch(() => {}); g.audio.load('hoshi2').catch(() => {});
    // 三つの塔が鳴り、歌の木が節をつなぐ。地の島を、ひとまわり
    cam(Q, [{ t: 0, p: [6, 1.4, 21], l: [0, 5, 0], f: 50 }, { t: 9, p: [1.5, 1.6, 16], l: [0, 5.6, 0], f: 48, lin: true }]); await g.ui.white(false, 900); g.audio.once('hoshi', { vol: 1.15 }).then((f) => (off = f)); t0 = performance.now(); ['wind', 'fire', 'ice'].forEach((e, i) => g.fx.after((i * B) / 1000, () => g.fx.ground(q, 1, 24, 1.8, COL[e], 4)));
    await until(3.9); at = v(tr.x, gy(tr.x, tr.z), tr.z); look(at.x, at.y, at.z); g.cam.snap(); cam(at, [{ t: 0, p: [36, 6, 94], l: [0, 13, 0], f: 40 }, { t: 9, p: [25, 8, 102], l: [0, 17, 0], f: 40, lin: true }]);
    await until(11.9); this.fair(0, 1); mob = this.crowd(W.props.towers.te); g.sky.setTime(18.25); g.sky.need = true; at = v(FD.x, FD.y, FD.z); look(at.x, at.y, at.z); g.cam.snap(); g.cam.play([{ t: 0, p: [4.6, 2.8, 12.5], l: [0.2, 2.1, 0], f: 46 }, { t: 6, p: [3.4, 4.6, 16], l: [0, 4.4, 0], f: 48, lin: true }], { root: at, ry: FD.ry, len: 1e6, blend: 0 });
    await until(15.9); this.fair(0, 0); drop(); at = Q; look(q.x, q.y, q.z); g.cam.snap(); cam(Q, [{ t: 0, p: [-2.2, 2.2, -7.4], l: [0, 4.9, 0], f: 42 }, { t: 12, p: [-1.4, 2.2, -6.6], l: [0, 5.3, 0], f: 42, lin: true }]);
    // 一年、とじなかった和音。……そして、星の島の池から
    await until(22.6); off?.(); await sleep(1500); const o3 = up.is.list.find((o) => o.I.id === 'i3'), I = o3.I, pl = I.pool[0], kx = I.x + pl[0] + 3, kz = I.z + pl[1] + pl[2] + 1.4, kg = singer(g, kx, o3.F.top(kx, kz), kz, Math.PI + 0.12), K = R0(kg.pos); this.L.kg = kg; g.sky.setTime(19.9); g.sky.need = true; at = v(K.x, K.y - 60, K.z); look(K.x, K.y, K.z); g.cam.snap(); const u0 = this.L.up; this.L.up = (dt) => { u0(dt); kg.st = this.L.sg ? 'cast' : ''; kg.t = 0.3 + 0.1 * Math.sin(T0 * 1.2); kg.run(dt); if (this.L.sg && Math.random() < dt * 9) g.fx.emit(P.note, K.x + rand(-0.8, 0.8), K.y + 2.6, K.z - 0.6, rand(-0.4, 0.4), rand(-0.5, 0.1), -rand(1.4, 2.6), COL.gold, rand(0.2, 0.34), 3); };
    g.cam.play([{ t: 0, p: [-2.6, 1, 8.6], l: [0, 1.9, 0], f: 42 }, { t: 9, p: [-1.2, 1.5, 6.4], l: [0, 2.1, 0], f: 40, lin: true }], { root: K, ry: kg.yaw, len: 1e6, blend: 0 }); await sleep(1900); this.L.sg = 1; g.audio.voice(2, 1.1); await sleep(300); g.cam.play([{ t: 0, p: [1.3, 1.7, 4.3], l: [0, 2, 0], f: 38 }, { t: 7, p: [0.7, 2, 3.6], l: [0, 2.05, 0], f: 38, lin: true }], { root: K, ry: kg.yaw, len: 1e6, blend: 0 }); await sleep(2800);
    at = Q; look(q.x, q.y, q.z); g.cam.snap(); fall = 1; cam(Q, [{ t: 0, p: [0.5, 1, 10], l: [0, 6, -2], f: 54 }, { t: 7, p: [0.3, 1, 12], l: [0, 15, -14], f: 58 }]); g.audio.voice(2, 0.8); await sleep(700); g.audio.once('hoshi2', { vol: 1.2 }); g.fx.ground(q, 1, 44, 2.8, COL.gold, 4); g.cam.shake(0.1); await sleep(3400); this.L.rs = 0.01; cam(Q, [{ t: 0, p: [-3, 2.6, -11], l: [0, 4.6, 0], f: 44 }, { t: 9, p: [-1.6, 3.4, -13], l: [0, 4.9, 0], f: 46, lin: true }]); await sleep(4200);
  }
  lastEnd() { const g = this.g, s = this.L?.s, k = this.L?.kg; this.L?.drop(); this.L = null; this.mute = 0; if (k) { g.eng.uncast(k.m); k.dispose(); } if (s) { g.eng.uncast(s.m); s.dispose(); } g.noTime = this.hr[1]; g.sky.setTime(this.hr[0]); g.sky.need = true; g.up.off = 0; g.focusLock = false; g.up.back(); }
  /** 提灯の灯り (祭りの夜 2 / ともっている 1 / 消えている 0) */
  fair(o, k) { this.g.world.fest.on = k ? 2 : this.g.save.d.towers.te ? 1 : 0; }
  // ---------------- しじまの庭 ----------------
  nox() { const g = this.g, has = g.player.party.some((m) => m.id === 'nox'); return this.play('nox', async () => { await this.talk([...(has ? NOX.y : NOX.L), ...NOX.b]); }); }
  /** しじまの主との戦いの前 (はじめて挑むときだけ) */
  async before(b) { if (this.seen('boss_a') || this.g.save.d.boss) return; await this.talk(BOSS.a, { noct: { pos: b.pos, H: 6.2, yaw: b.yaw, k: 0.86 } }); this.mark('boss_a'); }
  get say() { return BOSS; }
  /** しじまの主が、棒をおろす */
  async after(p) {
    const g = this.g, W = g.world, s = new Stand('nocturne', { col: GOLD, sz: 1.05, seed: 2 }); g.eng.look.flash.w = 0; await Promise.race([zooBody('nocturne').p, sleep(3000)]); s.pos.set(p.x, W.ground(p.x, p.z, 400), p.z); const q = s.pos, a = Math.atan2(g.player.pos.x - q.x, g.player.pos.z - q.z); g.player.place(q.x + Math.sin(a) * 9, q.z + Math.cos(a) * 9, a + Math.PI); s.yaw = a; s.st = 'wait'; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); let dn = 0, go = 0; this.L = { s, up: (dt) => { if (dn) { dn += dt; s.st = 'rest'; } s.t = 0.5; s.update(dt); baton(s, smooth(0.1, 2, dn) * 2.5); if (Math.random() < dt * (go ? 90 : 3)) g.fx.emit(P.note, q.x + rand(-1.6, 1.6), q.y + rand(0.6, 5), q.z + rand(-1.6, 1.6), rand(-0.3, 0.3), rand(0.8, go ? 3.4 : 1.5), rand(-0.3, 0.3), Math.random() < 0.5 ? COL.gold : [0.8, 0.7, 1], rand(0.2, 0.42), 2.8); } };
    const c = { pos: q, H: 4.6, yaw: a, k: 0.8 }; await g.ui.white(false, 800); await this.talk([...BOSS.b.slice(0, -1), () => { dn = 0.01; g.audio.tone('light', { vol: 0.7, oct: -12 }); return sleep(900); }, BOSS.b.at(-1)], { noct: c, _: c });
    go = 1; g.lookTalk(true); this.shot({ ...c, k: 1.7 }, 0); W.hush.ring(q.x, q.z, 260, 8, 1); ['fire', 'water', 'wind'].forEach((e, i) => g.fx.after(i * 0.35, () => g.audio.tone(e, { vol: 0.7 }))); await sleep(2600); await g.ui.white(true, 900); g.lookTalk(false); this.L = null; W.hush.bake(g.save.d); g.eng.uncast(s.m); s.dispose();
  }
  // ---------------- 空の島 ----------------
  /** はじめて降りた島で、住人に呼びとめられる */
  land(id) { const F = this.g.up.folk, s = F.s, p = this.g.player.pos; s.yaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z); const r = ROAD.find((q) => q.isle === id && !this.seen(q.id)); if (r) this.mark(r.id); return this.play('l_' + id, () => this.talk([...(r ? r.L : []), ...LAND[id]], this.folkCast())); }
  // ---------------- 地の島の住人 ----------------
  local(c, p) { let b = null, bd = 74; if (!c.g.world.lay && !c.g.world.dun && c.g.event?.k !== 'boss') for (const q of LOCALS) { const d = Math.hypot(q.at[0] - p.x, q.at[1] - p.z); if (d < bd + (this.s?.q === q ? 8 : 0)) { bd = d; b = q; } } if (this.s && this.s.q !== b) { this.g.eng.uncast(this.s.m); this.s.dispose(); this.s = null; } if (b && !this.s) { const s = new Stand(b.k, { seed: 4, sz: b.sz }), W = this.g.world; s.q = b; s.pos.set(b.at[0], 0, b.at[1]); s.pos.y = s.y0 = W.ground(b.at[0], b.at[1], 400); s.yaw = s.ry = b.ry; s.H = (ZSIZE[b.k]?.[0] || 1) * b.sz; s.nt = 1; this.g.eng.scene.add(s.m); this.g.eng.cast(s.m, s.d, 0); this.s = s; } }
  localUp(dt) {
    const g = this.g, s = this.s, p = g.player.pos; if (!s) return; const w = !!s.q.back(g.save.d), d = hyp(p, s.pos), near = d < 9 && Math.abs(p.y - s.pos.y) < 4; { const a = (near ? Math.atan2(p.x - s.pos.x, p.z - s.pos.z) : s.ry) - s.yaw; s.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 2.6); s.look = near ? p : null; }
    if (s.zo.H) { s.gk = (s.gk ?? (w ? 1 : 0)) + ((w ? 1 : 0) - (s.gk ?? 0)) * Math.min(1, dt * 1.2); s.zo.H.pal.forEach((c, i) => { const m = (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1) * 0.86 + 0.04, k = 0.2 + 0.8 * s.gk; s.u.uPal.value[i].set(m + (c[0] - m) * k, m + (c[1] - m) * k, m * 1.06 + (c[2] - m * 1.06) * k); }); }
    const r = s.H * 0.42 + 0.35; if (d < r && Math.abs(p.y - s.pos.y) < 2 && !g.busy) { const k = (r - d) / Math.max(d, 0.05); p.x += (p.x - s.pos.x) * k; p.z += (p.z - s.pos.z) * k; } if (s.air) { s.vel.y -= 14 * dt; s.pos.y += s.vel.y * dt; if (s.pos.y <= s.y0) { s.pos.y = s.y0; s.vel.y = 0; s.air = false; } }
    if (w && (s.nt -= dt) < 0) { s.nt = rand(1.6, 3.4); if (d < 34 && !g.busy) { g.fx.emit(P.note, s.pos.x, s.pos.y + s.H + 0.25, s.pos.z, rand(-0.4, 0.4), 1.1, rand(-0.4, 0.4), COL.gold, 0.34, 1.5); if (Math.random() < 0.4) { s.joy = 1; s.vel.y = 2.4; s.air = true; } } } s.update(dt);
  }
  acts(l) { const g = this.g, s = this.s, p = g.player.pos; if (g.event || g.busy) return; if (s && hyp(p, s.pos) < 2.2 + s.H * 0.55 && Math.abs(s.pos.y - p.y) < 2.5) l.push({ id: 'lc', t: '話しかける', ic: 'note', fn: () => this.chat() }); const t = this.echoAt(p); if (t) l.push({ id: 'ec', t: '鐘の底の音を聞く', ic: 'note', fn: () => this.play('e_' + t.id, () => this.echo(t)) }); }
  chat() { const g = this.g, s = this.s, q = s.q, w = !!q.back(g.save.d), k = 'g_' + q.id + (w ? 1 : 0), nw = !this.seen(k), c = { pos: s.pos, H: s.H, yaw: s.yaw, say: () => { if (w) s.joy = 1; g.audio.se('text', { rate: 0.7 }); } }; return this.play(k, () => this.talk(w ? q.b : q.a, { [q.id]: c, _: c })).then(() => { if (nw && w) { g.fx.burst(P.note, v(s.pos.x, s.pos.y + s.H, s.pos.z), 10, COL.gold, { sp: 2.6, up: 2, size: 0.32, life: 1.4, drag: 1.3 }); g.audio.se('g_star', { vol: 0.6 }); g.give({ dew: 5, note: 8 }); } }); }
  // ---------------- 道ばなし ----------------
  /** いまの様子 */
  ctx() {
    const g = this.g, p = g.player.pos, t = g.target, D = g.save.d; return { g, t: this.qt, h: g.up.hour, reg: g.player.region, isle: g.up.isle?.id, d: t ? Math.hypot(t.x - p.x, t.z - p.z) : 1e9, tree: Math.hypot(TREE_OF_ECHO.x - p.x, TREE_OF_ECHO.z - p.z), niwa: Math.hypot(NIWA.x - p.x, NIWA.z - p.z), at: (id, r) => hyp(WN[id], p) < r, D,
      sees: (k) => (k === 'tree' ? this.sees(TREE_OF_ECHO.x, TREE_OF_ECHO.z, TOP.tree) : t ? this.sees(t.x, t.z, TOP[g.q.type] || 3) : false) };
  }
  /** 地形にも木にもさえぎられず、画面のなかに見えているか */
  sees(x, z, h) { const g = this.g, c = g.cam.c, e = c.position, hf = g.world.hf, y = hf.h(x, z) + h, q = (this._v ||= v()).set(x, y, z).project(c); if (q.z > 1 || Math.abs(q.x) > 0.8 || Math.abs(q.y) > 0.85) return false; const d = Math.hypot(x - e.x, z - e.z); for (let s = 3; s < d - 12; s += 3) { const k = s / d; if (hf.h(e.x + (x - e.x) * k, e.z + (z - e.z) * k) > e.y + (y - e.y) * k) return false; } return !g.world.fol.hides(e, x, y - 1, z); }
  say1() { const l = this.rq.shift(); if (!l) return; const g = this.g, in3 = g.player.party.some((m) => m.id === l[0]); this.rt = g.ui.road(l[0], l[1], in3); }
  hide() { this.rq.length = 0; this.rt = 0; this.g.ui.road(null); }
  // ---------------- 毎フレーム ----------------
  tick(dt) {
    const g = this.g, D = g.save.d, p = g.player, S = D.sky; this.fl?.(dt); if (this.L) { this.L.up(dt); return; } this.localUp(dt); const q = D.talked < D.quest ? -1 : D.quest; if (q !== this.qi) { this.qi = q; this.qt = 0; } const free = g.control && !g.busy && !g.menu && !g.talking && p.alive && !g.world.dun; if (free) this.qt += dt;
    if (this.rt > 0 && (this.rt -= dt) <= 0) { if (this.rq.length) this.say1(); else g.ui.road(null); }
    if ((this.ct += dt) < 0.3) return; this.ct = 0; this.local({ g }, p.pos); if (!free || g.event || q < 0) { if (this.rt > 0 && (g.menu || g.event?.on)) this.hide(); return; }
    // 場所に着いたら、はじまる場面
    if (p.mode === 'ground' && !(p.combatT > 0)) {
      const I = g.up.isle, F = g.up.folk; if (I && F.s && F.id === I.id && !S.a[I.id] && !this.seen('l_' + I.id) && hyp(p.pos, F.s.pos) < 15 && QUESTS[q].isle === I.id) { this.land(I.id); return; }
      if (QUESTS[q].id === 'q6' && !this.seen('nox') && (hyp(WN.garden, p.pos) < 46 || hyp(ARENA, p.pos) < 170)) { this.nox(); return; }
      if (QUESTS[q].id === 'q11' && !this.seen('night') && this.qt > 9 && !p.riding) { this.play('night', () => this.talk(NIGHT.L)); return; }
    }
    if (this.rt > 0 || this.rq.length || document.querySelector('.ban,.tut')) return; if (g.foes.list.some((f) => !f.dead && f.aggro && hyp(f.pos, p.pos) < 20)) return; const c = this.ctx();
    if (!this.D.hi) { for (const k in D.chars) this.D['h_' + k] = 1; this.mark('hi'); } const nw = Object.keys(D.chars).find((k) => HELLO[k] && !this.seen('h_' + k)); if (nw) { this.mark('h_' + nw); this.rq = [...HELLO[nw]]; this.say1(); return; }
    for (const r of ROAD) if ((r.q === q || r.q.includes?.(q)) && !this.seen(r.id) && r.w(c)) { this.mark(r.id); this.rq = [...r.L]; this.say1(); return; }
  }
  // ---------------- 依頼の記録から、場面を見なおす ----------------
  /** 依頼 i に付いている、もう見られる場面 [題, せりふ] */
  log(i) {
    const D = this.g.save.d, q = QUESTS[i], l = []; if (!q || i > D.quest || (i === D.quest && D.talked < i)) return l; const dn = i < D.quest, has = (k) => dn || this.seen(k); l.push(['はじまり', TALK[q.id]]);
    if (q.type === 'tower' && (dn || this.seen('e_' + q.tower))) { const E = ECHO[q.tower]; l.push([E.n, [...E.a, ...E.m, ...E.b]]); } if (q.id === 'q6') { if (has('nox')) l.push([NOX.n, [...NOX.L, ...NOX.b]]); if (has('boss_a')) l.push([BOSS.n, BOSS.a]); if (dn) l.push(['席は、空けてある', BOSS.b]); } if (q.id === 'q7' && dn) l.push([DAWN.n, DAWN.L]);
    if (q.type === 'isle') { if (has('l_' + q.isle)) l.push(['島の住人', LAND[q.isle]]); if (q.id === 'q11' && has('night')) l.push([NIGHT.n, NIGHT.L]); if (q.id === 'q13') { if (dn || D.sky.kt) l.push([KING.n, KING.a]); if (dn) l.push(['最後のひとつ', KING.b]); } } return l;
  }
  async replay(L) { const g = this.g; await g.closeMenu(); if (g.busy || !g.control) return; await this.play('_r', () => this.talk(L)); }
}
