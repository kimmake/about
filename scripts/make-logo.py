"""
ABout 임시 워드마크 생성 스크립트

실제 로고 파일을 받으면 assets/brand/about-logo.svg, about-logo-ivory.svg 를
같은 이름으로 교체하면 됩니다. (화면과 저장 이미지 모두 이 파일을 사용합니다)

글자를 패스(outline)로 변환해 두기 때문에 기기 글꼴과 상관없이 똑같이 보입니다.
사용법: python3 scripts/make-logo.py
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / 'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2'
OUT = ROOT / 'assets/brand'

TEXT = 'ABout'
TRACKING = 0.035  # em
COLORS = {'about-logo.svg': '#19231B', 'about-logo-ivory.svg': '#F8F5EC'}


def build():
    font = TTFont(FONT)
    upm = font['head'].unitsPerEm
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    hmtx = font['hmtx']

    pen = SVGPathPen(gs)
    bounds = BoundsPen(gs)
    x = 0
    for ch in TEXT:
        name = cmap[ord(ch)]
        # y축 반전 (폰트 좌표 → SVG 좌표)
        gs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        gs[name].draw(TransformPen(bounds, (1, 0, 0, -1, x, 0)))
        x += hmtx[name][0] + TRACKING * upm
    xmin, ymin, xmax, ymax = bounds.bounds
    pad = upm * 0.02
    vb = (xmin - pad, ymin - pad, (xmax - xmin) + 2 * pad, (ymax - ymin) + 2 * pad)
    d = pen.getCommands()
    OUT.mkdir(parents=True, exist_ok=True)
    for filename, color in COLORS.items():
        svg = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]:.1f} {vb[1]:.1f} {vb[2]:.1f} {vb[3]:.1f}" '
            f'width="{vb[2] / upm * 100:.1f}" height="{vb[3] / upm * 100:.1f}" role="img" aria-label="ABout">'
            f'<title>ABout</title><path fill="{color}" d="{d}"/></svg>\n'
        )
        (OUT / filename).write_text(svg)
        print('wrote', OUT / filename, f'{vb[2] / vb[3]:.3f}:1')


if __name__ == '__main__':
    build()
