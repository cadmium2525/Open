#!/usr/bin/env python3
"""設定画と、同じ向きから撮った 3D を重ねて、違う所を色で出す。

使い方: python3 tools/overlay.py 設定画.png 3D.png 出力.jpg [--fit 倍率,x,y]
  どちらも背景が透明な PNG。出力は左から 設定画 / 3D / 重ね (赤 = 設定画だけにある所、青 = 3D だけにある所)。
  大きさと位置は自動で合わせる。顔だけの絵のように、体の途中で切れている絵では、--fit に数字を渡して固定する。
  重なりの割合 (%) と、使った倍率・位置を表示する。
"""
import argparse
import numpy as np
from PIL import Image


def solid(im, k=1):
    if k > 1:
        im = im.resize((max(1, im.width // k), max(1, im.height // k)), Image.BOX)
    return np.asarray(im)[..., 3] > 127


def bounds(m):
    y, x = np.where(m)
    return x.min(), y.min(), x.max() + 1, y.max() + 1


def place(im, size, s, x, y):
    o = Image.new('RGBA', size, (0, 0, 0, 0))
    o.paste(im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS), (round(x), round(y)))
    return o


def overlap(a, b):
    return (a & b).sum() / max(1, (a | b).sum())


def search(design, model, k=6):
    """足もとと左右の中心をそろえた所から、倍率と位置を少しずつ動かして、いちばん重なる所をさがす"""
    m = solid(model, k)
    x0, y0, x1, y1 = bounds(m)
    dx0, dy0, dx1, dy1 = bounds(solid(design))
    best = (-1, 1, 0, 0)
    for q in np.linspace(0.88, 1.12, 13):
        s = (y1 - y0) * k / (dy1 - dy0) * q
        for ox in range(-10, 11):
            for oy in range(-4, 5):
                x = ((x0 + x1) / 2 + ox) * k - (dx0 + dx1) / 2 * s
                y = (y1 + oy) * k - dy1 * s
                v = overlap(solid(place(design, model.size, s, x, y), k), m) if abs(ox) % 5 == 0 and oy % 2 == 0 else -1
                if v > best[0]:
                    best = (v, s, x, y)
    _, s, x, y = best
    step = 0.01
    for _ in range(4):  # 近くを細かく
        for ds in (-step, 0, step):
            for ox in (-k, 0, k):
                for oy in (-k, 0, k):
                    c = (s * (1 + ds), x + ox, y + oy)
                    v = overlap(solid(place(design, model.size, *c), k), m)
                    if v > best[0]:
                        best = (v, *c)
        _, s, x, y = best
    return s, x, y


def main():
    a = argparse.ArgumentParser()
    a.add_argument('design')
    a.add_argument('model')
    a.add_argument('out')
    a.add_argument('--fit')
    a = a.parse_args()
    design, model = (Image.open(p).convert('RGBA') for p in (a.design, a.model))
    fit = tuple(float(v) for v in a.fit.split(',')) if a.fit else search(design, model)
    d = place(design, model.size, *fit)
    md, mm = solid(d), solid(model)
    bg = Image.new('RGBA', model.size, (225, 228, 232, 255))
    left, mid = bg.copy(), bg.copy()
    left.alpha_composite(d)
    mid.alpha_composite(model)
    mix = np.asarray(Image.blend(left, mid, 0.5).convert('RGB')).astype(float).copy()
    mix[md & ~mm] = mix[md & ~mm] * 0.35 + np.array([255, 40, 40]) * 0.65
    mix[mm & ~md] = mix[mm & ~md] * 0.35 + np.array([30, 90, 255]) * 0.65
    x0, y0, x1, y1 = bounds(md | mm)
    box = (max(0, x0 - 14), max(0, y0 - 14), min(model.width, x1 + 14), min(model.height, y1 + 14))
    w, h = box[2] - box[0], box[3] - box[1]
    o = Image.new('RGB', (w * 3, h))
    for i, t in enumerate((left.convert('RGB'), mid.convert('RGB'), Image.fromarray(mix.astype('uint8')))):
        o.paste(t.crop(box), (i * w, 0))
    o.save(a.out, quality=92)
    print('重なり %.1f%%  --fit %.4f,%.1f,%.1f' % (100 * overlap(md, mm), *fit))


if __name__ == '__main__':
    main()
