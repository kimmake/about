/**
 * 결과 이미지(1080×1920, 인스타그램 스토리 비율) 생성과 저장·공유.
 * 모든 처리는 브라우저 안에서만 이루어지며 서버로 전송되는 데이터는 없습니다.
 */

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

const COLORS = {
  cream: '#F4F1DE',
  forest: '#133D28',
  lime: '#CFD9A2',
  sage: '#E6E5D3',
  olive: '#5C6F45',
  ink: '#133D28',
  ink2: '#4B6452',
  ink3: '#7C8F7D',
  on2: 'rgba(244, 241, 222, 0.74)',
};

const FONT_BODY = "'Pretendard', -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
const FONT_SERIF = "'MaruBuri', 'Noto Serif KR', serif";
const FONT_LATIN = "'Cormorant Garamond', 'Times New Roman', serif";

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`이미지를 불러오지 못했어요: ${src}`));
    img.src = src;
  });
}

/** 이미지를 상자에 꽉 차게(cover) 그립니다. fx, fy는 잘라 낼 기준점(0~1). */
function drawCover(ctx, img, x, y, w, h, fx = 0.5, fy = 0.5) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (iw - sw) * fx, (ih - sh) * fy, sw, sh, x, y, w, h);
}

async function ensureFonts() {
  if (!document.fonts) return;
  const sample = '가나다ABout0123';
  await Promise.allSettled([
    document.fonts.load(`700 64px 'MaruBuri'`, sample),
    document.fonts.load(`400 38px 'MaruBuri'`, sample),
    document.fonts.load(`600 30px 'Pretendard'`, sample),
    document.fonts.load(`500 34px 'Pretendard'`, sample),
    document.fonts.load(`italic 400 44px 'Cormorant Garamond'`, 'Lilium'),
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

/** 아치: 위는 반원, 아래 모서리는 r 만큼 둥글게 */
function archPath(ctx, x, y, w, h, r) {
  const half = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + half);
  ctx.arc(x + half, y + half, half, Math.PI, 0);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.closePath();
}

/**
 * 화면의 결과 페이지와 같은 구성: 위 초록 블록(물결 끝선) + 아치 창 속 꽃 + 아래 크림 바탕
 * 인스타그램 스토리 위·아래 UI에 가리지 않도록 중요한 내용은 y 150~1700 사이에 둡니다.
 * @param {{
 *   title: string, latin: string, keywords: string[], tagline: string[],
 *   imageSrc: string, logoSrc: string, footer?: string
 * }} data
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function drawStoryCanvas(data) {
  const [, plant, logo, wall, garden] = await Promise.all([
    ensureFonts(),
    loadImage(data.imageSrc),
    loadImage(data.logoSrc),
    loadImage('/assets/intro/wall.webp').catch(() => null),
    loadImage('/assets/intro/garden.webp').catch(() => null),
  ]);

  const W = STORY_WIDTH;
  const H = STORY_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const cx = W / 2;

  // 바탕(크림) + 위: 첫 화면과 같은 짙은 초록 석회벽 + 크림색 물결 끝선
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, W, H);
  const topH = 900;
  const bump = 27;
  ctx.fillStyle = '#1D3A27';
  ctx.fillRect(0, 0, W, topH);
  if (wall) drawCover(ctx, wall, 0, 0, W, topH, 0.5, 0.4);
  const shade = ctx.createLinearGradient(0, 0, 0, topH);
  shade.addColorStop(0, 'rgba(8, 24, 14, 0.56)');
  shade.addColorStop(0.55, 'rgba(8, 24, 14, 0.36)');
  shade.addColorStop(1, 'rgba(8, 24, 14, 0.3)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, topH);
  ctx.fillStyle = COLORS.cream;
  for (let x = bump; x < W + bump; x += bump * 2) {
    ctx.beginPath();
    ctx.arc(x, topH, bump, Math.PI, 0);
    ctx.fill();
  }

  // 로고(아이보리) + 안내 문구
  const logoW = 250;
  const logoH = logoW * (logo.naturalHeight / logo.naturalWidth || 0.35);
  ctx.drawImage(logo, cx - logoW / 2, 168, logoW, logoH);
  ctx.fillStyle = COLORS.on2;
  ctx.font = `500 34px ${FONT_BODY}`;
  ctx.fillText('당신의 마음을 닮은 식물은', cx, 336);

  // 아치 창 + 꽃 일러스트
  const arch = { w: 600, h: 790 };
  arch.x = cx - arch.w / 2;
  arch.y = 408;
  ctx.strokeStyle = COLORS.lime;
  ctx.lineWidth = 4;
  archPath(ctx, arch.x - 16, arch.y - 16, arch.w + 32, arch.h + 32, 58);
  ctx.stroke();
  // 창 안: 아침 햇살이 드는 정원(흐리게) + 가운데로 퍼지는 따뜻한 빛
  ctx.save();
  archPath(ctx, arch.x, arch.y, arch.w, arch.h, 46);
  ctx.clip();
  ctx.fillStyle = '#E8E5D0';
  ctx.fillRect(arch.x, arch.y, arch.w, arch.h);
  if (garden) drawCover(ctx, garden, arch.x, arch.y, arch.w, arch.h, 0.5, 0.6);
  const haze = ctx.createRadialGradient(cx, arch.y + arch.h * 0.52, 0, cx, arch.y + arch.h * 0.52, arch.h * 0.62);
  haze.addColorStop(0, 'rgba(255, 248, 230, 0.9)');
  haze.addColorStop(0.68, 'rgba(255, 248, 230, 0.66)');
  haze.addColorStop(1, 'rgba(255, 248, 230, 0.5)');
  ctx.fillStyle = haze;
  ctx.fillRect(arch.x, arch.y, arch.w, arch.h);
  const plantH = arch.h * 0.96;
  const plantW = plantH * (plant.naturalWidth / plant.naturalHeight || 0.75);
  ctx.drawImage(plant, cx - plantW / 2, arch.y + arch.h - plantH, plantW, plantH);
  ctx.restore();

  // 학명
  let y = arch.y + arch.h + 100;
  ctx.fillStyle = COLORS.olive;
  ctx.font = `italic 400 44px ${FONT_LATIN}`;
  ctx.fillText(data.latin, cx, y);

  // 결과명 (번호 포함 하나의 제목)
  ctx.fillStyle = COLORS.ink;
  const titleSize = fitFont(ctx, data.title, { weight: 700, family: FONT_SERIF, max: 66, min: 46, width: 900 });
  y += Math.round(titleSize * 1.4);
  ctx.fillText(data.title, cx, y);

  // 대표 키워드 3개
  y += 44;
  const pillH = 66;
  const gap = 14;
  let pillFont = 30;
  let widths;
  for (; pillFont >= 22; pillFont -= 1) {
    ctx.font = `600 ${pillFont}px ${FONT_BODY}`;
    widths = data.keywords.map((k) => ctx.measureText(k).width + 56);
    if (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1) <= 900) break;
  }
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  let x = cx - total / 2;
  data.keywords.forEach((word, i) => {
    roundRect(ctx, x, y, widths[i], pillH, pillH / 2);
    ctx.fillStyle = COLORS.lime;
    ctx.fill();
    ctx.fillStyle = COLORS.forest;
    ctx.fillText(word, x + widths[i] / 2, y + pillH / 2 + pillFont * 0.36);
    x += widths[i] + gap;
  });
  y += pillH;

  // 한 줄 소개
  ctx.fillStyle = COLORS.ink2;
  ctx.font = `400 38px ${FONT_SERIF}`;
  const lines = data.tagline.flatMap((line) => wrapWords(ctx, line, 880));
  y += 92;
  lines.forEach((line, i) => {
    let text = line;
    if (i === 0) text = `“${text}`;
    if (i === lines.length - 1) text = `${text}”`;
    ctx.fillText(text, cx, y + i * 62);
  });

  // 하단 주소
  if (data.footer) {
    ctx.fillStyle = COLORS.ink3;
    ctx.font = `500 28px ${FONT_BODY}`;
    ctx.fillText(data.footer, cx, H - 96);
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
