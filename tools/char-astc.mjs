#!/usr/bin/env node
/**
 * 人の絵 (assets/chars/<id>.webp) を、スマホの GPU がそのまま読める圧縮形式 (ASTC 6×6) にする
 *   ASTCENC=<astcenc の実行ファイル> NODE_LIBS=<node_modules> node tools/char-astc.mjs [キャラID ...]
 * 2048×2048 の絵 1 枚が GPU で占める大きさ: 22.4 MB → 2.5 MB。小さい段 (ミップ) も、ここで作って入れておく。
 * 出力 assets/chars/<id>_t.bin (gzip): [幅 u32][段の数 u32][段 0][段 1]…
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const sharp = createRequire(process.env.NODE_LIBS ? process.env.NODE_LIBS + '/x.js' : import.meta.url)('sharp'), run = promisify(execFile);
const D = new URL('../assets/chars/', import.meta.url).pathname, ENC = process.env.ASTCENC || 'astcenc';
const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(D).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5));
/** 2×2 点の平均で半分にする (GPU が作るミップと同じ) */
const half = (p, w) => { const h = w >> 1, o = Buffer.alloc(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) { const i = (y * 2 * w + x * 2) * 4 + c; o[(y * h + x) * 4 + c] = (p[i] + p[i + 4] + p[i + w * 4] + p[i + w * 4 + 4] + 2) >> 2; } return o; };
for (const id of ids) {
  const T = mkdtempSync(join(tmpdir(), 'astc-')); try {
    let { data, info } = await sharp(D + id + '.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true }), w = info.width; const W = w, L = [];
    for (;;) { const a = join(T, w + '.png'), b = join(T, w + '.astc'); await sharp(data, { raw: { width: w, height: w, channels: 4 } }).png({ compressionLevel: 1 }).toFile(a); await run(ENC, ['-cl', a, b, '6x6', '-thorough', '-silent']); L.push(readFileSync(b).subarray(16)); if (L.at(-1).length !== Math.ceil(w / 6) ** 2 * 16) throw new Error(id + ' ' + w); if (w === 1) break; data = half(data, w); w >>= 1; }
    const h = Buffer.alloc(8); h.writeUInt32LE(W, 0); h.writeUInt32LE(L.length, 4); const z = gzipSync(Buffer.concat([h, ...L]), { level: 9 }); writeFileSync(D + id + '_t.bin', z); console.log(id, W, L.length + '段', (z.length / 1024).toFixed(0) + 'KB');
  } finally { rmSync(T, { recursive: true, force: true }); }
}
