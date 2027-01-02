#!/usr/bin/env node
/*
 * BGM と SE を書き出す。
 *   node tools/build-audio.mjs <mp4mp3 のフォルダ> bgm --lib <録音のフォルダ> [曲名...]   /   ... sfx --lib <録音のフォルダ> [名前...]
 * SE は CC0 の録音を重ねて組み立てる (tools/audio/oto.mjs・foley.mjs)。シンセの音・エフェクト・仕上げは「かなでる」(github.com/cadmium2525/mp4mp3 の daw/) のエンジン、
 * BGM の生楽器は CC0 の録音 (tools/audio/orch/LIB.md) を 1 音ずつ並べて演奏する (tools/audio/orch/)。
 * 譜面は tools/audio/json/*.json にも書き出すので、かなでる の「JSON を貼り付け」で開いて直せる (音は近い合成音になる)。
 */
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
import { SFX } from './audio/sfx.mjs'; import { OTO } from './audio/oto.mjs';
const arg = process.argv.slice(2), li = arg.indexOf('--lib'), lib = li >= 0 ? path.resolve(arg.splice(li, 2)[1]) + '/' : null; const [root, mode, ...names] = arg; const E = (f) => import(pathToFileURL(path.resolve(root, 'daw/js/engine', f)).href); const OUT = new URL('../assets/audio/', import.meta.url).pathname, JS = new URL('./audio/json/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true }); mkdirSync(JS, { recursive: true });
const { encodeWav } = await E('wav.js'); const mp3 = (L, R, sr, out, br) => { const w = out + '.wav'; writeFileSync(w, encodeWav(L, R, sr, 16)); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-ar', '44100', ...br, out]); unlinkSync(w); if (r.status) throw new Error(String(r.stderr)); };
if (mode === 'bgm') {
  if (!lib) { console.error('--lib <録音のフォルダ> を付けてください (tools/audio/orch/LIB.md)'); process.exit(1); }
  const [{ SONGS }, { render }, { Index }, { sketch }, { validateSong }, { analyzeAudio }] = await Promise.all([import('./audio/songs.mjs'), import('./audio/orch/render.mjs'), import('./audio/orch/index.mjs'), import('./audio/orch/sketch.mjs'), E('validate.js'), E('analyze.js')]); const index = new Index(lib, lib + 'echoria-index.json');
  for (const n of names.length ? names : Object.keys(SONGS)) {
    const s = SONGS[n](), t0 = Date.now(), sk = sketch(s), chk = validateSong(sk); if (chk.errors.length) { console.error(n, chk.errors.slice(0, 5)); process.exitCode = 1; } writeFileSync(JS + n + '.json', JSON.stringify(sk)); if (mode === 'bgm' && process.env.JSON_ONLY) continue;
    const { L, R, sr } = await render(s, { E, lib, index }); const len = Math.round((s.bars * 240 / s.bpm) * sr);
    if (s.once) { /* くり返さない曲: 余韻まで、そのまま書き出す */ let e = L.length - 1; while (e > len && Math.abs(L[e]) + Math.abs(R[e]) < 0.0008) e--; let pk = 0; for (let i = 0; i < e; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); const k = pk > 0.88 ? 0.88 / pk : 1, c = (a) => a.slice(0, e).map((x) => x * k); mp3(c(L), c(R), sr, OUT + n + '.mp3', ['-q:a', '5']); console.log(n.padEnd(8), (e / sr).toFixed(2) + 's', 'peak', pk.toFixed(2)); continue; }
    // 余韻を頭に重ねて、継ぎ目なくループさせる。前後に少し余分を付け、MP3 の遅れを吸収する
    const fold = (a) => { const o = Float32Array.from(a.subarray(0, len)); for (let i = len; i < a.length; i++) o[i - len] += a[i]; return o; }; const l = fold(L), r = fold(R); let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); const k = pk > 0.88 ? 0.88 / pk : 1; const pre = Math.round(sr * 0.1), post = Math.round(sr * 0.25); const pad = (a) => { const o = new Float32Array(len + pre + post); for (let i = 0; i < o.length; i++) o[i] = a[(i - pre + len) % len] * k; return o; };
    mp3(pad(l), pad(r), sr, OUT + n + '.mp3', ['-q:a', '4']); const a = analyzeAudio(l, r, sr, { bpm: s.bpm, beatsPerBar: 4 }); console.log(n.padEnd(8), `[${(len / sr).toFixed(3)}, ${s.bars}]`, 'LUFS', (a.lufs ?? a.loudness?.integrated ?? a.integrated ?? NaN).toFixed?.(1), 'peak', pk.toFixed(2), s.tracks.length + 'パート', s.tracks.reduce((q, t) => q + (t.n?.length ?? 0), 0) + '音', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
} else {
  /* SE: 録音から組み立てる音 (tools/audio/oto.mjs) が主。まだ合成のままの音は sfx.mjs。大きさは se-level.json (ゲームの中の釣り合いの基準) にそろえる */
  const { renderAnySfx, renderSfx } = await E('sfx.js'), LV = JSON.parse(readFileSync(new URL('./audio/se-level.json', import.meta.url))), SE = process.env.SE_OUT || new URL('./se', import.meta.url).pathname, all = { ...SFX, ...OTO }, list = {}; let F = null;
  for (const n of names.length ? names : Object.keys(all)) {
    const d = all[n]; if (!d) { console.error('✗ ない:', n); process.exitCode = 1; continue; } let L, R;
    try { if (d.p) { if (!lib) { console.error('--lib <録音のフォルダ> を付けてください (tools/audio/orch/LIB.md)'); process.exit(1); } if (!F) { const [{ Foley }, { Index }] = await Promise.all([import('./audio/foley.mjs'), import('./audio/orch/index.mjs')]); F = new Foley(lib, new Index(lib, lib + 'echoria-index.json'), renderSfx); } [L, R] = F.render({ lv: Math.min(-9, LV[n.replace(/_[bcd]$/, '')] ?? -12), ...d }, n); } else [L, R] = renderAnySfx(d, 48000); } catch (e) { console.error('✗', n, e.stack); process.exitCode = 1; continue; }
    let end = L.length - 1; while (end > 2400 && Math.abs(L[end]) + Math.abs(R[end]) < 0.0009) end--; end = Math.min(L.length, end + 480);
    if (d.loop) { const N = d.loop * 48000, X = 24000; const f = (a) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = a[i] || 0; for (let i = 0; i < X; i++) { const t = i / X; o[i] = o[i] * t + (a[N + i] ?? o[N - X + i]) * (1 - t); } return o; }; L = f(L); R = f(R); end = N; }
    list[n] = +(end / 48000).toFixed(2); mp3(L.subarray(0, end), R.subarray(0, end), 48000, SE + '/se_' + n + '.mp3', d.mono ? ['-ac', '1', '-b:a', '56k'] : ['-b:a', d.loop ? '64k' : '88k']);
  }
  F?.ix.save(); console.log(Object.keys(list).length, '個', JSON.stringify(list));
}
