import { gameAssets, fetchAsset } from '../core/util.js';
// 地形データの読み込みと問い合わせ (高さ・法線・水面)
import * as T from '../../lib/three.min.js';
import { G } from '../render/engine.js';
import { N, HMIN, HMAX, LAKE, COLO, NIWA } from '../data/world.js';
import { loadImage, imagePixels, clamp } from '../core/util.js';
import { gunzip, ungrid } from '../core/pack.js';
const BASE = gameAssets('world');
export class HeightField {
  async load(tick) {
    const [hi, ma, mb, ob, rv] = await Promise.all([fetchAsset(BASE + 'height.bin').then((r) => r.arrayBuffer()).then((b) => gunzip(new Uint8Array(b)).catch(e => { throw new Error('height.bin 展開 ' + e.message); })), loadImage(BASE + 'mask_a.webp'), loadImage(BASE + 'mask_b.webp'), fetchAsset(BASE + 'objects.bin').then((r) => r.arrayBuffer()), fetchAsset(BASE + 'rivers.json').then((r) => r.json())].map((p) => p.then((x) => (tick?.(), x))));
    const p = ungrid(hi, N, N), H = (this.H = new Float32Array(N * N)), k = (HMAX - HMIN) / 65535; for (let o = 0; o < N * N; o++) H[o] = HMIN + p[o] * k;
    this.maskA = imagePixels(ma).data; this.maskB = imagePixels(mb).data; this._level(COLO); this._yard(NIWA); const nt = new Uint8Array(N * N * 2) /* 使うのは横と縦の傾きだけ */, en = (x) => Math.round((Math.sign(x) * Math.sqrt(Math.abs(x)) * 0.5 + 0.5) * 255);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, a = H[j * N + Math.max(0, i - 1)], b = H[j * N + Math.min(N - 1, i + 1)], c = H[Math.max(0, j - 1) * N + i], d = H[Math.min(N - 1, j + 1) * N + i]; const x = (a - b) / 4, z = (c - d) / 4, l = 1 / Math.hypot(x, 1, z); nt[o * 2] = en(x * l); nt[o * 2 + 1] = en(z * l); }
    const tx = (d, f, t, lin) => { const x = new T.DataTexture(d, N, N, f, t); x.minFilter = lin ? T.LinearMipmapLinearFilter : T.NearestFilter; x.magFilter = lin ? T.LinearFilter : T.NearestFilter; x.generateMipmaps = lin; x.anisotropy = lin ? 2 : 1; x.wrapS = x.wrapT = T.ClampToEdgeWrapping; x.needsUpdate = true; return x; };
    G.uHeight.value = tx(H, T.RedFormat, T.FloatType, false); G.uNormTex.value = tx(nt, T.RGFormat, T.UnsignedByteType, true); G.uMaskA.value = tx(new Uint8Array(this.maskA.buffer), T.RGBAFormat, T.UnsignedByteType, true); G.uMaskB.value = tx(new Uint8Array(this.maskB.buffer), T.RGBAFormat, T.UnsignedByteType, true);
    this.objects = new Int16Array(ob); this.rivers = rv; this._riverGrid(); return this;
  }
  /** 建物の敷地を平らにし、参道と広場の草を取りのぞいて道へつなぐ */
  /** 庭: 平らにならし、小屋と池のところは草をなくし、門の前に道をつける */
  _yard(C) { const H = this.H, A = this.maskA, c = Math.cos(C.a), s = Math.sin(C.a), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }; for (let j = Math.floor((C.z - 30 + 1024) / 2); j < (C.z + 30 + 1024) / 2; j++) for (let i = Math.floor((C.x - 30 + 1024) / 2); i < (C.x + 30 + 1024) / 2; i++) { const a = (i + 0.5) * 2 - 1024 - C.x, b = (j + 0.5) * 2 - 1024 - C.z, r = Math.hypot(a, b), u = a * c - b * s, w = a * s + b * c, o = j * N + i; const rr = Math.min(r, w > 0 ? Math.max(Math.abs(u) + 11, w - 5) : 999); H[o] += (C.y - H[o]) * sm(C.r + 11, C.r + 2.2, rr); const k = Math.max(sm(4.2, 2.6, Math.hypot(u, w + 8.1)), sm(3.6, 2.2, Math.hypot(u - 7.1, w + 2.4)), sm(2.6, 1.0, Math.abs(u)) * (w > -6 && w < 21 ? 1 : 0)); if (k > 0) { A[o * 4] = Math.round(A[o * 4] * (1 - k)); if (Math.abs(u) < 3) A[o * 4 + 1] = Math.max(A[o * 4 + 1], Math.round(200 * k)); } } }
  _level(C) { const H = this.H, A = this.maskA, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, gx = Math.sin(C.a), gz = Math.cos(C.a); for (let j = Math.floor((C.z - 90 + 1024) / 2); j < (C.z + 90 + 1024) / 2; j++) for (let i = Math.floor((C.x - 90 + 1024) / 2); i < (C.x + 90 + 1024) / 2; i++) { const x = (i + 0.5) * 2 - 1024 - C.x, z = (j + 0.5) * 2 - 1024 - C.z, r = Math.hypot(x, z), d = x * gx + z * gz, u = Math.abs(x * gz - z * gx), o = j * N + i; const rr = Math.min(r, d > 0 ? Math.max(u + 38, d - 13) : 999); H[o] += (C.y - H[o]) * sm(68, 47.5, rr); const wb = Math.sin(d * 0.35) * 1.1, sp = d > 40 && d < 63 ? sm(4.6, 2.4, Math.abs(u + 0) - Math.max(0, 58 - d) * 0.35 - 0.0 * wb) : 0, ring = sm(50.5, 46, r + Math.sin(Math.atan2(z, x) * 9) * 0.8), k = Math.max(sp, ring); if (k > 0) { A[o * 4] = Math.round(A[o * 4] * (1 - k)); A[o * 4 + 1] = Math.max(A[o * 4 + 1], Math.round(235 * k)); } } }
  h(x, z) { const fx = clamp((x + 1024) / 2 - 0.5, 0, N - 1.001), fz = clamp((z + 1024) / 2 - 0.5, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, o = j * N + i, H = this.H; return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + N] * (1 - u) + H[o + N + 1] * u) * v; }
  normal(x, z, out = new T.Vector3(), e = 0.9) { return out.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize(); }
  mask(x, z, c, B = false) { const i = clamp(Math.round((x + 1024) / 2 - 0.5), 0, N - 1), j = clamp(Math.round((z + 1024) / 2 - 0.5), 0, N - 1); return (B ? this.maskB : this.maskA)[(j * N + i) * 4 + c] / 255; }
  _riverGrid() { this.rg = new Map(); for (const r of this.rivers) for (const p of r.p) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(p[0] / 16) + a) * 4096 + Math.floor(p[2] / 16) + b; let l = this.rg.get(k); if (!l) this.rg.set(k, (l = [])); l.push([p, r.w]); } } }
  /** 水面の高さ (水がなければ -Infinity) */
  water(x, z) { if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 70 && this.h(x, z) < LAKE.y) return LAKE.y; const l = this.rg.get(Math.floor(x / 16) * 4096 + Math.floor(z / 16)); if (l) { let bd = 1e9, y = 0, w = 0; for (const [p, rw] of l) { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < bd) { bd = d; y = p[1]; w = rw; } } if (bd < (w * 1.2) ** 2 && this.h(x, z) < y) return y; } return this.h(x, z) < 0 ? 0 : -Infinity; }
}
