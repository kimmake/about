/**
 * 보태니컬 수채화 일러스트용 SVG 그리기 도구
 *
 * 꽃잎·잎·줄기를 "중심 곡선 + 폭 프로파일"로 정의해 윤곽을 만들고,
 * 수채화 필터(번짐·안료 입자·가장자리 짙어짐)와 잉크 선을 겹쳐 그립니다.
 */

const f = (n) => (Math.round(n * 10) / 10).toString();

/* ---------------- 난수 ---------------- */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- 기하 ---------------- */
export const rad = (deg) => (deg * Math.PI) / 180;
export const pt = (x, y) => ({ x, y });
export const lerp = (a, b, t) => a + (b - a) * t;

/** 각도 0 = 위쪽, 시계 방향 + */
export function dirOf(angleDeg) {
  const a = rad(angleDeg - 90);
  return { x: Math.cos(a), y: Math.sin(a) };
}

export function polar(origin, angleDeg, dist) {
  const d = dirOf(angleDeg);
  return pt(origin.x + d.x * dist, origin.y + d.y * dist);
}

export function bez(p0, p1, p2, p3) {
  return (t) => {
    const u = 1 - t;
    return pt(
      u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    );
  };
}

/** 시작점에서 각도 방향으로 뻗고, bend 만큼 휘는 곡선 */
export function arc(origin, angleDeg, length, bend = 0, bend2 = bend) {
  const d = dirOf(angleDeg);
  const n = { x: -d.y, y: d.x };
  const p0 = origin;
  const p3 = pt(origin.x + d.x * length, origin.y + d.y * length);
  const p1 = pt(origin.x + d.x * length * 0.33 + n.x * bend * length, origin.y + d.y * length * 0.33 + n.y * bend * length);
  const p2 = pt(origin.x + d.x * length * 0.66 + n.x * bend2 * length, origin.y + d.y * length * 0.66 + n.y * bend2 * length);
  return bez(p0, p1, p2, p3);
}

/** 곡선 위의 점들 */
export function sample(curve, steps = 24, t0 = 0, t1 = 1) {
  const out = [];
  for (let i = 0; i <= steps; i++) out.push(curve(lerp(t0, t1, i / steps)));
  return out;
}

/* ---------------- 폭 프로파일 ---------------- */
export const profiles = {
  /** 피침형 (뾰족한 잎) */
  lance: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.95),
  /** 좁고 긴 잎 */
  linear: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.7)), 0.7) * (1 - 0.35 * t),
  /** 달걀형 (아래가 넓음) */
  ovate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8),
  /** 타원형 */
  elliptic: (t) => Math.pow(Math.sin(Math.PI * t), 0.75),
  /** 거꿀달걀형 (끝이 넓고 둥금) */
  obovate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.6)), 0.55),
  /** 주걱형 */
  spatulate: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 2.3)), 0.6),
  /** 둥근 꽃잎 */
  round: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 1.25)), 0.5),
  /** 가는 꽃잎(혀꽃) */
  ray: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.42),
  /** 일정한 굵기 (줄기) */
  stem: (t) => 1 - 0.45 * t,
};

/**
 * 중심 곡선과 폭으로 기관(잎·꽃잎·줄기)의 윤곽을 만듭니다.
 * P(t, s): t=0 밑동 → 1 끝, s=-1 왼쪽 가장자리 → +1 오른쪽 가장자리
 */
export function organ({ curve, width, profile = profiles.lance, steps = 48, serr = null, frill = null, asym = 0, widthFn = null }) {
  const centers = [];
  const normals = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = curve(t);
    const a = curve(Math.max(0, t - 0.01));
    const b = curve(Math.min(1, t + 0.01));
    let tx = b.x - a.x, ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    centers.push(c);
    normals.push({ x: -ty, y: tx });
  }
  const halfWidth = (t, s) => {
    let w = (widthFn ? widthFn(t) : width * profile(t)) * (1 + asym * s);
    if (serr && t > (serr.from ?? 0.08) && t < (serr.to ?? 0.96)) {
      const k = (t * serr.n) % 1;
      w += width * serr.depth * (k < 0.75 ? k / 0.75 : (1 - k) / 0.25) * profile(t);
    }
    if (frill) {
      const ph = s > 0 ? frill.phase || 0 : (frill.phase || 0) + 1.7;
      w *= 1 + frill.amp * Math.sin(t * frill.n * Math.PI * 2 + ph) * Math.pow(t, frill.pow ?? 1.5);
    }
    return Math.max(0, w);
  };
  const P = (t, s = 0) => {
    const i = Math.min(steps, Math.max(0, Math.round(t * steps)));
    const c = centers[i];
    const n = normals[i];
    const w = halfWidth(i / steps, Math.sign(s) || 1) * Math.abs(s);
    return pt(c.x + n.x * w * Math.sign(s || 1), c.y + n.y * w * Math.sign(s || 1));
  };
  const outline = [];
  for (let i = 0; i <= steps; i++) outline.push(P(i / steps, 1));
  for (let i = steps; i >= 0; i--) outline.push(P(i / steps, -1));
  return { outline, P, center: centers, base: centers[0], tip: centers[steps] };
}

