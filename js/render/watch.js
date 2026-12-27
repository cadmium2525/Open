// 描画の見張り: GPU がどこまで終えたかを「しるし」(fence) で追い、切れた瞬間に、どの描き方の途中だったのかを残す
//  deep: 前に切れたことがある端末だけ。描く物の種類ごとに命令を区切って送り、止まった所を細かく見分ける
const NAME = (o, m, site) => { let p = o; while (p) { if (p === site) return '闘技場'; p = p.parent; } const k = o.renderOrder; return k < 5 ? (m.name || 'ひとや木') : k < 8 ? '草花' : k < 11 ? '地面' : k < 100 ? '建物' : k < 910 ? '空' : k < 920 ? '水' : '光や粒'; };
export class Watch {
  constructor(r, deep, rest = []) { /* rest: 前に 2 回止まったので、この端末では休ませる描き方 */ this.rest = new Set(rest); this.r = r; this.gl = r.getContext(); this.deep = deep; this.q = []; this.f = 0; this.last = 0; this.dt = []; this.js = []; this.lag = {}; this.done = ''; this.site = null; if (deep) this._split(); }
  /** 描く物の種類が変わる所で区切る (本描きのあいだだけ) */
  _split() { const r = this.r, o = r.renderBufferDirect; r.renderBufferDirect = (cam, sc, geo, mat, obj, grp) => { if (this.main) { const n = NAME(obj, mat, this.site); if (this.rest.size && this.rest.has(n) && !this.keep?.()) return; if (n !== this.cur) { if (this.cur) this.mark(this.cur, 1); this.cur = n; } } return o.call(r, cam, sc, geo, mat, obj, grp); }; }
  /** いま、この描き方を休ませるか (遊んでいる外の景色だけ) */
  off1(n) { return this.rest.size > 0 && this.rest.has(n) && !this.keep?.(); }
  scene(on) { if (on) { this.main = this.deep; this.cur = ''; } else { this.main = false; this.mark(this.cur || '本描き', this.deep); } }
  /** ここまでの命令に、しるしをつける */
  mark(n, flush) { if (this.off || this.q.length > 90) return; const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; this.q.push({ s, n, t: performance.now(), f: this.f }); if (flush) gl.flush(); }
  /** 1 コマの始まり: 前までのしるしが済んだかを見る。ふだんはコマの終わりだけを見て、済まないときだけ、どこで止まっているかを順に見る */
  begin() {
    if (this.off) return; const now = performance.now(), Q = this.q, gl = this.gl; if (this.last && now - this.last < 1000) { this.dt.push(now - this.last); if (this.dt.length > 240) this.dt.shift(); } this.last = now; this.f++; const ok = (x) => gl.getSyncParameter(x.s, gl.SYNC_STATUS) === gl.SIGNALED;
    while (Q.length) { const f = Q[0].f; let e = 0; while (e < Q.length && Q[e].f === f) e++; const end = Q[e - 1]; if (ok(end)) { for (const x of Q.splice(0, e)) gl.deleteSync(x.s); this.done = `${end.f}:${end.n}`; const g = now - end.t; this.g = (this.g ?? g) * 0.9 + g * 0.1; this.gx = Math.max((this.gx || 0) * 0.995, g); continue; } if (this.deep || now - end.t > 90) while (Q.length && Q[0].f === f && ok(Q[0])) { const x = Q.shift(); gl.deleteSync(x.s); this.done = `${x.f}:${x.n}`; } break; }
  }
  /** 1 コマの終わり。js: 計算と命令出しにかかった時間 */
  end() { if (this.off) return; this.js.push(performance.now() - this.last); if (this.js.length > 240) this.js.shift(); }
  back() { this.q.length = 0; this.last = 0; }
  /** 控えに残す文 */
  text(diagnostic = false) {
    const st = (A) => { if (!A.length) return '-'; const s = [...A].sort((a, b) => a - b); return `${(A.reduce((a, b) => a + b, 0) / A.length).toFixed(0)}/${s[Math.floor(s.length * 0.95)].toFixed(0)}/${s[s.length - 1].toFixed(0)}`; }; const now = performance.now(), x = this.q[0];
    return `${diagnostic ? '未確認先頭' : '止まった所'} ${x ? `${x.n}(${x.f}) ${(now - x.t).toFixed(0)}ms前` : 'なし'} 済んだ所 ${this.done || 'なし'} 待ち ${this.q.slice(1, 9).map((y) => y.n).join(',')} コマ${st(this.dt)}ms 計算${st(this.js)}ms GPU${(this.g || 0).toFixed(0)}/${(this.gx || 0).toFixed(0)}ms${this.deep ? ' 細' : ''}`; }
}
