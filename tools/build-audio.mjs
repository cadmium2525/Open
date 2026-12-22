#!/usr/bin/env node
/*
 * BGM と SE を「かなでる」(github.com/cadmium2525/mp4mp3 の daw/) のエンジンで書き出す。
 *   node tools/build-audio.mjs <mp4mp3 のフォルダ> bgm [曲名...]   /   ... sfx
 * 曲は tools/audio/json/*.json にも書き出すので、かなでる の「JSON を貼り付け」でそのまま開いて直せる。
 */
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
import { SONGS } from './audio/songs.mjs'; import { SFX } from './audio/sfx.mjs';
const [root, mode, ...names] = process.argv.slice(2); const E = (f) => import(pathToFileURL(path.resolve(root, 'daw/js/engine', f)).href); const OUT = new URL('../assets/audio/', import.meta.url).pathname, JS = new URL('./audio/json/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true }); mkdirSync(JS, { recursive: true });
const { encodeWav } = await E('wav.js'); const mp3 = (L, R, sr, out, br) => { const w = out + '.wav'; writeFileSync(w, encodeWav(L, R, sr, 16)); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-ar', '44100', ...br, out]); unlinkSync(w); if (r.status) throw new Error(String(r.stderr)); };
if (mode === 'bgm') {
  const { renderSong } = await E('mix.js'), { validateSong } = await E('validate.js'), { analyzeAudio } = await E('analyze.js');
  for (const n of names.length ? names : Object.keys(SONGS)) {
    const s = SONGS[n](); const chk = validateSong(s); if (chk.errors.length) { console.error(n, chk.errors); process.exitCode = 1; continue; } if (chk.warnings.length) console.log(n, chk.warnings.slice(0, 3)); writeFileSync(JS + n + '.json', JSON.stringify(s)); const t0 = Date.now(); const { L, R, sr } = renderSong({ ...s, tail: 4 }); const len = Math.round((s.bars * 4 * 60 / s.bpm) * sr);
    // 余韻を頭に重ねて、継ぎ目なくループさせる。前後に少し余分を付け、MP3 の遅れを吸収する
    const fold = (a) => { const o = Float32Array.from(a.subarray(0, len)); for (let i = len; i < a.length; i++) o[i - len] += a[i]; return o; }; const l = fold(L), r = fold(R); let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(l[i]), Math.abs(r[i])); const k = pk > 0.97 ? 0.97 / pk : 1; const pre = Math.round(sr * 0.1), post = Math.round(sr * 0.25); const pad = (a) => { const o = new Float32Array(len + pre + post); for (let i = 0; i < o.length; i++) o[i] = a[(i - pre + len) % len] * k; return o; };
    mp3(pad(l), pad(r), sr, OUT + n + '.mp3', ['-b:a', '112k']); const a = analyzeAudio(l, r, sr, { bpm: s.bpm, beatsPerBar: 4 }); console.log(n.padEnd(8), (len / sr).toFixed(2) + 's', 'LUFS', (a.lufs ?? a.loudness?.integrated ?? a.integrated ?? NaN).toFixed?.(1), 'peak', pk.toFixed(2), ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
} else {
  const { renderAnySfx } = await E('sfx.js'); const list = {}; for (const [n, d] of Object.entries(SFX)) { let L, R; try { [L, R] = renderAnySfx(d, 48000); } catch (e) { console.error('✗', n, e.message); process.exitCode = 1; continue; } let end = L.length - 1; while (end > 2400 && Math.abs(L[end]) + Math.abs(R[end]) < 0.0009) end--; end = Math.min(L.length, end + 480); if (d.loop) { const N = d.loop * 48000, X = 24000; const f = (a) => { const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = a[i] || 0; for (let i = 0; i < X; i++) { const t = i / X; o[i] = o[i] * t + (a[N + i] ?? o[N - X + i]) * (1 - t); } return o; }; L = f(L); R = f(R); end = N; } list[n] = +(end / 48000).toFixed(2); mp3(L.subarray(0, end), R.subarray(0, end), 48000, OUT + 'se_' + n + '.mp3', ['-b:a', d.loop ? '64k' : '80k']); } console.log(Object.keys(list).length, '個', JSON.stringify(list));
}
