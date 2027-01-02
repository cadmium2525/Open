// 色: 種類ごとの 3 色 (おもな色・そえる色・さし色) を、ほかの音にそまった色へ変える
const HUE = { fire: 0.03, water: 0.585, wind: 0.375, thunder: 0.135, ice: 0.53, light: 0.93, none: 0.1 };
const s2 = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055), l2 = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
export function toHsl(c) { const [r, g, b] = c.map((x) => s2(Math.max(0, x))), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (d < 1e-5) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1) + 1e-6), h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, Math.min(1, s), l]; }
export function toLin([h, s, l]) { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)].map((x) => l2(Math.max(0, Math.min(1, x)))); }
const near = (a, b, k) => { let d = ((b - a + 1.5) % 1) - 0.5; return (a + d * k + 1) % 1; };
/** pal: 線形の 3 色 */
export function repal(pal, el) { const H = HUE[el || 'none'], [a, b, c] = pal.map(toHsl), ice = el === 'ice', wi = el === 'wind' && Math.abs(near(a[0], H, 1) - a[0]) > 0.05, no = !el; /* 風の緑は、明るくなりすぎないように少し落とす */ const A = [near(a[0], H, 0.94), no ? a[1] * 0.45 : Math.max(0.42, a[1] * (ice ? 0.75 : wi ? 0.74 : 1)), ice ? a[2] * 0.45 + 0.42 : a[2] * (wi ? 0.9 : 1)]; const B = [near(b[0], H, 0.6), b[1] * (no ? 0.5 : 0.85), b[2]]; let q = c[0]; if (Math.abs(((q - H + 1.5) % 1) - 0.5) < 0.14) q = (H + 0.45) % 1; return [toLin(A), toLin(B), toLin([q, c[1], c[2]])]; }
