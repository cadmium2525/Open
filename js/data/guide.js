// しおり: できることの道しるべ。できたら、お礼を受けとれる。on: 出す時期 / go: ひらく画面 [画面, 引数] / way: 目印をつける所
import { NIWA } from './world.js';
import { LOST } from './steps.js';
const any = (D, f) => Object.values(D.chars).some(f), dex = (D) => Object.values(D.mon.dex).filter((x) => x === 2).length;
export const GUIDE = [
  { id: 'lv10', ic: 'party', n: 'だれかをLv.10まで強くする', d: '音の欠片とリラを使って、「仲間」の画面で強くできる', q: 3, v: (D) => [Math.max(...Object.values(D.chars).map((c) => c.lv)), 10], go: ['party', { tab: 'st' }], rw: { note: 20, coin: 1500 } },
  { id: 'art1', ic: 'note', n: '奏法をひとつ、おぼえる', d: '「仲間」の画面の「奏法」から。技や独奏が変わる', q: 3, v: (D) => [any(D, (c) => c.art?.some((x) => x > 0)) ? 1 : 0, 1], go: ['party', { tab: 'ar' }], rw: { note: 16, dew: 10 } },
  { id: 'pal3', ic: 'paw', n: 'モンスターを3体、仲間にする', d: 'たおした子が、ときどき、もとの姿で鳴いている。音を返すと、ついてくる', q: 2, v: (D) => [Math.min(3, D.mon.got || 0), 3], go: ['mon'], rw: { dew: 10, fruit1: 3 } },
  { id: 'dg5', ic: 'stairs', n: '逆さ楽堂の、地下5階まで降りる', d: '装備と道具が見つかる、地の底の音楽堂。手帳からも入れる', q: 3, v: (D) => [Math.min(5, D.dg.best), 5], go: ['dun'], rw: { dew: 15, heal1: 3 } },
  { id: 'dg10', ic: 'stairs', n: '逆さ楽堂の、地下10階の主をしずめる', d: '10階ごとに、大きな主が待っている', q: 4, on: (D) => D.dg.best >= 5, v: (D) => [Math.min(10, D.dg.best), 10], go: ['dun'], rw: { dew: 30, coin: 4000 } },
  { id: 'eq4', ic: 'sword', n: 'ひとりに、装備を4つ着ける', d: '武器・衣・指輪・お守り。逆さ楽堂で見つかる', q: 5, v: (D) => [Math.max(...Object.values(D.chars).map((c) => (c.eq || []).filter(Boolean).length)), 4], go: ['party', { tab: 'eq' }], rw: { dew: 10, note: 20 } },
  { id: 'co1', ic: 'arena', n: 'コロシアムで、1勝する', d: '仲間のモンスターを自分で動かして、腕くらべ', q: 3, v: (D) => [Math.min(1, D.mon.col.win || 0), 1], go: ['colo'], rw: { dew: 10, fruit1: 3 } },
  { id: 'cup1', ic: 'arena', n: '団体戦の大会で、優勝する', d: '3体で組んで、三回勝ちぬく。コロシアムの受付から', q: 5, v: (D) => [Math.min(1, Object.keys(D.mon.col.cw || {}).length), 1], go: ['colo'], rw: { dew: 30, fruit2: 2 } },
  { id: 'fu1', ic: 'fuse', n: '「声のゆりかご」をのぞく', d: '預かり所の庭で、ふたりの声を合わせて、新しい子が生まれる', q: 4, v: (D) => [D.mon.fu === 2 ? 1 : 0, 1], way: { x: NIWA.x, z: NIWA.z, n: '預かり所の庭' }, rw: { dew: 10, fruit1: 3 } },
  { id: 'dex15', ic: 'dex', n: '図鑑に、15種の仲間をのせる', d: '土地と時刻で、会える子が変わる', q: 4, v: (D) => [Math.min(15, dex(D)), 15], go: ['dex'], rw: { dew: 20, lure: 2 } },
  { id: 'ch10', ic: 'chest', n: '宝箱を、10個あける', d: '道から外れた所、高い所、水辺をさがしてみよう', q: 2, v: (D) => [Math.min(10, Object.keys(D.chests).length), 10], go: ['map'], rw: { dew: 15, coin: 2000 } },
  { id: 'ls5', ic: 'note', n: '「だれかの音」を、5つ帰す', d: '道をそれて歩くと、ちいさな音がする。近いほど、はっきり聞こえる', q: 2, v: (D) => [Math.min(5, Object.keys(D.ls || {}).length), 5], go: ['map'], rw: { dew: 15, note: 15 } },
  { id: 'lsA', ic: 'note', n: `「だれかの音」を、${LOST.length}すべて帰す`, d: '山のいただきから、浜辺まで', q: 4, on: (D) => Object.keys(D.ls || {}).length >= 5, v: (D) => [Object.keys(D.ls || {}).length, LOST.length], go: ['map'], rw: { dew: 50, coin: 10000 } },
];
/** いま出すもの */
export const guideNow = (D) => GUIDE.filter((g) => D.quest >= g.q && (!g.on || g.on(D)));
/** お礼を受けとれるものがあるか */
export const guideNew = (D) => guideNow(D).some((g) => { const [a, b] = g.v(D); return a >= b && !D.gd?.[g.id]; });
