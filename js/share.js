/**
 * 결과 이미지(1080×1920, 인스타그램 스토리 비율) 생성과 저장·공유.
 * 모든 처리는 브라우저 안에서만 이루어지며 서버로 전송되는 데이터는 없습니다.
 */

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

const COLORS = {
  ivory: '#F8F5EC',
  paper: '#FBF9F3',
  forest: '#19231B',
  green: '#304B39',
  sage: '#A6B59A',
  sageInk: '#5F7357',
  soft: 'rgba(25, 35, 27, 0.72)',
  mute: 'rgba(25, 35, 27, 0.5)',
};

const FONT_TITLE = "'MaruBuri', 'Noto Serif KR', serif";
const FONT_BODY = "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
const FONT_EN = "'Cormorant Garamond', 'Times New Roman', serif";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`이미지를 불러오지 못했어요: ${src}`));
    img.src = src;
  });
}

async function ensureFonts() {
  if (!document.fonts) return;
  const sample = '가나다ABout0123';
  await Promise.allSettled([
    document.fonts.load(`600 64px 'MaruBuri'`, sample),
    document.fonts.load(`400 36px 'MaruBuri'`, sample),
    document.fonts.load(`400 32px 'Pretendard'`, sample),
    document.fonts.load(`500 32px 'Pretendard'`, sample),
    document.fonts.load(`italic 400 34px 'Cormorant Garamond'`, 'Lilium'),
  ]);
}

/** 주어진 최대 너비에 맞을 때까지 글자 크기를 줄입니다. */
function fitFont(ctx, text, { weight, family, max, min, width }) {
  let size = max;
  for (; size > min; size -= 1) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= width) break;
  }
  ctx.font = `${weight} ${size}px ${family}`;
  return size;
}

/** 공백 단위로 줄을 나눕니다. (한국어 어절 단위 줄바꿈) */
function wrapWords(ctx, text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * @param {{
 *   title: string, latin: string, keywords: string[], tagline: string[],
 *   imageSrc: string, logoSrc: string, textureSrc: string, footer?: string
 * }} data
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function drawStoryCanvas(data) {
  const [, plant, logo, texture] = await Promise.all([
    ensureFonts(),
    loadImage(data.imageSrc),
    loadImage(data.logoSrc),
    loadImage(data.textureSrc).catch(() => null),
  ]);

  const W = STORY_WIDTH;
  const H = STORY_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // 바탕 + 종이 질감
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, W, H);
  if (texture) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = ctx.createPattern(texture, 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // 엽서 테두리
  ctx.strokeStyle = 'rgba(48, 75, 57, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, W - 108, H - 108);
  ctx.strokeStyle = 'rgba(48, 75, 57, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 68, W - 136, H - 136);

  const cx = W / 2;

  // 로고 (인스타그램 상단 UI를 피해 y 200 아래부터)
  const logoW = 232;
  const logoH = logoW * (logo.naturalHeight / logo.naturalWidth || 0.25);
  ctx.drawImage(logo, cx - logoW / 2, 214, logoW, logoH);

  // 안내 문구
  ctx.fillStyle = COLORS.soft;
  ctx.font = `400 36px ${FONT_BODY}`;
  ctx.fillText('당신의 마음을 닮은 식물은', cx, 400);

  // 식물 일러스트 (3:4)
  const plantW = 600;
  const plantH = plantW * (plant.naturalHeight / plant.naturalWidth || 4 / 3);
  ctx.drawImage(plant, cx - plantW / 2, 430, plantW, plantH);
  let y = 430 + plantH;

  // 학명
  ctx.fillStyle = COLORS.sageInk;
  ctx.font = `italic 400 38px ${FONT_EN}`;
  y += 54;
  ctx.fillText(data.latin, cx, y);

  // 결과명 (번호 포함 하나의 제목)
  ctx.fillStyle = COLORS.forest;
  const titleSize = fitFont(ctx, data.title, { weight: 600, family: FONT_TITLE, max: 68, min: 44, width: 880 });
  y += Math.round(titleSize * 1.4);
  ctx.fillText(data.title, cx, y);

  // 대표 키워드 3개
  y += 52;
  const pillH = 66;
  const gap = 16;
  let pillFont = 32;
  let widths;
  for (; pillFont >= 24; pillFont -= 1) {
    ctx.font = `500 ${pillFont}px ${FONT_BODY}`;
    widths = data.keywords.map((k) => ctx.measureText(k).width + 56);
    if (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1) <= 900) break;
  }
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  let x = cx - total / 2;
  ctx.lineWidth = 2;
  data.keywords.forEach((word, i) => {
    roundRect(ctx, x, y, widths[i], pillH, pillH / 2);
    ctx.strokeStyle = 'rgba(48, 75, 57, 0.42)';
    ctx.stroke();
    ctx.fillStyle = COLORS.green;
    ctx.fillText(word, x + widths[i] / 2, y + pillH / 2 + pillFont * 0.36);
    x += widths[i] + gap;
  });
  y += pillH;

  // 한 줄 소개
  ctx.fillStyle = COLORS.forest;
  ctx.font = `400 38px ${FONT_TITLE}`;
  const lines = data.tagline.flatMap((line) => wrapWords(ctx, line, 860));
  y += 86;
  lines.forEach((line, i) => {
    let text = line;
    if (i === 0) text = `“${text}`;
    if (i === lines.length - 1) text = `${text}”`;
    ctx.fillText(text, cx, y + i * 62);
  });

  // 하단 주소
  if (data.footer) {
    ctx.fillStyle = COLORS.mute;
    ctx.font = `italic 400 32px ${FONT_EN}`;
    ctx.fillText(data.footer, cx, H - 128);
  }

  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png') {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('이미지를 만들지 못했어요.'))), type);
  });
}

/* ---------------- 환경 감지 ---------------- */

export function isIOS() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** 카카오톡·인스타그램 등 인앱 브라우저는 파일 내려받기가 막혀 있는 경우가 많습니다. */
export function isInAppBrowser() {
  return /KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER\(inapp|DaumApps|everytimeApp|; wv\)/i.test(navigator.userAgent);
}

/* ---------------- 저장 ---------------- */

/**
 * @returns {Promise<'shared'|'downloaded'|'cancelled'|'preview'>}
 *   preview: 직접 저장할 수 없어 미리보기(길게 눌러 저장)를 띄워야 함
 */
export async function saveImage(blob, filename) {
  const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type }) : null;

  // iOS: 공유 시트의 '이미지 저장'이 사진 앱으로 바로 저장되는 가장 확실한 방법
  if (isIOS() && file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
      // 그 외 오류는 아래 대체 경로로
    }
  }

  if (!isIOS() && !isInAppBrowser() && 'download' in HTMLAnchorElement.prototype) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
  }

  return 'preview';
}

/* ---------------- 링크 공유 ---------------- */

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.top = '-1000px';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

/** @returns {Promise<'shared'|'cancelled'|'copied'|'failed'>} */
export async function shareLink({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  const payload = `${text}\n${url}`;
  try {
    await navigator.clipboard.writeText(payload);
    return 'copied';
  } catch {
    return legacyCopy(payload) ? 'copied' : 'failed';
  }
}

/** 받침 유무에 따라 '이에요/예요'를 고릅니다. */
export function copulaFor(word) {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return '이에요';
  return code % 28 === 0 ? '예요' : '이에요';
}
