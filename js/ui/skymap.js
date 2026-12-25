// 空の地図: 五線の帯に、6 つの島が音符のようにならぶ。上へ行くほど、高い空の島
import { ic } from './icons.js';
import { CHESTS, NESTS } from '../data/world.js';
import { ISLES, SKYWP, SKYCH, SKYNESTS } from '../data/sky.js';
import { isZoo } from '../zoo/data.js';
import { spName } from '../game/mons.js';
import { sil } from './dex.js';
import { mpic } from './mon.js';
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }, $ = (s, e) => e.querySelector(s);
/** 開けた宝箱と、ぜんぶの数 (空がひらくまでは、地上だけ) */
export const nCh = (D) => { const g = Object.keys(D.chests).filter((k) => /^\d+$/.test(k)).length, s = D.sky.on ? SKYCH.filter((c) => D.chests[c.id]).length : 0; return [g + s, CHESTS.length + (D.sky.on ? SKYCH.length : 0)]; };
/** 帯の道すじ (0 = 地上、1〜6 = 島) */
const PT = [[62, 604], [116, 506], [248, 424], [106, 334], [250, 252], [112, 164], [212, 62]], W = 340, VHT = 640;
const TC = { water: '#4aa8f0', wind: '#58cf72', ice: '#7fd8ea', thunder: '#f5bd1f', fire: '#ff7038', light: '#ff9ec4' };
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const at = (s) => { const i = Math.max(0, Math.min(PT.length - 2, Math.floor(s))), t = s - i, q = (k) => PT[Math.max(0, Math.min(PT.length - 1, k))]; return [0, 1].map((x) => cr(q(i - 1)[x], q(i)[x], q(i + 1)[x], q(i + 2)[x], t)); };
const LINES = (() => { const L = [[], [], [], [], []]; for (let s = -0.35; s <= 6.4001; s += 0.05) { const p = at(Math.max(0, s)), a = at(Math.max(0, s) - 0.02), b = at(Math.max(0, s) + 0.02), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ex = s < 0 ? s * 90 : 0; for (let i = 0; i < 5; i++) L[i].push([p[0] + (dx / l) * ex + (-dy / l) * (i - 2) * 8.5, p[1] + (dy / l) * ex + (dx / l) * (i - 2) * 8.5].map((x) => x.toFixed(1)).join(' ')); } return L; })();
export const SKYUI = {
  s_sky(a = {}) {
    const g = this.g, D = g.save.d, up = g.up, A = D.sky.a, H = a.hab ? SKYNESTS.filter((c) => c.mobs.some((q) => q[0] === a.hab)).map((c) => c.isle) : [], here = up.isle?.id; const nA = Object.keys(A).length, open = Math.min(6, nA + 1);
    const e = el(`<div class="scr skm"><div class="skv"><svg viewBox="0 0 ${W} ${VHT}" aria-hidden="true">${LINES.map((l) => `<path class="b" d="M${l.join('L')}"/>`).join('')}<clipPath id="skc"><rect x="0" y="${open >= 6 ? 0 : PT[open][1] - 34}" width="${W}" height="${VHT}"/></clipPath><g clip-path="url(#skc)">${LINES.map((l) => `<path class="a" d="M${l.join('L')}"/>`).join('')}</g></svg></div>${this.head(H.length ? 'すみか' : '空の地図', H.length ? '' : `<button class="pill gnb">${ic('map')}地上の地図</button>`)}</div>`);
    this.bindX(e, H.length ? () => (a.back ? g.openMenu(...a.back) : g.openMenu('dex', { k: a.hab, tab: 'in' })) : undefined); const gb = $('.gnb', e); if (gb) this.tap(gb, () => g.openMenu('map', { gnd: 1 })); const v = $('.skv', e); const pos = (b, [x, y]) => { b.style.left = (x / W) * 100 + '%'; b.style.top = (y / VHT) * 100 + '%'; };
    const q = g.q, tg = q?.type === 'isle' ? q.isle : null, vis = (I) => A[I.id] || ISLES.indexOf(I) < open || D.wps[SKYWP.find((w) => w.isle === I.id).id] || here === I.id; let sel = null;
    const card = (I) => { sel = I.id; v.querySelectorAll('.isl').forEach((b) => b.classList.toggle('sel', b.dataset.i === sel)); $('.mapi', e)?.remove(); const on = A[I.id], w = SKYWP.find((q) => q.isle === I.id), go = D.wps[w.id], seen = vis(I), [c0, c1] = up.chests(I.id), sp = [...new Set(SKYNESTS.filter((c) => c.isle === I.id).flatMap((c) => c.mobs.map((m) => m[0])))].filter(isZoo);
      const c = el(`<div class="mapi ski" style="--tc:${TC[I.tone]}"><h3>${seen ? I.name : 'まだ見えない島'}<small class="${on ? 'on' : ''}">${on ? '歌っている' : seen ? '眠っている' : '五線の先'}</small></h3>${seen ? `<div class="skr"><span>${ic('chest')}${c0} / ${c1}</span><span>${ic('warp')}${go ? '鳴らした' : 'まだ鳴らしていない'}</span></div><div class="sks">${sp.map((k) => { const s = D.mon.dex[k] || 0; return `<i class="${a.hab === k ? 'hb' : ''}" title="${s ? spName(k) : '？？？'}">${s ? mpic(k) : sil(k)}</i>`; }).join('')}</div>${go ? '<button class="btn">ここへ移動する</button>' : ''}` : '<p>手前の島が歌いだすと、五線の帯がここまでのびる。</p>'}</div>`); if (go) this.tap($('.btn', c), () => g.warp(w.x, w.z, w.y), 'ui_ok'); e.append(c); };
    ISLES.forEach((I, i) => { const on = A[I.id], seen = vis(I), b = el(`<button class="isl ${on ? 'on' : seen ? 'zz' : 'hd_'} ${H.includes(I.id) ? 'hb' : ''} ${tg === I.id ? 'tg' : ''}" data-i="${I.id}" style="--tc:${TC[I.tone]};--n:${i}" aria-label="${seen ? I.name : 'まだ見えない島'}"><u></u>${seen ? '' : '<s>？</s>'}${here === I.id ? `<b class="me">${ic('up')}</b>` : ''}${tg === I.id ? `<b class="qm">${ic('quest')}</b>` : ''}<em>${seen ? I.name : '？？？'}</em></button>`); pos(b, PT[i + 1]); this.tap(b, () => card(I)); v.append(b); });
    const gr = el(`<button class="grd"><u>${ic('note')}</u><em>歌の木の湖</em>${here ? '' : `<b class="me">${ic('up')}</b>`}</button>`); pos(gr, PT[0]); this.tap(gr, () => g.openMenu('map', { gnd: 1 })); v.append(gr);
    const f = ISLES.find((I) => I.id === (H[0] || here || tg)); if (f) card(f); return e;
  },
};
void NESTS;
