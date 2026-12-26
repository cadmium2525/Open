// 顔立ち: 同じ土台の顔を、目じり・目の大きさ・あご・ほお・前髪で、一人ずつ変える。読みこんだ直後に、頂点を一度だけ動かす
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** th: 目じり (上がる +), kx/ky: 目の幅と高さ, kj: あごの細さ, kc: あごの長さ, ch: ほおのふくらみ, br: まゆ (外が上がる +), by: まゆの高さ, bg: 前髪のそろわなさ */
const FACE = {
  sora: { th: 0.083, kx: 0.02, ky: -0.037, kj: 0.028, kc: 0, ch: 0, br: 0.075, by: 0 },
  mio: { th: -0.33, kx: 0.05, ky: 0.1, kj: -0.07, kc: -0.0015, ch: 0.02, br: -0.18, by: 0.002, bg: 0.006 },
  akane: { th: 0.33, kx: 0.07, ky: 0.025, kj: 0.055, kc: -0.0005, ch: -0.01, br: 0.21, by: -0.001, bg: 0.005 },
  ren: { th: 0.066, kx: 0.07, ky: -0.13, kj: 0.030, kc: -0.0030, ch: -0.02, br: 0.03, by: -0.002 },
  ciel: { th: 0.231, kx: 0.08, ky: 0.025, kj: 0.07, kc: 0, ch: 0, br: 0.09, by: 0.001 },
  coco: { th: -0.132, kx: 0.10, ky: 0.125, kj: -0.14, kc: -0.0035, ch: 0.05, br: -0.09, by: 0.002, bg: 0.004 },
  nel: { th: 0.165, kx: 0.05, ky: 0.138, kj: -0.042, kc: -0.0030, ch: 0.03, br: -0.06, by: 0.003 },
  lumiel: { th: -0.264, kx: 0.03, ky: -0.062, kj: -0.014, kc: 0.0010, ch: 0.01, br: -0.15, by: 0.002, bg: 0.006 },
  lilia: { th: 0.13, kx: 0.15, ky: 0.16, kj: 0.055, kc: 0.0012, ch: 0.012, br: 0.03, by: 0.0015 },
  chrono: { th: 0.20, kx: 0.06, ky: 0.03, kj: 0.10, kc: 0.0006, ch: -0.008, br: 0.15, by: -0.0025 },
  nox: { th: 0.165, kx: 0.09, ky: -0.25, kj: 0.098, kc: 0.0040, ch: -0.02, br: 0.09, by: -0.001, bg: 0.005 },
};
export function face(h, P, morph) {
  const f = FACE[h.id]; if (!f) return; const ps = h.ps, n = P.length / 4, at = (i) => { let y = 0, z = 0; for (; i >= 0; i = h.bones[i].p) { y += h.bones[i].t[1]; z += h.bones[i].t[2]; } return [y, z]; }; const [ey] = at(h.human.leftEye), [, hz] = at(h.human.head);
  let sx = 0, sy = 0, c = 0; for (let i = 0; i < n; i++) if ((P[i * 4 + 3] & 7) === 3) { const y = P[i * 4 + 1] * ps + 1; if (Math.abs(y - ey) < 0.022) { sx += Math.abs(P[i * 4]) * ps; sy += y; c++; } } if (!c) return; const cx = sx / c, cy = sy / c;
  const W = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i * 4, t = P[k + 3] & 7; let y = P[k + 1] * ps + 1; if (y < cy - 0.12) continue; const x = P[k] * ps, z = P[k + 2] * ps, s = x < 0 ? -1 : 1; let X = Math.abs(x);
    if (t === 2) { // 前髪の先を、束ごとに長さを変えて、とがらせる
      if (f.bg && z > hz + 0.02 && y < cy + 0.066 && y > cy - 0.004 && X < 0.066) { const u = x / 0.027 + 0.41, a = (u - Math.floor(u)) * 6.2832, r = Math.sin(Math.floor(u) * 12.9 + 1) * 0.5 + 0.5, w = ss(cy + 0.066, cy + 0.020, y) * ss(0.066, 0.052, X); P[k + 1] += Math.round((f.bg * w * (0.5 + 0.5 * Math.cos(a)) * (0.7 + 0.5 * r)) / ps); } continue;
    }
    if (t !== 0 && t !== 3) continue; const dx = X - cx, dy = y - cy, front = ss(hz + 0.01, hz + 0.045, z), w = Math.exp(-((dx / 0.036) ** 2) - (dy / 0.026) ** 2) * front; W[i] = w;
    const b = t === 3 ? Math.exp(-((dy - 0.034) ** 2) / 0.00016) * front : 0, j = ss(cy - 0.018, cy - 0.066, y) * ss(hz + 0.015, hz + 0.055, z), g = Math.exp(-(((dy + 0.034) / 0.020) ** 2)) * front;
    X += dx * f.kx * w - X * f.kj * j + X * f.ch * g; y += dy * f.ky * w + f.th * dx * w + b * (f.br * dx + f.by) - f.kc * j * j;
    P[k] = Math.round((X * s) / ps); P[k + 1] = Math.round((y - 1) / ps);
  }
  // まばたきや口の動きも、同じだけ伸び縮みさせる
  for (const m in morph) { const [I, D] = morph[m]; for (let q = 0; q < I.length; q++) { const w = W[I[q]]; if (!w) continue; const s = P[I[q] * 4] < 0 ? -1 : 1, a = D[q * 3]; D[q * 3] = Math.round(a * (1 + f.kx * w)); D[q * 3 + 1] = Math.round(D[q * 3 + 1] * (1 + f.ky * w) + f.th * a * s * w); } }
}
