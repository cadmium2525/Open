# 顔の絵 (tools/shoot-zoo.cjs の出力) を 1 枚に並べる: python3 tools/zoo/atlas.py 絵のフォルダ assets/ui/zoo.webp
# 並びは js/zoo/data.js の ZOO の順 (9 列 x 6 行)。画面では js/ui/mon.js の mpic が切り出す
import sys, subprocess, json
from PIL import Image
src, out = sys.argv[1:3]; ids = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import('./js/zoo/data.js').then(m=>console.log(JSON.stringify(Object.keys(m.ZOO))))"]))
S, C = 120, 9; O = Image.new('RGB', (S * C, S * ((len(ids) + C - 1) // C)))
for i, k in enumerate(ids): O.paste(Image.open(f'{src}/{k}.png').convert('RGB').resize((S, S), Image.LANCZOS), ((i % C) * S, (i // C) * S))
O.save(out, quality=84, method=6); print(len(ids), O.size)
