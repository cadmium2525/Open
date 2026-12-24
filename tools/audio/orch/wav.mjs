/* WAV (16/24/32bit・float) を読む。[L, R, 周波数] を返す (モノラルなら L と R は同じ配列) */
import { readFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
export function readWav(p) {
  let b; if (p.endsWith('.flac')) { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', p, '-c:a', 'pcm_s24le', '-f', 'wav', '-'], { maxBuffer: 1 << 29 }); if (r.status) throw new Error(p + r.stderr); b = r.stdout; } else b = readFileSync(p);
  if (b.toString('latin1', 0, 4) !== 'RIFF') throw new Error('WAV ではない: ' + p); let o = 12, f = null, d = null;
  while (o + 8 <= b.length) { const id = b.toString('latin1', o, o + 4); let n = b.readUInt32LE(o + 4); if (id === 'fmt ') f = { t: b.readUInt16LE(o + 8), c: b.readUInt16LE(o + 10), r: b.readUInt32LE(o + 12), a: b.readUInt16LE(o + 20), b: b.readUInt16LE(o + 22), s: n >= 26 ? b.readUInt16LE(o + 32) : 0 }; else if (id === 'data') { n = Math.min(n, b.length - o - 8); d = [o + 8, n]; break; } o += 8 + n + (n & 1); }
  const N = Math.floor(d[1] / f.a), L = new Float32Array(N), R = f.c > 1 ? new Float32Array(N) : L, w = f.b / 8, fl = f.t === 3 || (f.t === 65534 && f.s === 3); const g = (q) => (fl ? b.readFloatLE(q) : w === 2 ? b.readInt16LE(q) / 32768 : w === 3 ? b.readIntLE(q, 3) / 8388608 : b.readInt32LE(q) / 2147483648);
  for (let i = 0; i < N; i++) { const q = d[0] + i * f.a; L[i] = g(q); if (f.c > 1) R[i] = g(q + w); } return [L, R, f.r];
}
