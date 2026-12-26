// キャラごとの色替え (髪・服・瞳)。r,g,b は 0〜1、u,v はテクスチャ座標。
export default ({ ramp, rampL }) => {
  const lum = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11;
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ニットベストだけ染めて白シャツは残す
  const vest = (f, shirt) => (r, g, b) => { const l = lum(r, g, b); const t = ss(0.34, 0.5, l); return mix(f(l, l, l), shirt ? shirt(r, g, b) : [r, g, b], t); };
  /** 顔の絵を整える: 鼻の茶色い線・目のふちの赤・口の橙と照りを消し、細い口の線と、小さな鼻の影を描く。e 目, n 鼻先の縦, m [口の縦, 半分のはば, 反り], c [地の色, 口の線, 鼻の影, ほお], lw 口の線の太さ */
  const skin = ({ e, n, m, c: [S, L, N, B], er = 0.3, bl = 0, bk = [0.19, 0.012, 0.06, 0.030], ht = 0, rim = null, lw = 1, t = [1, 1, 1], fl = 0, ns = 0.75, hi = 0, gap = 0 }) => (r, g, b, u, v) => { let q = [r, g, b]; if (fl) q = mix(q, S, fl * ss(0.36, 0.27, Math.abs(u - 0.5)) * ss(0.16, 0.30, v) * ss(0.95, 0.86, v)); /* 絵にかかれた頬やあごのぼかしを消して、平らな肌にする */ const x = Math.abs(u - 0.5), y = m[0] - m[2] * (x / m[1]) ** 2, G = (dx, dy) => Math.exp(-dx * dx - dy * dy); q = mix(q, S, 1 - (1 - (1 - er) * Math.min(1, 1.5 * G((x - 0.5 + e[0]) / 0.095, (v - e[1]) / 0.062))) * (1 - ss(0.080, 0.045, x) * ss(n - 0.075, n - 0.045, v) * ss(n + 0.055, n + 0.035, v)) * (1 - ss(m[1] + 0.055, m[1] + 0.03, x) * ss(m[0] - 0.045, m[0] - 0.025, v) * ss(m[0] + 0.055, m[0] + 0.035, v)));
    q = mix(q, B, bl * G((x - bk[0]) / bk[2], (v - n - bk[1]) / bk[3])); if (rim) q = mix(q, rim, ss(0.194, 0.203, x) * ss(0.236, 0.227, x) * ss(0.526, 0.537, v) * ss(0.594, 0.582, v)); /* 目じりのふち */ if (ht) { /* ほおの斜線 */ const h = (x - bk[0] + (v - n - bk[1]) * 0.45) / 0.0135, f = h - Math.round(h), w = (v - n - bk[1]) / (0.017 + 0.004 * Math.sin(Math.round(h) * 2.4)); if (Math.abs(h) < 2.6 && Math.abs(w) < 1) q = mix(q, mix(L, B, 0.5), ht * ss(0.13, 0.05, Math.abs(f)) * (1 - w * w)); } q = mix(q, N, ns * G((u - 0.5) / 0.0065, (v - n - 0.010) / 0.0055)); if (hi) q = mix(q, [1, 1, 1], hi * ss(1.25, 0.75, Math.hypot((u - 0.5) / 0.0095, (v - n + 0.002) / 0.0085))); /* 鼻先の光の点 */ return mix(q, L, ss(m[1], m[1] * 0.80, x) * Math.exp(-(((v - y) / ((0.0030 - 0.0012 * (x / m[1])) * lw)) ** 2)) * 0.95 * (1 - gap * ss(m[1] * 0.42, m[1] * 0.12, x))).map((a, i) => Math.min(1, a * t[i])); };
  /** レンのうしろ髪: 前髪と同じ茶に染め、先だけ元の紫を残す。hi いちばん明るい所, a 髪の上のはし, h 長さ, k0・k1 紫がまじり始める所と終わる所 */
  const brown = (hi, a, h, k0, k1) => { const f = rampL(0, hi, '#2a1a16', '#6b4638', '#a9785f', '#d9a78d'); return (r, g, b, u, v) => mix(f(r, g, b), [r, g, b], ss(k0, k1, (v - a) / h) * 0.75); };
  const iris = (cols) => { const f = rampL(0.02, 0.75, ...cols); return (r, g, b) => f(r, g, b); };
  return {
    sora: {
      face: skin({ e: [0.343, 0.54], n: 0.647, m: [0.759, 0.072, 0.004], c: [[0.972, 0.905, 0.842], [0.38, 0.18, 0.15], [0.74, 0.54, 0.46], [1, 1, 1]], er: 0.35, lw: 1.5 }),
      hair: rampL(0.02, 0.42, '#27324f', '#6f8fc4', '#dcebff', '#ffffff'),
      tops: (r, g, b, u, v) => { const l = lum(r, g, b); const white = rampL(0.36, 0.93, '#56607c', '#c9cddb', '#ffffff')(r, g, b); const navy = rampL(0.35, 0.97, '#0d1530', '#1e3566', '#3d63a8')(r, g, b); const t = v < 0.46 ? ss(0.2, 0.36, Math.min(v, 1)) * 0.0 + (v > 0.4 ? 1 : 0) : ss(0.72, 0.76, v); return mix(white, navy, Math.max(t, u < 0.0 ? 1 : 0) * (l > 0 ? 1 : 1)); },
      bottoms: rampL(0, 0.35, '#0a0f20', '#27365e', '#5673a8'), shoes: rampL(0, 0.6, '#1a120d', '#6b4a30', '#d8b27a'), iris: iris(['#06262e', '#0e7f8c', '#7ff3e4', '#ffffff']),
    },
    akane: {
      face: skin({ e: [0.35, 0.557], n: 0.660, m: [0.755, 0.052, 0.007], c: [[0.970, 0.888, 0.822], [0.42, 0.15, 0.13], [0.72, 0.46, 0.40], [1, 0.70, 0.64]], er: 0.6, lw: 1.4 }),
      hair: rampL(0.02, 0.24, '#3d060f', '#b81d2c', '#ff6a45', '#ffd0a0'), hairback: rampL(0.02, 0.24, '#2c0309', '#8a1420', '#d8402f'),
      tops: vest(rampL(0.05, 0.4, '#1c0709', '#5e141c', '#a83232'), (r, g, b) => [r, g * 0.97, b * 0.93]), bottoms: rampL(0, 0.4, '#14080a', '#3b1418', '#8a3a30'), iris: iris(['#3a0703', '#c4380c', '#ffb636', '#fff3c0']), shoes: rampL(0, 0.6, '#160b08', '#5a2a1c', '#c98b52'),
    },
    mio: {
      hair: rampL(0.02, 0.24, '#0c2a5a', '#2a78cc', '#7fd4f4', '#e8fcff'), hairback: rampL(0.02, 0.24, '#0a2148', '#1f5fae', '#58b4e8'),
      tops: vest(rampL(0.05, 0.4, '#54749f', '#b9d2ec', '#f6fbff')), bottoms: rampL(0, 0.4, '#10234c', '#2d5ea6', '#8cc4ee'),
      iris: iris(['#04214a', '#1467c2', '#66d8ff', '#ffffff']), shoes: rampL(0, 0.6, '#101a30', '#33507f', '#a9c9ea'),
    },
    ren: {
      face: skin({ e: [0.343, 0.54], n: 0.647, m: [0.759, 0.072, 0.001], c: [[0.972, 0.905, 0.842], [0.38, 0.18, 0.15], [0.74, 0.54, 0.46], [1, 1, 1]], er: 0.35, lw: 1.5 }),
      hairback: brown(0.324, 0.0664, 0.842, 0.72, 0.98), F00_000_Hair_00_HAIR_02: brown(0.363, -0.0082, 1.013, 0.70, 0.95),
      tops: vest(rampL(0.05, 0.4, '#120a24', '#33205e', '#6d4bb0')), bottoms: rampL(0, 0.35, '#0c0818', '#241a3e', '#54418a'), iris: iris(['#1c0a40', '#6a35c8', '#c79bff', '#ffffff']),
      acc: (r, g, b) => [Math.min(1, r * 0.95), g * 1.5, b * 0.6], shoes: rampL(0, 0.6, '#0e0a14', '#3a2d4c', '#a48fc2'),
    },
    nel: {
      hair: (r, g, b) => (lum(r, g, b) > 0.55 ? [r, g * 0.93, b * 0.96] : rampL(0.02, 0.36, '#56679c', '#aebfe6', '#eef5ff', '#ffffff')(r, g, b)),
      tops: (r, g, b, u, v) => { const w = rampL(0.3, 0.97, '#4b6a9e', '#b4d0ee', '#fafdff')(r, g, b), d = rampL(0.3, 0.97, '#0b1c44', '#23539c', '#5aa9e2')(r, g, b); return mix(w, d, v > 0.5 ? ss(0.62, 0.97, v) : ss(0.18, 0.5, v) * 0.25); }, iris: iris(['#062b45', '#1b86b8', '#9df0ff', '#ffffff']), shoes: rampL(0.2, 0.95, '#142a55', '#3f78b8', '#dff2ff'),
    },
    lilia: { body: (r, g, b) => [Math.min(1, r * 1.012), g * 0.978, b * 0.976], face: skin({ e: [0.35, 0.557], n: 0.667, m: [0.758, 0.047, 0.006], t: [1.012, 0.978, 0.976], c: [[0.985, 0.895, 0.835], [0.62, 0.38, 0.33], [0.87, 0.60, 0.52], [0.99, 0.72, 0.64]], er: 0.10, fl: 0.92, ns: 0, hi: 0.75, gap: 0.6, lw: 0.9, bl: 0.50, bk: [0.165, -0.010, 0.085, 0.040], ht: 0, rim: [0.25, 0.10, 0.09] }) },
    chrono: { tops: (r, g, b) => [Math.min(1, r * 1.10 + 0.012), Math.min(1, g * 1.06 + 0.010), Math.min(1, b * 1.06 + 0.012)], body: (r, g, b) => [r * 0.985, Math.min(1, g * 1.028), Math.min(1, b * 1.174)], face: skin({ e: [0.343, 0.54], n: 0.647, m: [0.759, 0.072, -0.002], t: [0.992, 1.010, 1.082], c: [[0.972, 0.905, 0.842], [0.60, 0.47, 0.45], [0.86, 0.74, 0.70], [1, 1, 1]], er: 0.10, fl: 0.92, ns: 0.25, lw: 0.8 }) },
    nox: { hair: rampL(0.02, 0.24, '#0e0820', '#3a2468', '#8d6fd6', '#efe2ff'), hairback: rampL(0.02, 0.24, '#0a0618', '#2a1a50', '#6d50b4'), body: (r, g, b) => [r, g, b], iris: iris(['#1a0640', '#6b22d0', '#e07bff', '#ffffff']) },
  };
};
