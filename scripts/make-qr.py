"""
배포 주소 QR 코드 생성

사용법: python3 scripts/make-qr.py https://배포주소
결과:   qr/about-plant-qr.png (인쇄용 2000px), qr/about-plant-qr.svg (벡터)

인식률을 위해 흰 바탕에 짙은 녹색(#19231B) 모듈, 오류 복원 Q(25%) 단계를 씁니다.
"""
import sys
from pathlib import Path

import qrcode
import qrcode.image.svg
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'qr'
DARK = (25, 35, 27)


def main():
    if len(sys.argv) < 2 or not sys.argv[1].startswith('https://'):
        sys.exit('사용법: python3 scripts/make-qr.py https://배포주소')
    url = sys.argv[1]
    OUT.mkdir(exist_ok=True)

    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_Q, border=4, box_size=10)
    qr.add_data(url)
    qr.make(fit=True)

    img = qr.make_image(fill_color=DARK, back_color='white').convert('RGB')
    img = img.resize((2000, 2000), Image.NEAREST)
    png = OUT / 'about-plant-qr.png'
    img.save(png, optimize=True)

    svg = qr.make_image(image_factory=qrcode.image.svg.SvgPathImage)
    svg_path = OUT / 'about-plant-qr.svg'
    svg.save(svg_path)
    text = svg_path.read_text().replace('fill="#000000"', 'fill="#19231B"')
    svg_path.write_text(text)

    (OUT / 'URL.txt').write_text(url + '\n')
    print(f'{url}\n  {png} ({qr.version}형, 2000×2000)\n  {svg_path}')


if __name__ == '__main__':
    main()
