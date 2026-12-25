// 大会とチームの一覧 (団体戦)
/** 大会。rc: 初めて優勝すると作り方がわかる主 / r: 1 回戦・準決勝・決勝の強さ / sf・f: 準決勝と決勝の相手 / mood: 旗の色 / hour: 時刻 / col: 杯の色 */
export const CUPS = [
  { id: 'wakaba', rc: ['mosslord', 'ambros', 'clariken'], n: 'わかば杯', t: 'はじめての大会', r: [1050, 1090, 1130], sf: 'coco', f: 'nel', mood: 'D', hour: 10.2, col: [0.62, 0.3, 0.12], rw: { dew: 15, coin: 5000, fruit1: 6, gear: [[3, 'flower'], [3]] } },
  { id: 'soyo', rc: ['machine', 'mukadenza', 'behimoz'], n: 'そよかぜ杯', t: '町の人気者がそろう', r: [1230, 1280, 1330], sf: 'akane', f: 'ren', mood: 'C', hour: 14, col: [0.72, 0.42, 0.2], rw: { dew: 25, coin: 12000, fruit2: 3, lure: 1, gear: [[4, 'goggle'], [3]] } },
  { id: 'niji', rc: ['grandopera', 'grimoire', 'reverie'], n: 'にじいろ杯', t: '六つの音がぶつかる', r: [1450, 1510, 1570], sf: 'ciel', f: 'lumiel', mood: 'B', hour: 15.6, col: [0.72, 0.76, 0.84], rw: { dew: 40, coin: 25000, fruit2: 6, lure: 2, gear: [[4, 'horn'], [4], [4]] } },
  { id: 'hoshi', rc: ['glaciel', 'sakuya', 'nocturne'], n: 'ほしあかり杯', t: '夜の闘技場の大一番', r: [1720, 1780, 1850], sf: 'mio', f: 'nox', mood: 'A', hour: 20.4, col: [0.95, 0.68, 0.26], rw: { dew: 60, coin: 45000, fruit3: 2, lure: 3, gear: [[5, 'tiara'], [5], [4]] } },
  { id: 'sora', rc: ['alba', 'armilla', 'baladia'], n: 'そらわたり杯', t: '空の島の代表が集まる', need: 'sky', r: [1960, 2020, 2080], sf: 'mei', f: 'tempesta', mood: 'SS', hour: 18.05, col: [1, 0.72, 0.3], rw: { dew: 90, coin: 80000, fruit3: 4, lure: 4, gear: [[5, 'halo'], [5], [5]] } },
  { id: 'kanade', rc: ['unison', 'cathedrag', 'fine'], n: '星奏杯', t: 'いちばん強い三体を決める', need: 'sky', r: [2150, 2220, 2300], sf: 'sora', f: 'king', mood: 'SSS', hour: 21.4, col: [1, 0.8, 0.42], rw: { dew: 160, coin: 150000, fruit3: 8, lure: 6, gear: [[5, 'champ'], [5], [5]] } },
];
/** 名のあるチーム。l: [型, 名前, 特別な姿] の 3 つ */
export const SQUADS = {
  coco: { bid: 'coco', tn: 'もちもち組', line: 'わたしたち、はねるのだけは だれにも負けないんだから！', l: [['slime_wind', 'もちまる'], ['pokodama', 'ぽこぽこ'], ['otamame', 'おたま']] },
  nel: { bid: 'nel', tn: 'うたたね隊', line: 'ふあ……。早く終わらせて、みんなで お昼寝しよう。', l: [['wisp_ice', 'ゆきあかり'], ['tsuraran', 'つらら'], ['metrowl', 'すやすや']] },
  akane: { bid: 'akane', tn: '祭りばやし', line: '太鼓が三つそろえば、もう祭りだ！ 行くよ！', l: [['tsukumobiwa', 'べんてん'], ['haratsuzumi', 'どんどこ'], ['knight_fire', 'カグツチ']] },
  ren: { bid: 'ren', tn: '規則正しい三体', line: '規則その三。三体目を忘れた者から負ける。', l: [['bat_thunder', 'ジンライ'], ['violog', 'カマイ'], ['harpjaku', 'スイレン']] },
  ciel: { bid: 'ciel', tn: '絶対零度', line: '三体の連携率、九十七パーセント。……残りは、気合いです。', l: [['golem_ice', 'グレイシア'], ['fluesagi', 'シラユキ'], ['harisuisho', 'クォーツ']] },
  lumiel: { bid: 'lumiel', tn: '夜明けの聖歌隊', line: '三つの声が重なると、どんな朝より明るいのですよ。', l: [['suzunari', 'ミサ'], ['gakufucho', 'アリア'], ['mimic', 'パンドラ', 'grimoire']] },
  mio: { bid: 'mio', tn: '水鏡の三重奏', line: 'きれいに重なるまで、何度でも合わせてきたの。', l: [['utakujira', 'ミナモ'], ['hornautil', 'さざなみ'], ['yozoraou', 'ツクヨミ']] },
  nox: { bid: 'nox', tn: '夜想曲', line: 'いい夜ね。……三つの音で、終わらせてあげる。', l: [['knight_thunder', 'アルバ', 'alba'], ['orgoost', 'ノクターン'], ['voltenor', 'ライメイ']] },
  mei: { k: 0.93, by: 'メイ先生', ic: 'meestro', tn: '雲の牧野合唱隊', line: 'みなさん、いきますよ。さん、はい！', l: [['meestro', 'メイ先生'], ['drammoth', 'おおだいこ'], ['clarabbit', 'ぴょん']] },
  tempesta: { k: 0.78, by: 'テンペスタ', ic: 'tempesta', tn: '嵐の三つ巴', line: 'よくぞここまで。……嵐の歌を、受けてみよ。', l: [['tempesta', 'テンペスタ'], ['arpeggiorochi', 'アルペジオロチ'], ['phenicello', 'フェニチェロ']] },
  sora: { bid: 'sora', tn: '蒼穹の友だち', line: '旅で出会ったなかまと、ここまで来た。全力でいくよ！', l: [['fuekoryu', 'ピッコロ'], ['solario', 'ゴンゴレオ'], ['timbald', 'ティンバルド']] },
  king: { k: 0.8, by: '王 ユニゾン', ic: 'unison', tn: 'ひとつ声の近衛', line: 'かつては、一つの音しか知らなかった。……いまは、三つの音を連れている。', l: [['unison_light', 'ユニゾン'], ['valkylyra', 'ヴァルキリラ'], ['kagechorus', 'かげうた']] },
};
/** 1 回戦などに出る、町や島のチーム */
export const NPC = ['港町のうたい隊', '砂浜はしり隊', '風まかせの三体', '森のひびき組', '湖のほとり組', '琥珀の石工組', '白嶺のそり隊', '夜ふかし同盟', '朝いちばん組', '旅の一座', '灯台もり隊', '薄紅の花見組', '見習い楽師団', '古道具の会', 'おまつり男組', '迷宮帰りの三体', '雨の日クラブ', '木の実ひろい隊', '橋のたもと組', 'はらぺこ三人衆'];
/** 主の作り方を、どこまで知っているか: 0 まだ何も / 1 主に会ったので、親が 1 種類だけ / 2 大会で優勝したか、もう仲間にした。M: save.d.mon */
export const topKnow = (M, k) => ((M.dex[k] || 0) >= 2 || CUPS.some((c) => c.rc.includes(k) && M.col.cw?.[c.id]) ? 2 : M.dex[k] ? 1 : 0);
export const cupOf = (k) => CUPS.find((c) => c.rc.includes(k));
