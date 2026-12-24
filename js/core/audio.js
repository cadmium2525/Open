// 音の再生。SE と BGM の合成音・仕上げは「かなでる」(github.com/cadmium2525/mp4mp3)、BGM の生楽器は CC0 の録音を演奏したもの (tools/build-audio.mjs)
import { clamp, rand } from './util.js';
import { TONE } from '../game/data.js';
const BASE = new URL('../../assets/audio/', import.meta.url).href;
/** 曲の長さ (秒) と 1 小節の長さ */
const BPM = { title: [76, 36], day: [96, 48], night: [66, 32], sakura: [80, 32], snow: [70, 32], battle: [146, 56], boss: [112, 44], gacha: [92, 32], dungeon: [84, 40], crystal: [58, 24], engine: [104, 40], deep: [72, 32], lord: [160, 52], finale: [158, 64], colo: [108, 48], duel: [152, 40], champ: [166, 56] }, BAR = (k) => 240 / BPM[k][0], LOOP = Object.fromEntries(Object.entries(BPM).map(([k, [b, n]]) => [k, (n * 240) / b]));
/** 歩きまわる場所の曲。戦いから戻ったら、途切れたところの小節から続ける */
const PLACE = new Set(['day', 'night', 'sakura', 'snow', 'dungeon', 'crystal', 'engine', 'deep', 'colo', 'gacha']), FIELD = new Set(['day', 'night', 'sakura', 'snow', 'dungeon', 'crystal', 'engine', 'deep']);
/** ふつうの戦いは何度もあるので、始まるたびに入り口の小節を変える (どれも、頭に一打がある段の始まり) */
const DOOR = { battle: [1, 21, 45] };
const VOL = { day: 0.62, night: 0.75, sakura: 0.68, snow: 0.75, battle: 0.74, boss: 0.8, title: 0.8, gacha: 0.72, dungeon: 0.74, crystal: 0.76, engine: 0.68, deep: 0.78, lord: 0.76, finale: 0.78, colo: 0.7, duel: 0.7, champ: 0.72 };
const SEV = { step1: 0.35, step2: 0.35, step3: 0.35, ui_tap: 0.5, text: 0.25, amb_wind: 0.3, amb_sea: 0.5, amb_bug: 0.22, sword1: 0.55, sword2: 0.55, spear1: 0.55, sword3: 0.6, jump: 0.5, coin: 0.5, golem_step: 0.5, wisp: 0.4, slime1: 0.5, slime2: 0.5, charge: 0.55, cast1: 0.35, el_light: 0.6, el_water: 0.6, bat: 0.4, door: 0.7, spike: 0.5, jar: 0.6, equip: 0.6, forge: 0.6, potion: 0.6, bless: 0.6, stairs: 0.8, unlock: 0.65, mimic: 0.6, tame1: 0.55, tame2: 0.6, tame3: 0.75, amb_crowd: 0.5, cheer: 0.7, gong: 0.7, count: 0.6, trump: 0.6, gbreak: 0.75, pdodge: 0.6, win: 0.7, lose: 0.6, rankup: 0.8, n_ice: 0.86, n_water: 0.7, n_thunder: 0.63, n_fire: 0.6, n_wind: 0.56, n_light: 0.54, g_bloom5: 0.7, g_dew: 0.62, drum1: 0.72, drum2: 0.8, bell1: 0.72, hiyu: 0.4, hanabi: 0.72, shell: 0.5, shell_break: 0.75, call: 0.6, answer: 0.8 };
/** 曲の調 (ハから数えた半音)。和音の音を、いま流れている曲に合わせる */
const KEY = { title: 2, day: 0, night: 0, sakura: 5, snow: -5, battle: 5, boss: 3, gacha: 2, dungeon: 5, crystal: 2, engine: 4, deep: -5, lord: -5, finale: 5, colo: -2, duel: -2, champ: 0 };
/** 曲の途中で調が変わるところ: [何小節目から, 何小節目まで, 調] */
const TURN = { finale: [25, 40, 2], champ: [39, 44, -3] };
const ST = (n) => 2 ** (n / 12);
export class Audio {
  constructor() { this.buf = new Map(); this.bgm = null; this.vol = { bgm: 0.8, se: 0.9 }; this.last = {}; this.loops = {}; this.ear = null; this.duck = 1; this.at = {}; }
  /** 最初のタップで呼ぶ (iPhone はタップの中でしか音を始められない) */
  unlock() { if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* 対応していない端末 */ } const c = (this.ctx = new C({ latencyHint: 'interactive' })); this.lim = c.createDynamicsCompressor(); this.lim.threshold.value = -8; this.lim.ratio.value = 6; this.lim.attack.value = 0.003; this.lim.release.value = 0.18; this.lim.connect(c.destination); this.gB = c.createGain(); this.gS = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.gB.connect(this.lp).connect(this.lim); this.gS.connect(this.lim); this.setVol(); c.resume().catch(() => {}); if (this.want) { const w = this.want; this.want = null; this.play(w); } }
  setVol(v) { if (v) Object.assign(this.vol, v); if (!this.ctx) return; this.gB.gain.setTargetAtTime(this.vol.bgm ** 1.6 * this.duck, this.ctx.currentTime, 0.12); this.gS.gain.setTargetAtTime(this.vol.se ** 1.6, this.ctx.currentTime, 0.05); }
  setDuck(d) { if (d !== this.duck) { this.duck = d; this.setVol(); } }
  muffle(on) { this.mf = on; this.tone_(0.12); }
  /** しじまの原では曲の高い音が消え、色がもどると晴れる。k: 色のぬけ具合 0〜1 */
  quiet(k) { k = Math.round(clamp(k) * 10) / 10; if (k === (this.qk || 0)) return; const up = k < (this.qk || 0); this.qk = k; this.tone_(up ? 0.22 : 0.9); }
  tone_(s) { if (this.ctx) this.lp.frequency.setTargetAtTime(this.mf ? 520 : 20000 * 0.075 ** (this.qk || 0), this.ctx.currentTime, s); }
  /** 三和音が鳴るあいだ、曲が一歩さがる */
  dip() { const g = this.gB?.gain, t = this.ctx?.currentTime; if (!g) return; const v = this.vol.bgm ** 1.6 * this.duck; g.cancelScheduledValues(t); g.setTargetAtTime(v * 0.5, t, 0.03); g.setTargetAtTime(v, t + 0.38, 0.28); }
  load(n) { let p = this.buf.get(n); if (!p) { p = fetch(BASE + n + '.mp3').then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((b) => new Promise((ok, ng) => this.ctx.decodeAudioData(b, ok, ng))).then((b) => { p.b = b; return b; }); p.catch(() => this.buf.delete(n)); this.buf.set(n, p); } return p; }
  /** 曲を切り替える。k = null で止める */
  async play(k, fade = 1.6) { if (!this.ctx) { this.want = k; return; } if (this.cur === k) return; this.cur = k; const c = this.ctx, old = this.bgm; this.bgm = null; if (old) { if (PLACE.has(old.k)) this.at[old.k] = { p: (old.p + c.currentTime - old.t) % LOOP[old.k], t: c.currentTime }; old.g.gain.cancelScheduledValues(c.currentTime); old.g.gain.setTargetAtTime(0, c.currentTime, fade / 3.5); const s = old.s; setTimeout(() => { try { s.stop(); s.disconnect(); } catch { /* 停止済み */ } }, fade * 1600); } if (!k) return; let b; try { b = await this.load(k); } catch { if (this.cur === k) this.cur = null; return; } if (this.cur !== k) return; const keep = new Set([k, PLACE.has(k) ? (FIELD.has(k) ? 'battle' : k) : old?.k]); for (const n of [...this.buf.keys()]) if (LOOP[n] && !keep.has(n)) this.buf.delete(n); if (FIELD.has(k)) setTimeout(() => { if (this.cur === k) this.load('battle').catch(() => {}); }, 5000); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + LOOP[k]; g.gain.value = 0; g.gain.setTargetAtTime(VOL[k] ?? 0.7, c.currentTime, PLACE.has(k) || k === 'title' ? Math.max(0.05, old ? fade / 3 : fade / 6) : 0.012 /* 戦いの曲は、出だしの一打を消さない */); s.connect(g).connect(this.gB); const m = this.at[k], d = DOOR[k], p = d ? (d[(this.door = (this.door ?? -1) + 1) % d.length] - 1) * BAR(k) : m && c.currentTime - m.t < 240 ? (Math.floor(m.p / BAR(k)) * BAR(k)) % LOOP[k] : 0; s.start(0, 0.12 + p); this.bgm = { s, g, k, p, t: c.currentTime }; }
  preload(l) { if (this.ctx) l.forEach((n) => this.load(LOOP[n] ? n : 'se_' + n).catch(() => {})); }
  /** 効果音。pos を渡すと距離と左右を付ける */
  se(n, { vol = 1, rate = 1, vary = 0.04, pos, gap = 0.03 } = {}) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] || -9) < gap) return; let v = vol * (SEV[n] ?? 0.75), pan = 0; if (pos && this.ear) { const e = this.ear, dx = pos.x - e.x, dz = pos.z - e.z, d = Math.hypot(dx, dz); v *= clamp(1.15 - d / 42) ** 2; if (v < 0.015) return; pan = clamp((dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / (d + 6), -0.8, 0.8); } this.last[n] = t; const p = this.load('se_' + n); const go = (b) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate * (1 + rand(-vary, vary)); g.gain.value = v; if (pan && c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = pan; s.connect(g).connect(q).connect(this.gS); } else s.connect(g).connect(this.gS); s.start(); }; if (p.b) go(p.b); else p.then((b) => { if (c.currentTime - t < 0.35) go(b); }).catch(() => {}); }
  /** いま流れている小節の調 */
  key() { const k = this.cur, t = TURN[k], b = this.bgm; if (t && b?.k === k) { const n = 1 + Math.floor(((b.p + this.ctx.currentTime - b.t) % LOOP[k]) / BAR(k)); if (n >= t[0] && n <= t[1]) return t[2]; } return KEY[k] ?? 0; }
  /** 流れている曲の調に合わせる倍率 */
  tune() { return ST(this.key()); }
  /** 音を 1 つ。el: 属性 (= 音の高さ) か 'white' */
  tone(el, { vol = 1, oct = 0, pos } = {}) { const k = this.key(); if (el === 'white') return this.se('nwhite', { vol, vary: 0, rate: ST(k), pos }); this.se('n_' + el, { vol, vary: 0, rate: ST(k + oct), pos, gap: 0.04 }); }
  /** 和音。l: 並んだ 3 つの音 / n: 強さ 1〜3 */
  chord(l, end, n) { const k = this.key(); if (n > 2) this.dip(); l.forEach((x) => this.se(x.w ? 'nwhite' : 'n_' + x.el, { vol: 0.62, vary: 0, rate: ST(k), gap: 0 })); this.se('chord' + n, { vol: [0, 0.5, 0.75, 1][n], vary: 0, rate: ST(k) }); this.se('el_' + end, { vol: 0.3 + n * 0.16 }); }
  /** 環境音のループ (音量だけ動かす) */
  amb(n, v) { const c = this.ctx; if (!c || c.state !== 'running') return; let o = this.loops[n]; if (!o) { if (v < 0.01) return; o = this.loops[n] = { v: 0 }; this.load('se_' + n).then((b) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.06; s.loopEnd = Math.max(0.1, b.duration - 0.08); g.gain.value = 0; s.connect(g).connect(this.gS); s.start(0, rand(0, b.duration * 0.8)); o.g = g; g.gain.setTargetAtTime(o.v * (SEV[n] ?? 0.4), c.currentTime, 0.8); }).catch(() => { delete this.loops[n]; }); } if (Math.abs(o.v - v) > 0.02) { o.v = v; o.g?.gain.setTargetAtTime(v * (SEV[n] ?? 0.4), c.currentTime, 0.8); } }
  suspend(b) { if (!this.ctx) return; (b ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => {}); }
}
