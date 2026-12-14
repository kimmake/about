import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, backdrop, lerp } from './lib.mjs';

const V = { deep: '#4d4996', mid: '#7471bf', light: '#a9a6de', vein: '#3a3680' };
const LEAF = { dark: '#4f6d55', mid: '#6f8c70' };
const STEM = '#6c8a68';

function leaf(S, origin, angle, len, w, bend) {
  const o = organ({ curve: arc(origin, angle, len, bend, bend * 1.4), width: w, profile: profiles.ovate, serr: { n: 9, depth: 0.08 }, steps: 70 });
  S.under(o.outline, '#f2f2e8');
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, LEAF.dark], [1, LEAF.mid]] }, opacity: 0.85 });
  S.wash(sample((t) => o.P(0.1 + t * 0.8, 0.1), 12).concat(sample((t) => o.P(0.9 - t * 0.8, -0.95), 12)), { fill: LEAF.dark, opacity: 0.25, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.5, width: 0.85 });
  S.veins(o, { pairs: 4, from: 0.18, to: 0.7, reach: 0.65, opacity: 0.2, width: 0.55, midOpacity: 0.4 });
}

function lobe(S, o, shade = 1) {
  S.under(o.outline);
  S.wash(o.outline, { fill: V.mid, opacity: 0.85 });
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, V.light, 0.6], [0.5, V.mid, 0.2], [1, V.deep, 0.35]] }, opacity: 0.9 });
  S.wash(sample((t) => o.P(0.08 + t * 0.85, 0.15 * shade), 12).concat(sample((t) => o.P(0.93 - t * 0.85, shade), 12)), { fill: V.deep, opacity: 0.32, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.55, width: 0.95, color: '#2c2860' });
  // 도라지꽃 특유의 짙은 그물맥
  S.ink(smooth(sample((t) => o.P(0.05 + t * 0.88, 0), 14), false), { closed: false, opacity: 0.42, width: 0.8, color: V.vein });
  S.petalLines(o, { count: 6, spread: 0.7, to: 0.8, opacity: 0.22, width: 0.6, color: V.vein });
}

/** 풍선처럼 부푼 오각 봉오리 */
function balloon(S, base, angle, h, w) {
  const o = organ({ curve: arc(base, angle, h, 0), width: w, widthFn: (t) => w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.62) * (t > 0.9 ? 1 - (t - 0.9) * 2 : 1), steps: 50 });
  S.under(o.outline);
  S.wash(o.outline, { fill: '#b9b6e2', opacity: 0.9 });
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, '#9fae8e', 0.8], [0.35, '#b9b6e2', 0.3], [1, '#8a86cc', 0.5]] }, opacity: 0.9 });
  S.wash(sample((t) => o.P(0.1 + t * 0.8, 0.25), 12).concat(sample((t) => o.P(0.9 - t * 0.8, 1), 12)), { fill: V.mid, opacity: 0.3, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.55, width: 0.95, color: '#2c2860' });
  for (const s of [-0.62, -0.05, 0.5]) S.ink(smooth(sample((t) => o.P(0.06 + t * 0.92, s * Math.sin(Math.PI * (0.06 + t * 0.92)) * 1.05), 16), false), { closed: false, opacity: 0.42, width: 0.8, color: V.vein });
  // 꽃받침
  const T = frame(base, angle, 0.5);
  for (const a of [-70, -30, 10, 50, 85]) {
    const sp = radialPetal(T, { angle: a - 8, length: 18, width: 3.6, profile: profiles.lance, inner: 4 });
    S.wash(sp.outline, { fill: STEM, opacity: 0.9, filter: 'wc2' });
  }
}

export default function balloonflower() {
  const S = new Sheet({ seed: 505 });
  backdrop(S, 300, 290, 190, 170, '#a5a3d6', 0.12, 10);

  const main = bez(pt(300, 800), pt(296, 640), pt(310, 430), pt(300, 300));
  const mo = organ({ curve: main, width: 4.2, profile: profiles.stem, steps: 50 });
  S.wash(mo.outline, { fill: STEM, opacity: 0.88, filter: 'wc2' });
  S.ink(mo.outline, { opacity: 0.4, width: 0.8 });
  const right = bez(main(0.42), pt(350, 540), pt(410, 470), pt(430, 392));
  const left = bez(main(0.55), pt(250, 470), pt(196, 420), pt(190, 360));
  const tiny = bez(right(0.55), pt(430, 440), pt(470, 440), pt(486, 470));
  for (const c of [right, left]) S.brush(sample(c, 24), { color: STEM, width: 3.4 });
  S.brush(sample(tiny, 12), { color: STEM, width: 2.6 });

  for (const [c, t, a, l, w, b] of [
    [main, 0.08, -62, 98, 26, -0.06], [main, 0.16, 58, 96, 25, 0.06], [main, 0.26, -48, 90, 24, -0.08],
    [main, 0.34, 46, 86, 23, 0.08], [main, 0.66, -40, 70, 19, -0.08], [main, 0.74, 44, 64, 18, 0.08],
    [right, 0.3, 90, 70, 19, 0.1], [right, 0.62, -10, 62, 17, -0.06], [left, 0.35, -86, 66, 18, -0.08], [left, 0.7, 30, 54, 15, 0.06],
  ]) leaf(S, c(t), a, l, w, b);

  // 풍선 봉오리
  balloon(S, left(1), -6, 70, 26);
  balloon(S, tiny(1), 150, 40, 15);

  // 옆에서 본 종 모양 꽃
  const B = right(1);
  const bellAxis = 18;
  const tube = organ({ curve: arc(B, bellAxis, 46, 0), width: 30, widthFn: (t) => 8 + 22 * Math.pow(t, 1.4), steps: 30 });
  lobe(S, tube, 1);
  const M = tube.tip;
  const Tm = frame(M, bellAxis, 0.45);
  for (const [a, l, b] of [[-96, 50, -0.12], [-46, 52, -0.05], [0, 48, 0.02], [46, 52, 0.06], [96, 50, 0.12]]) {
    lobe(S, radialPetal(Tm, { angle: a, length: l, width: 22, profile: profiles.ovate, bend: b, bend2: b * 2, inner: 14 }), a < 0 ? -1 : 1);
  }

  // 정면 꽃 (5갈래 별 모양 종)
  const C = pt(300, 262);
  const T = frame(C, -8, 0.88);
  S.radialWash(ellipsePoints(C.x, C.y, 50, 44, 0, 30), { center: C, r: 54, stops: [[0, '#d9d7ef'], [1, V.light, 0.6]], opacity: 0.9, filter: 'wc2' });
  for (let i = 0; i < 5; i++) {
    const a = -90 + i * 72;
    lobe(S, radialPetal(T, { angle: a, length: 104, width: 50, profile: profiles.ovate, bend: S.r(-0.04, 0.04), inner: 4, steps: 44 }), i % 2 ? 1 : -1);
  }
  // 가운데 암술 (5갈래로 말린 암술머리)
  S.under(ellipsePoints(C.x, C.y, 10, 9, 0, 16), '#f1ecdc');
  for (let i = 0; i < 5; i++) {
    const o = radialPetal(T, { angle: -90 + i * 72 + 36, length: 18, width: 5, profile: profiles.round, bend: 0.25, inner: 2 });
    S.under(o.outline, '#f1ecdc');
    S.wash(o.outline, { fill: '#e7dfc2', opacity: 0.8, filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.4, width: 0.7 });
  }
  return S.toSVG();
}
