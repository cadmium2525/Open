"""起動画面の絵を、灰色の版と、色のもどる部分に分ける。
   python tools/paint/title.py 絵.png 出力フォルダ    絵: 852×1846 の切り絵 (依頼主が用意した 1 枚)
   出すもの: ti_g (灰色の世界) / ti_c (全部の色) / ti_t・ti_w・ti_e・ti_n (歌の木・桜・紅葉・雪の山と夕日) / ti_s (金の五線) / ti_x (横向きの画面で、左へのばす 1 列)"""
import sys, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
I = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255; H, W = I.shape[:2]
save = lambda n, a, q: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{n}.webp', quality=q, method=6, alpha_quality=80)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
# 灰色の世界: 明るさだけを残し、光っている所 (木・鐘・夕日・金の線) の光を消す
L = I @ np.array([.3, .56, .14], np.float32); sat = I.max(2) - I.min(2)
base = cv2.GaussianBlur(L, (0, 0), 22); det = L - base; k = .5 * (base - .32) + .33; k = np.minimum(k, .40 + .25 * (k - .40)) + det * .62
warm = np.clip((I[..., 0] - I[..., 2]) * 1.6, 0, 1) * ss(600, 640, Y) * (1 - ss(1560, 1620, Y)); k = k * (1 - .16 * warm)
tree = np.exp(-(((X - 425) / 250) ** 2 + ((Y - 1115) / 125) ** 2) ** 2); k = k * (1 - .10 * tree)
g = np.stack([k * .93, k * .95, k * 1.12 + .012], -1); g = g * .9 + .1 * I * .6
# 金の音符は、さいごに帰ってくるので、灰色の版では消しておく
def nonote(g, thr):
    x0, x1 = 536, 618; G = g[628:830].copy(); gb = cv2.GaussianBlur(cv2.medianBlur((np.clip(G, 0, 1) * 255).astype(np.uint8), 41).astype(np.float32) / 255, (0, 0), 5); dl = (G - gb).mean(2); u = np.linspace(0, 1, x1 - x0)[None, :, None]; fill = gb[:, x0 - 30:x0 - 26].mean(1, keepdims=True) * (1 - u) + gb[:, x1 + 26:x1 + 30].mean(1, keepdims=True) * u
    pk = lambda c: np.array(sorted([y for y in range(2, 198) if dl[y, c - 2:c + 3].mean() == dl[y - 2:y + 3, c - 2:c + 3].mean(1).max() and dl[y, c - 2:c + 3].mean() > thr]))
    xs = [c for c in list(range(500, 534, 4)) + list(range(622, 656, 4)) if len(pk(c)) == 5]; ys = np.array([pk(c) for c in xs]); tone = np.mean([G[y, c] - gb[y, c] for c, r in zip(xs, ys) for y in r], 0); print('五線を引き直す', len(xs))
    for k in range(5):
        f = np.poly1d(np.polyfit(xs, ys[:, k], 3)); d = np.abs(np.arange(202)[:, None] - f(np.arange(x0, x1))[None]); fill = fill + np.clip(1.7 - d, 0, 1)[..., None] * tone
    grain = cv2.GaussianBlur(G, (0, 0), 1)[:, x1 + 30:x1 + 30 + (x1 - x0)] - gb[:, x1 + 30:x1 + 30 + (x1 - x0)]; grain = np.clip(grain, -.02, .02); w_ = np.minimum(1, np.minimum(np.arange(x1 - x0), np.arange(x1 - x0)[::-1]) / 6)[None, :, None]; G[:, x0:x1] = G[:, x0:x1] * (1 - w_) + (fill + grain) * w_; o = g.copy(); o[628:830] = G; return o
g = nonote(g, .025); C0 = nonote(I, .05)
save('ti_g', g, 80); save('ti_c', C0, 87)
def cut(n, a, box, q=84):
    x0, y0, x1, y1 = box; a = np.clip(a, 0, 1); save(n, np.dstack([I, a])[y0:y1, x0:x1], q); print(n, box, [round(v, 3) for v in (x0 / W * 100, y0 / H * 100, (x1 - x0) / W * 100, (y1 - y0) / H * 100)])
E_ = lambda cx, cy, rx, ry, s=.45: 1 - ss(1 - s, 1, np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2))
cut('ti_t', np.maximum(E_(425, 1105, 320, 190), E_(425, 1290, 320, 170)), (100, 910, 752, 1464))
tw = lambda cx: np.maximum(E_(cx, 965, 62, 95, .8), E_(cx, 1232, 40, 80, .8) * .95)
cut('ti_w', np.maximum.reduce([E_(40, 1080, 255, 135, .5), tw(70)]), (0, 812, 316, 1350))
cut('ti_e', np.maximum.reduce([E_(820, 1080, 275, 135, .5), tw(784)]), (536, 812, 852, 1350))
cut('ti_n', np.maximum(E_(445, 935, 430, 125, .6), E_(445, 900, 300, 190, .7)), (10, 704, 852, 1066))
# 金の五線: 線の明るさだけを抜く
b = I[628:830]; bg = cv2.medianBlur((b * 255).astype(np.uint8), 31).astype(np.float32) / 255; d = (b - bg) @ np.array([.3, .6, .1], np.float32); nb = ((X[628:830] > 538) & (X[628:830] < 614) & (Y[628:830] < 740)); gold = ((b[..., 0] > .55) & (b[..., 1] - b[..., 2] > .05) & nb).astype(np.float32); gold = cv2.GaussianBlur(cv2.morphologyEx(gold, cv2.MORPH_CLOSE, np.ones((5, 5))), (0, 0), .8); 
nx = np.where(nb, gold, 0); q = C0[628:830]; qb = cv2.medianBlur((q * 255).astype(np.uint8), 31).astype(np.float32) / 255; ln = ss(.05, .2, (q - qb) @ np.array([.3, .6, .1], np.float32)); save('ti_s', np.dstack([np.clip(q * 1.1, 0, 1), ln]), 82); y0, y1, x0, x1 = 10, 104, 536, 616; save('ti_o', np.dstack([np.clip(b, 0, 1), nx])[y0:y1, x0:x1], 90)
print('ti_s', [0, round(628 / H * 100, 3), 100, round(202 / H * 100, 3)], 'ti_o', [round(v, 3) for v in (x0 / W * 100, (628 + y0) / H * 100, (x1 - x0) / W * 100, (y1 - y0) / H * 100)])
# 横向き: 左の端の色を、そのまま左へのばす (空・山・湖・丘の帯)。ti_x 色 / ti_y 灰色
for n_, A in (('ti_x', I), ('ti_y', g)):
    c = cv2.GaussianBlur(A[:, :14].mean(1, keepdims=True), (1, 61), 20).reshape(H, 1, 3); u = np.linspace(0, 1, 290)[:, None, None]; c[880:1170] = c[880] * (1 - u) + c[1169] * u; c = cv2.GaussianBlur(c, (1, 31), 10).reshape(H, 1, 3)
    save(n_, np.repeat(c, 8, 1)[::2] + np.random.default_rng(3).normal(0, .003, (H // 2, 8, 1)), 90)
