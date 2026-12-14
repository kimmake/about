// 공유 미리보기 이미지(og.jpg)와 아이콘 PNG 생성
// 사용법: node scripts/make-brand.mjs
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

async function shot(html, { width, height, path, omitBackground = false }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.goto(`${base}/`); // 같은 출처에서 폰트·이미지를 불러오기 위해 먼저 사이트를 엽니다
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${ROOT}${path}`, omitBackground });
  await page.close();
  console.log('wrote', path);
}

const og = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${base}/css/fonts.css">
<style>
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{background:#FBF9F3 url('${base}/assets/textures/paper.png');font-family:Pretendard;color:#19231B;position:relative}
  .frame{position:absolute;inset:22px;border:1.5px solid rgba(48,75,57,.25)}
  .frame::after{content:'';position:absolute;inset:8px;border:1px solid rgba(48,75,57,.12)}
  .plant{position:absolute;bottom:-6px;height:580px}
  .l{left:-92px}.r{right:-118px}
  .copy{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
  .logo{width:150px}
  .label{margin-top:14px;font-size:19px;letter-spacing:.24em;padding-left:.24em;color:rgba(25,35,27,.62);font-weight:500}
  h1{margin:58px 0 0;font-family:MaruBuri;font-weight:600;font-size:56px;letter-spacing:-.02em;line-height:1.3}
  p{margin:20px 0 0;font-family:MaruBuri;font-size:25px;line-height:1.6;color:rgba(25,35,27,.72)}
</style></head><body>
<div class="frame"></div>
<img class="plant l" src="${base}/assets/plants/01-lily.webp">
<img class="plant r" src="${base}/assets/plants/02-camellia.webp">
<div class="copy">
  <img class="logo" src="${base}/assets/brand/about-logo.svg">
  <div class="label">청년 카운슬링 레이블</div>
  <h1>나는 어떤 식물일까요?</h1>
  <p>18개의 질문으로 알아보는 나의 성향 이야기</p>
</div></body></html>`;

await shot(og, { width: 1200, height: 630, path: 'assets/brand/og.png' });
// 용량을 줄이기 위해 JPEG 로도 저장 (메타 태그는 og.jpg 사용)
const { execFileSync } = await import('node:child_process');
execFileSync('python3', ['-I', '-c', "from PIL import Image; im = Image.open('assets/brand/og.png').convert('RGB'); im.save('assets/brand/og.jpg', quality=88, optimize=True, progressive=True)"], { cwd: ROOT });
await (await import('node:fs/promises')).unlink(`${ROOT}assets/brand/og.png`);
console.log('wrote assets/brand/og.jpg');

const svg = await readFile(`${ROOT}favicon.svg`, 'utf8');
const square = svg.replace('rx="14"', 'rx="0"');
const icon = (s, size) => `<!doctype html><html><body style="margin:0;background:transparent">
<div style="width:${size}px;height:${size}px">${s.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body></html>`;
await shot(icon(square, 180), { width: 180, height: 180, path: 'apple-touch-icon.png' });
await shot(icon(svg, 32), { width: 32, height: 32, path: 'favicon-32.png', omitBackground: true });

await browser.close();
server.close();
