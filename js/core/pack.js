// 詰めたデータを開く。gzip でほどいてから、予測とのずれを元に戻す (詰める側は tools/pack.mjs)。
// 計算は加減乗除と平方根だけなので、どの機械・ブラウザでも同じ値になる。
/** gzip をほどく */
export const gunzip = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
/** 成分ごとに、前との差で並んでいる数を戻す。b 元のバイト列, o 位置, C 型, n 点の数, k 成分の数 */
export function undelta(b, o, C, n, k) { const a = new C(n * k), w = a.BYTES_PER_ELEMENT; for (let c = 0; c < k; c++) { let l = 0; for (let i = 0; i < n; i++) { if (w === 1) l += b[o + i]; else { const z = b[o + i] | (b[o + n + i] << 8); l += (z >> 1) ^ -(z & 1); } a[i * k + c] = l; } o += n * w; } return a; }
/** 高さの表 (横 N × 縦 M) を戻す: 左・上・左上から予測した値とのずれ */
export function ungrid(b, N, M) { const n = N * M, H = new Uint16Array(n); for (let j = 0, o = 0; j < M; j++) for (let i = 0; i < N; i++, o++) { const A = i ? H[o - 1] : 0, B = j ? H[o - N] : 0, C = i && j ? H[o - N - 1] : 0, z = b[o] | (b[n + o] << 8); H[o] = A + B - C + ((z >> 1) ^ -(z & 1)); } return H; }

const TY = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array };
/** 見出しつきの数の表を開く (人物): [見出しの長さ, 見出し, 表…]。buf: 名前 → [型, 成分の数, 数の個数] → { h 見出し, A 名前 → 数の列 } */
export function openTable(b) { const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), A = {}; let o = 4 + n; for (const k in h.buf) { const [t, c, l] = h.buf[k]; A[k] = undelta(b, o, TY[t], l / c, c); o += A[k].byteLength; } return { h, A }; }

