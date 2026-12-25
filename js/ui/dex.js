// 図鑑: 12 族のモンスターの一覧。会っていない種類は影だけ、会うと姿とすみか、仲間にすると全部が分かる
import { ic } from './icons.js';
import { ELEMENTS, ITEMS } from '../game/data.js';
import { ZOO, OLD, DEX, FAM } from '../zoo/data.js';
import { MK, SK, spName, homeOf, split, learnset, ultOf, makeMon, ULV } from '../game/mons.js';
import { mpic } from './mon.js';
import { NESTS } from '../data/world.js';
import { isSky } from '../zoo/fuse.js';
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const $ = (s, e) => e.querySelector(s), $$ = (s, e) => [...e.querySelectorAll(s)];
const FK = Object.keys(FAM), inf = (k) => ZOO[k] || OLD[k], famOf = (k) => inf(k).f, LF = Object.fromEntries(FK.map((f) => [f, DEX.filter((k) => famOf(k) === f)]));
/** 影絵 (assets/ui/sil.webp は 10 列。DEX の順) */
/** 長い名前は、入りきらないときだけ、言葉の切れ目で 2 行にする */
const BR = 'ジャバラ|イヌ ハープ|ジャク フエコ|リュウ ヴォル|テノール ホルノー|チル ハナウタ|バチ モッキン|ムシ モクキン|ムシ ガクフ|チョウ トロン|カブト シャンシャン|タケ サボ|ギロ オル|ゴースト フメン|オバケ ハリ|スイショウ トウロウ|ガン ファン|ファーロ ティン|バルド ゼンマイ|ネコ ヒトリ|ガクタイ ティン|プル メエ|ストロ ドラ|ムート クラリ|ビット ペリ|カンタ ケラ|ドラム フェニ|チェロ アルペジオ|ロチ アルト|ノドン アバ|リズム フーガ|フグ タツ|ノオト マンドリ|エイ テント|タム カスタ|マキリ ハス|カリナ タン|ポロン テルテ|ソロ カゲ|コーラス ツミ|ドレミ ムジ|カイト ハル|バース スネ|アード ヴァル|キリラ ボイ|ラッパ テル|ミオン カッコウ|ドキ コメ|トロン オーロ|ラーゴ テン|ペスタ アン|コール ネコン|チェルト シロ|クマンボ ハンド|パンダ ツバメ|ロディ グラス|モニカ バスド|ラゴン アザラシロ|フォン ヤドカ|リヨン アメン|ボーン チェレ|ヤンマ ウツボ|カズー スノー|ドレミ ヒマワ|リズム ユーレイ|ホー シシオ|ドシン エオリ|アーチ スイザ|フォン ジューク|ボックル カザグル|マーチ ユーフォ|ニアン ダンゴ|ロール トゥッティ|兵 グランド|ペラ ムカ|デンツァ バラー|ディア アン|プルン シャ|カリン コケ|コルネ タケノ|コト アー|ミラ カテド|ラグ ベヒ|モズ クラー|ケン モス|ロード アンブ|ロス レヴェ|リエ グラシ|エル ノク|ターン モノ|リズム ケトル|ドン ホク|トーン エクリ|プソ ハチ|ドリル ライ|ラゴン レイ|ディオ タン|ブリン'.split(' ').map((s) => [s.replace('|', ''), s.split('|')]);
const spBr = (k) => { const n = spName(k); const b = BR.find((q) => q[0] === n)?.[1] || (n.length === 5 ? [n.slice(0, 3), n.slice(3)] : [n]); return b.map((s) => `<span>${s}</span>`).join(''); };

