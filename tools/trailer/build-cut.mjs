// 絵コンテ → 「つなぐ」(mp4mp3) のプロジェクト JSON。長さは「小節」で書く (150 BPM・1 小節 = 1.6 秒 = 48 コマ)
// node tools/trailer/build-cut.mjs 撮った絵のフォルダ(clip) 音のフォルダ out.json
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [CL, SE, OUT] = process.argv.slice(2), BAR = 1.6, F = 1 / 30, r3 = (x) => Math.round(x * 1e6) / 1e6;
const BORN = { brightness: 1.1, saturation: 1.04 }; /* 生まれた子の顔が暗くしずまないように */
/* [絵, 始めのコマ, 並べるコマ数, 速さ, 色] : 上から順に並ぶ */
const CUT = [
  /* 0 静けさ: 同じカメラのまま、朝の色がひと拍で消える */ ['a0', 0, 48], ['a1', 48, 96], ['a2', 24, 48], ['a3', 0, 96],
  /* 6 島 */ ['b0', 22, 36], ['b1', 36, 60], ['b2', 40, 48], ['b3', 30, 48], ['b4', 20, 60],
  /* 11 どんな遊びか */ ['x1', 2, 36], ['bu_akane', 3, 12], ['bu_akane', 31, 12], ['x3', 4, 48], ['cs', 0, 24],
  /* 14 ひとり 1 音 */ ['ca', 0, 24], ['cb', 0, 24], ['cc', 0, 24], ['cd', 0, 24],
  /* 16 和音 */ ['d1', 18, 96],
  /* 18 独奏: 構えと着弾を 1 拍半ずつ */ ['bu_sora', 2, 24], ['bu_sora', 31, 24], ['bu_nox', 3, 24], ['bu_nox', 31, 24], ['bu_ciel', 3, 24], ['bu_ciel', 47, 24], ['bu_lumiel', 3, 24], ['bu_lumiel', 31, 24],
  /* 22 仲間 */ ['e0', 0, 48], ['e1', 20, 48], ['f3', 8, 48], ['f4', 8, 48], ['g1', 0, 96],
  /* 28 */ ['h1', 2, 48], ['h2', 10, 48], ['i1', 0, 48], ['i3', 1, 24], ['i2', 1, 24],
  /* 32 合体 */ ['j', 84, 24], ['j', 138, 24], ['j', 191, 144], ['j', 335, 81], ['#', 0, 15], ['jb', 52, 48, 1, BORN], ['jc', 0, 24, 1, BORN],
  /* 39.5 主 */ ...['mosslord', 'sakuya', 'cathedrag', 'clariken', 'grandopera', 'glaciel', 'nocturne'].map((k) => ['ku_' + k, k === 'sakuya' ? 3 : k === 'clariken' ? 1 : 6, 24]),
  /* 43 団体戦・空 */ ['l1', 3, 12], ['l1', 15, 12], ['l1', 31, 12], ['l1', 45, 12], ['l3', 2, 24], ['l4', 1, 24], ['m1', 0, 48], ['m2', 12, 24], ['m3', 0, 24],
  /* 47 王 */ ['n2', 0, 47], ['n3', 1, 25], ['n5', 0, 36], ['n4', 8, 36],
  /* 50 題名 */ ['o2', 0, 288],
];
/* 音量: 絵ごとの効果音 (0 なら入れない) と、鳴らさない音 */
const SV = { a0: 0.5, a1: 0.5, a2: 0.5, a3: 0.7, o2: 0, g1: 0.5, l1: 0.42, d1: 0.5, e1: 0.75, h1: 0.6, j: 0.5, n2: 0.5, n3: 0.6, n4: 0.62, e0: 0.62, l3: 0.72, x1: 0.7, x3: 0.6, bu_akane: 0.8, bu_sora: 0.8, bu_nox: 0.8, bu_ciel: 0.8, bu_lumiel: 0.8 }, NO = /^(fz_birth|step|amb_|ui_quest|text|warn|cry_|foe|slime)/, SEV = eval('(' + fs.readFileSync(new URL('../../js/core/audio.js', import.meta.url), 'utf8').match(/SEV = (\{[^}]*\})/)[1] + ')');
const P = { version: 1, name: '星奏のエコリア トレーラー', width: 1920, height: 1080, fps: 30, background: '#05060f', fadeOut: 1.1, media: { song: { name: 'song.wav' }, black: { name: 'black.png' } }, clips: [], overlays: [], motions: [], texts: [], shapes: [], effects: [], audios: [{ media: 'song', start: 0, in: 0, out: 1.6, volume: 2, fadeOut: 0.03 }, { media: 'song', start: 1.6, in: 1.6, out: 4.8, volume: 0.6, fadeIn: 0.02, fadeOut: 0.02 }, { media: 'song', start: 4.8, in: 4.8, out: 6.4, volume: 1.3, fadeIn: 0.05, fadeOut: 0.02 }, { media: 'song', start: 6.4, in: 6.4, volume: 1, fadeIn: 0.02, fadeOut: 2 }] };
const FIL = { j: { brightness: 1.14, contrast: 1.02, saturation: 1.04 }, ...Object.fromEntries(['mosslord', 'cathedrag', 'clariken', 'glaciel', 'nocturne'].map((k) => ['ku_' + k, { brightness: 1.14, contrast: 1.02, saturation: 1.05 }])), ...Object.fromEntries(['bu_lumiel'].map((k) => [k, { brightness: 0.95, contrast: 1.03 }])) };
/* 冒頭は色のない世界。a3 で顔を上げる瞬間 (46 コマ目) から、36 コマかけて色がもどる */
const tone = (id, a, n, fl) => {
  if (id === 'a1' || id === 'a2') return [[a, n, { brightness: 1, contrast: 1.04, saturation: 0.1 }]];
  if (id === 'a3') { const g = (k) => ({ brightness: r3(0.64 + 0.36 * k), contrast: 1.04, saturation: r3(0.1 + 0.9 * k) }); return [[a, 46, g(0)], ...Array.from({ length: 18 }, (_, i) => [a + 46 + i * 2, 2, g(((i + 1) / 18) ** 1.4)]), [a + 82, n - 82]]; }
  /* 題名の背景: 題名が出るのに合わせて、空の明るさを落とし、朝焼けの色を深くする */
  if (id === 'o2') { const g = (k) => ({ brightness: r3(1 - 0.12 * k), contrast: r3(1 + 0.04 * k), saturation: r3(1 + 0.12 * k) }); return [[a, 30, g(0)], ...Array.from({ length: 24 }, (_, i) => { const k = (i + 1) / 24; return [a + 30 + i * 2, 2, g(k * k * (3 - 2 * k))]; }), [a + 78, n - 78, g(1)]]; }
  return [[a, n, fl || FIL[id]]];
};
const MAT = path.join(path.dirname(path.resolve(OUT)), 'mat'), DUR = {}, TON = /^(n_|nwhite|chord|bell|answer|heal|tame|bless|ui_level|ui_get|fz_)/, HUSH = [60.27, 60.79];
const has = (f) => fs.existsSync(path.join(MAT, f)), dur = (f) => (DUR[f] ??= +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(MAT, f)]));
/** 効果音をひとつ置く。t 秒 / v 音量 / rate 高さ (四分音きざみの別ファイルにする) */
const se = (name, t, v, rate = 1) => { if (TON.test(name) && (t < 32 * BAR || t > 50 * BAR - 0.1)) rate *= 2 ** (2 / 12); const q = Math.round(Math.log2(rate) * 24), id = 'se_' + name + (q ? '_' + (q > 0 ? 'u' : 'd') + Math.abs(q) : ''), f = id + '.mp3'; if (!has('se_' + name + '.mp3')) fs.copyFileSync(path.join(SE, 'se_' + name + '.mp3'), path.join(MAT, 'se_' + name + '.mp3')); if (!has(f)) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(MAT, 'se_' + name + '.mp3'), '-af', `aresample=48000,asetrate=${Math.round(48000 * 2 ** (q / 24))},aresample=48000`, '-q:a', '3', path.join(MAT, f)]); if (t > HUSH[0] && t < HUSH[1]) return; const o = { media: id, start: r3(t), in: 0, volume: r3(v), fadeOut: 0.05 }; if (t < HUSH[0] && t + dur(f) > HUSH[0]) Object.assign(o, { out: r3(HUSH[0] - t), fadeOut: 0.04 }); use(id, f); P.audios.push(o); };
const at = {}, use = (id, name) => (P.media[id] ||= { name }); let t = 0; const miss = [];
for (const [id, a, n, sp = 1, fl] of CUT) {
  if (id === '#') P.clips.push({ media: 'black', in: 0, out: r3(n * F), volume: 0, kenburns: false });
  else { use(id, id + '.mp4'); if (!fs.existsSync(path.join(CL, id + '.mp4'))) miss.push(id); for (const [b, m, filter] of tone(id, a, n, fl)) P.clips.push({ media: id, in: r3(b * F + 0.006), out: r3((b + m * sp) * F + 0.006), volume: 0, ...(sp < 1 ? { speed: sp } : {}), ...(filter ? { filter } : {}) }); (at[id] ||= []).push([t, a, n]);
    const j = path.join(CL, id + '.json'), k = SV[id] ?? 0.55; if (k && fs.existsSync(j)) { let last = {}; for (const [s, name, vol, , rate = 1] of JSON.parse(fs.readFileSync(j))) { const u = (s - a * F) / sp; if (u < -0.02 || u > n * F - 0.05 || NO.test(name) || (id === 'd1' && /^(n_|chord)/.test(name)) /* 和音の 3 つの音は、下で拍の上に置く */ || (rate === 1 && s - (last[name] ?? -9) < 0.05)) continue; last[name] = s; const v = r3(vol * (SEV[name] ?? 0.75) * k); if (v >= 0.02) se(name, t + Math.max(0, u), v, rate); } } }
  t = r3(t + n * F);
}
const T = (b) => b * BAR; /* 小節 → 秒 */ const img = (id, s, e, o = {}) => { use(id, id + '.png'); P.overlays.push({ media: id, start: r3(Math.max(0, s - 0.004)), in: 0, out: r3(e - s), x: 0.5, y: 0.5, w: 1920 / 1080, mask: 'none', border: 0, shadow: false, anim: 'none', ...o }); };
/* 帯の見出し: 帯は左から差しこまれ、言葉は 2 コマおくれて追いかける。去るときは左へ */
const band = (id, s, e, { k = 1, y = 0.835 } = {}) => { const d = e - s, X = k / 2, Y = y - 0.335 * k, K = (q) => [{ t: 0, x: X - 0.95 }, { t: 0.24 + q, x: X + 0.005, ease: 'out' }, { t: 0.36 + q, x: X }, { t: r3(d - 0.2), x: X }, { t: r3(d), x: X - 0.95, ease: 'in' }], o = { x: X - 0.95, y: r3(Y), scale: k }; img(id + '_b', s, e, { ...o, keys: K(0) }); img(id + '_t', s, e, { ...o, keys: K(0.07) }); };
const name = (id, s, e, d = 1) => img(id, s, e, { keys: [{ t: 0, x: 0.5 - 0.07 * d, opacity: 0 }, { t: 0.13, x: 0.5, opacity: 1, ease: 'out' }, { t: r3(e - s), x: 0.5 + 0.012 * d, ease: 'linear' }] });
const soft = (id, s, e, o = {}) => { const d = e - s; img(id, s, e, { keys: [{ t: 0, opacity: 0, scale: 0.985 }, { t: 0.7, opacity: 1 }, { t: r3(d - 0.6), opacity: 1 }, { t: r3(d), opacity: 0, scale: 1.02 }], ...o }); };
soft('p1', T(1) + 0.35, T(3) - 0.15, { y: 0.76 }); soft('p2', T(3) + 0.1, T(4), { x: 0.73, y: 0.34 }); soft('p3', 6.9, 9.4, { x: 0.28, y: 0.81 });
band('t_go', T(6.75) + 0.1, T(8)); band('t_ex', T(8) + 0.1, T(11.1)); band('t_ch', T(16) + 0.1, T(17.25), { k: 0.84, y: 0.135 }); band('t_so', T(18) + 0.1, T(20)); band('t_tm', T(22) + 0.2, T(24)); band('t_co', T(28), T(30)); band('t_dn', T(30), T(32)); band('t_fu', T(33), T(35), { y: 0.2 }); band('t_bo', T(39.5), T(40.5)); band('t_te', T(43) + 0.05, T(43.95), { k: 0.84, y: 0.4 }); band('t_sk', T(45), T(46.5)); band('t_kg', T(47) + 0.05, T(48));
const S0 = (id) => at[id][0][0], E0 = (id) => S0(id) + at[id][0][2] * F;
[['cs', 'sora', 'wind'], ['ca', 'akane', 'fire'], ['cb', 'mio', 'water'], ['cc', 'ciel', 'ice'], ['cd', 'nox', 'thunder']].forEach(([c, n, el]) => { name('n_' + n, S0(c), E0(c)); se('n_' + el, S0(c), 0.5); }); name('n_child', T(38.5), T(39.5)); name('n_lumiel', T(21), T(22), -1);
/* 和音: 音を置く拍で、音符を 1 つずつ大きく出す (音の時刻は、撮った絵の記録と照らして確かめる) */
{ const J = JSON.parse(fs.readFileSync(path.join(CL, 'd1.json'))), a0 = at.d1[0][1] * F, on = (q) => (J.find((e) => q.test(e[1]) && e[0] > a0 - 0.02) || [])[0]; console.log('和音: 絵の中の時刻', [/^n_wind$/, /^n_fire$/, /^n_ice$/, /^chord/].map((q) => r3((on(q) ?? NaN) - a0)).join(' '), '/ 札 0.4 1.2 2 2.4'); const pop = { keys: [{ t: 0, scale: 1.18, opacity: 0.3 }, { t: 0.1, scale: 0.98, opacity: 1, ease: 'out' }, { t: 0.18, scale: 1 }] }, s0 = S0('d1'); ['ch1', 'ch2', 'ch3', 'ch4'].forEach((id, i) => img(id, s0 + [0.4, 1.2, 2, 2.4][i], E0('d1'), pop)); ['wind', 'fire', 'ice'].forEach((e, i) => se('n_' + e, s0 + [0.4, 1.2, 2][i], 0.6)); se('chord3', s0 + 2.4, 0.6);
  /* 王との戦い: 同じ札で、もう一度 三和音をむすぶ */ ['ck1', 'ck2', 'ck3', 'ch4'].forEach((id, i) => img(id, S0('n5') + i * 0.4, E0('n4'), pop)); ['water', 'wind', 'fire'].forEach((e, i) => se('n_' + e, S0('n5') + i * 0.4, 0.55)); }
