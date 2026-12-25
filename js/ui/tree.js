// 系譜の画面: どの 2 体から、だれが生まれるか。生まれる子から親へ、親からそのまた親へと、さかのぼって計画を立てる。族の表・還り花の名簿・その子の家系図も
import { ic } from './icons.js';
import { CHARS, ELEMENTS, TONE } from '../game/data.js';
import { LANDS, NESTS } from '../data/world.js';
import { FAM, DEX, ZOO } from '../zoo/data.js';
import { waysTo, famMix, PIT, SPECIAL, isSky } from '../zoo/fuse.js';
import { split, spName, fuse, famOf, homeOf, FLV, MK } from '../game/mons.js';
import { topKnow, cupOf } from '../colo/cups.js';
import { face, mpic } from './mon.js';
import { sil } from './dex.js';
import { snd, LC } from './fuse.js';
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const $ = (s, e) => e.querySelector(s), $$ = (s, e) => [...e.querySelectorAll(s)], FK = Object.keys(FAM), LF = Object.fromEntries(FK.map((f) => [f, DEX.filter((k) => famOf(k) === f)]));
/** 族をあらわす 1 文字 */
const F1 = { puru: 'ぷる', kemono: '獣', hane: '羽', ryu: '竜', mizu: '水', mushi: '虫', kusaki: '草', rei: '霊', ishi: '石', yoroi: '鎧', kara: '機', hoshi: '星' };
const fam = (f, c = '') => `<span class="fm ${c} ${f === 'puru' ? 'l2' : ''}" style="--fc:${f ? FAM[f].c : 'transparent'}">${f ? F1[f] : '？'}</span>`;
const SPC = new Set(SPECIAL.map((x) => x[2])), ecOf = (k) => { const e = split(k).el; return e ? ELEMENTS[e].c : '#e9e2cf'; };
/** 2 つの音の組のうち、まんなかがその音になるもの (同じ音どうしをのぞく) */
const mids = (e) => { const t = PIT.indexOf(e), o = []; PIT.forEach((a, i) => PIT.slice(i + 1).forEach((b, j) => { if (Math.ceil((i + i + 1 + j) / 2) === t) o.push([a, b]); })); return o; };
export const TREEUI = {
  /** 主の作り方がわかったあとの図: 親の名前とすみか。合体で生む親は、そのまた親まで。o.lite: 押せない・親だけ */
  rcChart(k, o = {}) {
    const D = this.g.save.d.mon, st = (q) => D.dex[q] || 0, own = new Set([...D.box, ...Object.values(D.list).flat()].map((m) => split(m.k).kind)), T = o.lite ? 'span' : 'button';
    const wild = (q) => NESTS.some((c) => c.mobs.some((x) => x[0].split('_')[0] === q)) || !ZOO[q], at = (i, t, c = '') => `<small class="hb ${c}">${ic(i)}<span>${t}</span></small>`;
    const from = (q) => { const h = ZOO[q]?.hab || ''; return wild(q) ? at('map', h || '島のあちこち') : /楽堂/.test(h) ? at('map', h) : at('fuse', waysTo(q).sp ? '合体で生む' : `${FAM[famOf(q)].n}の合体`, 'fu'); };
    const nd = (q) => `<${T} data-q="${q}" class="rnd1${own.has(q) ? ' hv' : ''}" style="--ec:${st(q) ? ecOf(homeOf(q)) : 'var(--tl)'}"><span class="f${st(q) ? '' : ' un'}">${st(q) ? mpic(homeOf(q)) : sil(q)}</span><b>${spName(q)}</b>${from(q)}</${T}>`;
    return `<div class="rch${o.lite ? ' lt' : ''}">${waysTo(k).sp.map((q) => { const v = !o.lite && !wild(q) && waysTo(q).sp; return `<div>${nd(q)}${v ? `<i class="dn">${ic('back')}</i><div class="c2">${v.map(nd).join('<s>×</s>')}</div>` : ''}</div>`; }).join('<s>×</s>')}</div>`;
  },
  s_tree(a = {}) {
    if (a.m) return this.famTree(a);
    const g = this.g, S = g.save, D = S.d.mon, st = (k) => D.dex[k] || 0, path = a.ks ? [...a.ks] : a.k ? [a.k] : [], top = a.top ?? !a.k; /* top: 一覧から入った */ let tab = a.tab || 'ls', ff = a.ff || 'puru';
    const own = [...Object.keys(D.list).filter((id) => CHARS[id]).flatMap((id) => D.list[id]), ...D.box], ok = own.filter((m) => !m.lk), rd = ok.filter((m) => m.lv >= FLV);
    /** いまの仲間だけで、いますぐ生まれる種類 → その組 */
    const now = new Map(); rd.forEach((x, i) => rd.slice(i + 1).forEach((y) => { const k = fuse(x.k, y.k).k; (now.get(k) || now.set(k, []).get(k)).push([x, y]); }));
    /** 見つけた、族の組み合わせ */
    const fd = new Set(); for (const q in D.fz || {}) { const [x, y] = q.split('+'); if (!SPC.has(fuse(homeOf(x), homeOf(y)).k)) fd.add([famOf(x), famOf(y)].sort().join('+')); } const found = (x, y) => x === y || fd.has([x, y].sort().join('+'));
    /** 仲間から、何回の合体でとどくか (4 回まで) と、いまできる最初の一歩 { n, f: まず生む子の型 } */
    const reach = (k) => { const O0 = [...new Set(ok.map((m) => m.k))], V = new Map(O0.map((t) => [t, null])), one = new Set(O0.filter((t) => ok.filter((m) => m.k === t).length < 2)); /* 1 体しかいない子は、自分どうしでは合わせられない */ let n = 0; const first = (t) => { for (;;) { const p = V.get(t), q = p.find((x) => V.get(x)); if (!q) return t; t = q; } }; while (n < 4) { n++; const L = [...V.keys()], z = V.size; for (let i = 0; i < L.length; i++) for (let j = one.has(L[i]) ? i + 1 : i; j < L.length; j++) { const r = fuse(L[i], L[j]); if (V.has(r.t) && r.k !== k) continue; if (r.k === k) { V.set('*', [L[i], L[j]]); return { n, f: first('*') }; } V.set(r.t, [L[i], L[j]]); } if (V.size === z) break; } return { n: 9 }; };
    const e = el(`<div class="scr bg trs"><svg class="stv" viewBox="0 0 1000 100" preserveAspectRatio="none"></svg>${this.head('系譜', '<div class="dxc"></div>')}<div class="trt"></div><div class="fzb"></div></div>`);
    const ret = () => (a.from === 'fuse' ? g.openMenu('fuse', { a: a.a, b: a.b, ...a.f0 }) : a.from ? g.openMenu(a.from, a.arg) : g.openMenu('fuse')); this.bindX(e, () => { if (path.length > 1 || (path.length && top)) { path.pop(); draw(); } else ret(); });
    const pic = (k, c = '') => `<span class="f ${c}" style="--ec:${st(k) ? ecOf(homeOf(k)) : 'var(--tl)'}">${st(k) ? mpic(homeOf(k)) : sil(k)}</span>`, nm = (k) => (st(k) ? spName(k) : '？？？');
    /** 主は、大会で優勝するまで作り方がわからない (0・1・2) */
    const kn = (k) => (MK[k].top ? topKnow(D, k) : 2);
    const go = (k) => { path.push(k); $('.fzb', e).scrollTop = 0; draw(); };
    const cell = (k) => `<button data-q="${k}" class="s${st(k)}" aria-label="${nm(k)}"><span class="f">${st(k) ? mpic(homeOf(k)) : sil(k)}</span><b><i>${nm(k)}</i></b>${now.has(k) ? '<u class="nw2"></u>' : ''}${D.pin === k ? `<em>${ic('flag')}</em>` : MK[k].top ? ic('crown', `sp${kn(k) < 2 ? ' un' : ''}`) : SPC.has(k) ? ic('star', 'sp') : ''}</button>`;
    const list = (B) => { B.innerHTML = `<p class="non lg"><span><u class="nw2"></u>いま生まれる</span><span>${ic('star', 'sp')}決まった2種類から生まれる</span><span>${ic('crown', 'sp')}主（作り方は、団体戦の大会で優勝するとわかる）</span></p><div class="lsf">${FK.map((f) => `<section><h4 class="dxf" style="--ec:${FAM[f].c}">${FAM[f].n}<small>${LF[f].filter((q) => st(q) === 2).length} / ${LF[f].length}</small></h4><div class="nbl dx">${LF[f].map(cell).join('')}</div></section>`).join('')}</div>`; };
    const table = (B) => {
      const n = (x) => FK.filter((y) => found(x, y)).length; let c = 0; FK.forEach((x, i) => FK.slice(i + 1).forEach((y) => (c += found(x, y))));
      B.innerHTML = `<p class="non">ちがう族どうしを合わせると、別の族が生まれます。${g.save.d.sky.on ? '親のどちらかが空の生まれなら、空の種類も生まれます。' : ''}見つけた組み合わせ <b>${c}</b> / 66</p><div class="mtx"><i></i>${FK.map((f) => `<button data-f="${f}" class="${f === ff ? 'sel' : ''}">${fam(f)}</button>`).join('')}${FK.map((x) => `<button data-f="${x}" class="${x === ff ? 'sel' : ''}">${fam(x)}</button>${FK.map((y) => `<button data-f="${x}" class="c ${x === ff || y === ff ? 'on' : ''}">${found(x, y) ? fam(famMix(x, y), x === y ? 'me' : '') : '<i>・</i>'}</button>`).join('')}`).join('')}</div>
        <h4>${FAM[ff].n}と合わせると<small>${n(ff)} / 12</small></h4><div class="mxl">${FK.map((y) => { const k = found(ff, y); return `<div class="${k ? '' : 'un'}">${fam(ff)}<s>×</s>${fam(y)}<s>→</s>${k ? fam(famMix(ff, y), 'b') : fam(null, 'b')}<b>${k ? FAM[famMix(ff, y)].n : '？？？'}</b></div>`; }).join('')}</div>`;
      $$('.mtx [data-f]', B).forEach((b) => this.tap(b, () => { ff = b.dataset.f; draw(); }));
    };
    const seeds = (B) => {
      const L = LANDS.filter((l) => D.sd?.[l.id]?.length); B.innerHTML = `<p class="non">合体した親は還り種になり、選んだ土地で花を咲かせます。それぞれの土地の、新しい3輪が、野生の子に色と技をつたえます。</p>${L.length ? L.map((l) => { const Q = [...D.sd[l.id]].reverse(); return `<h4 class="dxf" style="--ec:${LC[l.id]}">${l.name}<small>${Q.length}輪</small></h4><div class="nbl fl">${Q.map((s, i) => `<button data-l="${l.id}" data-i="${i}" class="${i < 3 ? 'on' : ''}" style="--ec:${ecOf(s.k)}"><span class="f">${face({ k: s.k, pal: s.p })}</span><b>${s.n}</b><small>Lv.${s.lv}</small>${i < 3 ? ic('flower', 'cl') : ''}</button>`).join('')}</div>`; }).join('') : '<p class="non">まだ、花は咲いていません。</p>'}`;
      $$('.fl button', B).forEach((b) => this.tap(b, () => { const l = b.dataset.l, i = +b.dataset.i; this.flower([...D.sd[l]].reverse()[i], i < 3, LANDS.find((q) => q.id === l).name); }));
    };
    /** 1 種類の、作り方 */
    const way = (B, T, k) => {
      const w = waysTo(k), s = st(k), kw = kn(k), E = split(homeOf(k)).el, N = now.get(k) || [], { n, f: f1 } = N.length ? { n: 1 } : reach(k), nest = NESTS.some((c) => c.mobs.some((q) => q[0].split('_')[0] === k)) || !ZOO[k];
      T.innerHTML = `<div class="crb">${path.map((q, i) => `<button data-i="${i}" class="${i === path.length - 1 ? 'sel' : ''}">${pic(q)}</button>`).join(ic('back', 'ar'))}</div><div class="trk"><span class="eg ${s ? '' : 'un'}">${pic(k)}</span><div><h3>${MK[k].top && kw > 1 ? spName(k) : nm(k)}</h3><p><span class="fmn" style="--fc:${FAM[famOf(k)].c}">${FAM[famOf(k)].n}</span>${w.sp || E ? snd(E) : ''}</p><p class="st2">${own.some((m) => split(m.k).kind === k) ? '仲間にいる' : s === 2 ? '仲間にしたことがある' : s ? '会ったことがある' : 'まだ会っていない'}</p></div>${kw < 2 ? '' : `<button class="pill pn ${D.pin === k ? 'on' : ''}">${ic('flag')}${D.pin === k ? '目当て' : '目当てにする'}</button>`}</div>`;
      $$('.crb button', T).forEach((b) => this.tap(b, () => { path.length = +b.dataset.i + 1; draw(); })); if (kw > 1) this.tap($('.pn', T), () => { if (D.pin === k) delete D.pin; else D.pin = k; S.write(); g.audio.se(D.pin ? 'equip' : 'ui_tap', { vol: 0.6 }); if (D.pin) this.toast(`合体の画面で、${s ? nm(k) : 'この子'}が生まれる組に旗が立ちます`); draw(); }, null);
      const big = (q) => `<button data-q="${q}" class="s${st(q)}">${pic(q)}<b>${nm(q)}</b><small>${FAM[famOf(q)].n}</small></button>`;
      const uk = '<span class="qq"><i>？</i><b>？？？</b></span>', cu = MK[k].top && cupOf(k), how = kw < 2 ? `<p class="non">${ic('crown', 'sp')}主は、決まった2種類がそろったときだけ生まれます。${kw ? '戦ったときに、片方の親だけがわかりました。' : ''}</p><div class="pr2">${kw ? big(w.sp[0]) : uk}<s>×</s>${uk}</div><p class="non">${ic('cup')}コロシアムの団体戦「${cu.n}」で初めて優勝すると、作り方がわかります。</p>` : w.sp ? `<p class="non">決まった2種類がそろったときだけ、生まれます。</p>${MK[k].top ? this.rcChart(k) : `<div class="pr2">${big(w.sp[0])}<s>×</s>${big(w.sp[1])}</div>`}` : `<div class="rul"><div><small>1. 族の組み合わせ</small><p>${w.fams.map(([x, y], i) => (found(x, y) ? `<button class="pp" data-w="${i}">${fam(x)}<s>×</s>${fam(y)}</button>` : `<span class="pp un">${fam(null)}<s>×</s>${fam(null)}</span>`)).join('')}</p><div class="fmk"></div></div>${w.sky ? `<div><small>2. 空の生まれ</small><p class="wht">${ic('up')}2体のうち、どちらかが空の生まれのときだけ、生まれます。</p></div>` : ''}<div><small>${w.sky ? 3 : 2}. 2つの音のまんなか</small><p>${w.els.map((q) => (q === 'none' ? `<span class="pp">${snd(null)}<s>+</s>${snd(null)}</span>` : `<span class="pp">${snd(q)}<s>+</s>${snd(q)}</span><span class="pp">${snd(null)}<s>+</s>${snd(q)}</span>${mids(q).map(([x, y]) => `<span class="pp">${snd(x)}<s>+</s>${snd(y)}</span>`).join('')}`)).slice(0, 7).join('')}</p><p class="wht">白い音の子は、相手の音になります。</p></div></div>`;
      const kids = SPECIAL.filter((x) => (x[0] === k && kn(x[2])) || (x[1] === k && kn(x[2]) > 1));
      const hid = N.length && !w.sp && s < 2 && a.op !== k; /* まだ仲間にしていない種類は、組の数だけを先に見せる */
      B.innerHTML = `<h4>作り方</h4>${how}${kw < 2 ? (N.length ? '<h4>いまの仲間でできる組</h4><p class="non">いまの仲間の中に、この主が生まれる2体がいるようです。</p>' : '') : `<h4>いまの仲間でできる組<small>${N.length ? `${N.length}とおり` : ''}</small></h4>`}${kw < 2 ? '' : hid ? `<button class="pill opn">${ic('info')}どの2体か、見る</button>` : N.length ? `<div class="nws">${[...N].sort((p, q) => p[0].lv + p[1].lv - q[0].lv - q[1].lv).slice(0, 6).map(([x, y]) => `<button data-a="${x.u}" data-b="${y.u}"><span class="f" style="--ec:${ecOf(x.k)}">${face(x)}</span><span><b>${x.nm}</b><small>Lv.${x.lv}</small></span><s>×</s><span class="f" style="--ec:${ecOf(y.k)}">${face(y)}</span><span><b>${y.nm}</b><small>Lv.${y.lv}</small></span></button>`).join('')}</div>` : `<p class="non">${n === 1 ? `組み合わせは、そろっています。あとは、2体をLv.${FLV}まで育てましょう。` : n < 9 ? `いまの仲間から、${n}回の合体でとどきます。まずは${fam(famOf(split(f1).kind))}<b>${FAM[famOf(split(f1).kind)].n}</b>の、${snd(split(f1).el)}の子を生むところから。` : 'いまの仲間からは、まだとどきません。新しい子をさがしに行きましょう。'}</p>`}${nest ? `<h4>野で会う</h4><div class="skb">${ic('map')}<div>${ZOO[k]?.hab || '島のあちこちに、群れでいます。'}${ZOO[k] && !g.dun.on ? '<button class="pill mpb">地図で見る</button>' : ''}</div></div>` : ''}${kids.length ? `<h4>この種類が親になる、特別な組み合わせ</h4><div class="nbl dx">${kids.map((x) => cell(x[2])).join('')}</div>` : ''}`;
      const pf = (i) => { const [x, y] = w.fams[i]; $('.fmk', B).innerHTML = [...new Set([x, y])].map((f) => `<p style="--ec:${FAM[f].c}">${FAM[f].n}<small>どれでも</small></p><div class="nbl dx">${LF[f].map(cell).join('')}</div>`).join(''); $$('.fmk [data-q]', B).forEach((b) => this.tap(b, () => go(b.dataset.q))); $$('[data-w]', B).forEach((b) => b.classList.toggle('sel', +b.dataset.w === i)); }; if (w.fams) { $$('[data-w]', B).forEach((b) => this.tap(b, () => { if (b.classList.contains('sel')) { b.classList.remove('sel'); $('.fmk', B).innerHTML = ''; } else pf(+b.dataset.w); })); }
      const op = $('.opn', B); if (op) this.tap(op, () => { a.op = k; draw(); });
      $$('[data-q]', B).forEach((b) => this.tap(b, () => go(b.dataset.q))); $$('.nws button', B).forEach((b) => this.tap(b, () => g.openMenu('fuse', { a: +b.dataset.a, b: +b.dataset.b, from: 'tree', arg: { ...a, k: undefined, ks: [...path], top } }))); const mp = $('.mpb', B); if (mp) this.tap(mp, () => g.openMenu('map', { hab: k, back: ['tree', { ...a, k: undefined, ks: [...path], top }] }));
    };
    const draw = () => {
      const B = $('.fzb', e), T = $('.trt', e), k = path[path.length - 1], sc = B.scrollTop; $('.dxc', e).innerHTML = `${ic('fuse')}<b>${D.fn || 0}</b>回`; e.classList.toggle('one', !!k);
      if (k) way(B, T, k); else { T.innerHTML = `<div class="mtb">${[['ls', '種類', 'paw'], ['tb', '族の表', 'tree'], ['sd', '還り花', 'flower']].map(([t, n, i]) => `<button data-k="${t}" class="${t === tab ? 'sel' : ''}">${ic(i)}${n}</button>`).join('')}</div>`; $$('.mtb button', T).forEach((b) => this.tap(b, () => { tab = b.dataset.k; B.scrollTop = 0; draw(); })); (tab === 'ls' ? list : tab === 'tb' ? table : seeds)(B); if (tab === 'ls') $$('[data-q]', B).forEach((b) => this.tap(b, () => { a.sc = B.scrollTop; go(b.dataset.q); })); }
      B.scrollTop = !k && tab === 'ls' && a.sc ? a.sc : sc; if (!k) a.sc = 0;
    };
    draw(); return e;
  },
  /** その子の家系図: 3 代前まで */
  famTree(a) {
    const g = this.g, o = g.save.mon(a.m), m = o?.m, e = el(`<div class="scr bg trs ftv"><svg class="stv" viewBox="0 0 1000 100" preserveAspectRatio="none"></svg>${this.head('家系図')}<div class="fzb"><div class="ftb"></div></div></div>`); this.bindX(e, () => g.openMenu(a.from || 'mon', a.arg)); if (!m) return e;
    // 下が本人、上へ行くほど昔。x: 0〜1
    const R = [[], [], [], []], ln = []; const put = (q, d, x, p) => { const n = { q, x, d }; R[d].push(n); if (p) ln.push([p, n]); if (q.pr && d < 3) q.pr.forEach((r, i) => put(r, d + 1, x + ((i ? 1 : -1) * 0.25) / 2 ** d, n)); }; put(m, 0, 0.5); const dp = R.filter((r) => r.length).length, W = 100, H = dp * 26, Y = (d) => H - 13 - d * 26, cl = (q) => ecOf(q.k);
    $('.ftb', e).innerHTML = `<div class="ftc" style="--n:${dp}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${ln.map(([p, n]) => { const x0 = p.x * W, y0 = Y(p.d) - 7, x1 = n.x * W, y1 = Y(n.d) + 7; return [-2, -1, 0, 1, 2].map((k) => `<path d="M${x0 + k * 0.28} ${y0}C${x0 + k * 0.28} ${(y0 + y1) / 2} ${x1 + k * 0.28} ${(y0 + y1) / 2} ${x1 + k * 0.28} ${y1}" stroke="${cl(n.q)}"/>`).join(''); }).join('')}</svg>${R.flat().map((n) => `<button class="d${n.d}" style="left:${n.x * 100}%;top:${(Y(n.d) / H) * 100}%;--ec:${cl(n.q)}" data-k="${split(n.q.k).kind}"><span class="f">${n.d ? mpic(n.q.k) : face(m)}</span><b>${n.q.nm}</b>${n.d < 3 ? `<small>${n.d ? spName(n.q.k) : `${spName(m.k)}　${m.gn || 1}代目`}</small>` : ''}</button>`).join('')}</div><p class="non">顔にふれると、その種類の作り方が見られます。${dp > 3 ? 'さかのぼれるのは、3代前までです。' : ''}</p>`;
    $$('.ftc button', e).forEach((b) => this.tap(b, () => g.openMenu('tree', { k: b.dataset.k, from: 'tree', arg: a }))); requestAnimationFrame(() => { const b = $('.fzb', e); b.scrollTop = b.scrollHeight; }); return e;
  },
};
