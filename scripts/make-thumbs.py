"""첫 화면 슬라이드용 작은 식물 이미지(600px) 생성

사용법: python3 scripts/make-thumbs.py
assets/plants/*.webp → assets/plants/thumb/*.webp
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'plants'
OUT = SRC / 'thumb'
WIDTH = 600

OUT.mkdir(exist_ok=True)
for path in sorted(SRC.glob('*.webp')):
    im = Image.open(path)
    height = round(im.height * WIDTH / im.width)
    im.resize((WIDTH, height), Image.LANCZOS).save(OUT / path.name, 'WEBP', quality=80, method=6)
    print('wrote', (OUT / path.name).relative_to(ROOT), f'{(OUT / path.name).stat().st_size // 1024} KB')
