// 途中で止まったことを覚えておく見張りと、メモリの使い方の段階
//  level 0: ふつう / 1: 前に止まったことがある (画質は「標準」まで) / 2: また止まった (画質は「軽い」)
//  lean  0: パソコン / 1: スマホ (細かすぎて見えない分の絵を小さく持つ) / 2: いちばん軽く
const LIVE = 'ech_live', MEM = 'ech_mem', BACK = 'ech_back', LOG = 'ech_log', FAST = 'ech_fast', AUTO = 'ech_auto', STEP = { ultra: 'high', high: 'mid', mid: 'low', low: 'low' };
const S = () => { try { return localStorage; } catch { return null; } }, W = () => { try { return sessionStorage; } catch { return null; } };
const get = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch { return null; } }, put = (s, k, v) => { try { if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch { /* 保存できない環境でも遊べる */ } };
export const guard = {
  ver: 34, sub: '', phone: matchMedia('(pointer: coarse)').matches, level: 0, died: false, on: false,
  /** 起動のとき: 前回が「遊んでいる最中に、終わりの合図なしで」終わっていたら、1 段軽くする */
  boot() { const l = get(S(), LIVE), m = get(S(), MEM); this.level = Math.min(2, m?.l || 0); if (m && this.level && (m.v !== this.ver || Date.now() - m.t > 2.6e8)) { /* 直した版に変わった・3 日ふつうに遊べた: 1 段戻してためす */ this.level--; this.keep(); } if (l && !l.dev && l.v === this.ver) { this.died = true; this.down(); } this.back = get(W(), BACK); put(W(), BACK, null); if (this.back && Date.now() - this.back.t > 90000) this.back = null; this.live(!document.hidden); },
  /** 見えているあいだだけ印を立てる。ふつうに閉じる・裏に回すと消えるので、残っていたら途中で落ちたとわかる */
  live(on) { this.on = on; put(S(), LIVE, on ? { t: Date.now(), v: this.ver } : null); },
  keep() { put(S(), MEM, this.level ? { l: this.level, t: Date.now(), v: this.ver } : null); }, down() { this.level = Math.min(2, this.level + 1); this.keep(); }, reset() { this.level = 0; put(S(), MEM, null); },
  get lean() { return this.level > 1 ? 2 : this.phone || this.level ? 1 : 0; },
  /** 決めた画質を、この端末で保てる所まで下げる */
  cap(q) { return this.level > 1 ? 'low' : this.level && q !== 'low' ? 'mid' : q; }, step: (q) => STEP[q] || 'mid',
  /** 読み直したあと、題名をとばして続きへ戻るための印。続けて失敗した回数も数える */
  /** できごとの控え (新しい 30 個)。描けなくなったときの画面に出して、原因をたどれるようにする。この端末の中だけに残る */
  note(t) { const L = this.log, m = String(t).slice(0, 300), z = L[L.length - 1]; if (z && z[1] === m) { z[0] = Date.now(); z[2] = (z[2] || 1) + 1; } else L.push([Date.now(), m]); put(S(), LOG, L.slice(-30)); }, get log() { const L = get(S(), LOG); return Array.isArray(L) ? L : []; },
  /** 描く細かさの段 (main.js の DYN)。落ち着いた段を覚えて、次はそこから始める。3 日たったら忘れる */
  dyn(q, k) { if (k === undefined) { const d = get(S(), 'ech_dyn'); return d && d.q === q && Date.now() - d.t < 2.6e8 ? Math.min(3, Math.max(0, d.k | 0)) : 0; } put(S(), 'ech_dyn', { q, k, t: Date.now() }); return k; },
  /** 3 日以内に描画が切れた端末では、毎秒 30 コマにする (画質は変えない。GPU の仕事が半分になる)。そのあとで、設定で 60 を選んだら従う */
  get slow() { const L = this.log.filter(([t, m]) => m.startsWith('切れた') && Date.now() - t < 2.6e8), z = L[L.length - 1]; return !!z && z[0] > (get(S(), FAST) || 0); }, fast() { put(S(), FAST, Date.now()); },
  /** 自動の読み直しは、ページをまたいで数えて 10 分に 2 回まで。遊べる時間が 3 分つづいたら、数えなおす */
  may() { const L = (get(S(), AUTO) || []).filter?.((t) => Date.now() - t < 600000) || []; if (L.length > 1) return false; put(S(), AUTO, [...L, Date.now()]); return true; }, fine() { put(S(), AUTO, null); },
  /** 見張りの絵: 描画の係 (ブラウザの GPU プロセス) ごと落ちると、この 2D の絵は消える・読めなくなる。係は生きていて描く命令だけが失敗したのなら、残る */
  canary() { try { const c = document.createElement('canvas'); c.width = c.height = 300; const x = (this.cn = c.getContext('2d')); x.fillStyle = '#f00'; x.fillRect(0, 0, 300, 300); } catch { this.cn = null; } },
  alive() { if (!this.cn) return ''; let k = false; try { k = this.cn.getImageData(5, 5, 1, 1).data[0] > 200; } catch { /* 読めない = 落ちた */ } this.cn.canvas.width = 1; this.cn = null; return k ? '係は生きている' : '係ごと落ちた'; },
  /** 控えを、読める文字にする */
  text(n = 16) { const T = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.toTimeString().slice(0, 8)}`; }; return [navigator.userAgent.replace(/^.*?\(|\).*?(Version\/\S+|$)/g, ' $1').trim().slice(0, 90), ...this.log.slice(-n).map(([t, m, k]) => T(t) + ' ' + m + (k ? ' ×' + k : ''))].join('\n'); },
  mark(k) { put(W(), BACK, { t: Date.now(), k, n: (this.back?.n || 0) + 1 }); },
};
