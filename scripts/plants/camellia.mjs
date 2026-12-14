import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, backdrop } from './lib.mjs';

const BRANCH = '#6f6152';
const LEAF = { dark: '#2c4a30', mid: '#42653d', light: '#b4c9a4' };
const RED = { deep: '#7d1a25', mid: '#b1323a', light: '#d65f5c' };

function leaf(S, origin, angle, len, w, bend) {
  const o = organ({ curve: arc(origin, angle, len, bend, bend * 1.3), width: w, profile: profiles.elliptic, serr: { n: 18, depth: 0.035 }, steps: 90 });
  S.brush(sample(arc(polar(origin, angle, -10), angle, 14, 0), 6), { color: LEAF.mid, width: 3 });
  S.under(o.outline, '#f3f1e6');
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, LEAF.dark], [1, LEAF.mid]] }, opacity: 0.9 });
  // 윤기 도는 밝은 결
  S.wash(sample((t) => o.P(0.18 + t * 0.62, 0.15), 16).concat(sample((t) => o.P(0.8 - t * 0.62, 0.6), 16)), { fill: LEAF.light, opacity: 0.42, blend: 'normal', filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.55, width: 0.9 });
  S.veins(o, { pairs: 6, from: 0.14, to: 0.78, reach: 0.7, opacity: 0.2, width: 0.6, midOpacity: 0.45 });
  return o;
}

function petal(S, T, { angle, length, width, bend = 0, inner = 0, shade = 1 }) {
  const o = radialPetal(T, { angle, length, width, profile: profiles.round, bend, bend2: bend * 1.4, inner, frill: { n: 1.5, amp: 0.05, pow: 2.5, phase: S.r(0, 3) }, steps: 50 });
  S.under(o.outline);
  S.wash(o.outline, { fill: RED.mid, opacity: 0.95 });
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, RED.deep, 1], [0.5, RED.mid, 0.35], [1, RED.light, 0]] }, opacity: 0.9 });
  S.wash(sample((t) => o.P(0.12 + t * 0.8, 0.3 * shade), 14).concat(sample((t) => o.P(0.92 - t * 0.8, shade), 14)), { fill: RED.deep, opacity: 0.35, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.55, width: 1, color: '#4a1a1c' });
  S.petalLines(o, { count: 7, spread: 0.75, to: 0.82, opacity: 0.16, width: 0.6, color: '#4a1218' });
  return o;
}

function stamens(S, c) {
  // 아래쪽: 하나로 붙은 흰 수술대 통
  const tube = [pt(c.x - 30, c.y - 4), pt(c.x - 24, c.y + 26), pt(c.x, c.y + 36), pt(c.x + 24, c.y + 26), pt(c.x + 30, c.y - 4), pt(c.x, c.y + 8)];
  S.under(tube, '#f2ead0');
  S.wash(tube, { fill: '#e6d9b0', opacity: 0.7, filter: 'wc3' });
  for (let i = -4; i <= 4; i++) S.ink(`M${(c.x + i * 5).toFixed(1)},${(c.y + 26 - Math.abs(i) * 1.5).toFixed(1)} L${(c.x + i * 6).toFixed(1)},${(c.y - 2).toFixed(1)}`, { closed: false, opacity: 0.25, width: 0.6, color: '#8a7a4a' });
  // 위쪽: 빽빽한 노란 꽃밥
  for (let i = 0; i < 120; i++) {
    const a = S.r(0, Math.PI * 2);
    const r = Math.sqrt(S.r(0, 1));
    S.dot(c.x + Math.cos(a) * 32 * r, c.y - 4 + Math.sin(a) * 16 * r, S.r(2, 3.1), { fill: S.rand() < 0.3 ? '#c4871a' : '#e6b23a', opacity: 0.95 });
  }
}

export default function camellia() {
  const S = new Sheet({ seed: 202 });
  backdrop(S, 330, 300, 190, 160, '#c98d8a', 0.1, -20);

  // 가지
  const main = bez(pt(120, 800), pt(170, 640), pt(250, 500), pt(326, 360));
  const mainO = organ({ curve: main, width: 7, profile: profiles.stem, steps: 50 });
  S.wash(mainO.outline, { fill: BRANCH, opacity: 0.9, filter: 'wc2' });
  S.ink(mainO.outline, { opacity: 0.45, width: 0.8 });
  const twig = bez(main(0.55), pt(300, 470), pt(380, 380), pt(452, 296));
  S.brush(sample(twig, 24), { color: BRANCH, width: 4.5 });
  const twig2 = bez(main(0.3), pt(140, 640), pt(100, 600), pt(80, 560));
  S.brush(sample(twig2, 16), { color: BRANCH, width: 3.6 });

  // 잎
  leaf(S, main(0.16), -80, 154, 35, -0.06);
  leaf(S, twig2(1), -22, 136, 32, 0.08);
  leaf(S, main(0.42), 74, 156, 36, 0.08);
  leaf(S, twig(0.55), 100, 140, 33, 0.1);
  leaf(S, twig(0.82), -30, 124, 30, -0.1);
  leaf(S, main(0.7), -66, 142, 33, -0.08);

  // 봉오리: 둥근 꽃봉오리를 꽃받침이 감쌈
  const B = pt(458, 270);
  const budShape = ellipsePoints(B.x, B.y, 22, 29, 24, 30);
  S.under(budShape);
  S.wash(budShape, { fill: RED.mid, opacity: 0.95 });
  S.wash(ellipsePoints(B.x + 6, B.y + 4, 14, 20, 24, 24), { fill: RED.deep, opacity: 0.45, filter: 'wc3' });
  S.ink(budShape, { opacity: 0.5, color: '#4a1a1c' });
  S.ink(`M${B.x - 8},${B.y - 22} Q${B.x + 2},${B.y - 4} ${B.x - 2},${B.y + 20}`, { closed: false, opacity: 0.35, color: '#4a1a1c', width: 0.8 });
  const bt = frame(pt(B.x - 9, B.y + 22), 24, 0.9);
  for (const [a, l, w] of [[-78, 22, 12], [-30, 26, 14], [20, 26, 14], [66, 22, 12]]) {
    const o = radialPetal(bt, { angle: a, length: l, width: w, profile: profiles.round });
    S.under(o.outline, '#eef0e2');
    S.wash(o.outline, { fill: '#7b8a52', opacity: 0.9 });
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, '#4d5a30', 0.8], [1, '#8f9a62', 0]] }, opacity: 0.8 });
    S.ink(o.outline, { opacity: 0.5, width: 0.8 });
  }

  // 꽃
  const C = pt(322, 298);
  const T = frame(C, -10, 0.88);
  const back = [[-162, 118, 70, -0.04], [-90, 124, 74, 0.02], [-18, 120, 72, 0.04], [54, 116, 70, 0.05], [126, 114, 68, -0.04]];
  for (const [a, l, w, b] of back) petal(S, T, { angle: a, length: l, width: w, bend: b, shade: b >= 0 ? 1 : -1 });
  const front = [[-140, 76, 50, -0.06], [150, 72, 48, 0.04]];
  for (const [a, l, w, b] of front) petal(S, T, { angle: a, length: l, width: w, bend: b, inner: 6, shade: b >= 0 ? -1 : 1 });
  stamens(S, pt(C.x + 2, C.y - 4));

  // 앞쪽 잎
  leaf(S, main(0.86), 156, 118, 30, 0.12);
  return S.toSVG();
}
