// セーブデータ (端末の localStorage。使えない環境ではその場かぎり)
import { CHARS, STARTERS, lvCost, MAXLV, artsOf, RATE } from './data.js';
import { makeMon, makeMg, addXp, MMAX, cleanName, DEX, isKind, breed, pairKey, tidy, tidySeed, colOf, setOf, elOfSk, SK, HATS, NAT } from './mons.js';
import { LANDS, homeLand } from '../data/world.js';
import { total, power, canWear, makeEq, eqCost, eqOre, MAXE, capOf, USE, okEq } from './items.js';
export const KEY = 'echoria.v1';
const fresh = () => ({ v: 1, r: 2, chars: Object.fromEntries(STARTERS.map((k) => [k, { lv: 1, con: 0, art: [0, 0, 0] }])), party: [...STARTERS], items: { dew: 0, note: 0, coin: 0 }, g: { n: 0, bud: 0, hist: [] }, chests: {}, wps: {}, towers: {}, camps: {}, quest: 0, talked: -1, pos: null, hour: 8.2, boss: 0, stat: { kill: 0, time: 0 }, sky: { on: 0, a: {}, nt: {} }, opt: { bgm: 0.8, se: 0.9, q: 'auto', sens: 1, fps: 60 }, seen: {}, gear: [], uid: 1, qk: 'heal1', auto: 1, st: {}, ls: {}, gd: {}, dg: { best: 0, cps: [1], cur: null, first: {}, lords: {}, win: 0, runs: 0 }, mon: { list: {}, act: {}, box: [], dex: {}, gear: [], uid: 1, miss: 0, lure: 0, got: 0, auto: 0, seen: {}, col: { best: 0, win: 0, run: 0, top: 1000, up: {} } } });
export const MAXMG = 120; // 持てるモンスター装備の数
export const BOX = 120; // 庭に預けられるモンスターの数
export const MAXG = 180; // 持てる装備の数
const nat = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
/** 値の足りない装備や、数でない値を直す (1 つこわれただけで、全部が読めなくならないように) */
function mend(d) {
  const M = d.mon, uniq = (l, f) => { const s = new Set(); return (Array.isArray(l) ? l : []).filter((e) => f(e) && !s.has(e.u) && s.add(e.u)); }, worn = (o, n, L, ok) => { const q = Array.isArray(o.eq) ? o.eq : []; o.eq = Array.from({ length: n }, (_, i) => { const e = q[i] && L.get(q[i]); if (!e || !ok(e, i)) return 0; L.delete(e.u); return e.u; }); };
  for (const k in d.items) d.items[k] = nat(d.items[k], 0, 1e9); d.gear = uniq(d.gear, (e) => okEq(e)); M.gear = uniq(M.gear, (e) => okEq(e, 10) && (e.s !== 12 || HATS[e.hd])); d.uid = Math.max(nat(d.uid, 1, 1e9), 1 + Math.max(0, ...d.gear.map((e) => e.u)));
  const G = new Map(d.gear.map((e) => [e.u, e])), H = new Map(M.gear.map((e) => [e.u, e])), all = [...Object.values(M.list).flat(), ...M.box]; for (const k in d.chars) { const c = d.chars[k]; c.lv = nat(c.lv, 1, MAXLV); c.con = nat(c.con, 0, 3); c.art = [0, 1, 2].map((i) => nat(c.art?.[i], 0, 1)); if (c.eq !== undefined) worn(c, 4, G, (e, i) => e.s === i && canWear(e, k)); }
  for (const m of all) { if (!Array.isArray(m.sk)) m.sk = []; m.xp = nat(m.xp, 0, 1e9); m.nt = nat(m.nt, 0, NAT.length - 1); if (m.na !== undefined) m.na = Math.min(200, Math.max(0, +m.na || 0)); worn(m, 3, H, (e, i) => e.s === i + 10); } { const s = new Set(); let u = Math.max(nat(M.uid, 1, 1e9), 1 + Math.max(0, ...M.gear.map((e) => e.u), ...all.map((m) => nat(m.u, 0, 1e9)))); for (const m of all) { if (!(Number.isInteger(m.u) && m.u > 0) || s.has(m.u)) m.u = u++; s.add(m.u); } M.uid = u; } for (const k in M.list) M.act[k] = nat(M.act[k], 0, Math.max(0, M.list[k].length - 1));
}
export class Save {
  constructor() { this.d = fresh(); this.had = false; let s = null; try { s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s.replaceAll('"w":"catalyst"', '"w":"harp"').replaceAll('"w":"claymore"', '"w":"great"')); if (d.v === 1) { const f = fresh(); this.d = { ...f, ...d, items: { ...f.items, ...d.items }, g: { ...f.g, ...d.g }, opt: { ...f.opt, ...d.opt }, stat: { ...f.stat, ...d.stat }, sky: { ...f.sky, ...d.sky }, dg: { ...f.dg, ...d.dg }, mon: { ...f.mon, ...d.mon, col: { ...f.mon.col, ...d.mon?.col } } }; for (const k in this.d.chars) if (!CHARS[k]) delete this.d.chars[k]; /* 節のなかったころのセーブ: 受けている依頼は、そのまま続きから */ if (!d.st) this.d.st = this.d.talked >= this.d.quest ? { ['q' + this.d.quest]: 99 } : {}; this.d.party = this.d.party.filter((k) => this.d.chars[k]).slice(0, 3); for (const k of STARTERS) if (this.d.party.length < 3 && !this.d.party.includes(k)) this.d.party.push(k); this.had = d.talked >= 0; if (!d.sky && d.quest === 7 && d.talked === 7) this.d.talked = 6; /* 第一章を終えた人には、第二章のはじまりの会話を見せる */ if (!d.r) { try { localStorage.setItem(KEY + '.old', s); } catch { /* 空きがないとき */ } this.renew(); } { const M = this.d.mon; const ok = (l) => (Array.isArray(l) ? l : []).filter((m) => m && isKind(m.k)).map(tidy); M.box = ok(M.box); for (const k in M.list) M.list[k] = ok(M.list[k]); if (M.sd) { const q = {}; for (const { id } of LANDS) { const l = (Array.isArray(M.sd[id]) ? M.sd[id] : []).map(tidySeed).filter(Boolean).slice(-12); l.forEach((s) => (s.l = id)); if (l.length) q[id] = l; } M.sd = q; } if (M.pin && !DEX.includes(M.pin)) delete M.pin; mend(this.d); for (const k in M.seen) this.dex(k, 2); for (const m of [...Object.values(M.list).flat(), ...M.box]) this.dex(m.k, 2); } } } } catch { /* 読めないときは最初から。元のデータは残しておく */ this.d = fresh(); this.had = false; if (s) { this.lost = true; try { localStorage.setItem(KEY + '.bad', s); } catch { /* 空きがないとき */ } } } }
  /** 和音の仕組みになる前のセーブを引きつぐ: 前の通貨 160 → 朝露 10 / 旋律 6 段 → 重ね咲き 3 段 / 出なかった回数 → つぼみ */
  renew() { const d = this.d, g = d.g; d.r = 2; d.items.dew = (d.items.dew || 0) + Math.ceil((d.items.shard || 0) / 16); delete d.items.shard; for (const k in d.chars) { const c = d.chars[k]; c.con = Math.min(3, Math.ceil((c.con || 0) / 2)); } d.g = { n: g.n || 0, bud: Math.min(RATE.bud, g.p5 || 0), hist: [] }; this.moved = this.had; }
  /** ng: 端末に残せなかった (1 = まだ知らせていない) */
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); this.ng = 0; return true; } catch { this.ng ||= 1; return false; } }
  reset() { const o = this.d.opt; this.d = fresh(); this.d.opt = o; this.write(); }
  char(id) { return this.d.chars[id] || { lv: 1, con: 0, art: [0, 0, 0] }; } has(id) { return !!this.d.chars[id]; }
  /** 能力。x: 迷宮の加護など、上乗せする割合 */
  stats(id, x) { const c = this.char(id); const S = total(id, c.lv, c.con, this.worn(id), x); S.ar = artsOf(id, c); S.cr = Math.min(1, S.cr + (S.ar.crit || 0)); return S; }
  power(id) { return power(this.stats(id)); }
  // --- 装備 ---
  gear(u) { return u ? this.d.gear.find((e) => e.u === u) || null : null; }
  worn(id) { return (this.char(id).eq || []).map((u) => this.gear(u)); }
  /** 誰が着けているか */
  owner(u) { for (const k in this.d.chars) if (this.d.chars[k].eq?.includes(u)) return k; return null; }
  /** 装備を作って持ち物へ。いっぱいのときや、自動分解の設定より低いときは鳴り石になる */
  newGear(f, r, o) { const e = makeEq(f, r, this.d.uid++, o); if (r <= this.d.auto || this.d.gear.length >= MAXG) { e.ore = eqOre(e); this.add({ ore: e.ore }); return e; } e.nw = 1; this.d.gear.push(e); return e; }
  /** 着ける (e = null で外す)。ほかの人が着けている物は、いま着けている物と入れ替える */
  wear(id, s, e) { const c = this.d.chars[id]; if (!c || (e && (e.s !== s || !canWear(e, id)))) return false; c.eq ||= [0, 0, 0, 0]; const old = c.eq[s]; if (e) { const o = this.owner(e.u); if (o === id) return false; if (o) { const q = this.gear(old); this.d.chars[o].eq[s] = q && canWear(q, o) ? old : 0; } e.nw = 0; } c.eq[s] = e ? e.u : 0; return true; }
  /** 着け替えたときの戦力の差 */
  gain(id, e) { const c = this.char(id), l = this.worn(id); while (l.length < 4) l.push(null); const a = power(total(id, c.lv, c.con, l)); l[e.s] = e; return power(total(id, c.lv, c.con, l)) - a; }
  /** 誰も着けていない物から、いちばん強くなる組み合わせを着ける */
  best(id, share) { let n = 0; for (let k = 0; k < 2; k++) for (const s of [0, 1, 2, 3]) { let b = null, g = 0; for (const e of this.d.gear) { if (e.s !== s || !canWear(e, id)) continue; const o = this.owner(e.u); if (o === id || (o && !(share && !this.d.party.includes(o)))) continue; const q = this.gain(id, e); if (q > g) { g = q; b = e; } } if (b) { this.wear(id, s, b); n++; } } return n; }
  /** 分解。着けている物と鍵を付けた物は残す */
  scrap(l) { let n = 0, k = 0; const S = new Set(l.filter((e) => !e.k && !this.owner(e.u)).map((e) => e.u)); this.d.gear = this.d.gear.filter((e) => { if (!S.has(e.u)) return true; n += eqOre(e); k++; return false; }); if (n) this.add({ ore: n }); return { n: k, ore: n }; }
  forge(e, n = 1) { let k = 0; while (k < n && e.e < MAXE) { const q = eqCost(e); if (!this.can(q)) break; this.add({ ore: -q.ore, coin: -q.coin }); e.e++; k++; } if (k) this.write(); return k; }
  // --- モンスター ---
  /** その人が連れているモンスター ('box' は預かり所の庭) */
  mons(id) { return id === 'box' ? this.d.mon.box : (this.d.mon.list[id] ||= []); }
  /** 庭も入れて、いま何体いるか */
  get owned() { return Object.values(this.d.mon.list).reduce((a, l) => a + l.length, 0) + this.d.mon.box.length; }
  /** u のモンスターと、連れている人 */
  mon(u) { const L = this.d.mon.list; for (const id in L) { const m = L[id].find((q) => q.u === u); if (m) return { m, id, i: L[id].indexOf(m) }; } const i = this.d.mon.box.findIndex((q) => q.u === u); return i >= 0 ? { m: this.d.mon.box[i], id: 'box', i } : null; }
  newMon(k, lv) { return makeMon(k, lv, this.d.mon.uid++); }
  /** 迎える。いっぱいなら false */
  addMon(id, m) { const l = this.mons(id); if (l.length >= (id === 'box' ? BOX : MMAX)) return false; l.push(m); this.d.mon.got++; this.d.mon.seen[m.k] = 1; if (this.dex(m.k, 2)) (this.d.mon.dxn ||= {})[m.k.split('_')[0]] = 1; if (l.length === 1 && id !== 'box') this.d.mon.act[id] = 0; return true; }
  /** 図鑑につける。v: 1 見た / 2 仲間にした。はじめて仲間にした種類なら true */
  dex(k, v = 1) { const D = this.d.mon.dex, i = String(k).split('_')[0], o = D[i] || 0; if (o >= v || !DEX.includes(i)) return false; D[i] = v; return v === 2; }
  /** 手放す。着けていた装備は持ち物へもどる */
  freeMon(u) { const o = this.mon(u); if (!o || o.m.lk) return; const l = this.mons(o.id), D = this.d.mon; l.splice(o.i, 1); if (o.id === 'box') return; if (D.act[o.id] >= l.length) D.act[o.id] = Math.max(0, l.length - 1); else if (D.act[o.id] > o.i) D.act[o.id]--; }
  /** 合体: 2 体が新しい 1 体になる。着けていた装備は持ち物へ。子は、親を連れていた人 (連れていなければ庭) のもとへ。戻り値 { m 子, id 行き先, nw はじめての組み合わせ, dx はじめての種類 } */
  fuse(ua, ub, o) {
    const A = this.mon(ua), B = this.mon(ub), D = this.d.mon; if (!A || !B || ua === ub || A.m.lk || B.m.lk) return null; const m = breed(A.m, B.m, D.uid++, o), key = pairKey(A.m.k, B.m.k), nw = !D.fz?.[key], w = [A, B].filter((x) => x.id !== 'box'), act = w.find((x) => (D.act[x.id] || 0) === x.i) || w[0], id = act?.id || 'box';
    m.w = 0; this.freeMon(ua); this.freeMon(ub); const l = this.mons(id); l.push(m); if (id !== 'box') D.act[id] = l.length - 1; (D.fz ||= {})[key] = 1; D.seen[m.k] = 1; D.fn = (D.fn || 0) + 1; const dx = this.dex(m.k, 2); if (dx) (D.dxn ||= {})[m.k.split('_')[0]] = 1; return { m, id, nw, dx, pa: [A.m, B.m], sd: [A.m, B.m].map((q) => this.sow(q, homeLand(q.k.split('_')[0]))) };
  }
  /** 還り種を土地にまく。土地ごとに新しい 12 輪までが咲き、新しい 3 輪が、野生の子に色や技をつたえる */
  sow(m, land) { const D = this.d.mon, s = { n: m.nm, k: m.k, lv: m.lv, p: colOf(m).map((c) => c.map((x) => Math.round(x * 1000) / 1000)), s: setOf(m).map((q) => (SK[q].el && !q.includes('@') ? `${q}@${elOfSk(q, m.k) || 'none'}` : q)), u: m.u, g: 1 }; D.sdn = (D.sdn || 0) + 1; this.plant(s, land); return s; }
  plant(s, land) { const l = ((this.d.mon.sd ||= {})[land] ||= []); l.push(s); while (l.length > 12) l.shift(); s.l = land; delete s.i; }
  /** まく土地を変える */
  reseed(s, land) { if (s.l === land || !LANDS.some((q) => q.id === land)) return; const l = this.d.mon.sd[s.l], i = l.indexOf(s); if (i >= 0) l.splice(i, 1); this.plant(s, land); }
  /** その組み合わせを、もう試したことがあるか */
  tried(a, b) { return !!this.d.mon.fz?.[pairKey(a, b)]; }
  /** ほかの人へ預ける。いっぱいなら、相手の u2 と入れ替える */
  handMon(u, to, u2) { const o = this.mon(u); if (!o || o.id === to) return false; const a = this.mons(o.id), b = this.mons(to); if (u2) { const j = b.findIndex((m) => m.u === u2); if (j < 0) return false; [a[o.i], b[j]] = [b[j], a[o.i]]; return true; } if (b.length >= (to === 'box' ? BOX : MMAX)) return false; const D = this.d.mon, keep = a[D.act[o.id] || 0]; b.push(a.splice(o.i, 1)[0]); if (o.id !== 'box') D.act[o.id] = Math.max(0, a.indexOf(keep)); return true; }
  nameMon(u, n) { const o = this.mon(u); n = cleanName(n); if (!o || !n) return false; o.m.nm = n; return true; }
  mg(u) { return u ? this.d.mon.gear.find((e) => e.u === u) || null : null; }
  mgWorn(m) { return (m.eq || []).map((u) => this.mg(u)); }
  mgOwner(u) { const L = this.d.mon.list; for (const id in L) for (const m of L[id]) if (m.eq.includes(u)) return m; return this.d.mon.box.find((m) => m.eq.includes(u)) || null; }
  newMg(f, r, o) { const D = this.d.mon, e = makeMg(f, r, D.uid++, o); if (r <= D.auto || D.gear.length >= MAXMG) { e.ore = eqOre(e); this.add({ ore: e.ore }); return e; } e.nw = 1; D.gear.push(e); return e; }
  wearMg(m, s, e) { const old = m.eq[s]; if (e) { if (e.s !== s + 10) return false; const o = this.mgOwner(e.u); if (o === m) return false; if (o) o.eq[s] = old; e.nw = 0; } m.eq[s] = e ? e.u : 0; return true; }
  scrapMg(l) { let n = 0, k = 0; const S = new Set(l.filter((e) => !e.k && !this.mgOwner(e.u)).map((e) => e.u)), D = this.d.mon; D.gear = D.gear.filter((e) => { if (!S.has(e.u)) return true; n += eqOre(e); k++; return false; }); if (n) this.add({ ore: n }); return { n: k, ore: n }; }
  /** 経験値。戻り値 { up, sk } */
  monXp(m, n) { return addXp(m, n); }
  add(o) { for (const k in o) { this.d.items[k] = Math.max(0, (this.d.items[k] || 0) + o[k]); if (USE.includes(k)) this.d.items[k] = Math.min(capOf(k), this.d.items[k]); } }
  can(o) { return Object.keys(o).every((k) => (this.d.items[k] || 0) >= o[k]); }
  levelUp(id, n = 1) { let k = 0; const c = this.d.chars[id]; while (k < n && c && c.lv < MAXLV) { const q = lvCost(c.lv); if (!this.can(q)) break; this.add({ note: -q.note, coin: -q.coin }); c.lv++; k++; } if (k) this.write(); return k; }
}
