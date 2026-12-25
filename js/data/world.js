// ワールドの設計データ。ゲーム本体と tools/build-world.mjs の両方から使う。
import { SKYNESTS } from './sky.js';
// 座標: x = 東(+)・西(-)、z = 南(+)・北(-)、単位 m。海面は y=0。
export const WORLD = 2048, HALF = 1024, N = 1024, TEXEL = WORLD / N;
export const HMIN = -48, HMAX = 600; // height.bin (u16) の範囲
export const LAKE = { x: 0, z: 90, r: 178, y: 16 };
export const SPAWN = { x: 6, z: 566, yaw: Math.PI };
export const PEAK = { x: 70, z: -640 };
export const TREE_OF_ECHO = { x: 0, z: 96, h: 26 }; // 湖の島に立つ「歌の木」

export const WAYPOINTS = [
  { id: 'hill', name: '始まりの丘', x: 14, z: 548 },
  { id: 'lake', name: '歌の木の湖畔', x: 26, z: 306 },
  { id: 'sakura', name: '薄紅の森', x: -470, z: 190 },
  { id: 'autumn', name: '琥珀の台地', x: 470, z: 120 },
  { id: 'snow', name: '白嶺の麓', x: 96, z: -318 },
  { id: 'coast', name: '潮騒の浜', x: -420, z: 650 },
  { id: 'garden', name: 'しじまの庭', x: -430, z: -330 },
  { id: 'niwa', name: '預かり所の庭', x: 94.2, z: 459.4 },
];
export const TOWERS = [
  { id: 'tw', name: '薄紅の鐘の塔', x: -640, z: 60, el: 'wind', lv: 3, wave: [['slime_wind', 3], ['golem', 1]] },
  { id: 'te', name: '琥珀の鐘の塔', x: 650, z: -70, el: 'fire', lv: 6, wave: [['slime_fire', 3], ['wisp_thunder', 2], ['golem', 1]] },
  { id: 'tn', name: '白嶺の鐘の塔', x: 150, z: -452, el: 'ice', lv: 9, wave: [['slime_ice', 2], ['wisp_ice', 2], ['golem_ice', 2]] },
];
export const ARENA = { id: 'arena', name: 'しじまの庭', x: -560, z: -480, r: 46 };
/** 逆さ楽堂の入口 (rot: 門の正面の向き) */
export const GATE = { id: 'dun', name: '逆さ楽堂の門', x: 34, z: 573, rot: -1.82 };
/** 預かり所の庭: 連れていないモンスターが過ごす所 (r: 柵の半径, a: 門の向き) */
export const NIWA = { id: 'niwa', name: '預かり所の庭', x: 104, z: 442, y: 24.35, r: 13.4, a: -0.7 };
/** コロシアム: 湖へ向かう道のそば (a: 正面の門の向き、東の道を向く) */
export const COLO = { id: 'colo', name: 'コロシアム', x: -52, z: 382, y: 16, a: Math.PI / 2 };
export const CAMPS = [
  { id: 'c1', x: 44, z: 456, lv: 1, mobs: [['slime_water', 3]] },
  { id: 'c2', x: -120, z: 380, lv: 2, mobs: [['slime_wind', 2], ['slime_fire', 1]] },
  { id: 'c3', x: 210, z: 360, lv: 2, mobs: [['slime_fire', 3]] },
  { id: 'c4', x: -330, z: 300, lv: 3, mobs: [['wisp_wind', 2], ['slime_wind', 2]] },
  { id: 'c5', x: -520, z: -40, lv: 4, mobs: [['golem', 1], ['slime_wind', 2]] },
  { id: 'c6', x: 390, z: 260, lv: 4, mobs: [['wisp_thunder', 2], ['slime_thunder', 2]] },
  { id: 'c7', x: 540, z: 10, lv: 5, mobs: [['golem', 2]] },
  { id: 'c8', x: 260, z: -180, lv: 6, mobs: [['slime_ice', 3], ['wisp_ice', 1]] },
  { id: 'c9', x: -170, z: -210, lv: 6, mobs: [['slime_thunder', 3], ['wisp_thunder', 1]] },
  { id: 'c10', x: 40, z: -390, lv: 8, mobs: [['golem_ice', 1], ['wisp_ice', 2]] },
  { id: 'c11', x: -360, z: -250, lv: 8, mobs: [['golem', 1], ['wisp_thunder', 2]] },
  { id: 'c12', x: -330, z: 610, lv: 3, mobs: [['slime_water', 4]] },
  { id: 'c13', x: 420, z: 560, lv: 4, mobs: [['slime_water', 2], ['golem', 1]] },
];
/** 新しい種類のすみか。h: 出る時刻 [から, まで] (なければ、いつでも)。最初の依頼を終えると現れる。boss: 物語の最後の戦いのあとだけ */
export const NESTS = [
  // 始まりの丘
  { id: 'h1', x: -18, z: 512, lv: 1, mobs: [['otamame', 2], ['rappasou', 1]] }, { id: 'h2', x: 118, z: 556, lv: 2, mobs: [['mokkinmushi', 2], ['jabarainu', 1]] }, { id: 'h3', x: -70, z: 462, lv: 2, mobs: [['suzudori', 2], ['otamame', 1]] }, { id: 'h4', x: 152, z: 404, lv: 2, mobs: [['jabarainu', 2], ['rappasou', 1]] }, { id: 'h5', x: -280, z: 402, lv: 3, mobs: [['zenmaineko', 2]] }, { id: 'h6', x: -128, z: 340, lv: 4, mobs: [['hitorigakutai', 1]] },
  { id: 'h7', x: -70, z: 596, lv: 2, h: [18.5, 5], mobs: [['violog', 2], ['triain', 1]] }, { id: 'h8', x: -140, z: 470, lv: 3, h: [18.5, 5], mobs: [['triain', 2], ['violog', 1]] },
  // 歌の木の湖畔
  { id: 'l1', x: 96, z: 352, lv: 2, mobs: [['pokodama', 3]] }, { id: 'l2', x: -120, z: 262, lv: 4, mobs: [['onsajika', 1], ['gakufucho', 2]] }, { id: 'l3', x: 176, z: 226, lv: 5, mobs: [['harpjaku', 1], ['pokodama', 1]] }, { id: 'l4', x: 316, z: 108, lv: 5, mobs: [['tsuzumigame', 2]] }, { id: 'l5', x: -50, z: 296, lv: 5, h: [18.5, 5], mobs: [['tsukinone', 2]] }, { id: 'l6', x: 140, z: 280, lv: 5, h: [18.5, 5], mobs: [['yonakigasa', 2]] },
  // 薄紅の森
  { id: 's1', x: -396, z: 250, lv: 4, mobs: [['suzunari', 2], ['shanshan', 1]] }, { id: 's2', x: -566, z: 224, lv: 5, mobs: [['otogitsune', 2]] }, { id: 's3', x: -500, z: 96, lv: 5, mobs: [['hanauta', 3]] }, { id: 's4', x: -600, z: -40, lv: 7, mobs: [['guitargi', 1], ['shanshan', 1]] }, { id: 's5', x: -410, z: 130, lv: 5, h: [18.5, 5], mobs: [['metrowl', 2]] },
  // 琥珀の台地
  { id: 'a1', x: 536, z: 161, lv: 5, mobs: [['sabogiro', 2], ['iwamajiro', 1]] }, { id: 'a2', x: 628, z: 66, lv: 6, mobs: [['haratsuzumi', 1], ['iwamajiro', 1]] }, { id: 'a3', x: 460, z: 4, lv: 7, mobs: [['tronkabuto', 1]] }, { id: 'a4', x: 590, z: -140, lv: 7, mobs: [['hamoai', 1]] }, { id: 'a5', x: 709, z: 14, lv: 8, mobs: [['rappajishi', 1]] }, { id: 'a6', x: 490, z: -110, lv: 8, mobs: [['cymbalga', 1]] },
  // 潮騒の浜
  { id: 'b1', x: -392, z: 684, lv: 3, mobs: [['kastagai', 3]] }, { id: 'b2', x: -477, z: 638, lv: 4, mobs: [['awagasa', 2], ['kastagai', 1]] }, { id: 'b3', x: -278, z: 690, lv: 4, h: [18.5, 5], mobs: [['rinkurage', 3]] }, { id: 'b4', x: -430, z: 604, lv: 8, h: [4, 8], mobs: [['utakujira', 1]] },
  // 白嶺
  { id: 'n1', x: 160, z: -434, lv: 7, mobs: [['tsuraran', 3]] }, { id: 'n2', x: 228, z: -332, lv: 8, mobs: [['harisuisho', 2]] }, { id: 'n3', x: 150, z: -290, lv: 8, mobs: [['fuekoryu', 2]] }, { id: 'n4', x: -88, z: -236, lv: 7, mobs: [['fluesagi', 1], ['tsuraran', 1]] }, { id: 'n5', x: 390, z: -520, lv: 12, h: [18.5, 5], mobs: [['hokiuma', 1]] },
  // しじまの庭
  { id: 'g1', x: -376, z: -310, lv: 9, mobs: [['tourougan', 2]] }, { id: 'g2', x: -402, z: -346, lv: 10, h: [18.5, 5], mobs: [['orgoost', 2], ['tsukumobiwa', 1]] }, { id: 'g3', x: -560, z: -480, boss: 1, lv: 14, h: [22, 3], mobs: [['yozoraou', 1]] },
  // 第四段階で増えた種類
  // 始まりの丘
  { id: 'h9', x: 132, z: 481, lv: 2, mobs: [['tsubamelody', 2], ['arioso', 1]] }, { id: 'h10', x: -145, z: 540, lv: 2, mobs: [['arioso', 3]] }, { id: 'h11', x: 1, z: 663, lv: 3, h: [18.5, 5], mobs: [['kazagumarch', 2]] },
  // 歌の木の湖畔
  { id: 'l7', x: -190, z: 190, lv: 4, mobs: [['nekoncerto', 2]] }, { id: 'l8', x: 190, z: 60, lv: 4, mobs: [['amenbone', 2], ['pokodama', 1]] }, { id: 'l9', x: -95, z: 305, lv: 5, h: [18.5, 5], mobs: [['hokutone', 2]] }, { id: 'l10', x: -215, z: 40, lv: 7, h: [4, 8], mobs: [['lyragon', 1]] },
  // 薄紅の森
  { id: 's6', x: -460, z: 30, lv: 5, mobs: [['hachidrill', 3]] }, { id: 's7', x: -640, z: 150, lv: 7, mobs: [['handpanda', 1]] }, { id: 's8', x: -520, z: -110, lv: 6, mobs: [['utsubokazoo', 3]] }, { id: 's9', x: -690, z: 250, lv: 8, mobs: [['shishiodoshin', 1]] },
  // 琥珀の台地
  { id: 'a7', x: 570, z: 260, lv: 6, mobs: [['kokecorne', 1]] }, { id: 'a8', x: 652, z: -172, lv: 8, mobs: [['aeoliarch', 1]] }, { id: 'a9', x: 419, z: 105, lv: 6, mobs: [['himawarhythm', 1]] }, { id: 'a10', x: 514, z: 84, lv: 6, mobs: [['kettledon', 2]] },
  // 潮騒の浜
  { id: 'b5', x: -380, z: 638, lv: 4, mobs: [['shakarin', 3]] }, { id: 'b6', x: -540, z: 590, lv: 6, mobs: [['yadocarillon', 1]] }, { id: 'b7', x: -466, z: 562, lv: 7, h: [16, 20], mobs: [['irukanto', 1]] },
  // 白嶺
  { id: 'n6', x: 153, z: -336, lv: 8, mobs: [['shirokumambo', 1]] }, { id: 'n7', x: 256, z: -226, lv: 7, mobs: [['snowdoremi', 3]] }, { id: 'n8', x: -109, z: -280, lv: 8, mobs: [['azarashiro', 1]] }, { id: 'n9', x: 388, z: -276, lv: 8, h: [18.5, 5], mobs: [['yureiho', 2]] },
  // しじまの庭
  { id: 'g4', x: -320, z: -380, lv: 9, h: [17, 5], mobs: [['reidio', 2]] },
  // 空の五線譜 (第二章)
  ...SKYNESTS,
];
/** 還り種を植えられる 7 つの土地。いちばん近い道の音叉で決まる */
export const LANDS = ['hill', 'lake', 'sakura', 'autumn', 'coast', 'snow', 'garden'].map((id) => WAYPOINTS.find((w) => w.id === id));
export const landOf = (x, z) => LANDS.reduce((a, l) => (Math.hypot(l.x - x, l.z - z) < Math.hypot(a.x - x, a.z - z) ? l : a)).id;
/** その種類のふるさと (迷宮にだけすむ種類は、始まりの丘) */
export const homeLand = (k) => { const c = [...NESTS, ...CAMPS].find((q) => !q.boss && q.mobs.some((m) => m[0].split('_')[0] === k)); return !c ? 'hill' : c.sky ? 'lake' : landOf(c.x, c.z); }; // 空の子の種は、いちばん空に近い歌の木の湖へ
/** いまの時刻に出ているか */
export const awake = (c, h) => !c.h || (c.h[0] > c.h[1] ? h >= c.h[0] || h < c.h[1] : h >= c.h[0] && h < c.h[1]);
// 道 (地形をならして土の道にする)
export const PATHS = [
  [[10, 575], [8, 540], [30, 490], [22, 430], [10, 370], [20, 312]],
  [[20, 312], [-60, 330], [-150, 318], [-215, 250], [-330, 215], [-470, 196], [-560, 130], [-640, 66]],
  [[20, 312], [110, 322], [205, 270], [300, 210], [400, 150], [470, 126], [560, 60], [640, -50]],
  [[-215, 250], [-228, 120], [-205, -20], [-130, -120], [-20, -200], [60, -270], [96, -314], [110, -390], [146, -440]],
  [[-130, -120], [-240, -190], [-350, -270], [-430, -326], [-500, -410], [-545, -462]],
  [[10, 575], [-90, 610], [-210, 640], [-330, 640], [-420, 646]],
  [[300, 210], [380, 380], [420, 540]],
];
// 川: 湖から南東の海へ / 山から湖へ
export const RIVERS = [
  { w: 9, pts: [[165, 120], [240, 110], [300, 60], [370, 70], [430, 210], [520, 300], [610, 330], [690, 400], [752, 448], [800, 470]], y0: 15.8, y1: -1.5 },
  { w: 6, pts: [[14, -470], [-14, -420], [-40, -360], [-60, -300], [-40, -230], [-10, -160], [4, -100], [0, -60]], y0: null, y1: 15.9 },
];
// 遺跡 (柱・アーチ・石畳)
export const RUINS = [
  { x: 6, z: 540, r: 16, kind: 'plaza', rot: 0 }, { x: 24, z: 296, r: 13, kind: 'gate', rot: 0.1 }, { x: -640, z: 60, r: 22, kind: 'tower', rot: 0.4 }, { x: 650, z: -70, r: 22, kind: 'tower', rot: -0.7 }, { x: 150, z: -452, r: 22, kind: 'tower', rot: 1.2 },
  { x: -560, z: -480, r: 48, kind: 'arena', rot: 0 }, { x: -300, z: 420, r: 12, kind: 'columns', rot: 0.8 }, { x: 330, z: 440, r: 14, kind: 'columns', rot: 2.1 }, { x: 470, z: 126, r: 11, kind: 'gate', rot: 1.3 }, { x: -470, z: 196, r: 11, kind: 'gate', rot: 1.7 },
  { x: -420, z: 640, r: 13, kind: 'columns', rot: 0.2 }, { x: 96, z: -314, r: 12, kind: 'gate', rot: 0.2 }, { x: 250, z: -60, r: 12, kind: 'columns', rot: 0.5 }, { x: -430, z: -330, r: 12, kind: 'gate', rot: 0.8 }, { x: 0, z: 96, r: 20, kind: 'shrine', rot: 0 },
  { x: 34, z: 573, r: 9, kind: 'dun', rot: -1.82 },
];
// 宝箱 (q: 0 普通 1 貴重 2 豪華)
export const CHESTS = [
  [22, 520, 0], [58, 462, 0], [-24, 604, 1], [-110, 392, 0], [226, 368, 0], [-300, 428, 1], [336, 448, 1], [4, 118, 2], [-344, 292, 0], [-506, 226, 0], [-600, 160, 1], [-668, 34, 1], [-530, -30, 1],
  [402, 246, 0], [500, 176, 0], [560, 24, 1], [678, -96, 1], [250, -46, 1], [272, -194, 0], [-160, -224, 0], [52, -404, 1], [176, -474, 1], [74, -636, 2], [-372, -240, 0], [-448, -300, 0], [-596, -520, 2],
  [-322, 626, 0], [-436, 668, 1], [430, 572, 1], [700, 260, 1], [-700, 330, 1], [-250, -20, 0], [120, 20, 0], [-90, 210, 0], [610, -250, 1], [-760, -120, 2],
];
