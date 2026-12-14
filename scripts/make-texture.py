"""
종이 질감(그레인) 텍스처 생성: assets/textures/paper.png
밝은 배경과 어두운 배경 모두에서 보이도록 어두운 점과 밝은 점을 낮은 불투명도로 섞습니다.
사용법: python3 scripts/make-texture.py
"""
import random
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SIZE = 320
random.seed(7)


def build():
    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    px = img.load()
    for y in range(SIZE):
        for x in range(SIZE):
            r = random.random()
            if r < 0.16:
                px[x, y] = (40, 38, 30, random.randint(6, 20))
            elif r < 0.30:
                px[x, y] = (255, 252, 240, random.randint(6, 18))
    # 섬유 느낌의 짧은 선
    fibers = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    fp = fibers.load()
    for _ in range(36):
        x, y = random.randrange(SIZE), random.randrange(SIZE)
        dx, dy = random.choice([(1, 0), (1, 1), (0, 1), (1, -1)])
        length = random.randint(3, 8)
        tone = random.choice([(60, 55, 40, 9), (255, 250, 235, 11)])
        for i in range(length):
            fp[(x + dx * i) % SIZE, (y + dy * i) % SIZE] = tone
    fibers = fibers.filter(ImageFilter.GaussianBlur(0.4))
    img = Image.alpha_composite(img, fibers)
    out = ROOT / 'assets/textures/paper.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, optimize=True)
    print('wrote', out, out.stat().st_size, 'bytes')


if __name__ == '__main__':
    build()
