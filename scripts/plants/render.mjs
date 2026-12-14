/**
 * 식물 SVG를 생성하고 투명 배경 PNG → WebP 로 변환합니다.
 *   node scripts/plants/render.mjs            모두
 *   node scripts/plants/render.mjs lily       하나만
 */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const srcDir = join(here, 'svg');
const outDir = join(root, 'assets', 'plants');
const tmpDir = join(here, '.png');
mkdirSync(srcDir, { recursive: true });
mkdirSync(outDir, { recursive: true });
mkdirSync(tmpDir, { recursive: true });

export const PLANTS = [
  ['01-lily', 'lily'],
  ['02-camellia', 'camellia'],
  ['03-sunflower', 'sunflower'],
  ['04-poppy', 'poppy'],
  ['05-balloonflower', 'balloonflower'],
  ['06-forgetmenot', 'forgetmenot'],
  ['07-forsythia', 'forsythia'],
  ['08-magnolia', 'magnolia'],
  ['09-daisy', 'daisy'],
];

const only = process.argv.slice(2);
const list = PLANTS.filter(([, mod]) => !only.length || only.includes(mod));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 2 });
for (const [file, mod] of list) {
  const { default: draw } = await import(join(here, `${mod}.mjs`));
  const svg = draw();
  writeFileSync(join(srcDir, `${file}.svg`), svg);
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`);
  const png = join(tmpDir, `${file}.png`);
  await page.locator('svg').first().screenshot({ path: png, omitBackground: true });
  execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
im.save(sys.argv[2], 'WEBP', quality=86, method=6)
`, png, join(outDir, `${file}.webp`)]);
  console.log('rendered', file);
}
await browser.close();
