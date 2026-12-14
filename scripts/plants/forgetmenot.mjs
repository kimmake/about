import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, hairs, backdrop, lerp } from './lib.mjs';

const B = { deep: '#5b87bf', mid: '#86ade0', light: '#b8d1ef' };
const STEM = '#7a9466';
const LEAF = { dark: '#5f7b4e', mid: '#86a06c' };

function flower(S, c, r, rot = 0, squash = 1) {
  const T = frame(c, rot, squash);
  for (let i = 0; i < 5; i++) {
    const o = radialPetal(T, { angle: i * 72 + S.r(-6, 6), length: r, width: r * 0.62, profile: profiles.round, inner: r * 0.12, steps: 24 });
    S.under(o.outline);
    S.wash(o.outline, { fill: B.mid, opacity: 0.9, filter: 'wc2' });
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, B.deep, 0.5], [1, B.light, 0]] }, opacity: 0.8, filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.38, width: 0.6, color: '#2a3f66' });
  }
  // 노란 고리 + 흰 눈
  const e = (k) => ellipsePoints(c.x, c.y, r * k, r * k * squash, rot, 14);
  S.under(e(0.42), '#fbf5dc');
  S.wash(e(0.42), { fill: '#f0cc52', opacity: 0.95, filter: 'wc2' });
  S.dot(c.x, c.y, r * 0.16, { fill: '#5a4a2a', opacity: 0.7 });
}

function cyme(S, base, angle, len, curl, count, size) {
  // 끝이 말린 꽃차례: 아래쪽은 꽃자루가 길고 성기게, 끝으로 갈수록 촘촘하게
  const axis = arc(base, angle, len, curl * 0.4, curl * 1.2);
  const pts = sample(axis, 30);
  S.brush(pts, { color: STEM, width: 1.8 });
  hairs(S, pts, { every: 2, len: 3, opacity: 0.25, width: 0.45 });
  const tip = axis(1);
  for (let i = 0; i < 7; i++) {
    const p = polar(tip, angle + (curl > 0 ? 1 : -1) * (60 + i * 38), 3 + i * 1.5);
    S.dot(p.x, p.y, 2.4 + i * 0.3, { fill: i < 4 ? '#d79db1' : '#a9b3de', opacity: 0.9, filter: 'wc2' });
  }
  const placed = [];
  for (let i = 0; i < count; i++) {
    const t = 0.08 + Math.pow(i / count, 0.75) * 0.8;
    const p = axis(t);
    const side = i % 2 ? 1 : -1;
    const ped = (1 - t) * size * 2.2 + size * 0.7;
    const q = polar(p, angle + side * S.r(50, 80), ped);
    S.ink(`M${p.x.toFixed(1)},${p.y.toFixed(1)} Q${((p.x + q.x) / 2 + side * 3).toFixed(1)},${((p.y + q.y) / 2 - 3).toFixed(1)} ${q.x.toFixed(1)},${q.y.toFixed(1)}`, { closed: false, opacity: 0.42, width: 0.6 });
    placed.push([q, size * (1 - t * 0.35)]);
  }
  for (const [q, r] of placed.reverse()) flower(S, q, r, S.r(0, 70), S.r(0.72, 1));
}

function leaf(S, origin, angle, len, w, bend) {
  const o = organ({ curve: arc(origin, angle, len, bend, bend * 1.4), width: w, profile: profiles.elliptic, steps: 40 });
  S.under(o.outline, '#f1f2e6');
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, LEAF.dark], [1, LEAF.mid]] }, opacity: 0.82 });
  S.ink(o.outline, { opacity: 0.45, width: 0.8 });
  hairs(S, o.outline, { every: 3, len: 3, opacity: 0.3, width: 0.45 });
  S.ink(smooth(sample((t) => o.P(t * 0.9, 0), 12), false), { closed: false, opacity: 0.3, width: 0.6 });
}

export default function forgetmenot() {
  const S = new Sheet({ seed: 606 });
  backdrop(S, 300, 330, 210, 200, '#9dbbe0', 0.13, -10);

  const stems = [
    [bez(pt(300, 800), pt(292, 660), pt(250, 520), pt(214, 400)), -24, 120, -0.25],
    [bez(pt(302, 800), pt(306, 640), pt(310, 470), pt(316, 340)), 4, 130, 0.22],
    [bez(pt(304, 800), pt(330, 660), pt(390, 540), pt(424, 430)), 30, 110, 0.28],
    [bez(pt(298, 800), pt(270, 690), pt(190, 600), pt(132, 540)), -50, 92, -0.3],
    [bez(pt(306, 800), pt(350, 700), pt(440, 640), pt(486, 590)), 52, 84, 0.3],
  ];
  // 잎 (줄기 아래쪽)
  for (const [c] of stems) {
    for (const [t, s] of [[0.2, -1], [0.38, 1], [0.55, -1]]) {
      const p = c(t);
      leaf(S, p, (c(t + 0.02).x - p.x > 0 ? 20 : -20) + s * 52, S.r(56, 80), S.r(12, 16), s * 0.08);
    }
  }
  for (const [c] of stems) {
    const pts = sample(c, 40);
    S.brush(pts, { color: STEM, width: 2.6 });
    hairs(S, pts, { every: 2, len: 3.5, opacity: 0.28, width: 0.45 });
  }
  for (const [c, a, len, curl] of stems) cyme(S, c(1), a, len * 0.85, curl, 7, 14.5);
  return S.toSVG();
}
