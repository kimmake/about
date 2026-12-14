# ABout · 나는 어떤 꽃일까요?

ABout 청년 카운슬링 레이블의 모바일 에니어그램 간이 성향 테스트입니다.
18개 문항과 키워드 3개 선택으로 9가지 꽃 결과 중 하나를 보여 줍니다.

- 빌드 과정이 없는 정적 사이트입니다 (HTML · CSS · 자바스크립트 모듈).
- 회원가입·로그인·이름·연락처를 받지 않으며, 점수 계산은 모두 브라우저 안에서만 합니다. 서버로 보내는 데이터가 없습니다.
- 자체 제작한 간이 테스트입니다. 심리측정학적으로 타당도·신뢰도를 확인한 도구가 아닙니다.

## 흐름

메인 → 18문항(한 화면에 한 문항, 0~4점) → 키워드 3번(9개 중 1개씩, 3×3 칸) → (동점일 때만) 추가 질문 1개 → 결과 분석(약 1.5초) → 결과 → 이미지 저장 / 공유 / 다시 하기

결과 화면에는 결과 꽃의 설명(나의 성향·강점·지치기 쉬운 순간·마음 돌봄·한마디)과 함께, 점수 2위와 하위 1·2위 꽃을 번호·꽃·키워드만으로 보여 줍니다.

## 로컬에서 실행

```bash
npm run dev
```

브라우저에서 http://127.0.0.1:4173 을 엽니다. (ES 모듈을 쓰기 때문에 `index.html` 파일을 직접 열면 동작하지 않습니다.)

## 파일 구조

```
index.html              화면 마크업 (메인·문항·키워드·추가 질문·로딩·결과)
css/style.css           스타일
css/fonts.css           웹폰트 선언
js/config.js            배점과 진행 설정 (키워드 가중치 등)
js/data/questions.js    문항 18개
js/data/keywords.js     키워드 27개
js/data/results.js      결과 9종 문구
js/data/tiebreak.js     동점일 때의 추가 질문 문구
js/scoring.js           점수 계산·동점 처리·출제 순서 (화면과 분리된 순수 함수)
js/app.js               화면 전환과 상호작용
js/share.js             결과 이미지(1080×1920) 생성, 저장, 공유
js/sprig.js             새싹이 꽃으로 피는 선 드로잉
assets/plants/          식물 일러스트 9종 (WebP)
assets/brand/           로고(임시 워드마크), 공유 미리보기 이미지
assets/fonts/           서브셋 웹폰트 (OFL)
qr/                     배포 주소 QR 코드
scripts/                일러스트·폰트·로고·QR 생성 스크립트, 로컬 서버
tests/                  단위 테스트, 브라우저 E2E 테스트
archive/                이전 랜딩 페이지 시안 (배포 제외)
```

## 점수 계산

`js/scoring.js`, `js/config.js`

- 문항: 유형마다 2개(일상 행동 1, 내면 동기 1), 응답 0~4점 → 유형별 일반 점수 0~8점
- 키워드: 고른 키워드 1개당 해당 유형에 `KEYWORD_WEIGHT`(현재 5점) 가산
- 최종 점수 = 일반 문항 점수 + 키워드 개수 × `KEYWORD_WEIGHT`
- 동점 처리 순서
  1. 일반 문항 점수가 높은 유형
  2. 그래도 같으면 내면 동기 문항 점수가 높은 유형
  3. 그래도 같으면 동점 유형들의 핵심 동기 문장 중 하나를 고르는 추가 질문 (`js/data/tiebreak.js`)
- 유형 번호 순서나 무작위로 결과를 정하지 않습니다.
- 같은 문항에 다시 답하면 이전 답을 덮어쓰므로, 뒤로 가서 수정해도 중복 합산되지 않습니다.

출제 순서는 일상 행동 문항 9개를 먼저, 내면 동기 문항 9개를 뒤에 무작위로 배치하고, 같은 유형이 연달아 나오지 않게 합니다.

키워드 27개는 9개씩 3번에 나눠 보여 줍니다 (`buildKeywordRounds`). 한 번에 유형마다 정확히 1개씩 들어가므로 어느 유형도 화면 구성 때문에 유리하지 않고, 한 화면에서는 1개만 고릅니다. 같은 화면에서 다시 고르면 이전 선택을 바꿉니다.

### 점수 2위·하위 1·2위 (`rankNeighbors`)

- 결과와 같은 기준(최종 점수 → 일반 점수 → 동기 점수)으로 나머지 8개 유형의 순서를 정합니다.
- 세 기준이 모두 같은 유형은 순서를 정할 근거가 없으므로 '공동 ○위'로 함께 보여 줍니다. 유형 번호나 무작위로 순서를 정하지 않습니다.
- 하위는 가장 낮은 쪽부터 최소 2개 유형이 채워질 때까지 보여 줍니다.

## 문구 수정

- 문항: `js/data/questions.js` 의 `text`
- 키워드: `js/data/keywords.js` 의 `word`
- 결과: `js/data/results.js` (결과명 `name` 은 화면에서 항상 `번호. 결과명` 으로 표시)
- 배점: `js/config.js`

문구를 바꾼 뒤에는 폰트 서브셋을 다시 만들어야 새 글자가 같은 글꼴로 보입니다.

```bash
npm install
pip install fonttools brotli
npm run fonts
```

## 로고

받은 손글씨 로고 이미지(`assets/brand/source/about-logo-source.png`)를 벡터로 따서 SVG로 씁니다.

