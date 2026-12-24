// 空の島の住人: 王に声をそろえられてしまった者。島の歌がもどると、自分の声で話しだす
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { GUEST } from './data.js';
import { Stand } from '../zoo/stand.js';
import { ZSIZE } from '../zoo/size.js';
import { ISLES, FOLKAT } from '../data/sky.js';
import { rand } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), GRAY = [0.62, 0.62, 0.68];
/** k: 種類 / el: その人の音 / a: 声をとられているあいだ / b: もどったあと */
export const FOLK = {
  i1: { k: 'hasukarina', el: 'light', n: 'ナナばあ', t: '池の番人', a: [['nana', 'あ、あ、あ。……すまないねえ。この高さの声しか、出せなくなってしまった。'], ['nana', '上の宮の王さまが、空じゅうの声をひとつにそろえたのさ。「みなが同じなら、けんかは起きない」と言ってね。'], ['mio', '池の水も、止まってしまったんですね。'], ['nana', '下の池から順に、鈴を鳴らしておくれ。水は、自分の音を忘れちゃいないよ。']],
    b: [['nana', 'ああ、もとの声だ。しわがれているだろう？ でも、これがいいんだよ。'], ['nana', 'むかし、空の合唱隊に、とても低い声の子がいてね。みんなが笑うものだから、だんだん歌わなくなった。'], ['nana', '……あの子は、いまごろどうしているかねえ。']] },
  i2: { k: 'meestro', el: 'wind', n: 'メイ先生', t: '合唱隊の先生', a: [['mei', 'ようこそ、雲の牧野へ。……羊たちは、みんな同じ「メ」しか言えません。'], ['mei', 'わたしは、空の合唱隊の先生でした。声をそろえなさい、とばかり教えていた。……王は、それをそのとおりにしただけなのです。'], ['sora', 'いやな言いかたをするね、先生。'], ['mei', '空に浮かぶ、風の輪をくぐってください。風が通れば、風車が歌を思い出します。']],
    b: [['mei', 'ばらばらの「メエ」が、こんなにきれいだったとは。'], ['mei', '低い声の子に、わたしは言ったのです。「きみは、口だけ動かしていなさい」と。'], ['mei', '……あやまりたい。ずっと、そう思っています。']] },
  i3: { k: 'hotalto', el: 'ice', n: 'ポルカ', t: '夜ふかしの子', a: [['polka', 'しーっ。星が、歌のとちゅうで止まってるの。'], ['polka', 'ないしょだよ。王さまはね、夜になると、ひとりでここへ来るの。池に向かって、すごーく低い声で、なにか歌ってた。'], ['akane', 'えっ、王さまって歌うの？'], ['polka', '星の歌を聞いて、鳴った順に葉っぱをふんでみて。つづきが、わかるかも。']],
    b: [['polka', '星座が、つづきを歌った！'], ['polka', 'ね、王さまの低い歌、これとぴったり合うの。下でささえてるみたいに。'], ['polka', '王さまも、いっしょに歌えばいいのにね。']] },
  i4: { k: 'kakkodoki', el: 'thunder', n: 'ゼンさん', t: '時計番', a: [['zen', 'カッ、カッ、カッ。……「コウ」が出ない。いらぬ音だと言って、王が外していったのだ。'], ['zen', 'うしろの大きなオルゴールも、六つの音を鳴らすものだった。いまは、ひとつを打つだけだ。'], ['mio', 'ちがう音を、もう一度おぼえてもらえばいいんですね。'], ['zen', '三本の柱のそばで、和音を二度ずつ鳴らしてくれ。柱に音がたまれば、胴が目を覚ます。']],
    b: [['zen', 'カッコウ！ カッコウ！ ……失礼、うれしくてな。'], ['zen', '王は小さいころ、この機関の音をよく聞きに来た。いちばん低い歯車の前に、日が暮れるまで座っていたよ。'], ['zen', '「この音がないと、ぜんぶ止まっちゃうんだね」と、うれしそうに言ってな。']] },
  i5: { k: 'teruteso', el: 'water', n: 'ヒヨリ', t: 'てるてるぼうず', a: [['hiyori', 'あめ、あめ、あめ……。晴れの歌が、うたえないの。'], ['hiyori', '嵐の竜はね、王さまの、たったひとりの友だちだったんだ。低い声を、雷みたいでかっこいいって。'], ['akane', '友だちの声まで、とっちゃったの！？'], ['hiyori', 'だから、あばれてるの。骨のまんなかの、嵐の芯に触れて。……止めてあげて。']],
    b: [['hiyori', '虹だ！ ……竜が、鳴いたよ。やさしい声で。'], ['hiyori', 'あのね、「あいつを、たのむ」って言ってた。'], ['sora', 'まかせて、って伝えてくれるかい。']] },
  i6: { k: 'kagechorus', el: 'fire', n: 'いち・に・さん', t: '三人の影', a: [['kage', 'ようこそ。ようこそ。ようこそ。'], ['kage', '……ほんとうは、三人とも、ちがうことを言いたいのに。'], ['kage', '王さまは、玉座の前だよ。いばって見えるけど、はじめて命令した日、手がふるえてた。'], ['mio', '……こわかったのは、王さまのほうかもしれません。']],
    b: [['kage', '「また来たね！」「お茶にする？」「聞いて、王さまが歌ってるよ」'], ['kage', 'いっぺんに言うと、だれも聞きとれないね。……えへへ、それがいいんだ。']] },
};
const ID = { i1: 'nana', i2: 'mei', i3: 'polka', i4: 'zen', i5: 'hiyori', i6: 'kage' }; for (const i in FOLK) { const F = FOLK[i]; GUEST[ID[i]] = { n: F.n, t: F.t, el: F.el }; }
export class Folk {
  constructor(up) { this.up = up; this.g = up.g; this.s = null; this.id = null; this.nt = 1; }
  won(id) { return !!this.up.d.a[id]; }
  clear() { const s = this.s; if (!s) return; this.g.eng.uncast(s.m); s.dispose(); this.s = this.id = null; }
  /** いちばん近い島の住人だけを出しておく */
  tick(dt) {
    const g = this.g, p = g.player.pos, I = g.event?.k === 'king' ? null : this.up.isle; if (I?.id !== this.id && !(this.s && !I && Math.hypot(this.s.pos.x - p.x, this.s.pos.y - p.y, this.s.pos.z - p.z) < 70 && g.event?.k !== 'king')) { this.clear(); if (I && FOLK[I.id]) this.make(I); }
    const s = this.s; if (!s) return; const w = this.won(this.id), d = Math.hypot(p.x - s.pos.x, p.z - s.pos.z), near = d < 9 && Math.abs(p.y - s.pos.y) < 4; if (near) { const a = Math.atan2(p.x - s.pos.x, p.z - s.pos.z) - s.yaw; s.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 2.6); s.look = g.player.pos; } else s.look = null;
    // 声をとられているあいだは色がうすく、もどると自分の色になる
    if (s.zo.H) { s.gk = (s.gk ?? (w ? 1 : 0)) + ((w ? 1 : 0) - (s.gk ?? 0)) * Math.min(1, dt * 1.2); const U = s.u.uPal.value; s.zo.H.pal.forEach((c, i) => { const m = (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1) * 0.86 + 0.04, k = 0.24 + 0.76 * s.gk; U[i].set(m + (c[0] - m) * k, m + (c[1] - m) * k, m * 1.06 + (c[2] - m * 1.06) * k); }); }
    if (d < 0.8 && Math.abs(p.y - s.pos.y) < 1.4 && !g.busy) { const k = (0.8 - d) / Math.max(d, 0.05); p.x += (p.x - s.pos.x) * k; p.z += (p.z - s.pos.z) * k; }
    if (s.air) { s.vel.y -= 14 * dt; s.pos.y += s.vel.y * dt; if (s.pos.y <= s.y0) { s.pos.y = s.y0; s.vel.y = 0; s.air = false; } }
    if ((this.nt -= dt) < 0) { this.nt = w ? rand(1.4, 3) : 1.6; if (d < 34 && !g.busy) { const F = FOLK[this.id]; g.fx.emit(P.note, s.pos.x, s.pos.y + s.H + 0.25, s.pos.z, w ? rand(-0.4, 0.4) : 0, w ? 1.1 : 0.6, w ? rand(-0.4, 0.4) : 0, w ? COL[F.el] : GRAY, w ? 0.36 : 0.3, 1.5); if (w && !s.air && Math.random() < 0.5) { s.joy = 1; s.vel.y = 2.8; s.air = true; } if (d < 12) g.audio.tone(w ? F.el : 'light', { vol: w ? 0.2 : 0.12, oct: w ? 0 : -12, pos: s.pos }); } }
    s.update(dt);
  }
  make(I) { const g = this.g, F = FOLK[I.id], at = FOLKAT[ISLES.findIndex((q) => q.id === I.id)], s = new Stand(F.k, { col: COL[F.el], seed: 5, sz: 1.3 }); s.pos.set(I.x + at[0], 0, I.z + at[1]); s.pos.y = s.y0 = g.world.ground(s.pos.x, s.pos.z, 1e3); s.H = (ZSIZE[F.k]?.[0] || 1) * 1.3; s.yaw = Math.atan2(at[0], at[1]); s.m.frustumCulled = true; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); this.s = s; this.id = I.id; }
  acts(l) { const g = this.g, s = this.s, p = g.player.pos; if (!s || g.event || g.busy || Math.hypot(s.pos.x - p.x, s.pos.z - p.z) > 3.4 || Math.abs(s.pos.y - p.y) > 2.5) return; l.push({ id: 'fk', t: `${FOLK[this.id].n}と話す`, ic: 'note', fn: () => this.talk() }); }
  async talk() {
    const g = this.g, id = this.id, s = this.s, F = FOLK[id], w = this.won(id), me = ID[id], K = (this.up.d.fk ||= {}); if (g.busy || !s) return; g.setControl(false); g.busy = true; g.pals.unoffer(); g.ui.show(false); g.lookTalk(true); const f0 = g.onSpeak; let n = 0;
    g.onSpeak = (q) => { if (q !== me) return f0(q); g.spk = null; const port = g.cam.c.aspect < 1, H = s.H, D = H * (port ? 2.5 : 2.2) + 0.9, sd = (n++ % 2 ? -0.32 : 0.3) * D; for (const o of g.stage) o.m.a.visible = false; g.cam.play([{ t: 0, p: [sd, H * 0.8 + 0.12, D], l: [0, H * (port ? 0.42 : 0.52), 0], f: 34 }, { t: 9, p: [sd * 0.7, H * 0.82 + 0.12, D * 0.95], l: [0, H * (port ? 0.42 : 0.52), 0], f: 34, lin: true }], { root: s.pos, ry: s.yaw, len: 1e6, blend: 0 }); g.eng.look.focus = D; g.audio.tone(w ? F.el : 'light', { vol: 0.4, oct: w ? 0 : -12 }); if (w) s.joy = 1; return true; };
    await g.ui.talk(w ? F.b : F.a); g.lookTalk(false); g.busy = false; g.ui.show(true); g.setControl(true); if (w && !K[id]) { K[id] = 1; g.fx.burst(P.note, v(s.pos.x, s.pos.y + s.H, s.pos.z), 10, COL[F.el], { sp: 2.6, up: 2, size: 0.32, life: 1.4, drag: 1.3 }); g.audio.se('g_star', { vol: 0.6 }); g.give({ dew: 10, note: 10 }); g.ui.toastBuff(`${F.n}からのお礼`, 'light'); g.save.write(); }
  }
}
