// セーブデータ (端末の localStorage。使えない環境ではその場かぎり)
import { CHARS, STARTERS, lvCost, MAXLV } from './data.js';
import { total, power, canWear, makeEq, eqCost, eqOre, MAXE, capOf, USE } from './items.js';
const KEY = 'echoria.v1';
const fresh = () => ({ v: 1, chars: Object.fromEntries(STARTERS.map((k) => [k, { lv: 1, con: 0 }])), party: [...STARTERS], items: { shard: 0, note: 0, coin: 0 }, g: { p5: 0, p4: 0, lost: false, n: 0, pick: 'ciel', hist: [] }, chests: {}, wps: {}, towers: {}, camps: {}, quest: 0, talked: -1, pos: null, hour: 8.2, boss: 0, stat: { kill: 0, time: 0 }, opt: { bgm: 0.8, se: 0.9, q: 'auto', sens: 1, fps: 60 }, seen: {}, gear: [], uid: 1, qk: 'heal1', auto: 1, dg: { best: 0, cps: [1], cur: null, first: {}, lords: {}, win: 0, runs: 0 } });
export const MAXG = 180; // 持てる装備の数
export class Save {
  constructor() { this.d = fresh(); this.had = false; try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); if (d.v === 1) { const f = fresh(); this.d = { ...f, ...d, items: { ...f.items, ...d.items }, g: { ...f.g, ...d.g }, opt: { ...f.opt, ...d.opt }, stat: { ...f.stat, ...d.stat }, dg: { ...f.dg, ...d.dg } }; for (const k in this.d.chars) if (!CHARS[k]) delete this.d.chars[k]; this.d.party = this.d.party.filter((k) => this.d.chars[k]).slice(0, 3); for (const k of STARTERS) if (this.d.party.length < 3 && !this.d.party.includes(k)) this.d.party.push(k); this.had = d.talked >= 0; } } } catch { /* 読めないときは最初から */ } }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); return true; } catch { return false; } }
  reset() { const o = this.d.opt; this.d = fresh(); this.d.opt = o; this.write(); }
  char(id) { return this.d.chars[id] || { lv: 1, con: 0 }; } has(id) { return !!this.d.chars[id]; }
  /** 能力。x: 迷宮の加護など、上乗せする割合 */
  stats(id, x) { const c = this.char(id); return total(id, c.lv, c.con, this.worn(id), x); }
  power(id) { return power(this.stats(id)); }
  // --- 装備 ---
  gear(u) { return u ? this.d.gear.find((e) => e.u === u) || null : null; }
  worn(id) { return (this.char(id).eq || []).map((u) => this.gear(u)); }
  /** 誰が着けているか */
  owner(u) { for (const k in this.d.chars) if (this.d.chars[k].eq?.includes(u)) return k; return null; }
  /** 装備を作って持ち物へ。いっぱいのときや、自動分解の設定より低いときは響鉱になる */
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
  add(o) { for (const k in o) { this.d.items[k] = Math.max(0, (this.d.items[k] || 0) + o[k]); if (USE.includes(k)) this.d.items[k] = Math.min(capOf(k), this.d.items[k]); } }
  can(o) { return Object.keys(o).every((k) => (this.d.items[k] || 0) >= o[k]); }
  levelUp(id, n = 1) { let k = 0; const c = this.d.chars[id]; while (k < n && c && c.lv < MAXLV) { const q = lvCost(c.lv); if (!this.can(q)) break; this.add({ note: -q.note, coin: -q.coin }); c.lv++; k++; } if (k) this.write(); return k; }
}
