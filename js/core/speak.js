// 話し声。ひとりにひとつ、その人の楽器がある。文のかたちを読んで、歌うように話す (録音: tools/audio/oto.mjs の VOICE)
// ・ことばのまとまりごとに、日本語の話しかたと同じ「低く入って、上がって、ゆるく下りる」節をつける
// ・高さは、いま流れている曲の調の五つの音から選ぶので、何を話しても曲とぶつからない
// ・字が出る速さと声の長さは同じ計画から作るので、声が先に終わったり、追いこしたりしない
import { clamp } from './util.js';
/** 声: [楽器, 録音の高さ 4 つ, 音の大きさ, 速さ (1 = ふつう), 上がり下がりの大きさ, いつもの高さ] */
const V = {
  rec: [[67, 72, 76, 81], 0.66], harp: [[67, 72, 76, 81], 0.8], mar: [[67, 72, 76, 81], 0.8], kal: [[76, 81, 85, 88], 0.66], cl: [[57, 62, 66, 71], 0.74], bell: [[72, 76, 81, 86], 0.6], hc: [[69, 74, 78, 83], 0.76], pz: [[48, 53, 57, 62], 1], hn: [[57, 62, 66, 71], 0.74], oca: [[74, 79, 83, 86], 0.74], vp: [[67, 72, 76, 81], 0.8],
  bn: [[43, 48, 52, 57], 1], koto: [[62, 67, 71, 76], 0.8], tb: [[45, 50, 54, 59], 0.84], gl: [[62, 67, 72, 76], 0.7], fl: [[72, 76, 81, 84], 0.62], gt: [[55, 60, 64, 69], 0.86], ob: [[64, 69, 72, 76], 0.58], cb: [[36, 41, 45, 50], 1], org: [[48, 53, 57, 62], 0.8],
};
/** 人: [声, いつもの高さ, 速さ, 上がり下がり] */
const WHO = {
  sora: ['rec', 72, 1, 0.9], mio: ['harp', 75, 0.9, 0.8], akane: ['mar', 74, 1.16, 1.3], ciel: ['kal', 82, 0.94, 0.7], nox: ['cl', 62, 0.86, 0.6], lumiel: ['bell', 79, 0.9, 0.9], lilia: ['hc', 76, 1.04, 1.1], chrono: ['pz', 54, 0.9, 0.7], ren: ['hn', 63, 1.02, 1], coco: ['oca', 81, 1.16, 1.3], nel: ['vp', 73, 1.02, 1.1],
  tsuzu: ['gt', 59, 0.82, 0.8], koto: ['koto', 70, 0.92, 1], oya: ['tb', 52, 1.06, 1.2], oyav: ['tb', 52, 1.06, 1.2], shiro: ['gl', 67, 0.78, 0.7], kuma: ['oca', 76, 1.1, 1.3], ryu: ['bn', 46, 0.74, 0.7], bell: ['cb', 46, 0.84, 0.8], noct: ['cb', 45, 0.84, 0.8], unison: ['org', 53, 0.8, 0.7],
  nana: ['bn', 53, 0.88, 0.9], mei: ['ob', 69, 0.96, 0.9], polka: ['fl', 79, 1.06, 1.2], zen: ['cl', 65, 1, 1], hiyori: ['kal', 81, 1.08, 1.2], kage: ['vp', 69, 1.06, 1],
};
/** 気持ち: [速さ, 大きさ, 上がり下がり, 高さ (半音)] s: かなしい j: うれしい a: おこる p: おどろく f: やさしい F: かみしめる */
const MOOD = { s: [0.78, 0.72, 0.6, -2], j: [1.14, 1.08, 1.35, 2], a: [1.1, 1.22, 1.15, 0], p: [1.06, 1.04, 1.4, 2], f: [0.92, 0.9, 0.9, 0], F: [0.84, 0.92, 0.8, -1] };
const PENTA = [0, 2, 4, 7, 9], deg = (k, key) => key + 12 * Math.floor(k / 5) + PENTA[((k % 5) + 5) % 5];
const near = (m, key) => { let b = 0, d = 99; for (let k = 10; k < 45; k++) { const e = Math.abs(deg(k, key) - m); if (e < d) { d = e; b = k; } } return b; };
const KAN = /[\u4e00-\u9fff々〆]/, KATA = /[\u30a1-\u30faー]/, HIRA = /[\u3041-\u309f]/, END = /[。！？!?♪]/, OPEN = /[「『（(]/, CLOSE = /[」』）)]/, SMALL = /[ゃゅょぁぃぅぇぉャュョァィゥェォっッ]/;
const CH = 0.036;
/** 文を読んで、字の出る時刻 T と、声の節 N [[時刻, 高さの段, 長さ, 強さ]…] を作る。who が無ければ字だけ (地の文) */
export function plan(txt, who, md) {
  const w = WHO[who], [ms, mv, mr] = MOOD[md] || [1, 1, 1], sp = (w ? w[2] : 0.95) * (md === 's' || md === 'F' ? 0.5 + ms * 0.5 : ms), C = [...txt], T = [], N = []; let t = 0.03, h = 7; for (const c of txt) h = (h * 31 + c.codePointAt(0)) | 0; const rnd = () => { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^= h >>> 15) >>> 0) / 4294967296; };
  /* まとまりに分ける: 漢字・カタカナに変わった所から、次のことば。1 つのまとまりに 1〜3 音 */
  let wd = null, ph = []; const words = []; const shut = (mark) => { if (wd) { ph.push(wd); wd = null; } if (ph.length) words.push({ ph, mark }); ph = []; };
  for (let i = 0; i < C.length; i++) { const c = C[i], p = C[i - 1] || ''; T.push(t); const talk = KAN.test(c) || KATA.test(c) || HIRA.test(c) || /[\w０-９]/.test(c);
    if (talk) { const big = KAN.test(c) || (KATA.test(c) && c !== 'ー'), m = SMALL.test(c) ? 0.25 : KAN.test(c) ? 1.7 : 1; if (!wd || (big && HIRA.test(p) && wd.m > 1.9)) { if (wd) ph.push(wd); wd = { t, m: 0, n: 0 }; } wd.m += m; wd.n++; wd.e = t + CH / sp; t += CH / sp; continue; }
    if (c === '…' || c === '—') { shut('…'); t += 0.11 / Math.sqrt(sp); } else if (c === '、') { shut('、'); t += 0.15 / sp; } else if (END.test(c)) { shut(c); t += i < C.length - 1 && !CLOSE.test(C[i + 1]) ? 0.26 / sp : 0.05; } else { if (OPEN.test(c) && wd) { ph.push(wd); wd = null; } t += CH / sp; } }
  shut('。');
  if (w) for (let a = 0, q = null; a < words.length; a++) { const { ph: P, mark } = words[a], last = mark !== '、' && mark !== '…', rng = w[3] * mr; if (!q || /[。！？!?♪]/.test(words[a - 1].mark)) q = { n: 0 };
      P.forEach((d, j) => { const len = d.e - d.t, k = clamp(Math.round(len / 0.112), 1, 4), fall = -Math.min(2.4, q.n * 0.42), fin = last && j === P.length - 1;
        for (let i = 0; i < k; i++) { let g = (k === 1 ? 0.6 : i === 0 ? -0.5 : i === 1 ? 1.5 : 1.3 - (i - 1) * 1.1) + fall + (rnd() - 0.5) * 1.3; let v = 0.78 + rnd() * 0.16 + (i === 1 ? 0.1 : 0) - q.n * 0.015; const e = fin && i === k - 1;
          if (e) g = /[？?]/.test(mark) ? 3.2 : /[！!♪]/.test(mark) ? 2 : -2 + fall * 0.3; else if (fin && i === k - 2 && /[？?]/.test(mark)) g = 0.4; if (/[！!]/.test(mark)) { v *= 1.14; g += 0.5; }
          N.push([d.t + (len * i) / k + (rnd() - 0.5) * 0.012, g * rng, e ? 1.5 : 1, v * mv, e ? 2 : i === 0 && j === 0 ? 1 : 0]); }
        q.n++; }); }
  return { C, T, N, end: t };
}
export class Speaker {
  constructor(audio) { this.au = audio; this.on = null; }
  /** この会話に出てくる人の声を、先に読んでおく */
  warm(ids) { const s = new Set(); for (const id of ids) if (WHO[id]) s.add(WHO[id][0]); this.au.preload([...s].flatMap((v) => [0, 1, 2, 3].map((k) => 'v_' + v + k))); }
  /** 話す。p: plan() の結果 */
  say(id, p, { vol = 1, md = '', max = 99 } = {}) {
    this.hush(); const a = this.au, c = a.ctx, w = WHO[id]; if (!w || !c || c.state !== 'running' || !p.N.length) return; const [L, lv] = V[w[0]], key = a.key(), base = near(w[1] + (MOOD[md]?.[3] || 0), key), t0 = c.currentTime + 0.03, bus = c.createGain(); bus.gain.value = vol * lv * 0.86; bus.connect(a.gS); const o = (this.on = { bus, s: [], dead: false }); const end = t0 + p.end + 1;
    const ld = L.map((_, k) => a.load('se_v_' + w[0] + k)); let left = p.N.length, prev = -99;
    for (const [t, g, len, v, acc] of p.N.slice(0, max)) { let k = base + Math.round(g); if (k === prev && !acc) k += g > 0 ? -1 : 1; prev = k; const m = deg(k, key); let b = 0; for (let i = 1; i < 4; i++) if (Math.abs(L[i] - m) < Math.abs(L[b] - m)) b = i;
      ld[b].then((buf) => { if (o.dead) return; const at = t0 + t; if (at < c.currentTime - 0.02) return; const s = c.createBufferSource(), q = c.createGain(); s.buffer = buf; s.playbackRate.value = 2 ** ((m - L[b]) / 12); const A = Math.max(at, c.currentTime), D = (buf.duration / s.playbackRate.value) * (len > 1 ? 1 : 0.72); q.gain.setValueAtTime(v, A); q.gain.setTargetAtTime(0, A + D * 0.7, D * 0.1); s.connect(q).connect(bus); s.start(A); s.stop(A + D * 1.15); o.s.push(s); s.onended = () => { q.disconnect(); }; }).catch(() => {}).finally(() => left--); }
    setTimeout(() => { if (!o.dead) { o.dead = true; bus.disconnect(); } }, Math.max(0, (end - c.currentTime) * 1000)); void left;
  }
  /** だまる (次のせりふ・とばす) */
  hush() { const o = this.on; this.on = null; if (!o || o.dead) return; o.dead = true; const c = this.au.ctx, t = c.currentTime; o.bus.gain.setTargetAtTime(0, t, 0.02); for (const s of o.s) { try { s.stop(t + 0.12); } catch { /* 停止済み */ } } setTimeout(() => o.bus.disconnect(), 160); }
}
