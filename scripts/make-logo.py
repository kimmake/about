"""
ABout 로고 벡터화

assets/brand/source/about-logo-source.png (짙은 녹색 바탕의 아이보리 손글씨 로고)를
윤곽선으로 따서(potrace) 어떤 크기에서도 선명한 SVG 두 가지로 만듭니다.

- assets/brand/about-logo.svg        짙은 녹색 (밝은 바탕용)
- assets/brand/about-logo-ivory.svg  아이보리 (어두운 바탕용)

준비: pip install potracer numpy pillow
사용법: python3 scripts/make-logo.py
"""
from pathlib import Path

import numpy as np
import potrace
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets/brand/source/about-logo-source.png'
OUT = ROOT / 'assets/brand'
COLORS = {'about-logo.svg': '#19231B', 'about-logo-ivory.svg': '#F8F5EC'}
SCALE = 3  # 확대 후 추적하면 곡선이 더 매끄러워집니다


def trace():
    gray = Image.open(SRC).convert('L')
    big = gray.resize((gray.width * SCALE, gray.height * SCALE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(SCALE * 0.9))
    ink = np.array(big) > 128  # 밝은 글씨 = 채울 부분
    bitmap = potrace.Bitmap(~ink)  # potracer 는 False 칸을 채우므로 반전
    path = bitmap.trace(turdsize=40, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.3)

    parts = []
    xs, ys = [], []
    for curve in path:
        sx, sy = curve.start_point.x, curve.start_point.y
        d = [f'M{sx:.1f} {sy:.1f}']
        xs.append(sx); ys.append(sy)
        for seg in curve.segments:
            if seg.is_corner:
                d.append(f'L{seg.c.x:.1f} {seg.c.y:.1f}L{seg.end_point.x:.1f} {seg.end_point.y:.1f}')
                xs += [seg.c.x, seg.end_point.x]; ys += [seg.c.y, seg.end_point.y]
            else:
                d.append(f'C{seg.c1.x:.1f} {seg.c1.y:.1f} {seg.c2.x:.1f} {seg.c2.y:.1f} {seg.end_point.x:.1f} {seg.end_point.y:.1f}')
                xs += [seg.end_point.x]; ys += [seg.end_point.y]
        d.append('Z')
        parts.append(''.join(d))
    pad = 12 * SCALE
    x0, y0 = min(xs) - pad, min(ys) - pad
    w, h = max(xs) - min(xs) + 2 * pad, max(ys) - min(ys) + 2 * pad
    return ''.join(parts), (x0, y0, w, h)


def main():
    d, (x0, y0, w, h) = trace()
    width = 300
    height = width * h / w
    for filename, color in COLORS.items():
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.0f} {y0:.0f} {w:.0f} {h:.0f}" '
            f'width="{width}" height="{height:.0f}" role="img" aria-label="ABout"><title>ABout</title>'
            f'<path fill="{color}" fill-rule="evenodd" d="{d}"/></svg>\n'
        )
        (OUT / filename).write_text(svg)
        print('wrote', OUT / filename, f'{len(svg) / 1024:.0f} KB, {w / h:.2f}:1')


if __name__ == '__main__':
    main()
