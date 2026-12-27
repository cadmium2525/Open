// 比較試験用。通常の描画履歴と混ぜない。セーブの形式には触らない。
const mode = new URLSearchParams(location.search).get('ios') ?? 'entry';
export const trial = ['trace','quiet','pace','fixed','spread','still','safe','entry','fly','ground'].includes(mode) ? mode : 'entry';
const prefix = trial ? 'echoria_12c_' : '';
// 途中で止まったことを覚えておく見張りと、メモリの使い方の段階
//  level 0: ふつう / 1: 前に止まったことがある (画質は「標準」まで) / 2: また止まった (画質は「軽い」)
//  lean  0: パソコン / 1: スマホ (細かすぎて見えない分の絵を小さく持つ) / 2: いちばん軽く
const LIVE = prefix + 'ech_live', MEM = prefix + 'ech_mem', BACK = prefix + 'ech_back', LOG = prefix + 'ech_log', STEP = { ultra: 'high', high: 'mid', mid: 'low', low: 'low' };
const S = () => { try { return localStorage; } catch { return null; } }, W = () => { try { return sessionStorage; } catch { return null; } };
const get = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch { return null; } }, put = (s, k, v) => { try { if (v === null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); } catch { /* 保存できない環境でも遊べる */ } };
export const guard = {
  ver: 33, sub: '-12c', phone: matchMedia('(pointer: coarse)').matches, level: 0, died: false, on: false,
  /** 起動のとき: 前回が「遊んでいる最中に、終わりの合図なしで」終わっていたら、1 段軽くする */
  boot() { const l = get(S(), LIVE), m = get(S(), MEM); this.level = Math.min(2, m?.l || 0);
    if (trial) {
      this.level = 0; // テストごとに同じ画質で起動
      this.back = null;
      return;
    } if (m && this.level && (m.v !== this.ver || Date.now() - m.t > 2.6e8)) { /* 直した版に変わった・3 日ふつうに遊べた: 1 段戻してためす */ this.level--; this.keep(); } if (l && !l.dev && l.v === this.ver) { this.died = true; this.down(); } this.back = get(W(), BACK); put(W(), BACK, null); if (this.back && Date.now() - this.back.t > 90000) this.back = null; this.live(!document.hidden); },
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
  dyn(q, k) { if (trial && k !== undefined) return k; if (k === undefined) { const d = get(S(), prefix + 'ech_dyn'); return d && d.q === q && Date.now() - d.t < 2.6e8 ? Math.min(3, Math.max(0, d.k | 0)) : 0; } put(S(), prefix + 'ech_dyn', { q, k, t: Date.now() }); return k; },
  /** 3 日以内に、描いている途中で切れたことがあるか */
  get torn() { return this.log.some(([t, m]) => m.startsWith('切れた') && Date.now() - t < 2.6e8); },
  /** 同じ描き方の途中で 2 回止まっていたら、この端末では、それを休ませて遊べるようにする (直した版が出たら忘れる) */
  get sore() { const c = {}; let v = ''; for (const [t, m, k] of this.log) { const b = /^起動 (v\S+)/.exec(m), x = /^止まった所 ([^(]+)\((\d+)\) (\d+)ms/.exec(m); if (b) v = b[1]; if (x && v === 'v' + this.ver + this.sub && Date.now() - t < 2.6e8) c[x[1]] = (c[x[1]] || 0) + (k || 1); } return ['闘技場', '草花', '水', '建物', '光や粒', '影', '空の下ごしらえ'].filter((n) => c[n] > 1); },
  /** 見張りの絵: 描画の係 (ブラウザの GPU プロセス) ごと落ちると、この 2D の絵は消える・読めなくなる。係は生きていて描く命令だけが失敗したのなら、残る */
  canary() { try { const c = document.createElement('canvas'); c.width = c.height = 300; const x = (this.cn = c.getContext('2d')); x.fillStyle = '#f00'; x.fillRect(0, 0, 300, 300); } catch { this.cn = null; } },
  alive() { if (!this.cn) return ''; let k = false; try { k = this.cn.getImageData(5, 5, 1, 1).data[0] > 200; } catch { /* 読めない = 落ちた */ } this.cn.canvas.width = 1; this.cn = null; return k ? '係は生きている' : '係ごと落ちた'; },
  /** 控えを、読める文字にする */
  text(n = 16) { const T = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.toTimeString().slice(0, 8)}`; }; return [navigator.userAgent.replace(/^.*?\(|\).*?(Version\/\S+|$)/g, ' $1').trim().slice(0, 90), ...this.log.slice(-n).map(([t, m, k]) => T(t) + ' ' + m + (k ? ' ×' + k : ''))].join('\n'); },
  mark(k) { put(W(), BACK, { t: Date.now(), k, n: (this.back?.n || 0) + 1 }); },
};
