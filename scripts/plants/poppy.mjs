import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, hairs, backdrop } from './lib.mjs';

const R = { deep: '#b02a1c', mid: '#d4462b', light: '#ec7a55' };
const STEM = '#7f9168';
const LEAF = { dark: '#6c7f5c', mid: '#8b9c78' };

function petal(S, T, { angle, length, width, bend = 0, inner = 4, shade = 1 }) {
  const o = radialPetal(T, { angle, length, width, profile: profiles.round, bend, bend2: bend * 1.3, inner, frill: { n: 3.5, amp: 0.06, pow: 2.2, phase: S.r(0, 3) }, steps: 60 });
  S.under(o.outline);
  S.wash(o.outline, { fill: R.mid, opacity: 0.82 });
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, R.deep, 0.9], [0.6, R.mid, 0.2], [1, R.light, 0.35]] }, opacity: 0.9 });
  // 종이처럼 구겨진 결
  S.wash(sample((t) => o.P(0.15 + t * 0.75, 0.25 * shade), 14).concat(sample((t) => o.P(0.9 - t * 0.75, shade * 0.95), 14)), { fill: R.deep, opacity: 0.3, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.48, width: 0.9, color: '#5a1a12' });
  S.petalLines(o, { count: 9, spread: 0.8, to: 0.88, opacity: 0.17, width: 0.6, color: '#6a1a10' });
  // 밑동의 검은 무늬
  S.wash(sample((t) => o.P(0.03 + t * 0.17, 0.55 * Math.sin(Math.PI * (0.2 + t * 0.8))), 10).concat(sample((t) => o.P(0.2 - t * 0.17, -0.55 * Math.sin(Math.PI * (1 - t * 0.8))), 10)), { fill: '#24170f', opacity: 0.8, filter: 'wc2' });
  return o;
}

function capsule(S, c, scale = 1) {
  // 수술 고리
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r0 = 13 * scale, r1 = (22 + S.r(-3, 4)) * scale;
    const p0 = pt(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0 * 0.8);
    const p1 = pt(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1 * 0.8);
    S.ink(`M${p0.x.toFixed(1)},${p0.y.toFixed(1)} L${p1.x.toFixed(1)},${p1.y.toFixed(1)}`, { closed: false, opacity: 0.55, width: 0.7, color: '#241a18' });
    S.dot(p1.x, p1.y, 1.7 * scale, { fill: '#2b2120', opacity: 0.9 });
  }
  // 씨방과 방사형 암술머리
  S.wash(ellipsePoints(c.x, c.y, 14 * scale, 12 * scale, 0, 24), { fill: '#9fac86', opacity: 1, blend: 'normal', filter: 'wc2' });
  S.wash(ellipsePoints(c.x, c.y - 2 * scale, 12 * scale, 9 * scale, 0, 24), { fill: '#6e5a6a', opacity: 0.55, filter: 'wc3' });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    S.ink(`M${c.x.toFixed(1)},${(c.y - 1).toFixed(1)} L${(c.x + Math.cos(a) * 12 * scale).toFixed(1)},${(c.y - 1 + Math.sin(a) * 10 * scale).toFixed(1)}`, { closed: false, opacity: 0.6, width: 0.8, color: '#3e2a3a' });
  }
}

function lobedLeaf(S, origin, angle, len, bend) {
  const mid = arc(origin, angle, len, bend, bend * 1.5);
  const rachis = organ({ curve: mid, width: 6, profile: (t) => 1 - 0.7 * t, steps: 40 });
  S.wash(rachis.outline, { fill: LEAF.mid, opacity: 0.85, filter: 'wc2' });
  const lobes = 4;
  for (let i = 0; i < lobes; i++) {
    const t = 0.14 + (i / lobes) * 0.74 + S.r(-0.03, 0.03);
    for (const s of [-1, 1]) {
      const p = mid(t);
      const l = (1 - t * 0.55) * len * S.r(0.3, 0.4);
      const o = organ({ curve: arc(p, angle + s * S.r(40, 62), l, s * S.r(0.04, 0.14), s * S.r(0.1, 0.2)), width: l * 0.3, profile: profiles.ovate, serr: { n: 3, depth: 0.22 }, steps: 40, asym: S.r(-0.15, 0.15) });
      S.under(o.outline, '#eff0e4');
      S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, LEAF.dark], [1, LEAF.mid]] }, opacity: 0.82 });
      S.ink(o.outline, { opacity: 0.42, width: 0.75 });
    }
  }
  const tipO = organ({ curve: arc(mid(0.92), angle, len * 0.2, bend), width: len * 0.05, profile: profiles.lance, serr: { n: 3, depth: 0.2 } });
  S.wash(tipO.outline, { fill: LEAF.mid, opacity: 0.85 });
  S.ink(tipO.outline, { opacity: 0.42, width: 0.75 });
  S.ink(smooth(sample(mid, 16), false), { closed: false, opacity: 0.38, width: 0.7 });
}

