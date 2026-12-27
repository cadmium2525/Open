// はじめて描く物の見張り (スマホだけ)
//  GPU は、はじめて描く物ごとに描き方を組み立てる。世界に入った瞬間に何十もの「はじめて」が重なると仕事が山になるし、そこで描画が切れても、どれのせいか分からない。だから、
//  1. はじめての物は、少しずつ順に出す (1 コマに数個。この端末で描いたことのない物は、もっとゆっくり)
//  2. 描画が切れたら、その直前にはじめて描いた物の名前を、控えに残す
//  3. それが飾り (userData.deco) なら、この版のあいだは描かない。呼ぶ側が、代わりの簡単な形を出す
//  無事に描けた物は端末が覚えておき、次からは待たせない
const KEY = 'ech_new', SAFE = 150, LATE = 45, GAP = 8; // これだけのコマ、切れずにいたら無事とみなす / 切れたとき、さかのぼって控えに残すコマの数 / 飾りを出す間隔
const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const hash = (s) => { let h = s.length; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };
const kind = (o, m) => { const k = o.renderOrder; return o.userData.deco || m.name || (k < 5 ? (o.isSkinnedMesh ? '人や生きもの' : '木や飾り') : k < 8 ? '草花' : k < 11 ? '地面' : k < 100 ? '建物' : k < 910 ? '空' : k < 920 ? '水' : '光や粒'); };
export class Debut {
  constructor(eng, ver) {
    this.e = eng; this.ver = ver; this.on = false; this.quick = true; this.f = 0; this.at = -9; this.n = 0; this.wait = this.left = this.waitD = 0; this.still = 0; this.src = new Map(); this.new = []; this.dirty = false; this.fresh();
    const d = get(); this.ok = new Set(d?.v === ver && Array.isArray(d.ok) ? d.ok : []); this.ng = d?.v === ver && d.ng && typeof d.ng === 'object' ? d.ng : {};
    const r = eng.r, draw = r.renderBufferDirect; r.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { if (obj !== eng.quad) { const id = geo.id * 131072 + mat.id; if (!this.seen.has(id) && !this.meet(id, geo, mat, obj)) return; obj._df = this.f; } draw.call(r, cam, sc, geo, mat, obj, grp); };
  }
  /** 描き方を組み立てなおす (描画の接続が戻ったとき) */
  fresh() { this.seen = new Set(); this.met = new Set(); this.no = new Set(); this.new.length = 0; }
  key(geo, mat) { let s = ''; for (const k in geo.attributes) { const a = geo.attributes[k], A = a.array || a.data?.array; s += k[0] + (A?.constructor.name || '')[0] + (A?.BYTES_PER_ELEMENT || '') + a.itemSize; } const t = (mat.fragmentShader || mat.type) + (mat.vertexShader || ''); let h = this.src.get(t); if (h === undefined) this.src.set(t, (h = hash(t))); return (hash(`${h}|${s}|${geo.index?.count || geo.attributes.position?.count || 0}|${mat.side}${mat.transparent ? 't' : ''}`) >>> 0).toString(36); }
  meet(id, geo, mat, obj) {
    if (this.no.has(id)) return false; const k = this.key(geo, mat); if (this.met.has(k)) { this.seen.add(id); return true; } const deco = obj.userData.deco; if (deco && this.ng[k]) { this.no.add(id); return false; } const old = this.ok.has(k);
    if (this.on && !(this.f - obj._df < 30)) { /* さっきまで見えていた物が、遠近で形を変えただけのときは待たせない (消えて見える)。知っている物は 1 コマに 6 つ。知らない物は、幕のうちは 4 つ、遊んでいるあいだは 2 コマに 1 つ (たくさんたまっているときは 2 つ、人の体は 3 つ)。飾りはいちばん後に、1 つだけで出す */ const go = old ? this.n < 6 : deco ? !this.left && this.f - this.at >= GAP : this.quick ? this.n < 4 : obj.isSkinnedMesh ? this.n < 3 : this.left > 14 ? this.n < 2 : this.n < 1 && this.f - this.at > 1; if (!go) { if (deco) this.waitD++; else this.wait++; return false; } this.n++; if (!old) this.at = this.f; }
    this.met.add(k); this.seen.add(id); if (!old) this.new.push({ k, f: this.f, n: `${this.e.shIndex >= 0 ? '影:' : ''}${kind(obj, mat)}(${mat.fragmentShader?.length || 0}/${geo.index?.count || 0})`, d: deco }); return true;
  }
  /** 1 コマの始まり */
  begin() { this.f++; this.still = this.wait + this.waitD ? 0 : this.still + 1; this.left = this.wait; this.wait = this.waitD = this.n = 0; this.on = true; let c = 0; while (this.new.length && this.f - this.new[0].f > SAFE) { this.ok.add(this.new.shift().k); c++; } if (c) this.dirty = true; if (this.dirty && (!this.new.length || this.f % 600 === 0)) this.save(); }
  end() { this.on = false; }
  /** 順番待ちが残っていないか */
  calm() { return this.still > 2; }
  save() { this.dirty = false; try { localStorage.setItem(KEY, JSON.stringify({ v: this.ver, ok: [...this.ok].slice(-4000), ng: this.ng })); } catch { /* 覚えられない環境でも遊べる */ } }
  /** もう描いたことがあるか (この起動で) */
  known(o) { return this.seen.has(o.geometry.id * 131072 + o.material.id); }
  bad(n) { return Object.values(this.ng).includes(n); }
  /** 切れた: 直前にはじめて描いた物を、新しい順に。blame: 裏に回したせいではない */
  lost(blame) { const L = this.new.filter((x) => this.f - x.f <= LATE).reverse(); if (blame) for (const x of L) if (x.d && this.f - x.f < GAP + 4) this.ng[x.k] = x.d; this.save(); const T = L.slice(0, 7).map((x) => `${x.n}${this.f - x.f}コマ前`).join(' '); return `直前にはじめて描いた物: ${T || 'なし'}${L.length > 7 ? ` ほか${L.length - 7}` : ''}`; }
}