export const sil = (k, c = '') => { const i = DEX.indexOf(k); return `<i class="sil ${c}" style="--x:${i % 10};--y:${(i / 10) | 0}"></i>`; };
/** 仲間にした種類の数と、族をそろえたときのごほうび */
const GIFT = [[5, { dew: 5, fruit1: 5 }], [10, { dew: 10, coin: 5000 }], [20, { dew: 15, fruit1: 10, lure: 1 }], [30, { dew: 20, fruit2: 5 }], [40, { dew: 30, fruit2: 8, lure: 2 }], [50, { dew: 40, fruit3: 3 }], [60, { dew: 45, fruit3: 3, lure: 2 }], [70, { dew: 50, fruit3: 4 }], [80, { dew: 60, fruit3: 5, lure: 3 }], [90, { dew: 70, fruit3: 6 }], [100, { dew: 80, fruit3: 6, lure: 3 }], [120, { dew: 90, fruit3: 8 }], [140, { dew: 100, fruit3: 8, lure: 3 }], [DEX.length, { dew: 160, fruit3: 12, coin: 200000 }]], FGIFT = { dew: 5, fruit2: 2 };
export const dexCount = (D, v = 2) => DEX.filter((k) => (D.mon.dex[k] || 0) >= v).length;
const gifts = (D) => { const n = dexCount(D), has = (k) => (D.mon.dex[k] || 0) >= 2; return [...GIFT.map(([m, o]) => ({ id: 'n' + m, t: m === DEX.length ? 'すべての種類を仲間にする' : `${m}種類を仲間にする`, n: Math.min(n, m), m, o })), ...FK.map((f) => ({ id: 'f_' + f, t: `${FAM[f].n}をそろえる`, n: LF[f].filter(has).length, m: LF[f].length, o: FGIFT }))].map((g) => ({ ...g, got: !!D.mon.dxr?.[g.id], ok: g.n >= g.m })); };
/** メニューの印: 受け取れるごほうびか、まだ見ていない新しいページがある */
export const dexNew = (D) => Object.keys(D.mon.dxn || {}).length > 0 || gifts(D).some((g) => g.ok && !g.got);
const tm = ([a, b]) => (a === 18.5 ? '日が暮れてから夜明けまで' : a === 22 ? '真夜中' : a === 4 ? '夜明け' : `${a}時〜${b}時`);
const RN = { 'バランス': 'かたよりがなく、どんな場面でも戦える。', '癒やし手': '傷をいやして、長い戦いをささえる。', 'くせもの': '引きよせたり、ねむらせたり。相手の調子をくずす。', '遠距離': '離れた所からねらう。近づかれると弱い。', 'スピード': 'すばやく飛びこみ、急所をねらう。打たれ弱い。', '補助': '味方の力を引き出す技が得意。', '重量': '動きは遅いが、一撃が重く、とても頑丈。', '王者': 'どの能力も高い。なつくまでが、ひと苦労。', '技巧': '手数の多い技で、すきを作らない。', '近接': '目の前の相手に、続けざまに打ちこむ。', '守り手': '攻撃を受けとめて、押し返す。', '大器晩成': 'はじめは弱い。レベルが上がるほど、大きく伸びる。' };
export const DEXUI = {
  s_dex(a = {}) {
    const g = this.g, D = g.save.d, M = D.mon, st = (k) => M.dex[k] || 0; let k = a.k || M.dxl || DEX.find((q) => st(q) === 2) || 'slime', tab = a.tab || 'ls';
    const e = el(`<div class="scr chs mns dxs">${this.head('図鑑', '<div class="dxc"></div>')}<div class="dxq"></div><div class="chi"></div></div>`); this.bindX(e, () => { M.dxn = {}; M.dxl = k; g.save.write(); g.openMenu('menu'); });
    g.spinOn(e);
    /** 台の上に見せる。会っていない種類は、大きな影絵だけ */
    const show = () => { const q = $('.dxq', e); if (st(k)) { q.innerHTML = ''; const m = makeMon(homeOf(k), 1, -1, () => 0.5); m.nm = spName(m.k); g.showMon(m, null); } else { g.showMon(0); q.innerHTML = `${sil(k)}<b>？</b>`; } };
    const pick = (q) => { k = q; if (M.dxn) delete M.dxn[q]; draw(); show(); };
    const step = (d) => pick(DEX[(DEX.indexOf(k) + d + DEX.length) % DEX.length]);
    const draw = () => {
      const s = st(k), z = inf(k), F = FAM[z.f], no = String(DEX.indexOf(k) + 1).padStart(3, '0'), I = $('.chi', e), sc = I.scrollTop, G = gifts(D), rd = G.some((x) => x.ok && !x.got); $('.dxc', e).innerHTML = `${ic('paw')}<b>${dexCount(D)}</b>/${DEX.length}<span>会った ${dexCount(D, 1)}</span>`;
      I.innerHTML = `<div class="ti">No.${no}　${F.n}${isSky(k) ? '　空の生まれ' : ''}${z.top ? '　主' : ''}</div><h3><span class="mnm">${s ? spBr(k) : '？？？'}</span><span class="dxn"><button class="pill vo" aria-label="鳴き声を聞く">${ic('note')}</button><button class="pill" data-d="-1" aria-label="前">${ic('back')}</button><button class="pill nx" data-d="1" aria-label="次">${ic('back')}</button></span></h3><div class="mtb">${[['ls', '一覧', 'dex'], ['in', 'くわしく', 'info'], ['gf', 'ごほうび', 'chest']].map(([t, n, i]) => `<button data-k="${t}" class="${t === tab ? 'sel' : ''}">${ic(i)}${n}${t === 'gf' && rd ? '<u></u>' : ''}</button>`).join('')}</div><div class="mbd"></div>`;
      this.tap($('.vo', I), () => g.hear(k), null); $$('.dxn [data-d]', I).forEach((b) => this.tap(b, () => step(+b.dataset.d))); $$('.mtb button', I).forEach((b) => this.tap(b, () => { tab = b.dataset.k; I.scrollTop = 0; draw(); })); const B = $('.mbd', I); (tab === 'ls' ? list : tab === 'in' ? info : gift)(B, s, z, F, G); I.scrollTop = sc; };
    const list = (B) => { B.innerHTML = FK.map((f) => `<h4 class="dxf" style="--ec:${FAM[f].c}">${FAM[f].n}<small>${LF[f].filter((q) => st(q) === 2).length} / ${LF[f].length}</small></h4><div class="nbl dx">${LF[f].map((q) => { const s = st(q); return `<button data-q="${q}" class="s${s} ${q === k ? 'sel' : ''}" aria-label="${s ? spName(q) : 'まだ会っていないモンスター'}"><span class="f">${s ? mpic(homeOf(q)) : sil(q)}</span><b><i>${s ? spBr(q) : '？？？'}</i></b>${s === 2 ? ic('paw', 'ok') : ''}${M.dxn?.[q] ? '<u class="nw"></u>' : ''}</button>`; }).join('')}</div>`).join(''); $$('[data-q]', B).forEach((b) => this.tap(b, () => pick(b.dataset.q))); };
    /** すみか: 野に巣がある種類は、地図で見られる */
    const hab = (z) => { const L = NESTS.filter((c) => c.mobs.some((q) => q[0] === k)), nt = L.length && L.every((c) => c.h); return row('map', 'すみか', `${z.hab}${nt ? `<small>${tm(L[0].h)}にあらわれる</small>` : ''}${L.length && !g.dun.on && !g.colo.on ? '<button class="pill mpb">地図で見る</button>' : ''}`); };
    const row = (i, t, d) => `<div class="skb">${ic(i)}<div><b>${t}</b>${d}</div></div>`;
    const mapB = (B) => { const b = $('.mpb', B); if (b) this.tap(b, () => { M.dxl = k; g.openMenu('map', { hab: k }); }); };
    const wayB = (B) => { if (!M.fu) return; const b = el(`<button class="pill wyb">${ic('tree')}作り方を見る</button>`); this.tap(b, () => { M.dxl = k; g.openMenu('tree', { k, from: 'dex', arg: { k, tab: 'in' } }); }); B.prepend(b); };
    const info = (B, s, z, F) => {
      const K = MK[k], E = split(homeOf(k)).el; if (s < 2) { B.innerHTML = `${hab(z)}${row('info', F.n, F.t)}<p class="non">${s ? '仲間にすると、くわしいことや技が分かります。' : 'まだ会っていません。すみかを探してみましょう。'}</p>`; mapB(B); wayB(B); return; }
      const L = learnset(homeOf(k)).filter((x) => !SK[x[1]].ult); B.innerHTML = `<p class="dxt">${z.t}</p>${hab(z)}${row('paw', K.role, RN[K.role] || '')}${row(E || 'note', E ? `${ELEMENTS[E].n}の音` : k === 'slime' ? '土地の音' : '白い音', E ? '生まれつき、この音を持っている。' : k === 'slime' ? '住む土地によって、持っている音がちがう。' : 'どの音にもそまらず、かたよりのない力を出す。')}${row('info', F.n, F.t)}<h4>おぼえる技</h4><div class="dxk">${L.map(([l, q]) => `<div>${ic(SK[q].ic || 'claw')}<b>${SK[q].n}</b><small>Lv.${l}</small></div>`).join('')}<div class="ul">${ic(SK[ultOf(k)].ic || 'star')}<b>${SK[ultOf(k)].n}</b><small>奥義 Lv.${ULV}</small></div></div>`; mapB(B); wayB(B); };
    const gift = (B, s, z, F, G) => { const o = (x) => (x.ok && !x.got ? 0 : x.got ? 2 : 1); B.innerHTML = `<div class="dxg">${[...G].sort((x, y) => o(x) - o(y)).map((x) => `<div class="${x.got ? 'dn' : ''}"><div><b>${x.t}</b><span class="xb"><u style="transform:scaleX(${x.n / x.m})"></u></span><small>${x.n} / ${x.m}</small><p>${Object.keys(x.o).map((i) => `<i>${ic(ITEMS[i].ic, 'i-' + i)}${x.o[i]}</i>`).join('')}</p></div><button class="btn" data-id="${x.id}" ${x.ok && !x.got ? '' : 'disabled'}>${x.got ? '受取済み' : '受け取る'}</button></div>`).join('')}</div>`; $$('[data-id]', B).forEach((b) => this.tap(b, async () => { const x = gifts(D).find((q) => q.id === b.dataset.id); if (!x.ok || x.got) return; (M.dxr ||= {})[x.id] = 1; g.save.add(x.o); g.save.write(); g.audio.se('ui_get'); draw(); await this.reward(x.t, x.o); }, null)); };
    draw(); show(); this.remon = () => show(); requestAnimationFrame(() => { const b = $('.dx .sel', e), I = $('.chi', e); if (b && tab === 'ls') { const r = b.getBoundingClientRect(), q = I.getBoundingClientRect(); if (r.bottom > q.bottom - 8) I.scrollTop += r.top - q.top - q.height * 0.45; } }); return e; },
};
