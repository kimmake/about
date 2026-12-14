// QR 안내 이미지 만들기: 첫 화면과 같은 석회벽 배경 + 로고 + 제목 + QR
// 먼저 python3 scripts/make-qr.py https://배포주소 로 QR을 만든 뒤,
// 로컬 서버(node scripts/serve.mjs 4173)를 띄운 상태에서 실행합니다.
// 사용법: node scripts/make-qr-card.mjs [http://localhost:4173]
// 결과:   qr/about-qr-card.png (1080×1440 화면을 2배로 저장: 2160×2880)
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = process.argv[2] || 'http://localhost:4173';

const url = (await readFile(`${ROOT}qr/URL.txt`, 'utf8')).trim();
const svg = (await readFile(`${ROOT}qr/about-plant-qr.svg`, 'utf8')).replace(/<\?xml[^>]*>/, '');
const shown = url.replace(/^https?:\/\//, '').replace(/\/$/, '');

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<link rel="stylesheet" href="${BASE}/css/fonts.css">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1080px; height: 1440px; }
  body {
    position: relative;
    overflow: hidden;
    font-family: 'Pretendard', sans-serif;
    color: #f4f1de;
    background:
      linear-gradient(180deg, rgba(8,24,14,.58), rgba(8,24,14,.3) 45%, rgba(8,24,14,.42)),
      #1d3a27 url('${BASE}/assets/intro/wall.webp') 50% 40% / cover no-repeat;
    display: flex; flex-direction: column; align-items: center; text-align: center;
    padding-top: 110px;
    word-break: keep-all;
  }
  .logo { width: 300px; height: auto; filter: drop-shadow(0 2px 10px rgba(0,0,0,.3)); }
  .label { margin-top: 6px; font-size: 26px; font-weight: 500; letter-spacing: .18em; padding-left: .18em; color: rgba(244,241,222,.85); }
  h1 { margin-top: 70px; font-family: 'MaruBuri', serif; font-weight: 700; font-size: 84px; line-height: 1.2; letter-spacing: -.04em; text-shadow: 0 3px 20px rgba(0,0,0,.35); }
  h1 em { font-style: normal; color: #d4e39a; }
  /* 아치형 크림 패널 안에 QR */
  .panel {
    position: relative;
    margin-top: 76px;
    width: 600px; height: 720px;
    padding: 150px 70px 0;
    border-radius: 300px 300px 36px 36px;
    background: #f7f4e6;
    box-shadow: 0 30px 60px -20px rgba(0,0,0,.5), inset 0 0 0 1px rgba(19,61,40,.08);
    color: #133d28;
  }
  .panel::before {
    content: ''; position: absolute; inset: -16px;
    border: 3px solid rgba(207,217,162,.9);
    border-radius: 316px 316px 50px 50px;
  }
  .qr { width: 460px; height: 460px; display: block; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .hint { margin-top: 22px; font-size: 30px; font-weight: 600; letter-spacing: -.02em; }
  .url { position: absolute; left: 0; right: 0; bottom: 64px; font-size: 26px; font-weight: 500; letter-spacing: .02em; color: rgba(244,241,222,.78); }
</style></head><body>
  <img class="logo" src="${BASE}/assets/brand/about-logo-ivory.svg" alt="ABout">
  <p class="label">청년 카운슬링 레이블</p>
  <h1>나는 어떤 <em>꽃</em>일까요?</h1>
  <div class="panel">
    <div class="qr">${svg}</div>
    <p class="hint">카메라로 QR을 비춰 보세요</p>
  </div>
  <p class="url">${shown}</p>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${ROOT}qr/about-qr-card.png` });
await browser.close();
console.log(`${ROOT}qr/about-qr-card.png  (${url})`);
