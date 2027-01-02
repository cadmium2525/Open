# はじめからいる 6 種の顔の絵 (tools/shoot-monsters.cjs の出力) を 1 枚に並べる: python3 tools/zoo/mons.py 絵のフォルダ assets/ui/mons.webp
# 横 7 列 (無・炎・水・風・雷・氷・光) × 縦 6 段。画面では js/ui/mon.js の mpic が切り出す
import sys
from PIL import Image
src, out = sys.argv[1:3]; S = 120; O = Image.new('RGB', (S * 7, S * 6))
for j in range(6):
    for i in range(7): O.paste(Image.open(f'{src}/{j}_{i}.png').convert('RGB').resize((S, S), Image.LANCZOS), (i * S, j * S))
O.save(out, quality=86, method=6); print(O.size)
