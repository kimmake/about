import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, hairs, backdrop } from './lib.mjs';

const LEAF = { dark: '#557347', mid: '#7f9c5d' };
const STEM = '#7a9560';

function head(S, c, { r = 54, rot = 0, squash = 1, rays = 44 } = {}) {
  const T = frame(c, rot, squash);
  // 초록 총포
  for (let i = 0; i < 14; i++) {
    const o = radialPetal(T, { angle: i * (360 / 14), length: r * 0.3, width: r * 0.08, profile: profiles.lance, inner: r * 0.2 });
    S.wash(o.outline, { fill: '#7d9658', opacity: 0.9, filter: 'wc2' });
  }
  // 흰 혀꽃 (끝이 분홍빛)
  for (const layer of [0, 1]) {
    for (let i = 0; i < rays / 2; i++) {
      const a = (i / (rays / 2)) * 360 + layer * (180 / (rays / 2)) + S.r(-3, 3);
      const o = radialPetal(T, { angle: a, length: r * S.r(0.86, 1), width: r * 0.075, profile: profiles.ray, inner: r * 0.2, bend: S.r(-0.05, 0.05), steps: 22 });
      S.under(o.outline, '#fdfbf5');
      S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, '#d8d4c2', 0.7], [0.55, '#f4f1e8', 0.1], [0.85, '#efc2cc', 0.25], [1, '#e2a0b0', 0.6]] }, opacity: 0.9, filter: 'wc2' });
      S.ink(o.outline, { opacity: layer ? 0.38 : 0.3, width: 0.6 });
    }
  }
  // 노란 통꽃 원반 (볼록)
  const disc = ellipsePoints(c.x, c.y, r * 0.24, r * 0.24 * squash, rot, 24);
  S.under(disc, '#fbf2cf');
  S.radialWash(disc, { center: pt(c.x - r * 0.06, c.y - r * 0.06), r: r * 0.3, stops: [[0, '#f6d35a'], [1, '#d99b1a']], opacity: 0.95, filter: 'wc2' });
  for (let i = 0; i < 40; i++) {
    const a = i * 2.39996;
    const rr = r * 0.21 * Math.sqrt(i / 40);
    const p = T(pt(Math.cos(a) * rr, Math.sin(a) * rr));
    S.dot(p.x, p.y, 1.1, { fill: '#a86d12', opacity: 0.7 });
  }
  S.ink(disc, { opacity: 0.35, width: 0.6 });
}

export default function daisy() {
  const S = new Sheet({ seed: 909 });
  backdrop(S, 300, 420, 210, 250, '#e9c7cf', 0.11, 0);

  // 꽃줄기 (잎 없이 곧게, 잔털)
  const scapes = [
    [bez(pt(296, 742), pt(300, 600), pt(352, 420), pt(356, 290)), { r: 74, rot: -8, squash: 0.92 }],
    [bez(pt(290, 742), pt(276, 620), pt(220, 500), pt(196, 404)), { r: 60, rot: -24, squash: 0.58 }],
    [bez(pt(304, 742), pt(330, 660), pt(420, 590), pt(452, 500)), null],
  ];
  for (const [c] of scapes) {
    const pts = sample(c, 40);
    S.brush(pts, { color: STEM, width: 3 });
    hairs(S, pts, { every: 2, len: 3.5, opacity: 0.28, width: 0.45 });
  }

  // 뿌리잎 로제트 (주걱형, 둔한 톱니)
  const L = [[-112, 118, 18], [-84, 140, 20], [-56, 128, 19], [-28, 104, 16], [30, 110, 17], [58, 132, 19], [86, 138, 20], [114, 116, 18]];
  for (const [a, l, w] of L) {
    const o = organ({ curve: arc(pt(300, 764), a, l, a > 0 ? 0.1 : -0.1, a > 0 ? 0.2 : -0.2), width: w, profile: profiles.spatulate, serr: { n: 5, depth: 0.06, from: 0.4 }, steps: 50 });
    S.under(o.outline, '#f1f2e4');
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, LEAF.dark], [1, LEAF.mid]] }, opacity: 0.85 });
    S.ink(o.outline, { opacity: 0.48, width: 0.8 });
    S.ink(smooth(sample((t) => o.P(t * 0.9, 0), 12), false), { closed: false, opacity: 0.3, width: 0.6 });
  }

  // 봉오리
  const bp = scapes[2][0](1);
  const T = frame(bp, 24, 1);
  for (let i = 0; i < 9; i++) {
    const o = radialPetal(T, { angle: -60 + i * 15, length: 22, width: 3.2, profile: profiles.ray, inner: 6 });
    S.under(o.outline, '#fdfbf5');
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, '#f0ece0', 0.3], [1, '#d98c9f', 0.8]] }, opacity: 0.9, filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.3, width: 0.5 });
  }
  S.wash(ellipsePoints(bp.x, bp.y + 4, 12, 9, 24, 18), { fill: '#7d9658', opacity: 0.95, filter: 'wc2' });
  S.ink(ellipsePoints(bp.x, bp.y + 4, 12, 9, 24, 18), { opacity: 0.4, width: 0.6 });

  head(S, scapes[1][0](1), scapes[1][1]);
  head(S, scapes[0][0](1), scapes[0][1]);
  return S.toSVG();
}
