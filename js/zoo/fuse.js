// 合体の決まり: 2 体から、どの種類が生まれるか。画面や 3D に関わらない、純粋な計算だけ
// 1) 族の組み合わせ → 子の族  2) 2 つの音のまんなか → 子の音  3) その族とその音をもつ種類 (いなければ、族のもとになる種類が、その音の色で生まれる)
// 4) 親のどちらかが空の生まれ (第二章の種類) なら、子も空の生まれになる。その族とその音の空の種類がいなければ、地上の種類が生まれる
// 5) 決まった 2 種類がそろったときだけ生まれる、特別な種類もいる。どちらを先に選んでも、結果は同じ
import { ZOO, OLD, DEX, FAM } from './data.js';
import { SKYZ } from './sky.js';
import { ZSIZE } from './size.js';
import { repal, toHsl, toLin } from './tint.js';
const inf = (k) => ZOO[k] || OLD[k]; export const famOf = (k) => inf(String(k).split('_')[0])?.f;
const F = { P: 'puru', K: 'kemono', H: 'hane', R: 'ryu', M: 'mizu', U: 'mushi', S: 'kusaki', G: 'rei', I: 'ishi', Y: 'yoroi', C: 'kara', T: 'hoshi' }, ord = Object.keys(F), code = Object.fromEntries(ord.map((c) => [F[c], c]));
/** 族の組み合わせ (並びは ぷる 獣 羽 竜 水 虫 草木 霊 石 鎧 からくり 星)。ちがう族どうしからは、いつも親のどちらともちがう族が生まれる。どの族も 5〜6 とおり。同じ族どうしは、その族のまま */
const TB = {
  PK: 'H', PH: 'G', PR: 'M', PM: 'T', PU: 'S', PS: 'U', PG: 'M', PI: 'M', PY: 'C', PC: 'I', PT: 'M',
  KH: 'R', KR: 'Y', KM: 'R', KU: 'S', KS: 'U', KG: 'T', KI: 'Y', KY: 'R', KC: 'I', KT: 'H',
  HR: 'Y', HM: 'P', HU: 'S', HS: 'U', HG: 'U', HI: 'T', HY: 'K', HC: 'U', HT: 'K',
  RM: 'H', RU: 'C', RS: 'K', RG: 'T', RI: 'S', RY: 'I', RC: 'K', RT: 'H',
  MU: 'P', MS: 'P', MG: 'S', MI: 'P', MY: 'I', MC: 'P', MT: 'G',
  US: 'H', UG: 'T', UI: 'Y', UY: 'C', UC: 'H', UT: 'G',
  SG: 'M', SI: 'K', SY: 'R', SC: 'U', ST: 'G',
  GI: 'Y', GY: 'C', GC: 'I', GT: 'M',
  IY: 'G', IC: 'Y', IT: 'C', YC: 'T', YT: 'R', CT: 'I',
};
/** 子の族 */
export const famMix = (a, b) => { if (a === b) return a; const [x, y] = [code[a], code[b]].sort((p, q) => ord.indexOf(p) - ord.indexOf(q)); return F[TB[x + y]]; };
/** 音の高さの順: ド レ ミ ソ ラ 高いド */
export const PIT = ['water', 'wind', 'ice', 'thunder', 'fire', 'light'];
/** 2 つの音のまんなか。まんなかが 2 つあるときは高いほう。白い音 (null) は、相手の音になる */
export const elMix = (a, b) => (!a ? b || null : !b ? a : PIT[Math.ceil((PIT.indexOf(a) + PIT.indexOf(b)) / 2)]);
/** 特別な組み合わせ [親, 親, 子] */
export const SPECIAL = [
  ['jabarainu', 'rappasou', 'rappajishi'], ['iwamajiro', 'fuekoryu', 'cymbalga'], ['tsuzumigame', 'fuekoryu', 'genryu'], ['cymbalga', 'pianogumo', 'organos'], ['genryu', 'rappajishi', 'voltenor'],
  ['rinkurage', 'tsuzumigame', 'utakujira'], ['tronkabuto', 'otamame', 'guitargi'], ['knight', 'hamoai', 'cymbald'], ['cymbald', 'rappajishi', 'timbald'], ['mimic', 'violog', 'pianogumo'],
  ['tsukinone', 'metrowl', 'hokiuma'], ['hokiuma', 'utakujira', 'yozoraou'], ['golem', 'mimic', 'hitorigakutai'], ['tourougan', 'wisp', 'tsukumobiwa'], ['fumenobake', 'suzudori', 'harpjaku'], ['iwamajiro', 'haratsuzumi', 'golem'],
  ['haratsuzumi', 'kastagai', 'tsuzumigame'], ['iwamajiro', 'orgoost', 'hamoai'], ['triain', 'wakuseil', 'tsukinone'],
  // 空の生まれ
  ['kawauta', 'genryu', 'arpeggiorochi'], ['guitargi', 'tamporon', 'baobass'], ['meestro', 'timpuru', 'drammoth'], ['tsumidoremi', 'hoshizuku', 'musicaite'], ['gramofon', 'abarhythm', 'boirappa'],
  ['sopurari', 'cometron', 'phenicello'], ['altonodon', 'arpeggiorochi', 'tempesta'], ['rappajishi', 'cometron', 'solario'],
  // 第四段階
  ['organos', 'gramofon', 'jukebokkle'], ['voltenor', 'haratsuzumi', 'basdragon'], ['yozoraou', 'solario', 'eclypso'], ['timbald', 'snareguard', 'tutti'],
  // 主: 4 代目から
  ['awagasa', 'tutti', 'mosslord'], ['drammoth', 'jukebokkle', 'behimoz'], ['fumenobake', 'jukebokkle', 'grimoire'], ['boirappa', 'tutti', 'machine'], ['golem', 'basdragon', 'ambros'], ['encore', 'basdragon', 'clariken'], ['dangoroll', 'tutti', 'mukadenza'], ['phenicello', 'jukebokkle', 'grandopera'],
  // 5 代目から
  ['harisuisho', 'grimoire', 'glaciel'], ['tutti', 'clariken', 'reverie'], ['hyoshigi', 'mosslord', 'sakuya'], ['valkylyra', 'grandopera', 'alba'], ['eclypso', 'grimoire', 'nocturne'], ['auroralargo', 'machine', 'armilla'],
  // 6 代目から
  ['organos', 'alba', 'cathedrag'], ['solario', 'reverie', 'unison'], ['guitargi', 'sakuya', 'baladia'], ['nocturne', 'alba', 'fine'],
];
const pk = (a, b) => [a, b].sort().join('+'), SK2 = Object.fromEntries(SPECIAL.map(([a, b, c]) => [pk(a, b), c])), SPK = new Set(SPECIAL.map((x) => x[2]));
/** 族のもと: ちょうどの音の種類がいないとき、その音の色で生まれる */
export const BASE = { puru: 'slime', kemono: 'haratsuzumi', hane: 'bat', ryu: 'fuekoryu', mizu: 'rinkurage', mushi: 'mokkinmushi', kusaki: 'otamame', rei: 'wisp', ishi: 'iwamajiro', yoroi: 'knight', kara: 'mimic', hoshi: 'triain' };
/** 空の生まれか */
export const isSky = (k) => { const q = String(k).split('_')[0]; return q in SKYZ || !!ZOO[q]?.sky; };
const mkT = (sky) => { const T = {}; for (const f in BASE) for (const e of [...PIT, 'none']) (T[f] ||= {})[e] = DEX.filter((k) => famOf(k) === f && ZOO[k] && isSky(k) === sky && !SPK.has(k) && (ZOO[k].el || 'none') === e).sort((p, q) => (ZOO[p].w || 1) - (ZOO[q].w || 1))[0] || null; return T; }, TAB = mkT(false), TSK = mkT(true);
const ty = (k, e) => (e ? `${k}_${e}` : k), sp = (t) => { const [k, e] = String(t).split('_'); return [k, e || null]; };
/** 2 つの型 ('種類_音') から、生まれる型。{ t: 型, k: 種類, el: 音, f: 族, sp: 特別な組み合わせか } */
export function fuse(a, b) {
  const [ka, ea] = sp(a), [kb, eb] = sp(b), s = SK2[pk(ka, kb)], e = elMix(ea, eb); if (s) { const q = ZOO[s]?.el || e; return { t: ty(s, q), k: s, el: q, f: famOf(s), sp: 1 }; }
  const f = famMix(famOf(ka), famOf(kb)), k = ((isSky(ka) || isSky(kb)) && TSK[f][e || 'none']) || TAB[f][e || 'none'] || BASE[f]; return { t: ty(k, e), k, el: e, f, sp: 0 };
}
/** 記録に使う、組み合わせの名前 */
export const pairKey = (a, b) => pk(sp(a)[0], sp(b)[0]);
/** その種類の作り方。{ sp: [親, 親] } か { f: 子の族, els: 音, fams: [[族, 族]…], sky: 親のどちらかが空の生まれのときだけ } */
const FP = {}; { const L = Object.keys(FAM); L.forEach((a, i) => L.slice(i).forEach((b) => (FP[famMix(a, b)] ||= []).push([a, b]))); }
export function waysTo(k) { const s = SPECIAL.find((x) => x[2] === k); if (s) return { sp: [s[0], s[1]] }; const f = famOf(k); if (isSky(k)) return { f, sky: 1, els: [...PIT, 'none'].filter((e) => TSK[f][e] === k), fams: FP[f] }; const own = [...PIT, 'none'].filter((e) => TAB[f][e] === k), rest = BASE[f] === k ? [...PIT, 'none'].filter((e) => !TAB[f][e]) : []; return { f, els: [...new Set([...own, ...rest])], fams: FP[f] }; }
// ---------------- 色 ----------------
const O3 = { slime: [[0.95, 0.42, 0.16], [1, 0.75, 0.45], [1, 0.9, 0.6]], bat: [[0.24, 0.1, 0.42], [0.5, 0.28, 0.75], [0.95, 0.75, 0.3]], wisp: [[1, 0.5, 0.14], [1, 0.8, 0.45], [1, 0.95, 0.8]], knight: [[0.42, 0.5, 0.66], [0.75, 0.62, 0.3], [0.5, 0.1, 0.12]], golem: [[0.36, 0.32, 0.27], [0.25, 0.32, 0.12], [1, 0.55, 0.2]], mimic: [[0.36, 0.16, 0.06], [0.85, 0.6, 0.2], [0.75, 0.12, 0.16]] };
/** 種類と音の、ふだんの 3 色 (線形) */
export const palOf = (t) => { const [k, e] = sp(t), p = ZSIZE[k]?.[6] || O3[k] || O3.slime; return e === (ZOO[k]?.el || null) ? p : repal(p, e); };
/** 親の色を、子の体に合わせる。色あいは親のまま、明るさは子の体の濃淡にそわせる (模様の形がくずれないように) */
export function wear(pal, t) { const own = palOf(t).map(toHsl), H = pal.map(toHsl); return H.map((h, i) => { const l = h[2] * 0.62 + own[i][2] * 0.38; return toLin([h[0], h[1], l]).map((x) => Math.round(x * 1000) / 1000); }); }
// ---------------- のびしろ ----------------
/** のびしろの上限 / 能力にかかる倍率 (はじめは 1 つで 5%、4 つ目からは 3% ずつ) */
export const TLMAX = 21; export const tlMul = (n) => 1 + 0.05 * Math.min(2, Math.max(0, n - 1)) + 0.03 * Math.max(0, Math.min(TLMAX, n) - 3);
/** 子ののびしろ: 親 2 体のまんなか + 育てたぶん (2 体のレベルの合計 20 につき 1)。はじめての合体でも、10% は伸びる */
export const tlMix = (a, b) => Math.min(TLMAX, Math.max(3, Math.round(((a.tl || 1) + (b.tl || 1)) / 2) + Math.floor((a.lv + b.lv) / 20)));
/** 合体できるレベル */
export const FLV = 10;
