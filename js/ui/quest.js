// 依頼の画面 (いま・しおり・これまで) と、節の絵・だれかの音のことば
import { ic } from './icons.js';
import { QUESTS, ITEMS, CHARS, lvCost } from '../game/data.js';
import { TOWERS, WAYPOINTS } from '../data/world.js';
import { STEPS, STORY, LOST } from '../data/steps.js';
import { guideNow, guideNew } from '../data/guide.js';
import { nCh } from './skymap.js';
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const $ = (s, e) => e.querySelector(s), $$ = (s, e) => [...e.querySelectorAll(s)];
const rwd = (o) => Object.keys(o).map((k) => `<span>${ic(ITEMS[k].ic, 'i-' + k)}${o[k]}</span>`).join('');
/** いまの山場の、おすすめのレベル (塔と、しじまの主) */
export const recLv = (D) => { const q = QUESTS[D.quest]; return q?.type === 'tower' ? TOWERS.find((t) => t.id === q.tower)?.lv || 0 : q?.type === 'boss' ? 12 : ISL[q?.isle] || 0; };
/** 空の島の、強さのめやす (仕掛けのぬしの強さ) */
const ISL = { i1: 14, i2: 16, i3: 17, i4: 19, i5: 22, i6: 24 };
export const QUESTUI = {
  /** 編成の平均のレベル */
  avgLv() { const l = this.g.player.party; return Math.round(l.reduce((a, m) => a + this.g.save.char(m.id).lv, 0) / l.length); },
  /** 強くできるのに、まだしていない人 (おすすめのレベルに届いていないときだけ) */
  canUp() { const g = this.g, r = recLv(g.save.d); return r ? g.player.party.find((m) => { const l = g.save.char(m.id).lv; return l < r && g.save.can(lvCost(l)); }) || null : null; },
  /** 手帳の印 */
  badge() { const g = this.g, D = g.save.d; if (!g.playing || !this.e?.bk) return; this.e.bk.classList.toggle('new', !!(g.steps.open() || (g.q?.type === 'gacha' && !g.steps.cur()) || this.canUp() || guideNew(D))); },
  s_quest(a = {}) {
    const g = this.g, D = g.save.d, e = el(`<div class="scr bg qs">${this.STAVE}${this.head('依頼')}<div class="qtb"><button data-k="now">いま</button><button data-k="gd">しおり</button><button data-k="log">これまで</button></div><div class="bd"><div class="txt"></div></div></div>`), B = $('.txt', e); this.bindX(e, () => g.openMenu('menu')); let k = a.tab || this.qtab || 'now';
    const draw = () => { this.qtab = k; $$('.qtb button', e).forEach((b) => { b.classList.toggle('sel', b.dataset.k === k); b.classList.toggle('new', b.dataset.k === 'gd' && guideNew(D)); }); B.className = 'txt ' + { now: 'qn', gd: 'qg', log: 'ql' }[k]; B.innerHTML = this['q_' + k](D); $('.bd', e).scrollTop = 0; $$('.sce', B).forEach((b) => this.tap(b, () => this.scenes(+b.dataset.i))); $$('[data-go]', B).forEach((b) => this.tap(b, () => this.goTo(b.dataset.go))); $$('[data-gd]', B).forEach((b) => this.tap(b, () => { const q = guideNow(D).find((x) => x.id === b.dataset.gd), [x, y] = q.v(D); if (x >= y) { if (D.gd?.[q.id]) return; (D.gd ||= {})[q.id] = 1; g.give({ ...q.rw }); g.audio.se('ui_get'); this.badge(); draw(); return; } if (q.way) { g.setWay(q.way); g.closeMenu(); } else { if (q.go[1]?.tab) this.ptab = q.go[1].tab; g.openMenu(q.go[0], q.go[0] === 'party' ? undefined : q.go[1]); } }, null)); };
    $$('.qtb button', e).forEach((b) => this.tap(b, () => { k = b.dataset.k; draw(); })); draw(); return e;
  },
  goTo(k) { const g = this.g; if (k === 'step') { const s = g.steps.open(); if (!s) return this.toast('この手順は、もう済んでいます'); if (s.tab) this.ptab = s.tab; g.openMenu(s.menu); } else if (k === 'up') { this.ptab = 'st'; g.openMenu('party', this.canUp()?.id); } else g.openMenu(k); },
  /** いま: 依頼の名前、節の道のり、つぎにすること、これまでのあらすじ */
  q_now(D) {
    const g = this.g, i = D.quest, q = QUESTS[i], on = D.talked >= i, s = on ? g.steps.cur() : null, L = STEPS[q.id] || [], n = Math.min(L.length, D.st?.[q.id] || 0), r = recLv(D), av = this.avgLv(), dots = L.length ? `<div class="qd">${[...L.map((_, j) => `<i class="${j < n || !s ? 'on' : s === L[j] ? 'me' : ''}"></i>`), `<i class="go ${s ? '' : 'me'}">${ic({ tower: 'tower', boss: 'boss', gacha: 'gacha', wp: 'warp' }[q.type] || 'quest')}</i>`].join('')}</div>` : '';
    const st = []; for (let j = 0; j <= Math.min(i, 13); j++) if (j < i && STORY['q' + j]) st.push(STORY['q' + j]);
    return `<div class="qc"><small>${i < 7 ? '第一章' : i < 14 ? '第二章' : 'そのあと'}</small><h3>${q.n}</h3>${dots}<div class="qx"><b>${s ? g.steps.goal() : q.goal}</b><p>${s ? g.steps.desc() : q.d}</p>${s?.rw ? `<div class="rw"><em>お礼</em>${rwd(s.rw)}</div>` : !s && Object.keys(q.rw).length ? `<div class="rw"><em>お礼</em>${rwd(q.rw)}</div>` : ''}<div class="bs">${g.steps.open() ? `<button class="btn" data-go="step">ひらく</button>` : q.type === 'gacha' && !s ? '<button class="btn" data-go="gacha">芽吹きをひらく</button>' : g.target ? '<button class="btn" data-go="map">地図で見る</button>' : ''}</div></div>
      ${r ? `<div class="qr ${av < r ? 'lo' : ''}">${ic('party')}<p>${q.type === 'boss' ? 'しじまの主' : q.type === 'tower' ? 'この塔' : 'この島'}のおすすめは <b>Lv.${r}</b>。いまの三人は、だいたい <b>Lv.${av}</b></p>${this.canUp() ? '<button class="pill" data-go="up">強くする</button>' : av < r ? '<button class="pill" data-go="dun">逆さ楽堂へ</button>' : ''}</div>` : ''}</div>
      ${st.length ? `<h4>これまでのあらすじ</h4><div class="ar">${st.slice(-7).map((t) => `<p>${t}</p>`).join('')}</div>` : `<h4>はじまり</h4><div class="ar"><p>一年前の秋、祭りの夜。世界から、音が消えた。鐘も、鳥も、波も、だれかを呼ぶ声も。声が残ったのは、ほんの何人か。</p><p>笛のソラ、歌のミオ、太鼓のアカネ。三人は、わけを確かめるために、歩きはじめた。</p></div>`}`;
  },
  q_gd(D) {
    const l = guideNow(D).map((q) => { const [a, b] = q.v(D), ok = a >= b, got = !!D.gd?.[q.id]; return { q, a, b, ok, got }; }).sort((x, y) => (x.got - y.got) || (y.ok - x.ok)); if (!l.length) return '<p class="em">もうすこし旅を進めると、できることが、ここに増えていきます。</p>';
    return `<p class="ld">世界にある、いろいろなこと。できたら、お礼を受けとれます。</p>${l.map(({ q, a, b, ok, got }) => `<div class="gi ${got ? 'dn' : ok ? 'ok' : ''}">${ic(q.ic)}<div><b>${q.n}</b><span>${q.d}</span><div class="rw">${rwd(q.rw)}<u>${Math.min(a, b)} / ${b}</u></div></div>${got ? `<em>済</em>` : `<button class="${ok ? 'btn' : 'pill'}" data-gd="${q.id}">${ok ? '受けとる' : q.way ? '目印をつける' : 'ひらく'}</button>`}</div>`).join('')}`;
  },
  q_log(D) {
    return `${QUESTS.map((q, i) => (i > D.quest ? '' : `<div class="${i < D.quest ? 'dn' : ''}">${ic('quest')}<div><b>${q.n}${i < D.quest ? '（達成）' : ''}</b><span>${i < D.quest ? STORY[q.id] || q.goal : q.d}</span>${this.g.tale.log(i).length ? `<button class="sce" data-i="${i}">${ic('note')}ものがたり</button>` : ''}</div></div>`)).reverse().join('')}<div>${ic('chest')}<div><b>世界の探索</b><span>宝箱 ${nCh(D).join(' / ')}　鐘の塔 ${Object.keys(D.towers).length} / 3${D.sky.on ? `　空の島 ${Object.keys(D.sky.a).length} / 6` : ''}　道の音叉 ${Object.keys(D.wps).length} / ${WAYPOINTS.length + (D.sky.on ? 6 : 0)}　だれかの音 ${Object.keys(D.ls || {}).length} / ${LOST.length}　たおした敵 ${D.stat.kill}</span></div></div>`;
  },
  /** 拾った絵を、大きく見せる。返すのは、しまう関数 */
  epic(src) { const e = el(`<div class="epic"><div><img src="${src}" alt=""></div></div>`); this.ov.prepend(e); return () => { e.classList.add('out'); setTimeout(() => e.remove(), 420); }; },
  /** だれかの音の、ことば */
  memory(t, n) { const e = el(`<div class="memo"><b>${t.split('。').filter(Boolean).map((s) => `<span>${s}${/[。」…]$/.test(s) ? '' : ''}</span>`).join('')}</b><small>${n}</small></div>`); this.ov.append(e); return () => { e.classList.add('out'); setTimeout(() => e.remove(), 700); }; },
};
void CHARS;
