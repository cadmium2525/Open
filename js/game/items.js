// 装備品・道具・加護: データと抽選、能力の計算 (画面や 3D に関わらない、純粋な計算だけ)
import { CHARS, WEAPON_N, ITEMS, statAt } from './data.js';
/** 装備する場所: 0 武器 1 衣 2 指輪 3 お守り */
export const SLOTS = [{ n: '武器', ic: 'sword' }, { n: '衣', ic: 'armor' }, { n: '指輪', ic: 'ring' }, { n: 'お守り', ic: 'charm' }];
export const RC = ['', '#a49fb8', '#5aa9e6', '#00b39b', '#ff4f3a', '#ffc531'];
const RCL = [null, [0.72, 0.7, 0.86], [0.3, 0.68, 1], [0.1, 0.95, 0.78], [1, 0.3, 0.2], [1, 0.76, 0.25]]; export const rcol = (r) => RCL[r];
/** 能力の種類。p: 割合 / b: 副能力 1 つぶんの基準値 */
export const ST = {
  atk: { n: '攻撃力' }, hp: { n: '体力' }, def: { n: '防御力' }, atkp: { n: '攻撃力', p: 1, b: 0.05 }, hpp: { n: '体力', p: 1, b: 0.06 }, defp: { n: '防御力', p: 1, b: 0.07 }, cr: { n: 'クリティカル率', p: 1, b: 0.03 }, cd: { n: 'クリティカルダメージ', p: 1, b: 0.07 },
  eld: { n: '音の威力', p: 1, b: 0.05 }, nad: { n: '通常攻撃', p: 1, b: 0.06 }, skd: { n: '技と独奏の威力', p: 1, b: 0.06 }, en: { n: '高鳴りのたまりやすさ', p: 1, b: 0.07 }, cdr: { n: '待ち時間短縮', p: 1, b: 0.02 }, heal: { n: '回復量', p: 1, b: 0.06 },
};
const SUBS = ['atkp', 'hpp', 'defp', 'cr', 'cd', 'eld', 'nad', 'skd', 'en', 'cdr', 'heal'], RINGS = ['atkp', 'cr', 'cd', 'eld', 'hpp', 'en', 'skd', 'nad'];
/** ★4 以上に付く特別な力。v: [★4, ★5] */
export const PERKS = {
  leech: { n: '吸命', v: [0.02, 0.035], d: (v) => `敵をたおすと体力が ${pc(v)} 回復する` }, echo: { n: 'こだま', v: [0.2, 0.35], d: (v) => `クリティカルのとき ${pc(v)} の確率で、同じ一撃がもう一度ひびく（威力は半分）` },
  gale: { n: '疾風', v: [0.12, 0.2], d: (v) => `回避のあと4秒間、与えるダメージが ${pc(v)} 上がる` }, guts: { n: '不屈', v: [0.25, 0.45], d: (v) => `力尽きる一撃を1階に1度だけ耐え、体力が ${pc(v)} まで戻る` },
  reso: { n: '倍音', v: [0.25, 0.45], d: (v) => `和音の威力が ${pc(v)} 上がる` }, focus: { n: '集中', v: [0.1, 0.18], d: (v) => `体力が8割以上のとき、与えるダメージが ${pc(v)} 上がる` },
  brink: { n: '背水', v: [0.16, 0.28], d: (v) => `体力が半分以下のとき、与えるダメージが ${pc(v)} 上がる` }, melody: { n: '旋律', v: [0.15, 0.28], d: (v) => `通常攻撃が当たるたび、技の待ち時間が ${v.toFixed(2).replace(/0$/, '')}秒 縮む` },
  ward: { n: '守護', v: [0.07, 0.12], d: (v) => `受けるダメージが ${pc(v)} 減る` }, luck: { n: '幸運', v: [0.1, 0.18], d: (v) => `手に入るリラが ${pc(v)} 増え、良い品が出やすくなる` },
  giant: { n: '巨人殺し', v: [0.14, 0.24], d: (v) => `番人と主に与えるダメージが ${pc(v)} 上がる` }, relay: { n: '連弾', v: [0.14, 0.24], d: (v) => `交代のあと5秒間、与えるダメージが ${pc(v)} 上がる` },
};
export const pc = (v) => `${+(v * 100).toFixed(1)}%`;
const PRE = ['苔むした', '琥珀の', '水鏡の', '氷晶の', '紅蓮の', '紫電の', '薄紅の', '星屑の', '白亜の', '終焉の'];
const NOUN = { sword: ['鉄剣', '長剣', '奏剣', '宝剣', '聖剣'], twin: ['対の短剣', '双剣', '影双剣', '宵の双剣', '月蝕の双剣'], great: ['大鉈', '大剣', '轟剣', '断罪剣', '神断ち'], spear: ['木槍', '長槍', '十字槍', '戦乙女の槍', '天穿ち'], bow: ['短弓', '長弓', '響弓', '疾風弓', '星落とし'], harp: ['木の竪琴', '銀弦の竪琴', '奏者の竪琴', '賢者の竪琴', '創世の竪琴'], 1: ['旅装', '革鎧', '奏者の衣', '騎士の鎧', '神衣'], 2: ['銅の指輪', '銀の指輪', '金の指輪', '宝玉の指輪', '王の指輪'], 3: ['木札', '鈴飾り', '護符', '聖印', '天使の羽'] };
export const WT = Object.keys(WEAPON_N);
export const eqName = (e) => PRE[Math.min(9, Math.floor((e.l - 1) / 10))] + NOUN[e.s ? e.s : e.w][e.r - 1];
export const eqIcon = (e) => (e.s ? ['', 'a', 'r', 'c'][e.s] + e.r : e.w);
/** セーブを小さくするため、値は 4 桁に丸める */
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const RM = [0, 0.72, 0.86, 1, 1.18, 1.4], LK = (l) => 0.6 + l * 0.0075;
/** 装備を 1 つ作る。f: 階 (品の強さ) r: ★ o: { s, w } で場所と武器の種類を決められる */
export function makeEq(f, r, uid, o = {}, rnd = Math.random) {
  const s = o.s ?? Math.floor(rnd() * 4), pick = (a) => a[Math.floor(rnd() * a.length)]; const e = { u: uid, s, r, l: f, e: 0 }; if (!s) e.w = o.w || pick(WT); const q = RM[r] * (0.94 + rnd() * 0.12);
  if (s === 0) e.m = [['atk', Math.round((7 + f * 1.9) * q)]]; else if (s === 1) e.m = [['hp', Math.round((90 + f * 34) * q)], ['def', Math.round((3 + f * 0.55) * q)]]; else if (s === 2) { const k = pick(RINGS); e.m = [[k, r4(ST[k].b * 3.1 * LK(f) * q)]]; } else e.m = [['def', Math.round((8 + f * 1.5) * q)], ['hpp', r4(0.05 * LK(f) * q)]];
  const pool = SUBS.filter((k) => !e.m.some((m) => m[0] === k)), n = r - 1; e.b = []; for (let i = 0; i < n; i++) { const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; e.b.push([k, r4(ST[k].b * LK(f) * (0.75 + rnd() * 0.5))]); }
  if (r >= 4) e.p = o.p || pick(Object.keys(PERKS)); return e;
}
export const perkV = (e) => PERKS[e.p].v[e.r - 4]; export const MAXE = 10;
/** 強化を反映した能力の一覧 */
export const eqStats = (e, lv = e.e) => ({ m: e.m.map(([k, v]) => [k, ST[k].p ? r4(v * (1 + 0.05 * lv)) : Math.round(v * (1 + 0.06 * lv))]), b: e.b.map(([k, v]) => [k, r4(v * (1 + 0.04 * lv))]) });
export const fmt = (k, v) => (ST[k].p ? '+' + pc(v) : '+' + v);
export const eqCost = (e) => ({ ore: Math.round((2 + e.e * 1.4) * [0, 0.6, 0.8, 1, 1.5, 2.2][e.r] * (1 + e.l * 0.012)), coin: Math.round((90 + e.l * 22) * (1 + e.e * 0.55) * [0, 0.5, 0.7, 1, 1.4, 1.9][e.r]) });
/** 分解でもらえる物 (強化に使った分も半分もどる) */
export const eqOre = (e) => Math.round([0, 1, 2, 4, 9, 20][e.r] * (1 + e.l * 0.012) + e.e * e.e * 0.6 * [0, 0.6, 0.8, 1, 1.5, 2.2][e.r]);
export const eqPrice = (e) => Math.round((60 + e.l * 26) * [0, 0.8, 1.4, 2.6, 6, 14][e.r]);
/** ★の抽選。q: 宝箱の格 0..2 (敵は 0) luck: 良い品の出やすさ */
export function rollR(f, q, luck = 0, rnd = Math.random) { const d = f * 0.0011, L = 1 + luck; const p5 = ([0.004, 0.025, 0.09][q] + d * [0.12, 0.35, 0.9][q]) * L, p4 = ([0.03, 0.11, 0.3][q] + d * [0.8, 1.1, 1.3][q]) * L, p3 = ([0.17, 0.36, 0.45][q] + d * 1.6) * L; const t = rnd(); if (t < p5) return 5; if (t < p5 + p4) return 4; if (t < p5 + p4 + p3) return 3; return t < p5 + p4 + p3 + 0.42 || q ? 2 : f > 30 ? 2 : 1; }
// ---- 能力のまとめ ----
const ZERO = () => ({ atk: 0, hp: 0, def: 0, atkp: 0, hpp: 0, defp: 0, cr: 0, cd: 0, eld: 0, nad: 0, skd: 0, en: 0, cdr: 0, heal: 0 });
/** キャラの能力。list: 着けている装備 / x: 迷宮の加護など、上乗せする割合 */
export function total(id, lv, con, list = [], x = null) {
  const b = statAt(id, lv, con), s = ZERO(), pk = {}; for (const e of list) if (e) { const q = eqStats(e); for (const [k, v] of [...q.m, ...q.b]) s[k] += v; if (e.p) pk[e.p] = (pk[e.p] || 0) + perkV(e); } if (x) for (const k in x) if (k in s) s[k] += x[k];
  return { hp: Math.round((b.hp + s.hp) * (1 + s.hpp)), atk: Math.round((b.atk + s.atk) * (1 + s.atkp)), def: Math.round((b.def + s.def) * (1 + s.defp)), cr: Math.min(1, b.cr + s.cr), cd: b.cd + s.cd, eld: s.eld, nad: s.nad, skd: s.skd, en: s.en, cdr: Math.min(0.5, s.cdr), heal: s.heal, pk };
}
/** 強さの目安 (装備を選ぶときと、画面の「戦力」に使う) */
export function power(S) { const p = S.pk || {}; const a = S.atk * (1 + S.cr * S.cd) * (1 + S.eld * 0.6 + S.nad * 0.4 + S.skd * 0.4) * (1 + S.en * 0.15 + S.cdr * 0.35) * (1 + (p.gale || 0) * 0.4 + (p.echo || 0) * 0.2 + (p.reso || 0) * 0.15 + (p.focus || 0) * 0.6 + (p.brink || 0) * 0.3 + (p.giant || 0) * 0.35 + (p.relay || 0) * 0.4 + (p.melody || 0) * 0.2); const h = S.hp * (1 + S.def / 620) * (1 + (p.ward || 0) * 1.1 + (p.guts || 0) * 0.4 + (p.leech || 0) * 2) * (1 + S.heal * 0.15); return Math.round(a * 4.5 + h * 0.22); }
export const canWear = (e, id) => e.s !== 0 || e.w === CHARS[id].wp;
// ---- 道具 (ITEMS に足す) ----
Object.assign(ITEMS, {
  ore: { n: '鳴り石', d: '装備の強化に使う鉱石。装備を分解すると手に入る。', ic: 'ore' },
  heal1: { n: '回復薬', d: '全員の体力を 35% 回復する。', ic: 'potion', use: 1, price: 260 }, heal2: { n: '大回復薬', d: '全員の体力を 75% 回復する。', ic: 'potion', use: 1, price: 900 },
  bell: { n: '蘇生の鈴', d: '力尽きた仲間を、体力 60% で起き上がらせる。', ic: 'bell', use: 1, price: 1500 }, drop: { n: '高鳴りのしずく', d: '高鳴りを満タンにする。', ic: 'dropx', use: 1, price: 700 },
  tatk: { n: '力の譜', d: '60秒間、攻撃力が 30% 上がる。', ic: 'score', use: 1, price: 480 }, tdef: { n: '守りの譜', d: '60秒間、受けるダメージが 30% 減る。', ic: 'score', use: 1, price: 480 },
  bomb: { n: '火炎の小瓶', d: 'いちばん近い敵へ投げつけ、周りごと大きなダメージを与える。', ic: 'bomb', use: 1, price: 420, dun: 1 }, chart: { n: '地図の巻物', d: 'この階の地図と宝箱の場所がすべてわかる。', ic: 'scroll', use: 1, price: 380, dun: 1 },
  lure: { n: 'なつき笛', d: '3分間、たおしたモンスターが2倍なつきやすくなる。', ic: 'flute', use: 1, price: 800 },
});
export const USE = Object.keys(ITEMS).filter((k) => ITEMS[k].use); /** 道具ごとの持てる数。多すぎると「使いどころ」がなくなるので少なめにする */
const CAP = { heal1: 9, heal2: 4, bell: 2, fruit1: 999, fruit2: 999, fruit3: 999, lure: 30 }; export const capOf = (k) => CAP[k] || 5;
/** 道具の抽選 */
export const rollItem = (f, rnd = Math.random) => { const t = rnd(); return t < 0.4 ? 'heal1' : t < 0.5 + Math.min(0.1, f * 0.001) ? 'heal2' : t < 0.66 ? 'bomb' : t < 0.75 ? 'chart' : t < 0.83 ? 'tatk' : t < 0.91 ? 'tdef' : t < 0.97 ? 'drop' : 'bell'; };
// ---- 加護 (1 回の挑戦のあいだ続く) ----
export const BLESS = {
  atk: { n: '力強き拍', d: '攻撃力 +12%', ic: 'sword', x: { atkp: 0.12 } }, hp: { t: 'd', n: '深き息吹', d: '体力 +14%', ic: 'heart', x: { hpp: 0.14 } }, crit: { n: '鋭き音色', d: 'クリティカル率 +6%', ic: 'crit', x: { cr: 0.06 } }, cd: { n: '烈しき強音', d: 'クリティカルダメージ +20%', ic: 'crit', x: { cd: 0.2 } },
  el: { t: 'e', n: '澄んだ音色', d: '音の威力 +15%', ic: 'drop3', x: { eld: 0.15 } }, na: { n: '軽やかな連打', d: '通常攻撃 +18%', ic: 'swords', x: { nad: 0.18 } }, sk: { t: 'e', n: '技巧の独奏', d: '技と独奏の威力 +18%', ic: 'ray', x: { skd: 0.18 } }, en: { t: 'e', n: '満ちる余韻', d: '高鳴り +25%', ic: 'dropx', x: { en: 0.25 } },
  cdr: { t: 'e', n: '急速な旋律', d: '待ち時間 -10%', ic: 'clock', x: { cdr: 0.1 } }, def: { t: 'd', n: '堅き休符', d: '受けるダメージ -8%', ic: 'shield', guard: 0.08 }, regen: { t: 'd', n: '癒しの前奏', d: '階段を下りるたび、体力が 15% 回復', ic: 'heart', step: 0.15 }, drain: { t: 'd', n: '命の収穫', d: '敵をたおすと体力が 2% 回復', ic: 'heart', kill: 0.02 },
  rich: { t: 'u', n: '黄金の調べ', d: '手に入るリラ +35%', ic: 'coin', coin: 0.35 }, luck: { t: 'u', n: '幸運の鈴音', d: '良い装備が出やすくなる', ic: 'star', luck: 0.35 }, react: { t: 'e', n: '重なる倍音', d: '和音の威力 +30%', ic: 'chord', react: 0.3 }, wind: { t: 'u', n: '風のステップ', d: 'スタミナの減り -25%', ic: 'wind', sta: 0.25 },
};
export const BMAX = 5;
/** 加護 { atk: 2, ... } → 上乗せの割合にまとめる */
export function blessSum(bl) { const o = { guard: 0, step: 0, kill: 0, coin: 0, luck: 0, react: 0, sta: 0, x: {} }; for (const k in bl) { const B = BLESS[k], n = bl[k]; if (!B) continue; for (const q of ['step', 'kill', 'coin', 'luck', 'react']) if (B[q]) o[q] += B[q] * n; if (B.guard) o.guard = 1 - (1 - B.guard) ** n; if (B.sta) o.sta = 1 - (1 - B.sta) ** n; for (const q in B.x || {}) o.x[q] = (o.x[q] || 0) + B.x[q] * n; } return o; }
export function pickBless(bl, n = 3, rnd = Math.random) { const p = Object.keys(BLESS).filter((k) => (bl[k] || 0) < BMAX), o = []; while (o.length < n && p.length) o.push(p.splice(Math.floor(rnd() * p.length), 1)[0]); return o; }
// ---- 敵の強さ ----
/** 迷宮の敵。その階にふさわしい装備とレベルで、たおす速さと受ける痛さがほぼ一定になるように決めた */
export const foeAt = (f) => { const x = f - 1; return { hp: (1 + 0.19 * x + 0.00045 * x * x) * (0.9 + 0.0045 * x) * (1 + 0.005 * x), atk: (1 + 0.16 * x + 0.0046 * x * x) * (0.8 + 0.005 * x) * (1.3 + 0.006 * x) * (1 + 0.0055 * x) }; };
/** たおしたときの音の欠片とリラの倍率 */
export const gainAt = (f) => 1 + (f - 1) * 0.16;
/** 読みこんだ装備が使える形か (値の足りない物は、ほかの物まで使えなくするので外す)。s0: 場所の番号のはじめ (人 0 / モンスター 10) */
const pr = (l, n) => Array.isArray(l) && l.length >= n && l.every((q) => Array.isArray(q) && ST[q[0]] && Number.isFinite(q[1]));
export function okEq(e, s0 = 0) { if (!e || !Number.isInteger(e.u) || !(e.u > 0) || !(Number.isInteger(e.s) && e.s >= s0 && e.s < s0 + (s0 ? 3 : 4)) || !(Number.isInteger(e.r) && e.r > 0 && e.r < 6) || !(e.l > 0) || !pr(e.m, 1) || !pr(e.b, 0) || (e.s === 0 && !WT.includes(e.w))) return false; if (e.p && !(PERKS[e.p] && e.r > 3)) delete e.p; e.e = Math.min(MAXE, Math.max(0, Math.floor(+e.e) || 0)); return true; }
