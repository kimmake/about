"""첫 화면 창문 속 꽃 그림자: 9가지 꽃 일러스트의 윤곽만 짙은 초록으로 칠합니다.
사용법: python3 scripts/make-silhouettes.py  →  assets/plants/shadow/*.webp
"""
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'plants'
OUT = SRC / 'shadow'
OUT.mkdir(exist_ok=True)
INK = (14, 40, 26)

for f in sorted(SRC.glob('*.webp')):
    im = Image.open(f).convert('RGBA').resize((480, 640), Image.LANCZOS)
    # 옅은 물감 번짐은 버리고, 꽃·잎·줄기만 그림자로 남깁니다.
    # 잎의 점묘 질감이 얼룩지지 않도록 살짝 흐린 뒤 단단하게 채웁니다.
    a = im.getchannel('A').filter(ImageFilter.GaussianBlur(1.4))
    a = a.point(lambda v: 0 if v < 70 else min(255, (v - 70) * 5))
    a = a.filter(ImageFilter.GaussianBlur(0.5))
    sh = Image.new('RGBA', im.size, INK + (0,))
    sh.putalpha(a)
    sh.save(OUT / f.name, 'WEBP', quality=80, method=6)
    print(f.name, (OUT / f.name).stat().st_size // 1024, 'KB')
