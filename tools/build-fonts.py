#!/usr/bin/env python3
"""ゲーム内で使う文字だけを抜き出したフォントを作る。
   python3 tools/build-fonts.py <元フォントのフォルダ>   (要: fonttools, brotli)
   元フォント: google/fonts の Shippori Mincho B1 Bold / Zen Kaku Gothic New Medium・Bold (どちらも OFL 1.1)"""
import sys, glob, os, subprocess
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); src = sys.argv[1]
text = set(''.join(chr(c) for c in range(0x20, 0x7f)) + ''.join(chr(c) for c in range(0x3041, 0x30ff)) + '、。「」『』・…—ー〜！？（）％＋−×→★☆／：')
for f in glob.glob(root + '/js/**/*.js', recursive=True) + [root + '/index.html']: text |= {c for c in open(f, encoding='utf8').read() if ord(c) > 0x7f}
open('/tmp/_t.txt', 'w', encoding='utf8').write(''.join(sorted(text)))
for a, b in [('ShipporiMinchoB1-Bold', 'mincho'), ('ZenKakuGothicNew-Medium', 'gothic'), ('ZenKakuGothicNew-Bold', 'gothicb')]:
    p = [x for x in glob.glob(src + '/*' + a + '.ttf')][0]; o = f'{root}/assets/ui/{b}.woff2'
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', p, '--text-file=/tmp/_t.txt', '--flavor=woff2', '--layout-features=palt,kern,liga', f'--output-file={o}']); print(b, os.path.getsize(o))
os.remove('/tmp/_t.txt')
