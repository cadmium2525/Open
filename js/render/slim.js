// 影に使う形: 影の絵の 1 点より細かい所を、近くの頂点にまとめる。頂点の中身はそのまま使うので、骨の動きにもついていく
import * as T from '../../lib/three.min.js';
/** cell: まとめるます目の大きさ (m)。ps: 位置の数の単位。骨や、すけた絵の場所がちがう頂点どうしは、まとめない */
export function thin(g, cell, ps = 1) {
  const I = g.index.array, P = g.attributes.position, A = P.array, w = P.itemSize, a = g.drawRange.start, b = Math.min(I.length, a + g.drawRange.count), k = ps / cell, J = g.attributes.skinIndex, W = g.attributes.skinWeight, U = J && g.attributes.uv; const id = new Int32Array(P.count).fill(-1), M = new Map(), X = [], best = [], far = [];
  const cellOf = (v) => { const o = v * w; let n = (Math.floor(A[o] * k) + 1024) + (Math.floor(A[o + 1] * k) + 1024) * 2048 + (Math.floor(A[o + 2] * k) + 1024) * 4194304; if (J) { let m = 0; for (let i = 1; i < 4; i++) if (W.array[v * 4 + i] > W.array[v * 4 + m]) m = i; n = n * 256 + J.array[v * 4 + m]; n = n * 16 + (Math.floor(U.getX(v) * 4) & 3) * 4 + (Math.floor(U.getY(v) * 4) & 3); } return n; };
  for (let i = a; i < b; i++) { const v = I[i]; if (id[v] >= 0) continue; const c = cellOf(v); let q = M.get(c); if (q === undefined) { q = best.length; M.set(c, q); best.push(-1); far.push(1e18); X.push(0, 0, 0, 0); } id[v] = q; const o = v * w; X[q * 4] += A[o]; X[q * 4 + 1] += A[o + 1]; X[q * 4 + 2] += A[o + 2]; X[q * 4 + 3]++; }
  for (let v = 0; v < id.length; v++) { const q = id[v]; if (q < 0) continue; const o = v * w, n = X[q * 4 + 3], d = (A[o] - X[q * 4] / n) ** 2 + (A[o + 1] - X[q * 4 + 1] / n) ** 2 + (A[o + 2] - X[q * 4 + 2] / n) ** 2; if (d < far[q]) { far[q] = d; best[q] = v; } }
  const out = [], seen = new Set(), N = best.length; for (let i = a; i + 2 < b; i += 3) { const x = id[I[i]], y = id[I[i + 1]], z = id[I[i + 2]]; if (x === y || y === z || z === x) continue; const lo = Math.min(x, y, z), hi = Math.max(x, y, z), key = (lo * N + (x + y + z - lo - hi)) * N + hi; if (seen.has(key)) continue; seen.add(key); out.push(best[x], best[y], best[z]); }
  return new T.BufferAttribute(P.count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1);
}
/** 影の段 (c: 0 近く / 1 遠く) に合う形を返す。小さな形・並べて描く形・動く布は、そのまま */
export function slim(m, c, size, res) {
  const g = m.geometry, o = m.userData.slim, P = g.attributes.position; if (!g.index || g.isInstancedBufferGeometry || o === false || Math.min(g.drawRange.count, g.index.count) < 1500 || !P?.array || P.isInterleavedBufferAttribute || (!o && (P.usage !== T.StaticDrawUsage || !(P.array instanceof Float32Array)))) return g;
  const key = c + ':' + res; let S = g.userData.slim; if (!S) { S = g.userData.slim = {}; g.addEventListener('dispose', () => { for (const k in S) S[k].dispose(); g.userData.slim = null; }); } let q = S[key]; if (q) return q;
  const D = o ? (o.on.slim ||= {}) : S, ix = (o && D[key]) || thin(g, ((size / res) * 0.6) / (o ? 1 : m.matrixWorld.getMaxScaleOnAxis() || 1), o?.ps); if (o) D[key] = ix; q = S[key] = new T.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(ix); q.boundingSphere = g.boundingSphere; return q;
}