/* ---------------- 경로 ---------------- */
export function smooth(points, closed = true) {
  const n = points.length;
  if (n < 2) return '';
  let d = `M${f(points[0].x)},${f(points[0].y)}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const c1 = pt(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6);
    const c2 = pt(p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6);
    d += ` C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(p2.x)},${f(p2.y)}`;
  }
  return closed ? d + ' Z' : d;
}

export function polyline(points) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)},${f(p.y)}`).join(' ');
}

export function ellipsePoints(cx, cy, rx, ry, rot = 0, steps = 36, jitter = 0, rand = Math.random) {
  const out = [];
  const r = rad(rot);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const j = 1 + (rand() - 0.5) * jitter;
    const x = Math.cos(a) * rx * j;
    const y = Math.sin(a) * ry * j;
    out.push(pt(cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)));
  }
  return out;
}

/* ---------------- 캔버스 ---------------- */
export const INK = '#33392a';

export class Sheet {
  constructor({ width = 600, height = 800, seed = 1 } = {}) {
    this.width = width;
    this.height = height;
    this.rand = rng(seed);
    this.defs = [];
    this.layers = [];
    this.gid = 0;
  }

  r(min = 0, max = 1) { return lerp(min, max, this.rand()); }

  /** 수채화 칠: 윤곽 점 또는 path d */
  wash(shape, { fill, opacity = 0.8, filter = 'wc1', grad = null, blend = 'multiply' } = {}) {
    const d = typeof shape === 'string' ? shape : smooth(shape);
    let paint = fill;
    if (grad) {
      const id = `g${++this.gid}`;
      const stops = grad.stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
      this.defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(grad.from.x)}" y1="${f(grad.from.y)}" x2="${f(grad.to.x)}" y2="${f(grad.to.y)}">${stops}</linearGradient>`);
      paint = `url(#${id})`;
    }
    this.layers.push(`<path d="${d}" fill="${paint}" fill-opacity="${opacity}" filter="url(#${filter})" style="mix-blend-mode:${blend}"/>`);
    return this;
  }

  /** 뒤를 가리는 불투명 바탕 (종이색) */
  under(shape, color = '#f9f6ee') {
    const d = typeof shape === 'string' ? shape : smooth(shape);
    this.layers.push(`<path d="${d}" fill="${color}" filter="url(#solid)"/>`);
    return this;
  }

  /** 방사형 그라데이션 칠 */
  radialWash(shape, { center, r, stops, opacity = 0.85, filter = 'wc1' }) {
    const d = typeof shape === 'string' ? shape : smooth(shape);
    const id = `g${++this.gid}`;
    const s = stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
    this.defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${f(center.x)}" cy="${f(center.y)}" r="${f(r)}">${s}</radialGradient>`);
    this.layers.push(`<path d="${d}" fill="url(#${id})" fill-opacity="${opacity}" filter="url(#${filter})" style="mix-blend-mode:multiply"/>`);
    return this;
  }

  /** 잉크 선 */
  ink(shape, { width = 1.1, opacity = 0.7, color = INK, closed = true, filter = 'inkf', dash = null } = {}) {
    const d = typeof shape === 'string' ? shape : smooth(shape, closed);
    const da = dash ? ` stroke-dasharray="${dash}"` : '';
    this.layers.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"${da} filter="url(#${filter})"/>`);
    return this;
  }

  /** 붓 선 (줄기·가는 가지): 굵은 선에 수채화 필터 */
  brush(points, { color, width = 4, opacity = 0.85, filter = 'wc2' } = {}) {
    const d = typeof points === 'string' ? points : smooth(points, false);
    this.layers.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round" filter="url(#${filter})" style="mix-blend-mode:multiply"/>`);
    return this;
  }

  dot(x, y, r, { fill, opacity = 0.9, filter = null } = {}) {
    const fl = filter ? ` filter="url(#${filter})"` : '';
    this.layers.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" fill-opacity="${opacity}"${fl}/>`);
    return this;
  }

  raw(svg) { this.layers.push(svg); return this; }

  /** 잎맥: 중심맥 + 측맥 */
  veins(o, { pairs = 6, from = 0.12, to = 0.85, reach = 0.75, opacity = 0.45, width = 0.8, color = INK, midOpacity = 0.55 } = {}) {
    this.ink(polyline(sample((t) => o.P(t * 0.94, 0), 30)), { closed: false, opacity: midOpacity, width: width * 1.1, color });
    for (let i = 0; i < pairs; i++) {
      const t = lerp(from, to, i / Math.max(1, pairs - 1));
      for (const s of [-1, 1]) {
        const a = o.P(t, 0);
        const m = o.P(Math.min(1, t + 0.07), s * reach * 0.55);
        const b = o.P(Math.min(1, t + 0.13), s * reach);
        this.ink(`M${f(a.x)},${f(a.y)} Q${f(m.x)},${f(m.y)} ${f(b.x)},${f(b.y)}`, { closed: false, opacity, width, color });
      }
    }
    return this;
  }

  /** 꽃잎 결: 밑동에서 끝으로 퍼지는 선 */
  petalLines(o, { count = 5, spread = 0.7, to = 0.82, opacity = 0.35, width = 0.7, color = INK } = {}) {
    for (let i = 0; i < count; i++) {
      const s = count === 1 ? 0 : lerp(-spread, spread, i / (count - 1));
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const t = lerp(0.04, to * (0.85 + 0.15 * (1 - Math.abs(s))), k / 10);
        pts.push(o.P(t, s * Math.min(1, 0.3 + t)));
      }
      this.ink(smooth(pts, false), { closed: false, opacity, width, color });
    }
    return this;
  }

  toSVG() {
    const filters = `
      <filter id="wc1" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="7" result="n1"/>
        <feDisplacementMap in="SourceGraphic" in2="n1" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="2" seed="23" result="n2"/>
        <feColorMatrix in="n2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.1 0.35" result="blot"/>
        <feComposite in="d" in2="blot" operator="in" result="b"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="3" result="n3"/>
        <feColorMatrix in="n3" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.3" result="grain"/>
        <feComposite in="b" in2="grain" operator="in" result="g"/>
        <feGaussianBlur in="g" stdDeviation="3" result="blur"/>
        <feComposite in="g" in2="blur" operator="arithmetic" k1="0" k2="1.75" k3="-0.85" k4="0"/>
      </filter>
      <filter id="wc2" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="41" result="n1"/>
        <feDisplacementMap in="SourceGraphic" in2="n1" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="9" result="n3"/>
        <feColorMatrix in="n3" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.8 1.25" result="grain"/>
        <feComposite in="d" in2="grain" operator="in" result="g"/>
        <feGaussianBlur in="g" stdDeviation="1.6" result="blur"/>
        <feComposite in="g" in2="blur" operator="arithmetic" k1="0" k2="1.6" k3="-0.7" k4="0"/>
      </filter>
      <filter id="wc3" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="91" result="n1"/>
        <feDisplacementMap in="SourceGraphic" in2="n1" scale="16" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation="2.2" result="s"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.016" numOctaves="2" seed="17" result="n2"/>
        <feColorMatrix in="n2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 0.2" result="blot"/>
        <feComposite in="s" in2="blot" operator="in"/>
      </filter>
      <filter id="solid" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="41" result="n1"/>
        <feDisplacementMap in="SourceGraphic" in2="n1" scale="5" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="inkf" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="5" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.width} ${this.height}" width="${this.width}" height="${this.height}">
<defs>${filters}${this.defs.join('\n')}</defs>
<g style="isolation:isolate">
${this.layers.join('\n')}
</g>
</svg>`;
  }
}