// ---- 体の形 (点と三角) ----
const F = new Float64Array(6), V = new Float64Array(3);
/** 単位ベクトルに垂直な 2 つの軸 → F */
function frame(x, y, z) { const s = z >= 0 ? 1 : -1, a = -1 / (s + z), b = x * y * a; F[0] = 1 + s * x * x * a; F[1] = s * b; F[2] = -s * x; F[3] = b; F[4] = s + y * y * a; F[5] = -y; }
/** きざみ: 向き 1/NQ, 流れ 1/FQ */
export const NQ = 200, FQ = 36;
/** 予測した向きから、(i,j) だけ傾けた単位ベクトル → V */
export function tilt(x, y, z, i, j) { frame(x, y, z); const u = i / NQ, v = j / NQ, q = u * u + v * v, k = 1 / (1 + q), a = 2 * u * k, b = 2 * v * k, c = (1 - q) * k; V[0] = x * c + F[0] * a + F[3] * b; V[1] = y * c + F[1] * a + F[4] * b; V[2] = z * c + F[2] * a + F[5] * b; return V; }
/** tilt の逆: 向き (a,b,c) を表す (i,j) */
export function untilt(x, y, z, a, b, c) { frame(x, y, z); const d = x * a + y * b + z * c, p = F[0] * a + F[1] * b + F[2] * c, q = F[3] * a + F[4] * b + F[5] * c, l = Math.sqrt(p * p + q * q); if (d < 0 && l < 0.0125) return [32000, 0]; /* 真うら */ const k = NQ * (d < 0 ? (1 - d) / (l * l) : 1 / (1 + d)); return [Math.round(p * k), Math.round(q * k)]; }
/** 流れの予測 (x,y,z) を面 n に沿わせた単位ベクトル → V。向きが決まらなければ面の軸 */
export function along(x, y, z, a, b, c) { const d = x * a + y * b + z * c; x -= a * d; y -= b * d; z -= c * d; const l = Math.sqrt(x * x + y * y + z * z); if (l < 0.05) { frame(a, b, c); V[0] = F[0]; V[1] = F[1]; V[2] = F[2]; } else { V[0] = x / l; V[1] = y / l; V[2] = z / l; } return V; }
const zz = (z) => (z >> 1) ^ -(z & 1);
/** 三角を編みもどす。S: 流れの列 → I 三角の番号, R 点ごとの [使い回す点 (-1 なし), 予測に使う 3 点] */
export function weave(S, nt, nv) {
  const [T, T2, XL, XH, D] = S, I = new Uint16Array(nt * 3), R = new Int32Array(nv * 4), E = new Int32Array(48), W = new Int32Array(16); let e = 0, w = 0, n = 0, x = 0, y = 0, last = 0, ref = 0;
  const num = () => { const v = zz(XL[x] | (XH[x] << 8)); x++; return v; };
  const vert = (c, p, q, r) => { if (c === 0) { const o = n * 4; if (D[n]) R[o] = ref += num(); else R[o] = -1; R[o + 1] = p; R[o + 2] = q; R[o + 3] = r; W[w++ & 15] = n; return n++; } if (c < 15) return W[(w - c) & 15]; last += num(); W[w++ & 15] = last; return last; };
  const edge = (p, q, r) => { const k = (e++ & 15) * 3; E[k] = p; E[k + 1] = q; E[k + 2] = r; };
  for (let t = 0; t < nt; t++) { const c = T[t], h = c >> 4; let p, q, r; if (h < 15) { const k = ((e - 1 - h) & 15) * 3; p = E[k]; q = E[k + 1]; r = vert(c & 15, p, q, E[k + 2]); } else { const z = n ? n - 1 : 0; p = vert(c & 15, z, z, z); q = vert(T2[y++], p, p, p); r = vert(T2[y++], q, p, p); edge(q, p, r); } edge(r, q, p); edge(p, r, q); I[t * 3] = p; I[t * 3 + 1] = q; I[t * 3 + 2] = r; }
  return { I, R };
}
/** 形からの向き (同じ場所の点はまとめる) */
export function shape(P, I, R, nv) { const C = new Int32Array(nv), G = new Float64Array(nv * 3); for (let v = 0; v < nv; v++) C[v] = R[v * 4] < 0 ? v : C[R[v * 4]]; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 4, b = I[t + 1] * 4, c = I[t + 2] * 4, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (let k = 0; k < 3; k++) { const o = C[I[t + k]] * 3; G[o] += x; G[o + 1] += y; G[o + 2] += z; } } for (let v = 0; v < nv; v++) { const o = C[v] * 3; let x = G[o], y = G[o + 1], z = G[o + 2]; const l = Math.sqrt(x * x + y * y + z * z); if (v === C[v]) { if (l > 0) { G[o] = x / l; G[o + 1] = y / l; G[o + 2] = z / l; } else { G[o] = 0; G[o + 1] = 1; G[o + 2] = 0; } } } return G; }
/** 体を開く。b: ほどいたバイト列, o: 列の始まり, ls: 列ごとの長さ → { P 位置+厚み, N 向き, F 流れ+長さ, K 材質, U 絵の座標, B 骨, I 三角 } */
export function openBody(b, o, ls, nt, nv) {
  const S = ls.map((l) => b.subarray(o, (o += l))), { I, R } = weave(S, nt, nv), P = new Int16Array(nv * 4), N = new Int8Array(nv * 4), Fl = new Uint8Array(nv * 4), K = new Uint8Array(nv * 4), U = new Uint16Array(nv * 2), B = new Uint8Array(nv * 4); const [X0, X1, Y0, Y1, Z0, Z1, TH, N0, N1, M0, M1, FT, FL, K0, K1, K3, B0, B1, BW, U0, U1, V0, V1] = S.slice(5), u = new Int32Array(nv * 2);
  // 位置 (使い回す点は同じ場所) と、点ごとの小さな値
  for (let v = 0, k = 0; v < nv; v++) { const o4 = v * 4, r = R[o4], a = R[o4 + 1], c = R[o4 + 2], d = R[o4 + 3], a4 = a * 4, c4 = c * 4, d4 = d * 4, f = r < 0 ? a4 : r * 4, g = r < 0 ? c4 : f; if (r < 0) { P[o4] = P[a4] + P[c4] - P[d4] + zz(X0[k] | (X1[k] << 8)); P[o4 + 1] = P[a4 + 1] + P[c4 + 1] - P[d4 + 1] + zz(Y0[k] | (Y1[k] << 8)); P[o4 + 2] = P[a4 + 2] + P[c4 + 2] - P[d4 + 2] + zz(Z0[k] | (Z1[k] << 8)); k++; } else { P[o4] = P[f]; P[o4 + 1] = P[f + 1]; P[o4 + 2] = P[f + 2]; }
    P[o4 + 3] = (((P[f + 3] + P[g + 3]) >> 1) + zz(TH[v])) & 63; Fl[o4 + 3] = ((Fl[f + 3] + Fl[g + 3]) >> 1) + zz(FL[v]); K[o4] = K[f] + K0[v]; K[o4 + 1] = K[f + 1] + K1[v]; K[o4 + 3] = K[f + 3] + K3[v]; B[o4] = B[f] + B0[v]; B[o4 + 1] = B[f + 1] + B1[v]; B[o4 + 2] = ((B[f + 2] + B[g + 2]) >> 1) + zz(BW[v]);
    const w = v * 2; u[w] = u[a * 2] + u[c * 2] - u[d * 2] + zz(U0[v] | (U1[v] << 8)); u[w + 1] = u[a * 2 + 1] + u[c * 2 + 1] - u[d * 2 + 1] + zz(V0[v] | (V1[v] << 8)); U[w] = u[w] * 16 + (u[w] >> 8); U[w + 1] = u[w + 1] * 16 + (u[w + 1] >> 8); }
  // 向きは「形からの向き」、流れは「となりの流れ」からのずれ
  const G = shape(P, I, R, nv); for (let v = 0; v < nv; v++) { const o4 = v * 4, r = R[o4]; let x, y, z; if (r < 0) { x = G[v * 3]; y = G[v * 3 + 1]; z = G[v * 3 + 2]; } else { x = N[r * 4]; y = N[r * 4 + 1]; z = N[r * 4 + 2]; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; } tilt(x, y, z, zz(N0[v] | (N1[v] << 8)), zz(M0[v] | (M1[v] << 8))); x = V[0]; y = V[1]; z = V[2]; N[o4] = Math.round(x * 127); N[o4 + 1] = Math.round(y * 127); N[o4 + 2] = Math.round(z * 127); flowAt(Fl, R, v, N, zz(FT[v])); }
  for (let v = 0; v < nv; v++) { const o4 = v * 4; P[o4] *= 4; P[o4 + 1] *= 4; P[o4 + 2] *= 4; P[o4 + 3] = Math.round((P[o4 + 3] * 32767) / 63); }
  return { P, N, F: Fl, K, U, B, I };
}
/** 点 v の流れの予測 → [予測 3, それに直角 3] */
export function flowBase(Fl, R, v, N) { const o4 = v * 4, r = R[o4], a = (r < 0 ? R[o4 + 1] : r) * 4, c = (r < 0 ? R[o4 + 2] : r) * 4; let x = N[o4], y = N[o4 + 1], z = N[o4 + 2]; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; along(Fl[a] + Fl[c] - 255, Fl[a + 1] + Fl[c + 1] - 255, Fl[a + 2] + Fl[c + 2] - 255, x, y, z); const [p, q, s] = V; return [p, q, s, y * s - z * q, z * p - x * s, x * q - y * p]; }
function flowAt(Fl, R, v, N, i) { const f = flowBase(Fl, R, v, N), s = i / FQ, t = s / (1 - Math.abs(s)), k = 1 / (1 + t * t), a = (1 - t * t) * k, b = 2 * t * k; for (let e = 0; e < 3; e++) Fl[v * 4 + e] = Math.round(((f[e] * a + f[e + 3] * b) * 0.5 + 0.5) * 255); }
export { flowAt };
