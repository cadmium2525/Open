# 影絵の 2 枚 (黒い背景・明るい背景) の差から形を取り出し、10 列 x 6 行に並べて assets/ui/sil.webp を作る
# 使い方: python3 tools/build-sil.py 撮った絵のフォルダ id…(図鑑の並び順)
import sys
import numpy as np
from PIL import Image, ImageChops, ImageFilter
src, ids = sys.argv[1], sys.argv[2:]
S, N, W = 150, 10, 1500
H = S * -(-len(ids) // N)


def clean(m):
    """光の粒などの小さなかけらを消す (いちばん大きいかたまりの 1.2% より小さいもの)"""
    a = np.asarray(m) > 127
    lab, n, size = np.zeros(a.shape, int), 0, [0]
    for y, x in zip(*np.nonzero(a)):
        if lab[y, x]:
            continue
        n += 1
        st, c = [(y, x)], 0
        lab[y, x] = n
        while st:
            v, u = st.pop()
            c += 1
            for q, r in ((v + 1, u), (v - 1, u), (v, u + 1), (v, u - 1)):
                if 0 <= q < a.shape[0] and 0 <= r < a.shape[1] and a[q, r] and not lab[q, r]:
                    lab[q, r] = n
                    st.append((q, r))
        size.append(c)
    keep = np.array(size) > max(size) * 0.012
    keep[0] = False
    return Image.fromarray((keep[lab] * 255).astype('uint8'))


sheet = Image.new('L', (W, H), 0)
for i, k in enumerate(ids):
    a, b = (Image.open(f'{src}/{k}.{j}.png').convert('L') for j in (0, 1))
    d = ImageChops.difference(a, b)
    top = np.percentile(np.asarray(d), 90)  # 背景だけが見えている所の差
    m = d.point(lambda v: 255 if v < top * 0.5 else 0).filter(ImageFilter.MedianFilter(5))
    m = clean(m)
    box = m.getbbox()
    if not box:
        print('空', k)
        continue
    m = m.crop(box)
    f = (S - 12) / max(m.size)
    m = m.resize((max(1, round(m.width * f)), max(1, round(m.height * f))), Image.LANCZOS)
    sheet.paste(m, ((i % N) * S + (S - m.width) // 2, (i // N) * S + (S - m.height) // 2 + (S - m.height) // 6))
out = Image.new('RGBA', (W, H), (29, 21, 54, 0))
out.putalpha(sheet)
out.save('assets/ui/sil.webp', quality=60, alpha_quality=70, method=6)
sheet.save(f'{src}/sheet.png')
print(out.size, len(ids))