/* ---------------- 원근 (꽃을 비스듬히 본 모습) ---------------- */

/** 평면 좌표(꽃 중심 = 0,0)를 화면 좌표로: y축 압축 후 회전, 이동 */
export function frame(center, rotDeg = 0, squash = 1) {
  const r = rad(rotDeg);
  const c = Math.cos(r), s = Math.sin(r);
  return (p) => {
    const x = p.x, y = p.y * squash;
    return pt(center.x + x * c - y * s, center.y + x * s + y * c);
  };
}

export function mapOrgan(o, T) {
  return {
    outline: o.outline.map(T),
    P: (t, s) => T(o.P(t, s)),
    center: o.center.map(T),
    base: T(o.base),
    tip: T(o.tip),
  };
}

/** 평면에서 원점 기준 각도로 뻗는 꽃잎을 만든 뒤 화면에 투영 */
export function radialPetal(T, { angle, length, width, profile, bend = 0, bend2, inner = 0, steps = 40, frill, serr, asym = 0, widthFn }) {
  const start = polar(pt(0, 0), angle, inner);
  const o = organ({ curve: arc(start, angle, length, bend, bend2 ?? bend), width, profile, steps, frill, serr, asym, widthFn });
  return mapOrgan(o, T);
}

/** 수염뿌리 같은 잔털: 윤곽을 따라 짧은 선 */
export function hairs(S, points, { every = 3, len = 5, opacity = 0.35, width = 0.6, outward = 1, color } = {}) {
  for (let i = 0; i < points.length - 1; i += every) {
    const a = points[i], b = points[i + 1];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const l = Math.hypot(nx, ny) || 1;
    nx = (nx / l) * outward; ny = (ny / l) * outward;
    const j = S.r(0.6, 1.2);
    S.ink(`M${a.x.toFixed(1)},${a.y.toFixed(1)} l${(nx * len * j + (b.x - a.x) * 0.3).toFixed(1)},${(ny * len * j + (b.y - a.y) * 0.3).toFixed(1)}`, { closed: false, opacity, width, ...(color ? { color } : {}) });
  }
}

/** 배경의 옅은 물감 번짐 */
export function backdrop(S, cx, cy, rx, ry, color, opacity = 0.16, rot = 0) {
  S.wash(ellipsePoints(cx, cy, rx, ry, rot, 40, 0.25, S.rand), { fill: color, opacity, filter: 'wc3' });
}
