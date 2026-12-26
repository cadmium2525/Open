#!/usr/bin/env node
/*
 * 人物の「くぼみの陰」を頂点ごとに計算して、assets/chars/*.bin に書きこむ (何度やり直しても同じ結果)。
 *   node tools/char-ao.mjs [キャラID ...]
 * 位置の 4 番目の数 = 材質の番号 (0〜7) + 8 × 明るさ (0〜255)。髪の下のおでこ、えりの内、わき、すその内などが暗くなる
 */
import { packTable, readTable } from './pack.mjs';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { Bvh } from './zoo/bake.mjs';
const DIR = new URL('../assets/chars/', import.meta.url).pathname, N = 72, R = 0.30;
const HEMI = Array.from({ length: N }, (_, i) => { const z = Math.sqrt((i + 0.5) / N), r = Math.sqrt(1 - z * z), a = i * 2.399963; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(DIR).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4));
for (const id of ids) {
  const { h, A } = readTable(readFileSync(DIR + id + '.bin')), P = A.pos[0], Nn = A.nor[0], I = A.idx[0], nv = P.length / 4, V = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) V[i * 3 + k] = P[i * 4 + k] * h.ps;
  const ty = (i) => P[i * 4 + 3] & 7, T = []; for (let t = 0; t < h.solid; t += 3) if (ty(I[t]) !== 3) T.push(I[t], I[t + 1], I[t + 2]); const B = new Bvh(V, Uint32Array.from(T)); let lo = 1, sum = 0; const ao = new Float32Array(nv);
  for (let i = 0; i < nv; i++) { let a = [Nn[i * 4], Nn[i * 4 + 1], Nn[i * 4 + 2]]; const l = Math.hypot(...a) || 1; a = a.map((x) => x / l); const u = Math.abs(a[1]) < 0.9 ? [a[2], 0, -a[0]] : [0, -a[2], a[1]], ul = Math.hypot(...u) || 1, U = u.map((x) => x / ul), W = [a[1] * U[2] - a[2] * U[1], a[2] * U[0] - a[0] * U[2], a[0] * U[1] - a[1] * U[0]]; let s = 0; const e = ty(i) === 2 ? 0.006 : 0.004; for (const d of HEMI) { const x = U[0] * d[0] + W[0] * d[1] + a[0] * d[2], y = U[1] * d[0] + W[1] * d[1] + a[1] * d[2], z = U[2] * d[0] + W[2] * d[1] + a[2] * d[2]; const q = B.hit(V[i * 3] + a[0] * e, V[i * 3 + 1] + a[1] * e, V[i * 3 + 2] + a[2] * e, x, y, z, R); s += q >= R ? 1 : (q / R) ** 0.7; } ao[i] = s / N; }
  // となりどうしで、ならす
  for (let r = 0; r < 2; r++) { const S = ao.slice(), C = new Float32Array(nv).fill(1); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const x = I[t + k], y = I[t + ((k + 1) % 3)]; S[x] += ao[y]; C[x]++; S[y] += ao[x]; C[y]++; } for (let i = 0; i < nv; i++) ao[i] = S[i] / C[i]; }
  // 耳: 髪のすきまで暗くなりすぎると、顔から浮いた茶色い板に見える。顔に近い明るさまで戻す
  { let ey = 0, ez = 0, n = 0; for (let i = 0; i < nv; i++) if (ty(i) === 3) { ey += V[i * 3 + 1]; ez += V[i * 3 + 2]; n++; } ey /= n || 1; ez /= n || 1; if (n) for (let i = 0; i < nv; i++) if (ty(i) === 0 && Math.abs(V[i * 3 + 1] - ey) < 0.06 && Math.abs(V[i * 3]) > 0.055 && Math.abs(V[i * 3]) < 0.14 && V[i * 3 + 2] < ez - 0.04) ao[i] += (1 - ao[i]) * 0.65; }
  for (let i = 0; i < nv; i++) { P[i * 4 + 3] = ty(i) + 8 * Math.round(Math.min(1, ao[i]) * 255); lo = Math.min(lo, ao[i]); sum += ao[i]; } writeFileSync(DIR + id + '.bin', packTable(h, A)); console.log(id, nv, '最小', lo.toFixed(2), '平均', (sum / nv).toFixed(2));
}
