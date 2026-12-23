// キャラクター・武器・敵・依頼などのゲームデータ
export const ELEMENTS = {
  fire: { n: '炎', c: '#ff7038', g: 'fire' }, water: { n: '水', c: '#3aa0ff', g: 'water' }, wind: { n: '風', c: '#4fe8a6', g: 'wind' },
  thunder: { n: '雷', c: '#b06bff', g: 'thunder' }, ice: { n: '氷', c: '#8be4ff', g: 'ice' }, light: { n: '光', c: '#ffd76a', g: 'light' }, phys: { n: '物理', c: '#ffffff', g: 'none' },
};
export const WEAPON_N = { sword: '片手剣', claymore: '大剣', spear: '長槍', bow: '弓', catalyst: '法器' };
// 元素反応: [基本倍率, 名前, 色]
export const REACT = {
  'fire+water': ['steam', '蒸発', '#ffb27a', 1.6], 'fire+ice': ['melt', '溶解', '#ffc8a0', 1.6], 'fire+thunder': ['overload', '過負荷', '#ff6a8a', 0], 'water+thunder': ['electro', '感電', '#c79bff', 0],
  'ice+water': ['freeze', '凍結', '#a8efff', 0], 'ice+thunder': ['super', '超電導', '#c4b4ff', 0], 'wind+*': ['swirl', '拡散', '#8affcf', 0], 'light+*': ['prism', '共鳴', '#ffe9a0', 1.35],
};
/** star: レア度 / base: [HP, 攻撃, 防御] / sk・bu: 倍率 */
export const CHARS = {
  sora: { n: 'ソラ', t: '蒼穹の奏者', star: 4, el: 'wind', wp: 'sword', fem: false, base: [1120, 26, 62], look: { a: '#c9d8ea', b: '#e8c065', g: '#6dffcf', s: 1 }, cape: { col: '#234a8f', in: '#0e1f42', trim: '#e6bd62' }, pose: 'v_cool', voice: 0,
    sk: { n: '疾風閃', d: '風の刃をまとって前方へ突き進み、道筋の敵を切り裂いて引き寄せる。', cd: 6, k: 2.3, kind: 'dash' }, bu: { n: '天穿つ旋律', d: '巨大な竜巻を呼び出し、敵を巻き込みながら継続ダメージを与える。', cd: 15, en: 60, k: 1.15, kind: 'tornado', pose: 'buA' }, line: '風が呼んでる。行こう、音のある世界へ。', bio: '音を失った世界で、ただひとり風の歌を聴くことができる旅人。眠った響塔を鳴らすため、始まりの丘に降り立つ。' },
  akane: { n: 'アカネ', t: '焔の太刀', star: 4, el: 'fire', wp: 'claymore', fem: true, base: [1240, 30, 70], look: { a: '#d8c2b8', b: '#d99a3c', g: '#ff7a3a' }, cape: { col: '#7d1620', in: '#2c070b', trim: '#f0a848', w: 0.32, len: 0.7 }, pose: 'v_cool',
    sk: { n: '紅蓮落とし', d: '跳び上がって大剣を叩きつけ、炎の柱を噴き上げる。', cd: 8, k: 3.0, kind: 'slam' }, bu: { n: '爆炎輪舞', d: '炎の波を放ち、しばらくの間、周囲を焼き続ける。', cd: 16, en: 60, k: 3.6, kind: 'nova', pose: 'buA' }, line: 'まどろっこしいのは苦手！ 一気に決めるよ！', bio: '琥珀の台地に伝わる太刀の継ぎ手。口は悪いが面倒見がよく、焚き火の番は誰にも譲らない。' },
  mio: { n: 'ミオ', t: '水鏡の歌い手', star: 4, el: 'water', wp: 'catalyst', fem: true, base: [1060, 24, 58], look: { a: '#bfe2ff', b: '#d8e8ff', g: '#49b6ff' }, pose: 'v_calm',
    sk: { n: '雫のしらべ', d: '水の輪を広げて敵を濡らし、チーム全員の体力を回復する。', cd: 9, k: 1.6, heal: 0.18, kind: 'heal' }, bu: { n: '水鏡の聖域', d: '癒やしの雨を降らせる。範囲内の敵に水ダメージ、味方は回復し続ける。', cd: 18, en: 70, k: 0.75, heal: 0.07, kind: 'rain', pose: 'buB' }, line: '大丈夫、水はちゃんと覚えているから。', bio: '湖のほとりで育った歌い手。響樹が沈黙した日から、水面に映る「昔の音」を集めている。' },
  ciel: { n: 'シエル', t: '零度の共鳴体', star: 5, el: 'ice', wp: 'spear', fem: true, base: [1290, 34, 66], look: { a: '#dff4ff', b: '#7fe6e0', g: '#8ff2ff', s: 1 }, pose: 'v_cool',
    sk: { n: '氷華連槍', d: '氷の槍を扇状に突き出し、敵を凍てつかせる。', cd: 7, k: 3.0, kind: 'cone' }, bu: { n: 'アブソリュート・ゼロ', d: '巨大な氷晶を落とし、範囲内のすべてを凍結させる。', cd: 16, en: 70, k: 6.4, kind: 'meteor', pose: 'buB' }, line: '起動完了。あなたの体温、記録しました。', bio: '白嶺の遺跡で眠っていた古代の共鳴体。感情を「室温」で表現するくせがある。' },
  nox: { n: 'ノクス', t: '夜想の魔女', star: 5, el: 'thunder', wp: 'catalyst', fem: true, base: [1180, 37, 58], look: { a: '#d5b8ff', b: '#c9a2ff', g: '#b05cff' }, pose: 'v_calm',
    sk: { n: '黒雷の瞳', d: '雷の眼を召喚し、周囲の敵を自動で撃ち続ける。', cd: 9, k: 0.85, kind: 'turret' }, bu: { n: '終夜の葬送曲', d: '空を夜に染め、無数の雷を敵に降らせる。', cd: 17, en: 80, k: 1.5, kind: 'storm', pose: 'buB' }, line: 'ふふ……夜はまだ、始まったばかりよ。', bio: '沈黙の庭の縁に住む魔女。誰よりも静けさを愛していたのに、本物の沈黙が来て初めて泣いた。' },
  lumiel: { n: 'ルミエル', t: '暁光の調律師', star: 5, el: 'light', wp: 'catalyst', fem: true, base: [1230, 35, 62], look: { a: '#fff0c8', b: '#ffd27a', g: '#ffd76a' }, pose: 'v_cute',
    sk: { n: '光冠', d: '光の輪を放って敵を貫き、チームの攻撃力を高める。', cd: 8, k: 2.6, buff: 0.25, kind: 'halo' }, bu: { n: '黎明のカデンツァ', d: '天から光の柱を連続で落とす。', cd: 16, en: 70, k: 1.9, kind: 'pillars', pose: 'buB' }, line: '朝を連れてきました。いっしょに歌いましょう？', bio: '響塔の音程を合わせる一族の末裔。寝坊の常習犯だが、本人は「朝が私を待っている」と主張する。' },
  ren: { n: 'レン', t: '迅雷の風紀長', star: 4, el: 'thunder', wp: 'sword', fem: false, base: [1160, 29, 60], look: { a: '#cfd0ea', b: '#c8a8ff', g: '#b06bff' }, cape: { col: '#2a1c55', in: '#120b28', trim: '#c9a2ff' }, pose: 'v_cool',
    sk: { n: '紫電一閃', d: '雷となって敵を貫き、感電させる。', cd: 6, k: 2.5, kind: 'dash' }, bu: { n: '雷鳴断章', d: '居合の構えから、雷の斬撃を一気に放つ。', cd: 15, en: 60, k: 1.0, kind: 'slashes', pose: 'buA' }, line: '遅刻は厳禁だ。……行くぞ。', bio: '学び舎の風紀を守り続ける青年。校舎はとうに遺跡だが、規則だけは今も守っている。' },
  coco: { n: 'ココ', t: '森のおつかい', star: 4, el: 'wind', wp: 'bow', fem: true, base: [1020, 28, 54], look: { a: '#b8dc8a', b: '#e8c878', g: '#7affa8' }, pose: 'v_cute',
    sk: { n: 'わたげの矢', d: '風の矢を扇状に放ち、敵を吹き飛ばす。', cd: 7, k: 2.4, kind: 'fan' }, bu: { n: '森の大合唱', d: '空から風の矢を雨のように降らせる。', cd: 15, en: 60, k: 0.8, kind: 'arrows', pose: 'buB' }, line: 'おつかい、まかせて！ あ、寄り道はするけどね。', bio: '薄紅の森で暮らす小さな配達人。どんな届け物も、花びらより早く届けるのが自慢。' },
  nel: { n: 'ネル', t: '雪猫の槍使い', star: 4, el: 'ice', wp: 'spear', fem: true, base: [1180, 27, 66], look: { a: '#d4e4ff', b: '#a8c8ff', g: '#9adfff' }, pose: 'v_cute',
    sk: { n: 'つららの舞', d: '氷の槍を周囲に展開し、触れた敵を傷つける。', cd: 8, k: 0.7, kind: 'orbit' }, bu: { n: '白銀ダイブ', d: '跳び上がって地面を凍らせ、氷柱を突き上げる。', cd: 15, en: 60, k: 4.4, kind: 'nova', pose: 'buA' }, line: 'さむいの、へいき。……ねむいのは、だめ。', bio: '白嶺の麓で雪崩を見張る少女。耳は飾りだと言い張るが、よく動く。' },
};
export const STARTERS = ['sora', 'akane', 'mio'];
export const CID = Object.keys(CHARS);
// 恒常の武器 (ガチャの★3と宝箱から出る共鳴片はキャラ強化に使う)
export const ITEMS = { shard: { n: '共鳴石', d: '「共鳴」に使う結晶。宝箱・依頼・響塔で手に入る。', ic: 'shard' }, note: { n: '音の欠片', d: 'キャラクターの強化に使う。敵や宝箱から手に入る。', ic: 'note' }, coin: { n: 'リラ', d: 'この世界の通貨。強化に使う。', ic: 'coin' } };
export const G3 = [ // ガチャ★3 = 強化素材
  { id: 'n1', n: '囁きの譜片', note: 12, coin: 600 }, { id: 'n2', n: '木漏れ日の譜片', note: 14, coin: 500 }, { id: 'n3', n: '潮騒の譜片', note: 10, coin: 900 }, { id: 'n4', n: '残響の譜片', note: 16, coin: 300 },
];
export const RATE = { r5: 0.016, r4: 0.13, pity5: 70, soft5: 54, pity4: 10, cost: 160 };
export const lvCost = (l) => ({ note: Math.round(3 + l * 1.6 + l * l * 0.09), coin: Math.round(80 + l * 65 + l * l * 6) });
export const MAXLV = 50;
export const statAt = (id, lv, con = 0) => { const b = CHARS[id].base, k = 1 + (lv - 1) * 0.105 + (lv - 1) ** 2 * 0.0011; const c = 1 + con * 0.07; return { hp: Math.round(b[0] * k * c), atk: Math.round(b[1] * k * c * 1), def: Math.round(b[2] * (1 + (lv - 1) * 0.06)), cr: 0.08 + con * 0.02 + Math.min(0.12, lv * 0.0025), cd: 0.6 + con * 0.05 }; };
export const FOES = {
  slime: { n: 'スライム', hp: 150, atk: 105, sp: 2.6, r: 0.55, h: 0.9, note: [1, 2], coin: 30, en: 3 }, wisp: { n: 'ウィスプ', hp: 125, atk: 118, sp: 3.4, r: 0.5, h: 1.7, note: [1, 3], coin: 40, en: 4 },
  golem: { n: '遺跡守', hp: 640, atk: 235, sp: 2.1, r: 1.0, h: 2.9, note: [4, 7], coin: 140, en: 10 }, boss: { n: '沈黙の主 ノクターン', hp: 6200, atk: 290, sp: 3.0, r: 2.3, h: 6.5, note: [40, 40], coin: 3000, en: 20 },
  bat: { n: '影コウモリ', hp: 105, atk: 100, sp: 4.2, r: 0.5, h: 2.1, note: [1, 2], coin: 35, en: 3 }, knight: { n: '鎧騎士', hp: 430, atk: 170, sp: 2.5, r: 0.6, h: 2.0, note: [3, 5], coin: 110, en: 8 }, mimic: { n: 'ミミック', hp: 520, atk: 180, sp: 2.4, r: 0.75, h: 1.2, note: [5, 8], coin: 400, en: 10 },
};
export const foeLv = (lv) => ({ hp: 1 + (lv - 1) * 0.24 + (lv - 1) ** 2 * 0.012, atk: 1 + (lv - 1) * 0.13 });
export const QUESTS = [
  { id: 'q0', n: '目覚めの丘', d: '始まりの丘を下り、道なりに湖へ向かおう', to: 'c1', goal: 'スライムの群れをたおす', type: 'camp', camp: 'c1', rw: { shard: 160, coin: 500, note: 6 }, talk: [['sora', '……静かだ。鳥も風も、音をなくしてる。'], ['mio', '三つの響塔が眠ってしまったから。目覚めさせれば、きっと響樹がまた歌います。'], ['akane', 'なら話は早い！ まずは道をふさいでるアイツらからだね！']] },
  { id: 'q1', n: '響樹の湖畔', d: '湖畔の転送石に触れよう', to: 'lake', goal: '湖畔の転送石を解放する', type: 'wp', wp: 'lake', rw: { shard: 320, coin: 800, note: 8 }, talk: [['mio', '転送石に触れておけば、いつでもここへ戻ってこられますよ。'], ['sora', 'あの光る木が響樹か。近くで見ると、ずっと大きいな。']] },
  { id: 'q2', n: '共鳴', d: 'メニューの「共鳴」で、新しい仲間を呼ぼう', goal: '共鳴を1回おこなう', type: 'gacha', rw: { coin: 1000, note: 12 }, talk: [['mio', '共鳴石が集まりましたね。石に耳を当てて……誰かの音が、聞こえませんか？']] },
  { id: 'q3', n: '薄紅の響塔', d: '西の桜の森を抜け、響塔を目覚めさせよう', to: 'tw', goal: '薄紅の響塔を目覚めさせる', type: 'tower', tower: 'tw', rw: { shard: 480, coin: 2000, note: 20 }, talk: [['akane', '見えてきた。あの赤く濁った光、いかにもって感じ。'], ['sora', '塔に触れたら、守っていた影が動きだすはずだ。準備はいい？']] },
  { id: 'q4', n: '琥珀の響塔', d: '東の紅葉の台地にある響塔へ', to: 'te', goal: '琥珀の響塔を目覚めさせる', type: 'tower', tower: 'te', rw: { shard: 480, coin: 3000, note: 26 }, talk: [['akane', '琥珀の台地はあたしの故郷なんだ。……ちゃんと、音を取り戻したい。']] },
  { id: 'q5', n: '白嶺の響塔', d: '雪山のふもとにある最後の響塔へ', to: 'tn', goal: '白嶺の響塔を目覚めさせる', type: 'tower', tower: 'tn', rw: { shard: 640, coin: 4000, note: 34 }, talk: [['mio', 'さむい……でも、あと一つ。あと一つで、響樹が目を覚まします。']] },
  { id: 'q6', n: '沈黙の主', d: '三つの音が揃った。沈黙の庭で、すべての元凶と対峙しよう', to: 'arena', goal: '沈黙の主 ノクターンをたおす', type: 'boss', rw: { shard: 1600, coin: 10000, note: 80 }, talk: [['sora', '沈黙の庭。世界から音を奪ったやつが、あそこにいる。'], ['mio', '三つの塔の音が、私たちを守ってくれます。'], ['akane', 'さあ、最後の大仕事だ。派手にいこう！']] },
  { id: 'q7', n: '終わらない旋律', d: '世界に音が戻った。宝箱や未踏の地を探しに行こう', goal: '自由に冒険する', type: 'free', rw: {}, talk: [['mio', '聞こえますか？ 響樹が……歌っています。'], ['akane', 'へへ、いい音じゃん！'], ['sora', 'ああ。でも、まだ見てない景色がある。——行こう。']] },
];
export const TIPS = ['炎と水で「蒸発」。順番に当てると大ダメージ。', '空中でもう一度ジャンプすると、光の翼で滑空できる。', '敵の攻撃が当たる直前に回避すると、時間がゆっくりになる。', '攻撃ボタンの長押しで重撃。', '控えのキャラクターも経験値の欠片で強くなる。', '転送石に触れると、地図からいつでも移動できる。', '風はほかの元素を「拡散」して周りに広げる。', '水と氷で「凍結」。動きを止めている間に攻めよう。', '画面右側をなぞるとカメラ、2本指で距離を調整。', 'たおした敵が残っていたら、戦いのあとに近づいてみよう。仲間になるかもしれない。', '「なつき笛」を使うと、3分間モンスターがなつきやすくなる。', 'モンスターは、いっしょに戦うほどレベルが上がり、新しい技を覚える。', 'コロシアムでは、相手の足もとの赤い光が攻撃の合図。直前にかわすと反撃のチャンス。'];
