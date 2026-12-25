#!/usr/bin/env node
/* トレーラーの曲を書き出す: node tools/trailer/build-song.mjs <mp4mp3 のフォルダ> <録音のフォルダ> <出力.wav> */
import { writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path'; import { song } from './song.mjs'; import { render } from '../audio/orch/render.mjs'; import { Index } from '../audio/orch/index.mjs';
const [root, lb, out] = process.argv.slice(2), lib = path.resolve(lb) + '/', E = (f) => import(pathToFileURL(path.resolve(root, 'daw/js/engine', f)).href), s = song(), t0 = Date.now();
const [{ encodeWav }, { analyzeAudio }] = await Promise.all([E('wav.js'), E('analyze.js')]); const { L, R, sr, info } = await render(s, { E, lib, index: new Index(lib, lib + 'echoria-index.json'), tail: 6 }); writeFileSync(out, encodeWav(L, R, sr, 16));
const a = analyzeAudio(L, R, sr, { bpm: s.bpm, beatsPerBar: 4 }); let pk = 0; for (const v of L) pk = Math.max(pk, Math.abs(v)); if (process.env.V) console.log(info.map((x) => x.join(' ')).join('\n')); console.log((L.length / sr).toFixed(1) + '秒', 'LUFS', (a.lufs ?? a.loudness?.integrated ?? a.integrated)?.toFixed?.(1), 'peak', pk.toFixed(2), ((Date.now() - t0) / 1000).toFixed(0) + 's');
