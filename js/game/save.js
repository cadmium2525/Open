// セーブデータ (端末の localStorage。使えない環境ではその場かぎり)
import { CHARS, STARTERS, statAt, lvCost, MAXLV } from './data.js';
const KEY = 'echoria.v1';
const fresh = () => ({ v: 1, chars: Object.fromEntries(STARTERS.map((k) => [k, { lv: 1, con: 0 }])), party: [...STARTERS], items: { shard: 0, note: 0, coin: 0 }, g: { p5: 0, p4: 0, lost: false, n: 0, pick: 'ciel', hist: [] }, chests: {}, wps: {}, towers: {}, camps: {}, quest: 0, talked: -1, pos: null, hour: 8.2, boss: 0, stat: { kill: 0, time: 0 }, opt: { bgm: 0.8, se: 0.9, q: 'auto', sens: 1, fps: 60 }, seen: {} });
export class Save {
  constructor() { this.d = fresh(); this.had = false; try { const s = localStorage.getItem(KEY); if (s) { const d = JSON.parse(s); if (d.v === 1) { const f = fresh(); this.d = { ...f, ...d, items: { ...f.items, ...d.items }, g: { ...f.g, ...d.g }, opt: { ...f.opt, ...d.opt }, stat: { ...f.stat, ...d.stat } }; for (const k in this.d.chars) if (!CHARS[k]) delete this.d.chars[k]; this.d.party = this.d.party.filter((k) => this.d.chars[k]).slice(0, 3); for (const k of STARTERS) if (this.d.party.length < 3 && !this.d.party.includes(k)) this.d.party.push(k); this.had = d.talked >= 0; } } } catch { /* 読めないときは最初から */ } }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); return true; } catch { return false; } }
  reset() { const o = this.d.opt; this.d = fresh(); this.d.opt = o; this.write(); }
  char(id) { return this.d.chars[id] || { lv: 1, con: 0 }; } has(id) { return !!this.d.chars[id]; }
  stats(id) { const c = this.char(id); return statAt(id, c.lv, c.con); }
  add(o) { for (const k in o) this.d.items[k] = Math.max(0, (this.d.items[k] || 0) + o[k]); }
  can(o) { return Object.keys(o).every((k) => (this.d.items[k] || 0) >= o[k]); }
  levelUp(id, n = 1) { let k = 0; const c = this.d.chars[id]; while (k < n && c && c.lv < MAXLV) { const q = lvCost(c.lv); if (!this.can(q)) break; this.add({ note: -q.note, coin: -q.coin }); c.lv++; k++; } if (k) this.write(); return k; }
}
