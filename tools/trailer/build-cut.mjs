// 絵コンテ → 「つなぐ」(mp4mp3) のプロジェクト JSON。長さは「小節」で書く (150 BPM・1 小節 = 1.6 秒 = 48 コマ)
// node tools/trailer/build-cut.mjs 撮った絵のフォルダ(clip) 音のフォルダ out.json
import fs from 'node:fs'; import path from 'node:path';
const [CL, SE, OUT] = process.argv.slice(2), BAR = 1.6, F = 1 / 30, r3 = (x) => Math.round(x * 1e6) / 1e6;
/* [絵, 始めのコマ, 並べるコマ数, 速さ] : 上から順に並ぶ */
const CUT = [
  ['a1', 0, 96], ['a2', 0, 96], ['a3', 0, 96],
  ['b1', 0, 96], ['b2', 0, 96], ['b3', 0, 96], ['b4', 0, 96],
  ['c1', 0, 24], ['c2', 0, 24], ['c3', 0, 24], ['c4', 0, 24],
  ['d1', 0, 96],
  ['bu_sora', 2, 24], ['bu_sora', 31, 12], ['bu_akane', 2, 24], ['bu_nox', 3, 24], ['bu_nox', 31, 12], ['bu_ciel', 3, 24], ['bu_ciel', 47, 24], ['bu_mio', 3, 24], ['bu_lumiel', 3, 24],
  ['e1', 0, 96], ['f1', 0, 48], ['f2', 0, 48], ['g1', 0, 96],
  ['h1', 2, 60], ['h2', 0, 36], ['i1', 0, 48], ['i3', 2, 24], ['i2', 2, 24],
  ['j', 84, 24], ['j', 138, 24], ['j', 191, 144], ['j', 335, 81], ['#', 0, 15], ['j', 418, 36], ['j', 494, 36],
  ['ku_mosslord', 3, 24, 0.9], ['ku_sakuya', 3, 24, 0.9], ['ku_cathedrag', 3, 24, 0.9], ['ku_clariken', 3, 24, 0.9], ['ku_baladia', 3, 24, 0.9], ['ku_grandopera', 3, 24, 0.9], ['ku_glaciel', 3, 24, 0.9], ['ku_nocturne', 3, 24], ['ku_nocturne', 74, 24],
  ['l1', 0, 60], ['l2', 8, 36], ['m1', 0, 48], ['m2', 0, 24], ['m3', 0, 24], ['n1', 32, 96],
  ['o1', 0, 288],
];
/* 音量: 絵ごとの効果音 (0 なら入れない) と、鳴らさない音 */
const SV = { a1: 0.5, a2: 0.5, a3: 0.7, o1: 0, g1: 0.5, n1: 0.5, l1: 0.5, l2: 0.35, d1: 0.7, h1: 0.6, j: 0.5 }, NO = /^(step|amb_|ui_quest|text|warn|cry_)/, SEV = eval('(' + fs.readFileSync(new URL('../../js/core/audio.js', import.meta.url), 'utf8').match(/SEV = (\{[^}]*\})/)[1] + ')');
const P = { version: 1, name: '星奏のエコリア トレーラー', width: 1920, height: 1080, fps: 30, background: '#05060f', fadeOut: 1.1, media: { song: { name: 'song.wav' }, black: { name: 'black.png' } }, clips: [], overlays: [], motions: [], texts: [], shapes: [], effects: [], audios: [{ media: 'song', start: 0, in: 0, volume: 1, fadeOut: 2 }] };
const FIL = { j: { brightness: 1.14, contrast: 1.02, saturation: 1.04 }, ...Object.fromEntries(['mosslord', 'cathedrag', 'clariken', 'glaciel', 'nocturne'].map((k) => ['ku_' + k, { brightness: 1.14, contrast: 1.02, saturation: 1.05 }])), ...Object.fromEntries(['c1', 'c2', 'c3', 'c4'].map((k) => [k, { brightness: 1.07, contrast: 1.02, saturation: 1.03 }])) };
/* 冒頭は色のない世界。a3 で顔を上げる瞬間 (46 コマ目) から、36 コマかけて色がもどる */
const tone = (id, a, n) => {
  if (id === 'a1' || id === 'a2') return [[a, n, { brightness: 1, contrast: 1.04, saturation: 0.1 }]];
  if (id === 'a3') { const g = (k) => ({ brightness: r3(0.64 + 0.36 * k), contrast: 1.04, saturation: r3(0.1 + 0.9 * k) }); return [[a, 46, g(0)], ...Array.from({ length: 18 }, (_, i) => [a + 46 + i * 2, 2, g(((i + 1) / 18) ** 1.4)]), [a + 82, n - 82]]; }
  /* 題名の背景: 題名が出るのに合わせて、空の明るさを落とし、朝焼けの色を深くする */
  if (id === 'o1') { const g = (k) => ({ brightness: r3(1 - 0.12 * k), contrast: r3(1 + 0.04 * k), saturation: r3(1 + 0.12 * k) }); return [[a, 30, g(0)], ...Array.from({ length: 24 }, (_, i) => { const k = (i + 1) / 24; return [a + 30 + i * 2, 2, g(k * k * (3 - 2 * k))]; }), [a + 78, n - 78, g(1)]]; }
  return [[a, n, FIL[id]]];
};
const at = {}, use = (id, name) => (P.media[id] ||= { name }); let t = 0; const miss = [];
for (const [id, a, n, sp = 1] of CUT) {
  if (id === '#') P.clips.push({ media: 'black', in: 0, out: r3(n * F), volume: 0, kenburns: false });
  else { use(id, id + '.mp4'); if (!fs.existsSync(path.join(CL, id + '.mp4'))) miss.push(id); for (const [b, m, filter] of tone(id, a, n)) P.clips.push({ media: id, in: r3(b * F + 0.006), out: r3((b + m * sp) * F + 0.006), volume: 0, ...(sp < 1 ? { speed: sp } : {}), ...(filter ? { filter } : {}) }); (at[id] ||= []).push([t, a, n]);
    const j = path.join(CL, id + '.json'), k = SV[id] ?? 0.55; if (k && fs.existsSync(j)) { let last = {}; for (const [s, name, vol, , rate] of JSON.parse(fs.readFileSync(j))) { const u = (s - a * F) / sp; if (u < -0.02 || u > n * F - 0.05 || NO.test(name) || s - (last[name] ?? -9) < 0.05) continue; last[name] = s; const v = r3(vol * (SEV[name] ?? 0.75) * k); if (v < 0.02) continue; use('se_' + name, 'se_' + name + '.mp3'); P.audios.push({ media: 'se_' + name, start: r3(t + Math.max(0, u)), in: 0, volume: v, fadeOut: 0.05 }); } } }
  t = r3(t + n * F);
}
const T = (b) => b * BAR; /* 小節 → 秒 */ const img = (id, s, e, o = {}) => { use(id, id + '.png'); P.overlays.push({ media: id, start: r3(s), in: 0, out: r3(e - s - 0.004), x: 0.5, y: 0.5, w: 1920 / 1080, mask: 'none', border: 0, shadow: false, anim: 'none', ...o }); };
/* 帯の見出し: 帯は左から差しこまれ、言葉は 2 コマおくれて追いかける。去るときは左へ */
const band = (id, s, e, { k = 1, y = 0.835 } = {}) => { const d = e - s, X = k / 2, Y = y - 0.335 * k, K = (q) => [{ t: 0, x: X - 0.95 }, { t: 0.24 + q, x: X + 0.005, ease: 'out' }, { t: 0.36 + q, x: X }, { t: r3(d - 0.2), x: X }, { t: r3(d), x: X - 0.95, ease: 'in' }], o = { x: X - 0.95, y: r3(Y), scale: k }; img(id + '_b', s, e, { ...o, keys: K(0) }); img(id + '_t', s, e, { ...o, keys: K(0.07) }); };
const name = (id, s, e, d = 1) => img(id, s, e, { keys: [{ t: 0, x: 0.5 - 0.07 * d, opacity: 0 }, { t: 0.13, x: 0.5, opacity: 1, ease: 'out' }, { t: r3(e - s), x: 0.5 + 0.012 * d, ease: 'linear' }] });
const soft = (id, s, e, o = {}) => { const d = e - s; img(id, s, e, { keys: [{ t: 0, opacity: 0, scale: 0.985 }, { t: 0.7, opacity: 1 }, { t: r3(d - 0.6), opacity: 1 }, { t: r3(d), opacity: 0, scale: 1.02 }], ...o }); };
soft('p1', 1.0, 3.1, { y: 0.76 }); soft('p2', 3.9, 6.1, { x: 0.73, y: 0.34 }); soft('p3', 6.9, 9.4, { x: 0.28, y: 0.81 });
band('t_go', T(6) + 0.8, T(8)); band('t_ch', T(16) + 0.1, T(17.75), { k: 0.84, y: 0.135 }); band('t_tm', T(22) + 0.2, T(24)); band('t_co', T(28), T(30)); band('t_dn', T(30), T(32)); band('t_fu', T(33), T(35)); band('t_bo', T(39.5), T(40.5)); band('t_te', T(44) + 0.1, T(46), { k: 0.84, y: 0.4 }); band('t_sk', T(46), T(48)); band('t_kg', T(48), T(50));
const S0 = (id) => at[id][0][0], E0 = (id) => S0(id) + at[id][0][2] * F;
name('n_sora', S0('bu_sora'), E0('bu_sora')); name('n_akane', S0('bu_akane'), E0('bu_akane'), -1); name('n_nox', S0('bu_nox'), E0('bu_nox')); name('n_ciel', S0('bu_ciel'), S0('bu_ciel') + 1.0, -1); name('n_mio', S0('bu_mio'), E0('bu_mio')); name('n_lumiel', S0('bu_lumiel'), E0('bu_lumiel'), -1);
for (const k of ['cathedrag', 'clariken', 'baladia', 'grandopera', 'glaciel', 'nocturne']) name('m_' + k, S0('ku_' + k), E0('ku_' + k) + (k === 'nocturne' ? 24 * F : 0));
{ const N = 22, z = T(26) + 0.1; for (let i = 0; i < N; i++) { const v = Math.round(156 * (1 - (1 - (i + 1) / N) ** 2.4)), u = z + i * 2.5 * F; img('d' + v, u, i === N - 1 ? T(28) : u + 2.5 * F, i === N - 1 ? { keys: [{ t: 0, scale: 1.05 }, { t: 0.22, scale: 1, ease: 'out' }] } : {}); } img('num', z, T(28), { keys: [{ t: 0, x: 0.46, opacity: 0 }, { t: 0.25, x: 0.5, opacity: 1, ease: 'out' }] }); }
/* 題名 */ const Z = T(50); img('dusk', Z + 1.0, T(56), { keys: [{ t: 0, opacity: 0 }, { t: 1.4, opacity: 1 }] }); img('logo', Z + 1.6, T(56), { keys: [{ t: 0, opacity: 0, scale: 1.06 }, { t: 0.9, opacity: 1, scale: 1, ease: 'out' }, { t: 8, scale: 1.015, ease: 'linear' }] }); img('tag', Z + 3.2, T(56), { keys: [{ t: 0, opacity: 0, y: 0.512 }, { t: 0.8, opacity: 1, y: 0.5, ease: 'out' }] }); img('play', Z + 4.8, T(56), { keys: [{ t: 0, opacity: 0, y: 0.512 }, { t: 0.8, opacity: 1, y: 0.5, ease: 'out' }] });
/* 画面の仕上げ */ const fx = (type, s, e, intensity, o = {}) => P.effects.push({ type, start: r3(s), end: r3(e), intensity, on: 'video', ...o });
fx('letterbox', 0, T(6), 0.5); fx('grain', 0, T(6), 0.25); fx('vignette', 0, T(6), 0.45); fx('flash', T(6), T(6) + 0.5, 0.75); fx('flash', T(16), T(16) + 0.3, 0.5); fx('flash', T(38), T(38) + 0.6, 0.8);  
/* 拍の頭で、ぐっと寄って戻る */ for (const id in at) if (/^(bu|ku)_/.test(id)) { const u = S0(id); P.effects.push({ type: 'camera', start: r3(u), end: r3(u + 0.5), intensity: 1, on: 'video', keys: [{ t: 0, scale: 1.09 }, { t: 0.32, scale: 1, ease: 'out' }, { t: 0.5, scale: 1 }] }); }
P.clips[0].transition = { type: 'black', duration: 1.2 };
fs.writeFileSync(OUT, JSON.stringify(P, null, 1)); console.log('長さ', t, '秒 =', t / BAR, '小節 / 音', P.audios.length, '/ まだ無い絵', miss.join(' ') || 'なし');
