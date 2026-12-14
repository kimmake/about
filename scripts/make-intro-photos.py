"""첫 화면 사진 소재를 웹용 WebP로 만듭니다.
원본(생성 이미지)은 assets/intro/source/ 에 두고 실행합니다.
사용법: python3 scripts/make-intro-photos.py
"""
from pathlib import Path
from PIL import Image, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'intro' / 'source'
OUT = ROOT / 'assets' / 'intro'

JOBS = [
    # (원본, 결과, 최대 가로, 품질, 흐림 반경)
    ('wall.png', 'wall.webp', 900, 80, 0),
    # 정원은 앞의 꽃 그림자에 초점이 맞은 듯 미리 흐리게 만들어 둡니다(얕은 심도).
    # CSS filter로 흐리면 Safari가 아치 모양으로 잘라 내지 못합니다.
    ('garden.png', 'garden.webp', 880, 80, 7),
    ('door.png', 'door.webp', 900, 82, 0),
]

for src, out, max_w, q, blur in JOBS:
    p = SRC / src
    if not p.exists():
        print('건너뜀:', src)
        continue
    im = Image.open(p).convert('RGB')
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
        im = ImageEnhance.Color(im).enhance(0.92)
    im.save(OUT / out, 'WEBP', quality=q, method=6)
    print(out, im.size, (OUT / out).stat().st_size // 1024, 'KB')
