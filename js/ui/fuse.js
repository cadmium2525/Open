// 合体の画面: 2 体を選ぶ → 生まれる子を思いうかべる → 受けつぐ技・奥義・色・印・声を選ぶ。誕生の場面と、還り種を植える土地の小窓も
import { ic } from './icons.js';
import { CHARS, ELEMENTS, TONE } from '../game/data.js';
import { LANDS, homeLand } from '../data/world.js';
import { FAM, DEX } from '../zoo/data.js';
import { wear } from '../zoo/fuse.js';
import { split, spName, fuse, heirs, heirUlts, setOf, ultOf, carry, elOfSk, colOf, tlMix, tlMul, famOf, FLV, SK, NAT, MLV, ULV } from '../game/mons.js';
import { hueOf } from '../game/birth.js';
import { face, mpic } from './mon.js';
import { sil } from './dex.js';
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const $ = (s, e) => e.querySelector(s), $$ = (s, e) => [...e.querySelectorAll(s)], UI = new URL('../../assets/ui/', import.meta.url).href, FK = Object.keys(FAM);
/** 土地の色 */
export const LC = { hill: '#7fb24a', lake: '#4aa8cf', sakura: '#f08fb0', autumn: '#e08a35', coast: '#36b7a8', snow: '#9fb8e0', garden: '#8b6bc4' };
/** 親の印 (族ごと) */
export const MARKN = { puru: 'しずく', kemono: '耳', hane: '翼', ryu: '角', mizu: 'ひれ', mushi: '触角', kusaki: 'ふた葉', rei: '人魂', ishi: '結晶', yoroi: '房かざり', kara: 'ぜんまい', hoshi: '光の輪' };
const hx = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) ** (1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');
const ec = (k) => { const e = split(k).el; return e ? ELEMENTS[e].c : '#e9e2cf'; };
const dots = (p) => `<span class="pdt">${p.map((c) => `<u style="background:${hx(c)}"></u>`).join('')}</span>`;
/** 音の札 */
export const snd = (e) => (e ? `<span class="snd" style="--c:${ELEMENTS[e].c}">${TONE[e].s}</span>` : '<span class="snd w">白</span>');
/** 能力の伸び。親のほうが高いときは、親の数字も見せる */
const pc = (n) => Math.round((tlMul(n || 1) - 1) * 100), tlc = (x, y) => { const p = Math.max(pc(x.tl), pc(y.tl)), c = pc(tlMix(x, y)); return `<span class="tl ${c < p ? 'dn' : ''}">${p ? `能力 親+${p}% → 子+${c}%` : `能力 +${c}%`}</span>`; };
const SORT = ['強い順', '来た順', '族ごと'];
export const FUSEUI = {
  /** 合体の画面。a: { a, b } 選んである子の番号 */
  s_fuse(a = {}) {
    const g = this.g, S = g.save, D = S.d.mon; if (D.fu === 1) D.fu = 2; const own = (k) => (D.dex[k] || 0) >= 2; let U = [a.a || 0, a.b || 0], step = 0, flt = '', O = null;
    const all = () => [...Object.keys(D.list).filter((id) => CHARS[id]).flatMap((id) => D.list[id].map((m) => ({ m, id }))), ...D.box.map((m) => ({ m, id: 'box' }))]; const L = all(), of = (u) => L.find((x) => x.m.u === u)?.m || null, ng = (m) => (m.lk ? 'お守り' : m.lv < FLV ? `Lv.${FLV}から` : ''); U = U.map((u) => (of(u) && !ng(of(u)) ? u : 0));
    const e = el(`<div class="scr bg fzs"><svg class="stv" viewBox="0 0 1000 100" preserveAspectRatio="none"></svg>${this.head('合体', `<button class="pill gn">${ic('tree')}系譜</button>`)}<div class="fzt"></div><div class="fzb"></div><div class="fzf"></div></div>`); this.bindX(e, () => (step ? go(0) : a.from === 'cradle' ? g.closeMenu() : g.openMenu(a.from || 'menu', a.arg))); this.tap($('.gn', e), () => g.openMenu('tree', { from: 'fuse', a: U[0], b: U[1], f0: { from: a.from, arg: a.arg } }));
    const P = () => U.map(of), go = (s) => { step = s; $('.fzb', e).scrollTop = 0; draw(); };
    /** 受けつぐものの、はじめの選び: 親がいま使っている技から、かわるがわる 3 つ */
    const init = () => { const [x, y] = P(), t = fuse(x.k, y.k).t, H = heirs(x, y).map((q) => q.s), q = [setOf(x).map((s) => carry(s, x.k, t)), setOf(y).map((s) => carry(s, y.k, t))], sk = []; for (let i = 0; i < 6 && sk.length < 3; i++) { const s = q[i % 2][i >> 1]; if (s && H.includes(s) && !sk.includes(s)) sk.push(s); } O = { sk, or: [...sk], ul: ultOf(t), col: 0, mk: 0, nt: 0 }; };
    // ---------------- 上: 2 体と、生まれる子 ----------------
    const top = () => {
      const [x, y] = P(), r = x && y ? fuse(x.k, y.k) : null, kn = r && own(r.k), ca = x ? hueOf(x) : [0.6, 0.55, 0.8], cb = y ? hueOf(y, ca) : [0.6, 0.55, 0.8], pal = r && O?.col ? wear(colOf(P()[O.col - 1]), r.t) : null;
      const side = (m, i) => `<button class="pa ${m ? '' : 'emp'} ${!step && !m && (i === 0 || U[0]) ? 'now' : ''}" data-p="${i}" style="--c:${hx(i ? cb : ca)};--ec:${m ? ec(m.k) : 'transparent'}"><span class="f">${m ? face(m) : ic('paw')}</span><b style="--n:${Math.max(5, m ? m.nm.length : 0)}">${m ? m.nm : i ? 'もう1体' : '1体目'}</b><small>${m ? `Lv.${m.lv}` : '選ぶ'}</small></button>`;
      const T = $('.fzt', e); T.style.setProperty('--ca', hx(ca)); T.style.setProperty('--cb', hx(cb)); T.classList.toggle('two', !!r);
      T.innerHTML = `<svg class="rb" viewBox="0 0 390 170" preserveAspectRatio="none">${[0, 1].map((i) => [0, 1, 2, 3, 4].map((k) => { const o = (k - 2) * 5; return `<path d="${i ? `M330 ${74 + o}C290 ${20 + o} 250 ${30 + o * 0.8} 232 ${86 + o * 0.4}` : `M60 ${74 + o}C100 ${20 + o} 140 ${30 + o * 0.8} 158 ${86 + o * 0.4}`}" stroke="var(--c${i ? 'b' : 'a'})"/>`; }).join('')).join('')}</svg>${side(x, 0)}<div class="ch ${r ? (kn ? 'kn' : 'un') : ''}"><span class="eg"><i>${r ? (kn ? face({ k: r.t, pal }) : sil(r.k)) : ''}</i></span><b style="--n:${Math.max(5, r && kn ? spName(r.t).length : 0)}">${r ? (kn ? spName(r.t) : '？？？') : ''}</b></div>${side(y, 1)}<div class="nfo">${r ? `${S.tried(x.k, y.k) ? '' : '<i class="nwt">はじめて</i>'}<span>${FAM[r.f].n}</span>${snd(r.el)}${tlc(x, y)}` : x ? '小さな影は、合わせたときに生まれる子です' : `Lv.${FLV}以上の2体を選びます`}</div>`;
      $$('.pa', T).forEach((b) => this.tap(b, () => { const i = +b.dataset.p; if (step) { go(0); return; } if (!U[i]) return; U[i] = 0; if (!i) U = [U[1], 0]; O = null; draw(); }));
    };
    // ---------------- 1. 2 体を選ぶ ----------------
    const list = (B, F) => {
      const [x, y] = P(), fs = [...new Set(L.map((q) => famOf(q.m.k)))].sort((p, q) => FK.indexOf(p) - FK.indexOf(q)), so = D.fso || 0, K = (q) => DEX.indexOf(split(q.m.k).kind), C = L.filter((q) => !flt || famOf(q.m.k) === flt).map((q, i) => ({ ...q, i })).sort((p, q) => !!ng(p.m) - !!ng(q.m) || (so === 0 ? q.m.lv - p.m.lv : so === 1 ? q.i - p.i : K(p) - K(q)) || p.i - q.i), n = L.filter((q) => !ng(q.m)).length;
      B.innerHTML = `<div class="nbt"><button class="pill srt">${ic('swap')}${SORT[so]}</button><div class="nbf"><button data-f="" class="${flt ? '' : 'sel'}">すべて ${L.length}</button>${fs.map((f) => `<button data-f="${f}" class="${flt === f ? 'sel' : ''}" style="--fc:${FAM[f].c}"><u></u>${FAM[f].n}</button>`).join('')}</div></div>${n < 2 ? `<p class="non">Lv.${FLV}以上のモンスターが2体いると、合体できます。連れて歩くか、甘い木の実を食べさせて育てましょう。</p>` : ''}<div class="nbl fz">${C.map(({ m, id }) => { const no = ng(m), i = U.indexOf(m.u), r = x && !y && !no && i < 0 ? fuse(x.k, m.k) : null; return `<button data-u="${m.u}" class="${i >= 0 ? 'sel' : ''} ${no ? 'lo' : ''}" style="--ec:${ec(m.k)}"><span class="f">${face(m)}${id === 'box' ? '' : `<img src="${UI}${id}_i.webp" alt="${CHARS[id].n}">`}</span><b>${m.nm}</b><small>${no || `Lv.${m.lv}`}</small>${i >= 0 ? `<em>${i + 1}</em>` : ''}${r ? `<span class="rs ${own(r.k) ? '' : 'un'} ${S.tried(x.k, m.k) ? '' : 'nw'}">${own(r.k) ? mpic(r.t) : sil(r.k)}</span>${r.k === split(x.k).kind || r.k === split(m.k).kind ? '<span class="eqs">同じ姿</span>' : ''}${r.k === D.pin ? ic('flag', 'fg') : ''}` : ''}</button>`; }).join('')}</div>`;
      this.tap($('.srt', B), () => { D.fso = (so + 1) % 3; draw(); }); $$('.nbf button', B).forEach((b) => this.tap(b, () => { flt = b.dataset.f; draw(); }));
      $$('.nbl button', B).forEach((b) => this.tap(b, () => { const u = +b.dataset.u, m = of(u), i = U.indexOf(u); if (ng(m)) { this.toast(m.lk ? `${m.nm}は、お守りをつけているので、合体に出せません` : `${m.nm}は、まだ合体できません（Lv.${FLV}から）`); g.audio.se('ui_err', { vol: 0.5 }); return; } if (i >= 0) { U[i] = 0; if (!i) U = [U[1], 0]; } else if (!U[0]) U[0] = u; else U[1] = u; O = null; g.audio.se(U[0] && U[1] ? 'fz_str' : 'ui_tap', { vol: 0.6, vary: 0 }); draw(); }, null));
      F.innerHTML = `<button class="btn nx" ${x && y ? '' : 'disabled'}>受けつぐものを選ぶ</button>`; this.tap($('.nx', F), () => { if (!O) init(); go(1); });
    };
    // ---------------- 2. 受けつぐもの ----------------
    const heir = (B, F) => {
      const [x, y] = P(), r = fuse(x.k, y.k), H = heirs(x, y).sort((p, q) => O.or.includes(q.s) - O.or.includes(p.s)), N = heirUlts(x, y), who = (i) => (i === 2 ? 'ふたり' : i < 0 ? 'この種類' : [x, y][i].nm), cu = (i) => `--c:${i === 2 || i < 0 ? 'var(--ink2)' : hx([hueOf(x), hueOf(y, hueOf(x))][i])}`;
      const row = (s, f, on, k) => { const q = SK[s], n = q.k ? Math.round(q.k * (q.N || (q.wv ? q.wv.reduce((z, w) => z + w.n, 0) : q.seg?.length) || 1) * 100) : 0, z = elOfSk(s, r.t); return `<button class="skr hr ${on ? 'on' : ''}" data-${k}="${s}"><span class="em">${ic(q.ic || 'claw')}</span><span class="tx"><b>${q.n}</b><small>${n ? `威力 ${n}` : ''}${n && q.cd ? '・' : ''}${q.cd ? `待ち時間 ${q.cd}秒` : ''}</small><i>${q.d}</i></span><span class="rt">${z ? snd(z) : ''}<u style="${cu(f)}">${who(f)}</u></span></button>`; };
      const opt = (k, l) => `<div class="fzo">${l.map(([v, h, n, d]) => `<button data-k="${k}" data-v="${v}" class="${O[k] === v ? 'sel' : ''}">${h}<b>${n}</b>${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div>`, gl = Math.min(MLV, Math.round((x.lv + y.lv) / 2));
      B.innerHTML = `<h4>受けつぐ技<small>${O.sk.length} / ${Math.min(3, H.length)}</small></h4><div class="skl">${H.map((q) => row(q.s, q.from, O.sk.includes(q.s), 's')).join('')}</div>${N.length > 1 ? `<h4>奥義<small>Lv.${ULV}でおぼえる</small></h4><div class="skl">${N.map((q) => row(q.s, q.from, O.ul === q.s, 'u')).join('')}</div>` : ''}
        <h4>体の色</h4>${opt('col', [[0, dots(colOf({ k: r.t })), 'この種類'], [1, dots(wear(colOf(x), r.t)), x.nm], [2, dots(wear(colOf(y), r.t)), y.nm]])}<h4>親の印<small>体のどこかに、親ゆずりのかざりがつく</small></h4>${opt('mk', [[0, '', 'なし'], [1, `<i class="mkd" style="background:${hx(colOf(x)[0])}"></i>`, MARKN[famOf(x.k)], x.nm], [2, `<i class="mkd" style="background:${hx(colOf(y)[0])}"></i>`, MARKN[famOf(y.k)], y.nm]])}
        <h4>声<small>育ちかたのくせ</small></h4>${opt('nt', [[0, '', NAT[x.nt].n, `${x.nm}　${NAT[x.nt].d}`], [1, '', NAT[y.nt].n, `${y.nm}　${NAT[y.nt].d}`]])}<p class="non">Lv.1で生まれます。Lv.${gl}までは、親ゆずりで2倍はやく育ちます。「能力 +%」は、野生の子とくらべた強さです。2体のまんなかに、育てたレベルのぶんが足されます。</p>`;
      $$('[data-s]', B).forEach((b) => this.tap(b, () => { const s = b.dataset.s, i = O.sk.indexOf(s); if (i >= 0) O.sk.splice(i, 1); else if (O.sk.length >= 3) { this.toast('受けつげる技は3つまで。先に、どれかを外してください'); return; } else O.sk.push(s); draw(); })); $$('[data-u]', B).forEach((b) => this.tap(b, () => { O.ul = b.dataset.u; draw(); })); $$('.fzo button', B).forEach((b) => this.tap(b, () => { O[b.dataset.k] = +b.dataset.v; draw(); }));
      F.innerHTML = '<button class="btn g rev">選びなおす</button><button class="btn go">合体する</button>'; this.tap($('.rev', F), () => go(0), 'ui_back'); this.tap($('.go', F), () => ask(x, y));
    };
    const ask = async (x, y) => {
      if (g.garden.fzBusy()) return; const w = [x, y].some((m) => S.mgWorn(m).some(Boolean)), n = Math.min(3, heirs(x, y).length); if (!(await this.dialog('合体しますか？', `<div class="fzc">${[x, y].map((m) => `<span class="f" style="--ec:${ec(m.k)}">${face(m)}</span>`).join('')}</div><p>${x.nm}と${y.nm}は<b>還り種</b>になり、野に花を咲かせます。<b class="wn">2体は、もとにはもどりません。</b></p>${O.sk.length < n ? `<p class="wn">受けつぐ技は、あと${n - O.sk.length}つ選べます。</p>` : ''}${w ? '<p>着けている装備は、持ち物にもどります。</p>' : ''}`, [['やめる', 0, 'g'], ['合体する', 1]]))) return;
      const r = S.fuse(x.u, y.u, { sk: O.sk, ul: O.ul, col: O.col, mk: O.mk, nt: O.nt }); if (!r) return; if (D.pin && split(r.m.k).kind === D.pin) delete D.pin; S.write(); g.birth.due = r.m; await g.closeMenu(); g.birth.play(r);
    };
    const draw = () => { const B = $('.fzb', e), sc = B.scrollTop, fx = $('.nbf', B)?.scrollLeft || 0; if (step && !(U[0] && U[1])) step = 0; e.classList.toggle('s2', !!step); top(); (step ? heir : list)(B, $('.fzf', e)); B.scrollTop = sc; const N = $('.nbf', B); if (N) N.scrollLeft = fx; };
    if (U[0] && U[1]) init(); draw(); return e;
  },
  /** 誕生の場面の、字幕と「とばす」 */
  birthUi(skip) { const e = el('<div class="brs"><p class="bcap"></p><button class="pill bsk">とばす</button></div>'), b = $('.bsk', e); this.tap(b, () => { b.hidden = true; skip(); }); this.ov.append(e); return { cap: $('.bcap', e), end: () => e.remove() }; },
  /** 還り花にふれたとき */
  flower(s, on, land) { return this.dialog(`${s.n}の花`, `<div class="fzc"><span class="f" style="--ec:${ec(s.k)}">${face({ k: s.k, pal: s.p })}</span></div><p style="text-align:center">${spName(s.k)}　Lv.${s.lv}</p>${on ? `<p style="text-align:center">${land}で生まれる野生の子に、色と技をつたえています。</p><div class="bsk3">${s.s.map((q) => `<span>${ic(SK[q].ic || 'claw')}${SK[q].n}</span>`).join('')}</div>` : '<p style="text-align:center">風にゆれて、小さく歌っています。</p>'}`, [['閉じる', 0, 'g']]); },
  /** 還り種を植える土地を選ぶ。返り値: 土地の id が 2 つ */
  seedTo(r) {
    return new Promise((res) => {
      const D = this.g.save.d.mon, to = r.sd.map((s) => s.l), hm = r.pa.map((m) => homeLand(split(m.k).kind)); let i = 0;
      const e = el('<div class="dlg nmd jn sdd"><div><h3>還り種を、どこへ？</h3><p class="nc">その土地で花になり、野生の子に色や技をつたえます。</p><div class="sdr"></div><div class="sdl"></div><div class="r"><button class="btn ok">風にのせる</button></div></div></div>');
      const n = (l, k) => (D.sd?.[l] || []).filter((s) => !r.sd.includes(s)).length + to.filter((t, j) => t === l && j !== k).length;
      const draw = () => {
        $('.sdr', e).innerHTML = r.pa.map((m, j) => `<button data-j="${j}" class="${j === i ? 'sel' : ''}"><span class="f" style="--ec:${ec(m.k)}">${face(m)}</span><span><b>${m.nm}</b><small style="--c:${LC[to[j]]}"><u></u>${LANDS.find((l) => l.id === to[j]).name}</small></span></button>`).join('');
        $('.sdl', e).innerHTML = LANDS.map((l) => `<button data-l="${l.id}" class="${to[i] === l.id ? 'sel' : ''}" style="--c:${LC[l.id]}"><u></u><b>${l.name}</b><small>${hm[i] === l.id ? 'ふるさと' : n(l.id, i) ? `花 ${n(l.id, i)}輪` : ''}</small></button>`).join('');
        $$('.sdr button', e).forEach((b) => this.tap(b, () => { i = +b.dataset.j; draw(); })); $$('.sdl button', e).forEach((b) => this.tap(b, () => { to[i] = b.dataset.l; draw(); }));
      };
      draw(); this.tap($('.ok', e), () => { e.remove(); this.dlg = null; res(to); }); this.ov.append(e); this.dlg = e;
    });
  },
};