function wiry(S, curve, width = 3) {
  const pts = sample(curve, 40);
  S.brush(pts, { color: STEM, width });
  hairs(S, pts, { every: 1, len: 5, opacity: 0.32, width: 0.5 });
  hairs(S, pts, { every: 2, len: 4, opacity: 0.28, width: 0.5, outward: -1 });
}

export default function poppy() {
  const S = new Sheet({ seed: 404 });
  backdrop(S, 290, 260, 190, 160, '#e7a08a', 0.12, -15);

  // 밑동의 깊게 갈라진 잎
  lobedLeaf(S, pt(296, 800), -58, 220, -0.12);
  lobedLeaf(S, pt(312, 800), 52, 200, 0.12);

  // 가는 줄기 셋
  const s1 = bez(pt(306, 790), pt(330, 600), pt(270, 430), pt(290, 300));
  const s2 = bez(pt(312, 790), pt(380, 640), pt(440, 520), pt(450, 410));
  const s3 = bez(pt(300, 790), pt(240, 600), pt(170, 440), pt(170, 360));
  wiry(S, s1, 3.4); wiry(S, s2, 3); wiry(S, s3, 2.8);

  // 고개 숙인 봉오리
  const hook = bez(pt(170, 360), pt(170, 330), pt(150, 318), pt(140, 336));
  wiry(S, hook, 2.8);
  const bud = organ({ curve: arc(pt(140, 336), 175, 52, 0.06), width: 17, profile: profiles.elliptic, steps: 30 });
  S.wash(bud.outline, { fill: '#8e9e78', opacity: 1, blend: 'normal', filter: 'wc2' });
  S.wash(sample((t) => bud.P(t, 0), 10).concat(sample((t) => bud.P(1 - t, 1), 10)), { fill: '#5e6e4c', opacity: 0.4, filter: 'wc3' });
  S.ink(bud.outline, { opacity: 0.5, width: 0.8 });
  hairs(S, bud.outline, { every: 2, len: 5, opacity: 0.4, width: 0.5 });
  S.ink(smooth(sample((t) => bud.P(0.1 + t * 0.85, 0.1), 10), false), { closed: false, opacity: 0.35, width: 0.7 });

  // 옆모습: 컵 모양 꽃
  const B2 = pt(450, 412);
  const cup = (a, l, w, b, shade) => {
    const o = organ({ curve: arc(B2, a, l, b, b * 1.6), width: w, profile: profiles.round, frill: { n: 3, amp: 0.06, pow: 2, phase: S.r(0, 3) }, steps: 50 });
    S.under(o.outline);
    S.wash(o.outline, { fill: R.mid, opacity: 0.85 });
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, R.deep, 0.95], [0.5, R.mid, 0.2], [1, R.light, 0.3]] }, opacity: 0.9 });
    S.wash(sample((t) => o.P(0.1 + t * 0.8, 0.2 * shade), 12).concat(sample((t) => o.P(0.9 - t * 0.8, shade), 12)), { fill: R.deep, opacity: 0.3, filter: 'wc3' });
    S.ink(o.outline, { opacity: 0.5, width: 0.9, color: '#5a1a12' });
    S.petalLines(o, { count: 6, spread: 0.7, to: 0.85, opacity: 0.16, width: 0.6, color: '#6a1a10' });
  };
  cup(-8, 78, 40, 0.02, 1);           // 뒤 꽃잎
  capsule(S, pt(452, 352), 0.6);
  cup(-46, 82, 38, -0.12, -1);        // 왼쪽
  cup(34, 80, 38, 0.12, 1);           // 오른쪽
  cup(-4, 62, 34, 0.0, -1);           // 앞

  // 정면 큰 꽃 (꽃잎 4장)
  const C = pt(290, 262);
  const T = frame(C, -12, 0.86);
  petal(S, T, { angle: -45, length: 118, width: 92, bend: 0.03, shade: 1 });
  petal(S, T, { angle: -135, length: 116, width: 90, bend: -0.03, shade: -1 });
  petal(S, T, { angle: 45, length: 112, width: 88, bend: 0.03, shade: -1 });
  petal(S, T, { angle: 135, length: 110, width: 86, bend: -0.03, shade: 1 });
  capsule(S, C, 1.15);
  return S.toSVG();
}