for (const k of ['cathedrag', 'clariken', 'grandopera', 'glaciel', 'nocturne']) name('m_' + k, S0('ku_' + k), E0('ku_' + k));
{ const N = 22, z = T(26) + 0.1; for (let i = 0; i < N; i++) { const v = Math.round(156 * (1 - (1 - (i + 1) / N) ** 2.4)), u = z + i * 2.5 * F; if (i % 2 === 0 || i === N - 1) se(i === N - 1 ? 'ui_level' : 'ui_tap', u, i === N - 1 ? 0.4 : 0.22); img('d' + v, u, i === N - 1 ? T(28) : u + 2.5 * F, i === N - 1 ? { keys: [{ t: 0, scale: 1.05 }, { t: 0.22, scale: 1, ease: 'out' }] } : {}); } img('num', z, T(28), { keys: [{ t: 0, x: 0.46, opacity: 0 }, { t: 0.25, x: 0.5, opacity: 1, ease: 'out' }] }); }
/* 題名: 真ん中に出て、そのあと左へ寄り、右から縦画面のスマホが入る */
const Z = T(50), GO = T(53) - 0.15, card = (id, s, k0) => { const u = GO - s; img(id, s, T(56), { keys: [...k0, { t: r3(Math.max(u, k0.at(-1).t)), x: 0.5, y: 0.455, scale: 1 }, { t: r3(u + 0.5), x: 0.365, y: 0.5, scale: 0.8, ease: 'ease' }, { t: r3(T(56) - s), x: 0.365, y: 0.5, scale: 0.81, ease: 'linear' }] }); };
img('dusk', Z + 1.2, T(56), { keys: [{ t: 0, opacity: 0 }, { t: 0.45, opacity: 1 }] }); img('dusk2', GO, T(56), { keys: [{ t: 0, opacity: 0 }, { t: 0.6, opacity: 1 }] });
card('logo', Z + 1.6, [{ t: 0, opacity: 0.4, scale: 1.22, x: 0.5, y: 0.455 }, { t: 0.1, opacity: 1, scale: 1.05, ease: 'out' }, { t: 0.5, scale: 1, ease: 'out' }]); se('chord3', Z + 1.6, 0.5); se('bell1', Z + 1.6, 0.4); se('mute', T(1), 0.6); se('fz_birth', T(38), 0.5); card('tag', Z + 3.0, [{ t: 0, opacity: 0, x: 0.5, y: 0.467 }, { t: 0.7, opacity: 1, y: 0.455, ease: 'out' }]);
img('play', T(53) + 0.4, T(56), { x: 0.365, scale: 0.8, keys: [{ t: 0, opacity: 0, y: 0.512 }, { t: 0.7, opacity: 1, y: 0.5, ease: 'out' }] });
{ const X = 0.822, pho = (id, a, n, s, keys) => { use(id, id + '.mp4'); P.overlays.push({ media: id, start: r3(s), in: r3(a * F + 0.006), out: r3((a + n) * F + 0.002), volume: 0, x: X, y: 0.5, w: 0.4, mask: 'round', radius: 0.1, border: 0.014, borderColor: '#14112e', shadow: true, anim: 'none', ...(keys ? { keys } : {}) }); }; pho('ph1', 30, 83, GO + 0.2, [{ t: 0, x: X, y: 1.5 }, { t: 0.7, x: X, y: 0.49, ease: 'out' }, { t: 0.95, x: X, y: 0.5 }]); pho('ph2', 0, 60, T(54.75)); }
/* 画面の仕上げ */ const fx = (type, s, e, intensity, o = {}) => P.effects.push({ type, start: r3(Math.max(0, s - 0.004)), end: r3(e), intensity, on: 'video', ...o });
fx('letterbox', 0, T(6), 0.5); fx('grain', T(1), T(6), 0.25); fx('vignette', T(1), T(6), 0.45); fx('flash', T(51), T(51) + 0.35, 0.45); fx('flash', T(6), T(6) + 0.5, 0.75); fx('flash', T(16), T(16) + 0.3, 0.5); fx('flash', T(38), T(38) + 0.6, 0.8); fx('flash', T(50), T(50) + 0.5, 0.7);  
/* 拍の頭で、ぐっと寄って戻る */ P.effects.push({ type: 'camera', start: r3(S0('jc') - 0.004), end: r3(E0('jc') - 0.004), intensity: 1, on: 'video', keys: [{ t: 0, scale: 1.5, x: -0.05, y: 0.11 }, { t: 0.8, scale: 1.4, x: -0.05, y: 0.1, ease: 'out' }] }); for (const id in at) if (/^(bu|ku)_/.test(id)) { const u = S0(id); P.effects.push({ type: 'camera', start: r3(u), end: r3(u + 0.5), intensity: 1, on: 'video', keys: [{ t: 0, scale: 1.09 }, { t: 0.32, scale: 1, ease: 'out' }, { t: 0.5, scale: 1 }] }); }
/* 小数のまるめで切り替えが 1 コマ遅れないよう、最初の絵だけ 4 ミリ秒みじかくする */ P.clips[0].out = r3(P.clips[0].out - 0.004); P.clips[0].transition = { type: 'black', duration: 0.35 };
fs.writeFileSync(OUT, JSON.stringify(P, null, 1)); console.log('長さ', t, '秒 =', t / BAR, '小節 / 音', P.audios.length, '/ まだ無い絵', miss.join(' ') || 'なし');