- `assets/brand/about-logo-ivory.svg`: 초록 바탕용 (아이보리) — 화면 상단, 저장 이미지
- `assets/brand/about-logo.svg`: 밝은 바탕용 (짙은 녹색)

```bash
pip install potracer pillow numpy
npm run logo
```

SVG의 `width`·`height` 속성을 꼭 남겨 주세요. 저장 이미지를 그릴 때 비율 계산에 씁니다. PNG 로고를 쓸 때는 `index.html` 과 `js/app.js` 의 경로를 바꿔 주세요. 공유 미리보기 이미지는 `npm run brand` 로 다시 만듭니다.

## 디자인

- 색: 깊은 초록 `#133D28`, 피스타치오 `#C1D76F`, 크림 `#F4F1DE` (`css/style.css` 의 `:root`)
- 화면 위쪽은 초록 블록(끝선은 물결 모양), 아래는 크림 바탕. 꽃 그림은 아치 모양 창 안에 둡니다.
- 첫 화면: 짙은 초록 석회벽 앞의 아치형 원목 문(세이지 그린 칠, 황동 손잡이)이 바람에 덜컹이다 양쪽으로 열리고, 아침 햇살이 드는 정원 앞에 어떤 꽃인지 모를 그림자가 비칩니다. 그림자는 9가지 꽃 모양으로 천천히 바뀌고, 결과 화면에서 같은 아치 창에 색이 있는 꽃으로 나타납니다. 움직임 줄이기 설정에서는 처음부터 열린 창으로 보입니다.
- 글꼴: 제목·문항은 마루 부리 Bold, 본문은 Pretendard, 학명·진행 숫자는 Cormorant Garamond Italic

## 일러스트

`scripts/plants/` 의 스크립트가 꽃잎·줄기·잎 형태를 SVG로 그리고 수채 필터를 입혀 WebP로 저장합니다. 순위 목록에는 600px 축소본(`assets/plants/thumb/`)을, 첫 화면 창문에는 윤곽만 짙은 초록으로 칠한 그림자(`assets/plants/shadow/`)를 씁니다.

```bash
npm run plants            # 9종 모두
npm run plants lily daisy # 일부만
npm run thumbs            # 축소본 다시 만들기
python3 scripts/make-silhouettes.py   # 첫 화면 꽃 그림자 다시 만들기
python3 scripts/make-intro-photos.py  # 첫 화면 사진(벽·문·정원) WebP 다시 만들기
```

## 테스트

```bash
npm test          # 점수 계산 단위 테스트
npm run test:e2e  # 브라우저 E2E (Playwright + Chromium 필요)
BASE_URL=https://배포주소 npm run test:e2e  # 배포된 사이트 검사
```

E2E는 18문항 구성, 키워드 3번 × 9개(유형마다 1개, 3×3 같은 크기 칸, 다시 고르면 교체), 9개 결과 도달, 점수 2위·하위 순위, 동점 규칙, 뒤로 가기 수정 시 중복 합산 여부, 이미지 저장(1080×1920 PNG), 공유, 320~430px 화면의 넘침·잘림(문항·키워드 화면은 스크롤 없이 한 화면), 노출 금지 문구를 확인합니다.

## 배포 (Vercel)

빌드 명령 없이 저장소 루트를 그대로 정적 사이트로 배포합니다. Framework Preset은 `Other`, Build Command와 Output Directory는 비워 둡니다. `vercel.json` 에 캐시와 보안 헤더 설정이 있고, `.vercelignore` 로 스크립트·테스트·이전 시안은 배포에서 뺍니다.

배포 주소가 바뀌면 다음을 다시 실행합니다.

```bash
npm run qr -- https://새-배포-주소
```

`index.html` 의 `og:image`, `og:url` 도 새 주소로 바꿔 주세요. 카카오톡 공유 미리보기는 절대 주소가 필요합니다.

## 저장·공유 동작

- iPhone: 공유 시트를 열어 '이미지 저장'으로 사진 앱에 저장
- Android·PC: PNG 파일 내려받기
- 카카오톡·인스타그램 인앱 브라우저처럼 내려받기가 막힌 경우: 이미지를 띄워 길게 눌러 저장하도록 안내
- 공유하기: 기기의 공유 시트(카카오톡 등), 지원하지 않는 브라우저에서는 링크 복사

## 참고한 프로젝트

[kimmake/Digitaltype](https://github.com/kimmake/Digitaltype) 의 구성(유형별 2문항, 짧은 "~하는 편이다" 문장, 키워드 가산, 진행 표시, 화면 전환 방식, 결과 이미지 저장 흐름)을 참고했습니다. 원본 저장소는 수정하지 않았습니다.

## 라이선스

- 글꼴: SIL Open Font License 1.1 (`assets/fonts/LICENSE.md`)
- 일러스트와 코드: ABout

## 첫 화면 사진 소재

`assets/intro/` 의 벽·문·정원 사진은 이미지 생성 도구로 만든 이미지입니다(실제 촬영 사진이 아님). 원본은 `assets/intro/source/` 에 있고 배포에는 포함하지 않습니다.

| 파일 | 내용 | 만든 곳 |
| --- | --- | --- |
| wall.webp | 짙은 초록 석회벽, 나뭇잎 그림자 | Higgsfield |
| garden.webp | 아침 햇살이 드는 정원(백합·해바라기·동백·들꽃) | Higgsfield |
| door.webp | 세이지 그린 칠 원목 아치 양개문 | Canva |
