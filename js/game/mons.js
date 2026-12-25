// モンスター: 種類・技・成長・声・装備・階級のデータと計算 (画面や 3D に関わらない、純粋な計算だけ)
import { ELEMENTS, ITEMS, FOES } from './data.js';
import { ST, eqStats, power } from './items.js';
import { ZOO, OLD, DEX, FAM, isZoo } from '../zoo/data.js';
import { ZSK } from '../zoo/skills.js';
import { fuse, famOf, tlMul, tlMix, palOf, wear, pairKey, isSky, FLV, TLMAX } from '../zoo/fuse.js';
export { ZOO, DEX, FAM, isZoo };
export const MMAX = 3; // 1 人が連れられる数
export const MLV = 50;
/** 種類ごとの素の力。sp: 走る速さ / rg: 得意な間合い / tame: なつきやすさ / guts: ひるみにくさ / w: 重さ 1〜3 / hop: はねて進む / fly: 飛ぶ / met: 硬い体 / rock: 岩の技 */
export const MK = {
  slime: { n: 'スライム', role: 'バランス', t: 'はねて戦う、ぷるぷるの相棒。守りと回復もこなす。', b: [900, 22, 52], cr: 0.08, sp: 5.4, rg: 2.4, tame: 0.11, guts: 2.2, w: 1, hop: 1 },
  bat: { n: '影コウモリ', role: 'スピード', t: 'すばやく飛びこみ、急所をねらう。打たれ弱い。', b: [690, 25, 38], cr: 0.2, sp: 6.9, rg: 3.4, tame: 0.1, guts: 1.6, w: 1, fly: 1 },
  wisp: { n: 'ウィスプ', role: '遠距離', t: '離れた場所から灯りの弾を放つ。近づかれると弱い。', b: [720, 27, 40], cr: 0.1, sp: 5.3, rg: 7.5, tame: 0.09, guts: 1.8, w: 1, fly: 1 },
  knight: { n: '鎧騎士', role: '近接', t: '剣と盾をあやつる。連続斬りと守りの技にすぐれる。', b: [1010, 25, 70], cr: 0.1, sp: 5.1, rg: 2.3, tame: 0.055, guts: 3.6, w: 2, met: 1 },
  golem: { n: 'ゴーレム', role: '重量', t: '動きは遅いが、一撃が重く、とても頑丈。', b: [1340, 28, 88], cr: 0.05, sp: 4.1, rg: 3.1, tame: 0.055, guts: 6, w: 3, met: 1, rock: 1 },
  mimic: { n: 'ミミック', role: 'くせもの', t: '引き寄せてかみつく、くせのある戦い方が得意。', b: [1110, 26, 62], cr: 0.12, sp: 4.9, rg: 2.4, tame: 0.05, guts: 3.4, w: 2, hop: 1 },
};
/** 前からいる種類 (体は js/game の中で作る) と、新しい種類 (js/zoo) をひとつの表にまとめる */
const OS = { slime: 's', bat: 'b', wisp: 'w', knight: 'k', golem: 'g', mimic: 'm' }; for (const k in OS) { const c = OS[k]; Object.assign(MK[k], { id: k, f: OLD[k].f, hab: OLD[k].hab, dx: OLD[k].t, a: c + '0', l: [1, 2, 3, 4, 5, 6].map((i) => c + i), u: c + '9' }); }
for (const k in ZOO) MK[k] = ZOO[k];
/** 野生のときの強さ (重さの組と、種類ごとの力から) */
const WC = [null, { hp: 150, atk: 122, coin: 34, note: [1, 2], en: 3 }, { hp: 330, atk: 158, coin: 85, note: [2, 4], en: 6 }, { hp: 620, atk: 212, coin: 160, note: [4, 7], en: 10 }], WB = [0, 850, 1050, 1280];
for (const k in ZOO) { const d = ZOO[k], c = WC[d.w]; FOES[k] = { ...c, n: d.n, hp: Math.round(c.hp * (d.b[0] / WB[d.w]) * (0.7 + d.b[2] / 190)), atk: Math.round(c.atk * (0.45 + d.b[1] * 0.022)), sp: d.sp * 0.52, r: d.r, h: d.h + d.hv }; }
export const MKS = Object.keys(OS);
export const split = (k) => { const [a, e] = k.split('_'); return { kind: a, el: e && ELEMENTS[e] ? e : null }; };
export const spName = (k) => { const { kind, el } = split(k); return (el && ZOO[kind]?.el !== el ? ELEMENTS[el].n + 'の' : '') + MK[kind].n; };
/** 声: 鳴き声の調子。伸びやすい力がひとつある */
export const NAT = [
  { n: 'マルカート', d: 'はっきりした声。攻撃力が伸びやすい', x: { atkp: 0.06 } }, { n: 'テヌート', d: '長くたもつ声。防御力が伸びやすい', x: { defp: 0.1 } }, { n: 'ラルゴ', d: 'ゆったりした声。体力が伸びやすい', x: { hpp: 0.07 } }, { n: 'プレスト', d: 'とても速い声。技の待ち時間が短い', x: { cdr: 0.05 } },
  { n: 'ブリランテ', d: 'はなやかな声。技の威力が高い', x: { skd: 0.09 } }, { n: 'スケルツォ', d: 'おどけた声。クリティカルが出やすい', x: { cr: 0.05 } }, { n: 'フォーコ', d: '火のような声。クリティカルが重い', x: { cd: 0.14 } }, { n: 'レガート', d: 'なめらかな声。体力と守りが少し高い', x: { hpp: 0.04, defp: 0.04 } },
];
/** 有利・不利: 炎→氷→風→雷→水→炎 */
const BEAT = { fire: 'ice', ice: 'wind', wind: 'thunder', thunder: 'water', water: 'fire' };
export const typeMul = (a, b) => (!a || !b ? 1 : BEAT[a] === b ? 1.3 : BEAT[b] === a ? 0.78 : 1);
// ---------------- 技 ----------------
// ty: 動きの型 / k: 威力 / cd: 待ち時間 / rg: 使う間合い / st: 構えの姿 / el: 属性がのる
export const SK = {
  // --- スライム ---
  s0: { n: 'とびはね', ty: 'leap', k: 0.95, w: 0.16, up: 4.6, sp: 9.5, rg: 5 },
  s1: { n: 'はじけるしぶき', d: 'しずくを扇状に飛ばす。', ic: 'dropx', ty: 'shots', k: 0.62, cd: 6, w: 0.34, rg: 7, wv: [{ t: 0, n: 5, sd: 0.95, sp: 10, g: 12, vy: 3.6, size: 0.3 }], el: 1 },
  s2: { n: 'ぷるぷるガード', d: '3秒のあいだ、受けるダメージを大きく減らし、ふれた相手をはじく。', ic: 'shield', ty: 'guard', cd: 12, dur: 3, red: 0.65, k: 0.9 },
  s3: { n: 'おおのしかかり', d: '高く跳びあがり、相手の真上から押しつぶす。', ic: 'jump', ty: 'drop', k: 2.5, cd: 9, w: 0.3, r: 2.6, air: 0.72, up: 5.6, rg: 9, el: 1 },
  s4: { n: 'いやしのゼリー', d: '自分の体力を回復する。冒険中は、仲間も少し回復する。', ic: 'heart', ty: 'heal', cd: 18, w: 0.5, heal: 0.24 },
  s5: { n: 'れんぞくジャンプ', d: 'はねまわって、3回つづけて体当たりする。', ic: 'jump', ty: 'leap', k: 1.0, cd: 9, N: 3, w: 0.2, up: 4.8, sp: 11, rg: 6, el: 1 },
  s6: { n: 'はもんの大波', d: '着地の勢いで、まわりへ大きな波紋を2回ひろげる。', ic: 'dropx', ty: 'wave', k: 1.5, cd: 14, w: 0.5, N: 2, iv: 0.55, R: 9, rg: 7, el: 1 },
  s9: { n: 'スライムカーニバル', d: '【奥義】空いっぱいの大しずくを、相手のまわりへ降らせる。', ic: 'star', ty: 'rain', k: 1.15, w: 0.5, N: 14, iv: 0.13, r: 2.1, sd: 4.4, rg: 12, el: 1, ult: 1 },
  // --- 影コウモリ ---
  b0: { n: 'ちび牙', ty: 'rush', k: 0.8, w: 0.12, t: 0.2, sp: 15, r: 0.8, rg: 4.2 },
  b1: { n: '急降下', d: '一直線につっこみ、相手をつらぬく。', ic: 'dodge', ty: 'rush', k: 1.9, cd: 6, w: 0.42, t: 0.42, sp: 21, r: 0.95, rg: 9, el: 1, th: 1 },
  b2: { n: 'ゆれる高音', d: '音の輪を放つ。当たった相手の動きを、しばらくにぶらせる。', ic: 'note', ty: 'shots', k: 0.75, cd: 9, w: 0.4, rg: 9, wv: [{ t: 0, n: 3, sd: 0.4, sp: 10, size: 0.55, r: 0.5, ty: 'ring' }], slow: 3 },
  b3: { n: 'つばさ旋回', d: '翼をひろげて回り、まわりを何度も切りさく。', ic: 'wind', ty: 'spin', k: 0.62, cd: 8, w: 0.25, N: 4, iv: 0.17, r: 2.5, mv: 5.5, rg: 3.6, el: 1 },
  b4: { n: 'いのち吸い', d: 'かみついて、与えたダメージの半分だけ回復する。', ic: 'heart', ty: 'rush', k: 1.8, cd: 11, w: 0.34, t: 0.26, sp: 19, r: 0.95, rg: 5.4, leech: 0.5 },
  b5: { n: '影うつし', d: '相手のうしろへ瞬時に回りこみ、切りつける。', ic: 'swap', ty: 'blink', k: 2.1, cd: 9, rg: 12, el: 1 },
  b6: { n: '黒翼れんげき', d: '向きを変えながら、4回つづけて突っこむ。', ic: 'dodge', ty: 'rush', k: 1.0, cd: 14, N: 4, w: 0.24, t: 0.26, sp: 22, r: 0.95, rg: 8, el: 1, th: 1 },
  b9: { n: 'ナイトパレード', d: '【奥義】無数の影となって、あらゆる方向から切りさく。', ic: 'star', ty: 'storm', k: 0.95, w: 0.95, N: 10, iv: 0.14, rg: 14, el: 1, ult: 1 },
  // --- ウィスプ ---
  w0: { n: 'ともしび弾', ty: 'shots', k: 0.72, w: 0.2, rg: 12, wv: [{ t: 0, n: 1, sp: 15, home: 2.2, size: 0.3 }] },
  w1: { n: '三つ星弾', d: '相手を追いかける灯りを、3つつづけて放つ。', ic: 'star', ty: 'shots', k: 0.72, cd: 6, w: 0.34, rg: 13, wv: [{ t: 0, n: 1, sp: 12, home: 3.4, size: 0.32 }, { t: 0.18, n: 1, sp: 12, home: 3.4, size: 0.32 }, { t: 0.36, n: 1, sp: 12, home: 3.4, size: 0.32 }], el: 1 },
  w2: { n: 'かげわたり', d: '姿を消して離れた場所へ移り、もとの場所に光をはじけさせる。', ic: 'swap', ty: 'warp', k: 1.4, cd: 8, r: 2.6, rg: 5, el: 1 },
  w3: { n: 'ひかりの扇', d: '灯りを扇のように、2回ひろげて放つ。', ic: 'ray', ty: 'shots', k: 0.55, cd: 9, w: 0.42, rg: 10, wv: [{ t: 0, n: 5, sd: 0.9, sp: 10.5, size: 0.3 }, { t: 0.32, n: 6, sd: 1.1, sp: 10.5, size: 0.3 }], el: 1 },
  w4: { n: 'いのりの灯', d: '8秒のあいだ、攻撃力を3割高める。', ic: 'heart', ty: 'buff', cd: 18, w: 0.5, dur: 8, atk: 0.3 },
  w5: { n: 'めぐる光輪', d: '6秒のあいだ、体のまわりに灯りをめぐらせ、近づく相手を焼く。', ic: 'swap', ty: 'orbit', k: 0.5, cd: 14, w: 0.3, dur: 6, N: 4, r: 2.1, iv: 0.5, rg: 4, el: 1 },
  w6: { n: '星くずの雨', d: '相手のまわりへ、星をつぎつぎに落とす。', ic: 'star', ty: 'rain', k: 0.9, cd: 14, w: 0.5, N: 7, iv: 0.2, r: 1.8, sd: 3.2, rg: 13, el: 1 },
  w9: { n: '百灯夜行', d: '【奥義】百の灯りを呼び、相手へいっせいに向かわせる。', ic: 'star', ty: 'swarm', k: 0.56, w: 0.6, N: 22, iv: 0.07, rg: 16, el: 1, ult: 1 },
  // --- 鎧騎士 ---
  k0: { n: '連続斬り', ty: 'cut', st: 'slash', k: 0.8, rate: 1.55, rg: 2.9, seg: [[0.52, 1.35, 2.75, 1], [1.0, 1.35, 2.75, 1], [1.72, 0.8, 3.0, 1.7]] },
  k1: { n: '盾うち', d: '盾で突きとばし、相手をひるませる。', ic: 'shield', ty: 'cut', st: 'bash', k: 1.5, cd: 7, rate: 1.15, rg: 3, seg: [[0.45, 1.1, 2.5, 1]], len: 0.95, kb: 9, stag: 4 },
  k2: { n: '駆け抜け突き', d: '剣をかまえ、一気に間合いをつめて突く。', ic: 'spear', ty: 'rush', st: 'thrust', k: 2.2, cd: 8, w: 0.7, t: 0.3, sp: 22, r: 1.25, rate: 1.25, rg: 8, el: 1 },
  k3: { n: 'まもりのかまえ', d: '盾をかまえ、2.5秒のあいだ正面からの攻撃を受けとめ、反撃の衝撃を放つ。', ic: 'shield', ty: 'guard', cd: 11, dur: 2.5, red: 0.8, k: 1.8, cnt: 1 },
  k4: { n: '回転斬り', d: '剣をのばして3回まわり、まわりをなぎはらう。', ic: 'swords', ty: 'spin', st: 'spin', k: 0.95, cd: 10, w: 0.5, N: 3, iv: 0.3, r: 3.1, mv: 4, rg: 3.6, el: 1 },
  k5: { n: '剣圧', d: '3回の斬撃を、離れた相手までとばす。', ic: 'sword', ty: 'cut', st: 'slash', k: 0.9, cd: 10, rate: 1.3, rg: 8, seg: [[0.52, 1.35, 2.75, 1], [1.0, 1.35, 2.75, 1], [1.72, 0.8, 3.0, 1.5]], proj: 1, len: 2.2, el: 1 },
  k6: { n: '断罪の光剣', d: '相手の足もとから、光の剣をつぎつぎに突きあげる。', ic: 'ray', ty: 'line', st: 'slash', k: 1.6, cd: 14, w: 0.62, N: 7, rg: 10, el: 1 },
  k9: { n: '円卓の誓い', d: '【奥義】天からまいおりる十二の剣が、相手を取りかこんでつらぬく。', ic: 'star', ty: 'blades', k: 0.95, w: 0.7, N: 12, iv: 0.12, rg: 14, el: 1, ult: 1 },
  // --- ゴーレム ---
  g0: { n: 'うでばらい', ty: 'cut', st: 'swing', k: 1.35, rate: 1.55, rg: 3.7, seg: [[0.7, 1.25, 3.9, 1]], len: 1.12, kb: 6, stag: 2 },
  g1: { n: '岩なげ', d: '大きな岩を放り投げる。着地したまわりにも当たる。', ic: 'golem', ty: 'shots', st: 'rock', k: 1.7, cd: 7, w: 0.72, rg: 13, wv: [{ t: 0, n: 1, sp: 13, g: 14, lob: 1, size: 0.6, r: 0.6, ty: 'shard', boom: 1.9 }] },
  g2: { n: '大地のこぶし', d: '両うでをふりおろし、目の前の地面をくだく。', ic: 'golem', ty: 'quake', st: 'slam', k: 2.6, cd: 9, w: 0.95, off: 2, r: 3.3, rate: 1.2, rg: 4.2, el: 1 },
  g3: { n: '鉄のからだ', d: '5秒のあいだ体をかため、受けるダメージを減らす。ひるまなくなる。', ic: 'shield', ty: 'guard', cd: 14, dur: 5, red: 0.5, k: 0 },
  g4: { n: '地ひびき', d: '地面をなぐり、衝撃の輪を2回ひろげる。跳ぶか、回避すればよけられる。', ic: 'ground', ty: 'wave', st: 'slam', k: 1.5, cd: 12, w: 0.9, N: 2, iv: 0.6, R: 11, rate: 1.1, rg: 8, el: 1 },
  g5: { n: '岩の三連符', d: '岩を3つつづけて投げつける。', ic: 'golem', ty: 'shots', st: 'rock', k: 1.15, cd: 12, w: 0.66, rg: 14, wv: [{ t: 0, n: 1, sp: 13, g: 14, lob: 1, size: 0.5, r: 0.5, ty: 'shard', boom: 1.7 }, { t: 0.34, n: 1, sp: 13, g: 14, lob: 1, size: 0.5, r: 0.5, ty: 'shard', boom: 1.7 }, { t: 0.68, n: 1, sp: 13, g: 14, lob: 1, size: 0.5, r: 0.5, ty: 'shard', boom: 1.7 }], el: 1 },
  g6: { n: '巨人のあゆみ', d: '地面をわりながら突きすすみ、ふれた相手をはねとばす。', ic: 'dodge', ty: 'rush', st: 'chase', k: 2.8, cd: 15, w: 0.5, t: 0.9, sp: 11, r: 1.7, rg: 8, el: 1, th: 1, kb: 10 },
  g9: { n: '大地讃歌', d: '【奥義】空へかかげた拳で地をうち、いくつもの岩柱を突きあげる。', ic: 'star', ty: 'crag', st: 'slam', k: 1.05, w: 0.95, N: 4, rg: 12, el: 1, ult: 1 },
  // --- ミミック ---
  m0: { n: 'がぶり', ty: 'bite', k: 1.1, w: 0.2, rg: 3.2 },
  m1: { n: '舌のばし', d: '長い舌で相手をからめとり、目の前まで引きよせる。', ic: 'dodge', ty: 'lick', k: 1.4, cd: 7, w: 0.4, L: 7.5, rg: 7, pull: 1 },
  m2: { n: '金貨ばらまき', d: '金貨を扇状に、2回ばらまく。', ic: 'coin', ty: 'shots', st: 'coins', k: 0.5, cd: 7, w: 0.42, rg: 7, wv: [{ t: 0, n: 5, sd: 0.95, sp: 9.5, vy: 2.6, g: 6, size: 0.32, ty: 'star' }, { t: 0.3, n: 4, sd: 0.75, sp: 9.5, vy: 2.6, g: 6, size: 0.32, ty: 'star' }] },
  m3: { n: 'びっくり爆弾', d: '口から爆弾を放り、相手の足もとで爆発させる。', ic: 'bomb', ty: 'shots', st: 'coins', k: 2.0, cd: 9, w: 0.5, rg: 11, wv: [{ t: 0, n: 1, sp: 12, g: 14, lob: 1, size: 0.5, r: 0.5, ty: 'flame', boom: 2.7 }], el: 1 },
  m4: { n: 'たからのまもり', d: 'ふたを閉じて3秒身をかため、体力も少しもどる。', ic: 'chest', ty: 'guard', cd: 14, dur: 3, red: 0.75, k: 0.8, regen: 0.14 },
  m5: { n: '三連がぶり', d: '大きな口で、3回つづけてかみつく。', ic: 'claw', ty: 'bite', k: 1.15, cd: 10, w: 0.3, N: 3, rg: 4, el: 1 },
  m6: { n: '宝石の嵐', d: '宝石を空へふきあげ、相手のまわりに降らせる。', ic: 'shard', ty: 'rain', st: 'coins', k: 0.85, cd: 14, w: 0.55, N: 8, iv: 0.17, r: 1.8, sd: 3.2, rg: 12, el: 1 },
  m9: { n: 'ジャックポット', d: '【奥義】口からあふれる黄金の大波で、相手をのみこむ。', ic: 'star', ty: 'jack', st: 'coins', k: 0.6, w: 0.6, N: 26, iv: 0.06, rg: 12, el: 1, ult: 1 },
  // --- 属性の技 (どの種類でも覚える) ---
  e_fire: { n: 'ほむら柱', d: '相手の足もとから炎の柱をふきあげる。しばらく燃えつづける。', ic: 'fire', ty: 'pillar', k: 2.1, cd: 10, w: 0.5, r: 2.2, delay: 0.55, burn: 4, rg: 12, el: 1 },
  e_water: { n: '渦のワルツ', d: '相手の足もとに渦をまき、動きをうばいながら何度も打つ。', ic: 'water', ty: 'vortex', k: 0.5, cd: 11, w: 0.45, r: 2.8, dur: 2.4, iv: 0.4, rg: 11, el: 1 },
  e_wind: { n: 'かまいたち', d: '三日月の風の刃を、3つつづけてとばす。', ic: 'wind', ty: 'cres', k: 0.85, cd: 9, w: 0.36, N: 3, iv: 0.2, sp: 19, rg: 12, el: 1 },
  e_thunder: { n: '落雷', d: '相手の頭上から、いかずちを3回つづけて落とす。', ic: 'thunder', ty: 'pillar', k: 1.0, cd: 10, w: 0.42, r: 1.7, N: 3, iv: 0.42, delay: 0.42, rg: 13, el: 1 },
  e_ice: { n: 'つらら道', d: '地面をはしる氷の柱を、相手までまっすぐのばす。', ic: 'ice', ty: 'line', k: 2.0, cd: 10, w: 0.42, N: 8, rg: 10, slow: 2.5, el: 1 },
  e_light: { n: 'ひかりの輪', d: '相手の足もとから、光の柱をふきあげる。', ic: 'ray', ty: 'pillar', k: 2.2, cd: 10, w: 0.5, r: 2.2, delay: 0.5, rg: 12, el: 1 },
  e_none: { n: 'おたけび', d: '気合いを入れ、10秒のあいだ攻撃力と守りを高める。', ic: 'note', ty: 'buff', cd: 18, w: 0.45, dur: 10, atk: 0.2, red: 0.18 },
};
Object.assign(SK, ZSK);
/** 受けついだ技は、親の音のまま鳴る。'技@音' の名前で、音のちがう写しを用意しておく (ie: その技の音。null は白い音) */
for (const s of Object.keys(SK)) if (SK[s].el) for (const e of [...Object.keys(ELEMENTS), 'none']) SK[`${s}@${e}`] = { ...SK[s], ie: e === 'none' ? null : e };
/** 型 from の体が覚えていた技 s を、型 to の体へ移したときの名前 */
export const carry = (s, from, to) => { const [b, e] = s.split('@'), q = e || split(from).el || 'none'; return !SK[b]?.el || q === (split(to).el || 'none') ? b : `${b}@${q}`; };
/** その技の音 (k: 使う体の型)。音をもたない技は null */
export const elOfSk = (s, k) => { const S = SK[s]; return !S?.el ? null : S.ie !== undefined ? S.ie : split(k).el; };
const LEARN = [1, 4, 8, 13, 19, 26, 34]; // 覚えるレベル
export const LEARNLV = LEARN;
export const ULV = 10; // 奥義を覚えるレベル
/** その種類が覚える技 [レベル, 技の名前] */
export const learnset = (k) => { const { kind, el } = split(k), o = [...MK[kind].l]; o.splice(3, 0, 'e_' + (el || 'none')); return [...o.map((s, i) => [LEARN[i], s]), [ULV, MK[kind].u]].sort((a, b) => a[0] - b[0]); };
export const basicOf = (k) => MK[split(k).kind].a;
export const ultOf = (k) => MK[split(k).kind].u;
/** 種類の名前から、ふだんの音をもつ型の名前へ (例: pokodama → pokodama_water) */
export const homeOf = (id) => (ZOO[id]?.el ? id + '_' + ZOO[id].el : id);
/** この世にいない型 (名前が変わった種類など) か */
export const isKind = (k) => typeof k === 'string' && split(k).kind in MK;
/** 覚えている技 (奥義をのぞく) */
export const known = (m) => [...new Set([...(m.ih || []), ...learnset(m.k).filter(([l, s]) => l <= m.lv && !SK[s].ult).map((x) => x[1])])];
/** 使う奥義: 受けついだ物があれば、それを */
export const ultM = (m) => (m.ul && SK[m.ul] ? m.ul : ultOf(m.k));
/** 使う技 3 つ。選んでいなければ、覚えた順に新しい物から */
export const setOf = (m) => { const kn = known(m), s = (m.sk || []).filter((x) => kn.includes(x)).slice(0, 3); for (const x of [...kn].reverse()) if (s.length < 3 && !s.includes(x)) s.push(x); return s; };
// ---------------- 成長 ----------------
export const xpNeed = (lv) => Math.round(18 + lv * 13 + lv * lv * 1.6);
const XPB = { slime: 10, bat: 10, wisp: 13, knight: 30, golem: 38, mimic: 45, boss: 300 };
export const foeXp = (f) => Math.round((XPB[f.kind] || [10, 12, 24, 42][ZOO[f.kind]?.w || 0]) * (1 + (f.lv - 1) * 0.35) * (f.lord ? 8 : f.elite ? 2.4 : 1));
/** 経験値を足す。戻り値 { up: 上がった数, sk: 覚えた技 } */
export function addXp(m, n) { const l0 = m.lv, kn = new Set(learnset(m.k).filter((x) => x[0] <= l0).map((x) => x[1])); m.xp += Math.round(n * (m.lv < (m.gl || 0) ? 2 : 1)); while (m.lv < MLV && m.xp >= xpNeed(m.lv)) { m.xp -= xpNeed(m.lv); m.lv++; } if (m.lv >= MLV) m.xp = 0; return { up: m.lv - l0, sk: learnset(m.k).filter((x) => x[0] <= m.lv && !kn.has(x[1])).map((x) => x[1]) }; }
const grow = (l) => 1 + (l - 1) * 0.105 + (l - 1) ** 2 * 0.0011;
const Z = () => ({ atk: 0, hp: 0, def: 0, atkp: 0, hpp: 0, defp: 0, cr: 0, cd: 0, eld: 0, nad: 0, skd: 0, en: 0, cdr: 0, heal: 0 });
/** モンスターの能力 */
export function monStats(m, list = []) {
  const K = MK[split(m.k).kind], s = Z(), g = grow(m.lv), t = tlMul(m.tl || 1); for (const e of list) if (e) { const q = eqStats(e); for (const [k, v] of [...q.m, ...q.b]) if (k in s) s[k] += v; } const N = NAT[m.nt || 0].x; for (const k in N) s[k] += N[k];
  return { hp: Math.round((K.b[0] * g * t + s.hp) * (1 + s.hpp)), atk: Math.round((K.b[1] * g * t + s.atk) * (1 + s.atkp)), def: Math.round((K.b[2] * (1 + (m.lv - 1) * 0.06) * t + s.def) * (1 + s.defp)), cr: Math.min(0.8, K.cr + s.cr + m.lv * 0.001 + naLv(m) * 0.01), cd: 0.5 + s.cd, eld: s.eld, nad: 0, skd: s.skd, en: 0, cdr: Math.min(0.45, s.cdr), heal: s.heal, pk: {} };
}
export const monPower = (S) => power(S);
/** なつき: なでる・実をあげる・いっしょに戦うと、すこしずつ深まる。印 1 つごとにクリティカル率 +1% */
const NA = [8, 24, 50, 90, 150];
export const naLv = (m) => NA.filter((x) => (m.na || 0) >= x).length;
export const addNa = (m, n) => { const a = naLv(m); m.na = Math.min(200, Math.round(((m.na || 0) + n) * 10) / 10); return naLv(m) - a; };
// ---------------- 名前 ----------------
const NM = { slime: ['ぷるり', 'まるもち', 'ゼリー', 'ぽよん', 'しずく', 'ぷにすけ', 'たぷたぷ', 'ラムネ'], bat: ['クロ', 'ばたこ', 'ヤミ', 'こうた', 'ルナ', 'パタパタ', 'シャドウ', 'キキ'], wisp: ['ともしび', 'ヒカリ', 'ふわり', 'ランプ', 'ゆらぎ', 'ホタル', 'コハク', 'ミラ'], knight: ['カイト', 'シルド', 'アーサー', 'ガラハド', 'てつまる', 'レオン', 'ガウェイン', 'ナイト'], golem: ['いわお', 'ゴロ', 'どっしり', 'ドルメン', 'やまと', 'イワン', 'タイタン', 'ロック'], mimic: ['パクパク', 'たからばこ', 'ミミ', 'がぶりん', 'トレジャ', 'はらぺこ', 'カパカパ', 'ベロ'] };
export const randName = (k, rnd = Math.random) => { const l = NM[split(k).kind] || ZOO[split(k).kind].nm; return l[Math.floor(rnd() * l.length)]; };
/** 名前をととのえる (8 文字まで。記号のうち画面を壊す物は外す) */
export const cleanName = (s) => [...String(s || '').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 8).join('');
/** 新しいモンスター */
export function makeMon(k, lv, u, rnd = Math.random) { const t = rnd(); return { u, k, nm: randName(k, rnd), lv: Math.max(1, Math.min(MLV, Math.round(lv))), xp: 0, nt: Math.floor(rnd() * NAT.length), tl: t < 0.05 ? 3 : t < 0.3 ? 2 : 1, sk: [], eq: [0, 0, 0], rt: 1000, rk: 0, w: 0, l: 0, st: 0 }; }
// ---------------- 合体 ----------------
/** 合体できるか。できない理由の言葉か、null */
export const fuseNo = (m) => (m.lk ? 'お守りを付けています' : m.lv < FLV ? `Lv.${FLV}から合体できます` : null);
/** その子の、いまの体の色 (線形の 3 色) */
export const colOf = (m) => m.pal || palOf(m.k);
/** 子に残せる技: 2 体が、いま覚えている技。from: 0 / 1 / 2 (どちらも) */
export function heirs(a, b) { const t = fuse(a.k, b.k).t, o = new Map(); [a, b].forEach((m, i) => { for (const s of known(m)) { const q = carry(s, m.k, t), x = o.get(q); if (x) x.from = 2; else o.set(q, { s: q, from: i }); } }); return [...o.values()]; }
/** 子の奥義の候補: その種類のもの、親 A のもの、親 B のもの (同じ物は 1 つに) */
export function heirUlts(a, b) { const t = fuse(a.k, b.k).t, l = [{ s: ultOf(t), from: -1 }]; [a, b].forEach((m, i) => { const s = carry(ultM(m), m.k, t); if (!l.some((x) => x.s === s)) l.push({ s, from: i }); }); return l; }
const leaf = (m, d = 2) => ({ k: m.k, nm: m.nm, lv: m.lv, ...(m.pr && d > 0 ? { pr: m.pr.map((q) => leaf(q, d - 1)) } : {}) });
/** 2 体から、新しい 1 体をつくる。o: { sk 受けつぐ技 (3 つまで), ul 奥義, col 0 種の色 / 1 A の色 / 2 B の色, mk 0 なし / 1 A の族の印 / 2 B の族の印, nt 声 (0 A / 1 B) } */
export function breed(a, b, u, o = {}, rnd = Math.random) {
  const r = fuse(a.k, b.k), m = makeMon(r.t, 1, u, rnd), H = heirs(a, b).map((x) => x.s), P = [a, b]; m.tl = tlMix(a, b); m.nt = P[o.nt ? 1 : 0].nt; m.ih = (o.sk || H).filter((s, i, l) => H.includes(s) && l.indexOf(s) === i).slice(0, 3); m.sk = [...m.ih];
  if (o.ul && o.ul !== ultOf(r.t) && heirUlts(a, b).some((x) => x.s === o.ul)) m.ul = o.ul; if (o.col) m.pal = wear(colOf(P[o.col - 1]), r.t); if (o.mk) { m.mk = famOf(P[o.mk - 1].k); /* 印は、親の色のまま残る */ m.mc = colOf(P[o.mk - 1]); } m.gl = Math.min(MLV, Math.round((a.lv + b.lv) / 2)); m.pr = [leaf(a), leaf(b)]; m.gn = 1 + Math.max(a.gn || 0, b.gn || 0); return m;
}
/** 読みこんだデータの、合体にかかわる所をたしかめる */
const nmOf = (q) => cleanName(q.nm) || '？'; const okS = (s) => typeof s === 'string' && !!SK[s], p3 = (p) => Array.isArray(p) && p.length === 3 && p.every((c) => Array.isArray(c) && c.length === 3 && c.every(Number.isFinite)), twig = (q) => { q.nm = nmOf(q); q.lv = +q.lv || 1; if (q.pr) { q.pr = [].concat(q.pr).filter((x) => x && isKind(x.k)); q.pr.forEach(twig); } };
export function tidy(m) { const ok = okS; m.nm = nmOf(m); m.lv = Math.min(MLV, Math.max(1, Math.floor(+m.lv) || 1)); if (m.tl !== undefined) m.tl = Math.min(TLMAX, Math.max(1, Math.round(+m.tl) || 1)); if (m.fr !== undefined) m.fr = cleanName(m.fr); if (m.ih) { m.ih = [].concat(m.ih).filter((s) => ok(s) && !SK[s].ult).slice(0, 3); if (!m.ih.length) delete m.ih; } if (m.ul && !(ok(m.ul) && SK[m.ul].ult)) delete m.ul; if (m.mk && !FAM[m.mk]) delete m.mk; if (m.pal && !p3(m.pal)) delete m.pal; if (m.mc && (!m.mk || !p3(m.mc))) delete m.mc; if (m.pr && !(Array.isArray(m.pr) && m.pr.length === 2 && m.pr.every((q) => q && isKind(q.k)))) delete m.pr; m.pr?.forEach(twig); return m; }
/** 還り種のデータをたしかめる。使えない物は null */
export function tidySeed(s) { if (!s || !isKind(s.k) || !p3(s.p)) return null; s.n = cleanName(s.n) || '？'; s.lv = +s.lv || 1; s.u = +s.u || 0; s.s = [].concat(s.s).filter(okS).slice(0, 3); return s.s.length ? s : null; }
export { fuse, famOf, pairKey, FLV, TLMAX, tlMul, tlMix };
// ---------------- 装備 ----------------
export const MSLOT = [{ n: '牙かざり', ic: 'claw' }, { n: 'よろい', ic: 'armor' }, { n: '頭かざり', ic: 'hat' }];
/** 頭かざりの見た目 */
export const HATS = { ribbon: 'リボン', flower: '花かんむり', goggle: 'ゴーグル', feather: '羽かざり', horn: '角かぶと', tiara: '銀のティアラ', halo: '天使の輪', champ: '覇者の冠' };
const HR = [null, ['ribbon', 'flower'], ['ribbon', 'flower', 'goggle'], ['flower', 'goggle', 'feather'], ['goggle', 'feather', 'horn', 'tiara'], ['horn', 'tiara', 'halo']];
const PRE = ['こもれびの', '夕やけの', 'みなもの', 'こなゆきの', 'ほむらの', 'いなずまの', 'はなふぶきの', '星あかりの', '白銀の', '天空の'];
const NOUN = [['木の牙', '鉄の牙', '銀の牙', '竜の牙', '星喰いの牙'], ['布の胴着', '革の胴当て', '鎖の胴当て', '聖なる胴当て', '神獣のよろい']];
const MSUB = ['atkp', 'hpp', 'defp', 'cr', 'cd', 'eld', 'skd', 'cdr'], HM = ['atkp', 'cr', 'cd', 'eld', 'hpp', 'skd'];
const r4 = (x) => Math.round(x * 1e4) / 1e4, RM = [0, 0.72, 0.86, 1, 1.18, 1.4], LK = (l) => 0.6 + l * 0.0075;
/** モンスター用の装備。s: 10 牙 / 11 よろい / 12 頭 */
export function makeMg(f, r, u, o = {}, rnd = Math.random) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], s = o.s ?? 10 + Math.floor(rnd() * 3), q = RM[r] * (0.94 + rnd() * 0.12); const e = { u, s, r, l: f, e: 0 };
  if (s === 10) e.m = [['atk', Math.round((6 + f * 1.7) * q)]]; else if (s === 11) e.m = [['hp', Math.round((80 + f * 31) * q)], ['def', Math.round((3 + f * 0.6) * q)]]; else { e.hd = o.hd || pick(HR[r]); const k = o.main || pick(HM); e.m = [[k, r4(ST[k].b * 3.1 * LK(f) * q)]]; }
  const pool = MSUB.filter((k) => !e.m.some((m) => m[0] === k)); e.b = []; for (let i = 0; i < r - 1; i++) { const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; e.b.push([k, r4(ST[k].b * LK(f) * (0.75 + rnd() * 0.5))]); } return e;
}
export const mgName = (e) => (e.hd === 'champ' ? HATS.champ : PRE[Math.min(9, Math.floor((e.l - 1) / 10))] + (e.s === 12 ? HATS[e.hd] : NOUN[e.s - 10][e.r - 1]));
export const mgIcon = (e) => (e.s === 12 ? 'h_' + e.hd : e.s === 10 ? 'claw' : 'armor');
// ---------------- テイム ----------------
/** なつく確率。miss: つづけて失敗した数 / lure: なつき笛 / n: いまいるモンスターの数 (はじめの数体は なつきやすい) */
export function tameRate(f, { miss = 0, lure = false, luck = 0, n = 3 } = {}) { const K = MK[f.kind]; if (!K || f.lord || f.kind === 'boss') return 0; let p = K.tame * (1 + miss * 0.1) * (1 + luck * 0.5) * (f.elite ? 0.7 : 1); if (n === 0) p = Math.max(p, 0.2 + miss * 0.16); else if (n < 3) p = Math.max(p, 0.1 + miss * 0.03); if (lure) p *= 2; return Math.min(0.9, p); }
/** なついたときのレベル (深い階の敵でも、育てる楽しみが残るように抑える) */
export const tameLv = (lv) => Math.max(1, Math.min(30, Math.round(lv <= 10 ? lv * 0.8 : 8 + (lv - 10) * 0.36)));
// ---------------- 道具 ----------------
Object.assign(ITEMS, {
  fruit1: { n: '響きの実', d: 'モンスターに食べさせると、経験値が 200 入る。', ic: 'fruit', xp: 200, price: 320 }, fruit2: { n: '響きの大実', d: 'モンスターに食べさせると、経験値が 1200 入る。', ic: 'fruit', xp: 1200, price: 1700 }, fruit3: { n: '黄金の響き実', d: 'モンスターに食べさせると、経験値が 7000 入る。', ic: 'fruit', xp: 7000, price: 9000 },
});
export const FRUITS = ['fruit1', 'fruit2', 'fruit3'];
// ---------------- 階級とレート ----------------
export const RANKS = [
  { id: 'E', n: 'Eランク', c: '#a9b6cc', at: 0 }, { id: 'D', n: 'Dランク', c: '#7fd8a0', at: 1100 }, { id: 'C', n: 'Cランク', c: '#6cc6ff', at: 1220 }, { id: 'B', n: 'Bランク', c: '#8f9bff', at: 1360 },
  { id: 'A', n: 'Aランク', c: '#d08bff', at: 1520 }, { id: 'S', n: 'Sランク', c: '#ffb45a', at: 1700 }, { id: 'SS', n: 'SSランク', c: '#ff7a6a', at: 1900 }, { id: 'SSS', n: 'SSSランク', c: '#ffe27a', at: 2120 },
];
const lerpT = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (x - T[i - 1][0])) / (T[i][0] - T[i - 1][0]); return T.at(-1)[1]; };
/** レートに見合う相手のレベル・腕前 (0〜1)・能力の倍率・装備の段階 */
export const rateLv = (r) => Math.round(lerpT([[1000, 2], [1100, 5], [1220, 10], [1360, 16], [1520, 23], [1700, 31], [1900, 39], [2120, 47], [2400, 50]], r));
export const rateAi = (r) => lerpT([[1000, 0.04], [1100, 0.13], [1220, 0.24], [1360, 0.35], [1520, 0.47], [1700, 0.58], [1900, 0.7], [2120, 0.78], [2400, 0.95]], r);
export const rateMul = (r) => lerpT([[1000, 0.68], [1100, 0.77], [1220, 0.84], [1360, 0.9], [1520, 0.95], [1700, 0.98], [1900, 1.02], [2120, 1.04], [2500, 1.35], [3000, 1.62], [3600, 1.95]], r);
export const rateGear = (r) => lerpT([[1000, 0], [1150, 0], [1220, 0.6], [1360, 1.4], [1520, 2.2], [1700, 3], [1900, 3.9], [2120, 4.7], [2300, 5]], r);
/** 勝ち負けでのレートの動き */
export function rateGain(m, ro, win) { const e = 1 / (1 + 10 ** ((ro - m.rt) / 400)), K = (m.w + m.l < 8 ? 74 : 52) * (win && m.st >= 2 ? 1.3 : 1); return win ? Math.max(8, Math.round(K * (1 - e))) : -Math.max(4, Math.round(K * e * 0.55)); }
/** 昇格戦に出られるか */
export const promo = (m) => m.rk < RANKS.length - 1 && m.rt >= RANKS[m.rk + 1].at;
/** 昇格戦で待つ相手 (人, モンスターの種類, 名前, 特別な姿) */
export const CHAMPS = [
  null, { by: 'coco', k: 'slime_wind', nm: 'もちまる', line: 'わたしの もちまる、すっごく はねるんだから！' }, { by: 'nel', k: 'wisp_ice', nm: 'ゆきあかり', line: 'ねむい……けど、ゆきあかりは おきてる。' }, { by: 'akane', k: 'knight_fire', nm: 'カグツチ', line: '手加減なし！ 正面からぶつかるよ！' }, { by: 'ren', k: 'bat_thunder', nm: 'ジンライ', line: '規則その一。見失った者から負ける。' },
  { by: 'ciel', k: 'golem_ice', nm: 'グレイシア', line: '勝率を計算しました。……言わないでおきます。' }, { by: 'lumiel', k: 'mimic', nm: 'パンドラ', look: 'grimoire', line: 'ふふ、開けたら最後ですよ？ なんて。' }, { by: 'nox', k: 'knight_thunder', nm: 'アルバ', look: 'alba', line: 'ここまで来たのね。……いい夜にしましょう。' },
];
/** はじめてその階級に上がったときのほうび */
export const RANKUP = [
  null, { dew: 10, coin: 3000, fruit1: 5, gear: [[3, 'flower']] }, { dew: 15, coin: 6000, fruit1: 8, lure: 1, gear: [[3, 'goggle'], [3]] }, { dew: 20, coin: 11000, fruit2: 3, lure: 1, gear: [[4, 'feather'], [3]] }, { dew: 30, coin: 18000, fruit2: 5, lure: 2, gear: [[4, 'horn'], [4]] },
  { dew: 50, coin: 30000, fruit2: 8, lure: 2, gear: [[5, 'tiara'], [4], [4]] }, { dew: 75, coin: 50000, fruit3: 2, lure: 3, gear: [[5, 'halo'], [5], [4]] }, { dew: 150, coin: 120000, fruit3: 5, lure: 5, gear: [[5, 'champ'], [5], [5]] },
];
/** 1 戦のほうび (階級 i、勝ったか、相手の強さ) */
export function battleReward(i, win, lv, rnd = Math.random) { const c = Math.round((160 + 190 * i + lv * 26) * (win ? 1 : 0.25)); const o = { coin: c }; const xp = Math.round(xpNeed(lv) * (win ? 0.62 : 0.2) + (win ? 30 : 10)); if (win) { o.dew = 1 + Math.floor(i / 3); if (rnd() < 0.5) o[i >= 6 && rnd() < 0.2 ? 'fruit3' : i >= 3 ? 'fruit2' : 'fruit1'] = 1 + (i < 3 && rnd() < 0.4 ? 1 : 0); if (rnd() < 0.08) o.lure = 1; } let gear = 0; if (win && rnd() < 0.42 + i * 0.03) { const t = rnd(), p5 = [0, 0, 0.005, 0.015, 0.04, 0.08, 0.14, 0.22][i], p4 = [0.01, 0.04, 0.09, 0.16, 0.26, 0.36, 0.45, 0.5][i]; gear = t < p5 ? 5 : t < p5 + p4 ? 4 : t < p5 + p4 + 0.45 ? 3 : 2; } return { o, xp, gear }; }
const TRN = ['見習い', '旅の', '森の', '湖の', '砂の', '夜の', '白嶺の', '琥珀の', '港町の', '風まかせの'], TRM = ['ポポ', 'リラ', 'ジーク', 'マルタ', 'ノア', 'フィン', 'ユズ', 'カノン', 'テオ', 'サザ', 'ベル', 'クルト'];
/** 挑戦できる相手 3 人 (少し下・同じくらい・少し上)。負けがつづくと少し手加減する */
export function rivals(m, seed, rnd = Math.random, sky = true) { const els = ['fire', 'water', 'wind', 'thunder', 'ice', null], used = new Set(), A = DEX.filter((q) => { const K = MK[q]; if (!sky && isSky(q)) return false; return K.top ? m.rt > 2000 : K.w < 3 || m.rt > (K.tame < 0.03 ? 1500 : 1180); }); return [-85, 5, 95].map((d, i) => { const r = Math.max(960, m.rt + d + Math.round((rnd() - 0.5) * 24)); const A2 = A.filter((q) => !used.has(q)), ki = A2[Math.floor(rnd() * A2.length)], el = els[Math.floor(rnd() * els.length)]; used.add(ki); const k = isZoo(ki) ? homeOf(ki) : el && !(ki === 'mimic' && rnd() < 0.5) ? ki + '_' + el : ki; const R = mkRival(k, r, { by: TRN[Math.floor(rnd() * TRN.length)] + TRM[Math.floor(rnd() * TRM.length)], tier: i }, rnd); for (let j = 0; j < 9 && R.m.nm === m.nm; j++) R.m.nm = randName(k, rnd); return R; }); }
export function mkRival(k, r, o = {}, rnd = Math.random) { const m = makeMon(k, rateLv(r), -1, rnd); if (o.nm) m.nm = o.nm; const g = rateGear(r), gear = []; for (const s of [10, 11, 12]) { const q = Math.min(5, Math.floor(g) + (rnd() < g % 1 ? 1 : 0)); if (q > 0) { const e = makeMg(Math.max(1, m.lv), q, 0, { s, hd: o.hd }, rnd); e.e = Math.min(10, Math.round(g * 1.4)); gear.push(e); } } return { ...o, m, r, gear, mul: rateMul(r), ai: rateAi(r) }; }
void FOES;
