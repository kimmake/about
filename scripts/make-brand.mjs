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
  body{background:#F4F1DE;font-family:Pretendard;color:#133D28;position:relative;letter-spacing:-.02em}
  .top{position:absolute;left:0;right:0;top:0;height:400px;background:#133D28}
  .top::after{content:'';position:absolute;left:0;right:0;top:399px;height:17px;
    background:radial-gradient(circle at 50% 1px,#133D28 16px,transparent 16.5px) 0 0/32px 17px repeat-x}
  .copy{position:absolute;left:84px;top:70px;color:#F4F1DE}
  .logo{width:200px;display:block;margin-left:-6px}
  .label{margin-top:6px;font-size:19px;font-weight:500;letter-spacing:.16em;color:rgba(244,241,222,.72)}
  h1{margin:44px 0 0;font-family:MaruBuri;font-weight:700;font-size:64px;line-height:1.2;letter-spacing:-.04em}
  .lead{position:absolute;left:84px;top:470px;font-size:26px;line-height:1.55;color:#4B6452}
  .arch{position:absolute;right:96px;top:52px;width:370px;height:487px}
  .arch::before{content:'';position:absolute;inset:-10px;border:2.5px solid #C1D76F;border-radius:999px 999px 40px 40px}
  .win{position:absolute;inset:0;border-radius:999px 999px 32px 32px;background:#E2E9C8;overflow:hidden}
  .win img{position:absolute;left:3%;bottom:0;width:94%;height:96%;object-fit:contain;object-position:50% 100%}
</style></head><body>
<div class="top"></div>
<div class="copy">
  <img class="logo" src="${base}/assets/brand/about-logo-ivory.svg">
  <div class="label">청년 카운슬링 레이블</div>
  <h1>나는 어떤 꽃일까요?</h1>
</div>
<p class="lead">당신의 마음속에는<br>어떤 꽃이 자라고 있을까요?</p>
<div class="arch"><div class="win"><img src="${base}/assets/plants/01-lily.webp"></div></div>
</body></html>`;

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
