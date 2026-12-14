"""
웹폰트 서브셋 생성

사이트에서 실제로 쓰는 글자만 남겨 폰트 용량을 줄입니다.
문항·결과 문구를 바꾼 뒤에는 이 스크립트를 다시 실행해 주세요.

준비: npm install  (폰트 원본 패키지), pip install fonttools brotli
사용법: python3 scripts/subset-fonts.py
"""
from pathlib import Path
import shutil

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
NM = ROOT / 'node_modules'
OUT = ROOT / 'assets/fonts'

SOURCES = [ROOT / 'index.html', *sorted((ROOT / 'js').rglob('*.js'))]

# 문구 외에 항상 포함할 글자 (영문·숫자·문장부호)
BASE = ''.join(chr(c) for c in range(0x20, 0x7F)) + '“”‘’…·—–、。「」『』~→←↑↓©'

KOREAN_FONTS = {
    'MaruBuri-Regular': NM / '@kfonts/maruburi/MaruBuri-Regular.woff2',
    'MaruBuri-SemiBold': NM / '@kfonts/maruburi/MaruBuri-SemiBold.woff2',
    'Pretendard-Regular': NM / 'pretendard/dist/web/static/woff2/Pretendard-Regular.woff2',
    'Pretendard-Medium': NM / 'pretendard/dist/web/static/woff2/Pretendard-Medium.woff2',
    'Pretendard-SemiBold': NM / 'pretendard/dist/web/static/woff2/Pretendard-SemiBold.woff2',
}

# Cormorant Garamond 는 이미 라틴 서브셋이라 그대로 복사합니다.
LATIN_FONTS = {
    'CormorantGaramond-Regular': NM / '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2',
    'CormorantGaramond-Italic': NM / '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-italic.woff2',
    'CormorantGaramond-Medium': NM / '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2',
}


def collect_text():
    chars = set(BASE)
    for path in SOURCES:
        chars.update(path.read_text(encoding='utf-8'))
    return ''.join(sorted(c for c in chars if c.isprintable() or c == ' '))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    text = collect_text()
    hangul = sum(1 for c in text if '가' <= c <= '힣')
    print(f'{len(text)} glyph chars ({hangul} 한글 음절)')

    for name, src in KOREAN_FONTS.items():
        dest = OUT / f'{name}.subset.woff2'
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = ['*']
        options.name_IDs = ['*']
        options.name_languages = ['*']
        options.notdef_outline = True
        options.hinting = False
        options.desubroutinize = True
        font = subset.load_font(str(src), options)
        sub = subset.Subsetter(options)
        sub.populate(text=text)
        sub.subset(font)
        subset.save_font(font, str(dest), options)
        print(f'  {dest.name}: {dest.stat().st_size / 1024:.0f} KB')

    for name, src in LATIN_FONTS.items():
        dest = OUT / f'{name}.woff2'
        shutil.copyfile(src, dest)
        print(f'  {dest.name}: {dest.stat().st_size / 1024:.0f} KB')

    # 라이선스 사본
    shutil.copyfile(NM / 'pretendard/dist/LICENSE.txt', OUT / 'LICENSE-Pretendard.txt')
    (OUT / 'LICENSE.md').write_text(
        '# 글꼴 라이선스\n\n'
        '모든 글꼴은 SIL Open Font License 1.1 로 배포됩니다.\n\n'
        '- 마루 부리 (MaruBuri) — NAVER, https://hangeul.naver.com/font\n'
        '- Pretendard — Kil Hyung-jin, https://github.com/orioncactus/pretendard (LICENSE-Pretendard.txt)\n'
        '- Cormorant Garamond — Christian Thalmann, https://github.com/CatharsisFonts/Cormorant\n',
        encoding='utf-8',
    )


if __name__ == '__main__':
    main()
