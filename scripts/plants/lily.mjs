import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, dirOf } from './lib.mjs';

const LEAF = ['#86a06a', '#5d7b4a'];
const W = { paper: '#fcfaf3', base: '#bfcB8e', mid: '#e3e6c9', shade: '#c4cab0' };

function leaf(S, origin, angle, len, w, bend, bend2) {
  const o = organ({ curve: arc(origin, angle, len, bend, bend2), width: w, profile: profiles.linear, steps: 40 });
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, LEAF[1]], [1, LEAF[0]]] }, opacity: 0.8 });
  S.wash(sample((t) => o.P(t, 0.2), 20).concat(sample((t) => o.P(1 - t, -1), 20)), { fill: LEAF[1], opacity: 0.28, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.5, width: 0.9 });
  S.ink(smooth(sample((t) => o.P(t * 0.9, 0), 16), false), { closed: false, opacity: 0.32, width: 0.7 });
}

/** 흰 꽃잎: 종이색으로 덮고(가림) 그 위에 그늘을 얹는다 */
function whitePetal(S, o, { shadeSide = 1, lines = 4, groove = true } = {}) {
  S.under(o.outline, W.paper);
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, W.base, 0.95], [0.35, W.mid, 0.55], [1, W.mid, 0]] }, opacity: 0.9 });
  S.wash(sample((t) => o.P(0.05 + t * 0.9, 0.15), 16).concat(sample((t) => o.P(0.95 - t * 0.9, shadeSide), 16)), { fill: W.shade, opacity: 0.4, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.58, width: 1 });
  if (groove) S.ink(smooth(sample((t) => o.P(0.04 + t * 0.82, 0), 14), false), { closed: false, opacity: 0.3, width: 0.8 });
  if (lines) S.petalLines(o, { count: lines, spread: 0.55, to: 0.72, opacity: 0.15, width: 0.6 });
}

function stamen(S, from, angle, len, bend) {
  const c = arc(from, angle, len, bend, bend * 1.4);
  S.brush(sample(c, 16), { color: '#b9bf8a', width: 1.9, opacity: 0.85 });
  const tip = c(1);
  S.wash(ellipsePoints(tip.x, tip.y, 7.5, 3, angle + 90, 20), { fill: '#8a4521', opacity: 0.92, filter: 'wc2' });
}

export default function lily() {
  const S = new Sheet({ seed: 101 });
  const green = '#6c8a52';

  // 줄기
  const stem = bez(pt(322, 800), pt(304, 650), pt(298, 450), pt(292, 300));
  const stemO = organ({ curve: stem, width: 4.6, profile: profiles.stem, steps: 50 });
  S.wash(stemO.outline, { fill: green, opacity: 0.85, filter: 'wc2' });
  S.ink(stemO.outline, { opacity: 0.42, width: 0.8 });

  // 꽃자루
  const ped1 = bez(pt(298, 452), pt(262, 430), pt(222, 420), pt(196, 392));
  S.brush(sample(ped1, 20), { color: green, width: 4.2 });
  const ped2 = bez(pt(296, 400), pt(330, 380), pt(372, 372), pt(402, 342));
  S.brush(sample(ped2, 20), { color: green, width: 3.8 });

  // 잎 — 줄기를 따라 흩어져 나는 좁은 피침형 잎
  const leaves = [
    [0.05, -64, 156, 13, -0.06, -0.16], [0.1, 50, 148, 12.5, 0.04, 0.16], [0.18, -36, 140, 12, -0.1, -0.22],
    [0.25, 68, 132, 12, 0.12, 0.22], [0.31, -58, 128, 11, -0.04, -0.12], [0.38, 30, 120, 11, 0.06, 0.18],
    [0.45, -30, 110, 10, -0.1, -0.2], [0.52, 56, 104, 9.5, 0.1, 0.2], [0.6, -46, 88, 8.5, -0.06, -0.14],
    [0.66, 28, 80, 8, 0.08, 0.16], [0.72, -24, 64, 7, -0.06, -0.12],
  ];
  for (const [t, a, l, w, b, b2] of leaves) leaf(S, stem(t), a, l, w, b, b2);

  // 봉오리 — 길쭉한 곤봉 모양
  const bud = organ({ curve: arc(pt(402, 342), 24, 138, -0.05, -0.02), width: 20, widthFn: (t) => 21 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.4)), 0.62) * (0.32 + 0.68 * t), steps: 44 });
  S.under(bud.outline, W.paper);
  S.wash(bud.outline, { grad: { from: bud.base, to: bud.tip, stops: [[0, '#8ea36a', 1], [0.45, '#cfd5a8', 0.8], [1, '#eeeedb', 0.3]] }, opacity: 0.9 });
  S.wash(sample((t) => bud.P(0.1 + t * 0.85, 0.1), 14).concat(sample((t) => bud.P(0.95 - t * 0.85, 1), 14)), { fill: W.shade, opacity: 0.45, filter: 'wc3' });
  S.ink(bud.outline, { opacity: 0.58 });
  for (const s of [-0.4, 0.35]) S.ink(smooth(sample((t) => bud.P(0.12 + t * 0.84, s), 12), false), { closed: false, opacity: 0.3, width: 0.7 });

  // 옆을 향한 트럼펫 꽃
  const axis = -58;
  const tube = organ({ curve: arc(pt(196, 392), axis, 138, 0.04, -0.03), width: 30, widthFn: (t) => 5 + 31 * Math.pow(t, 2.6), steps: 44 });
  whitePetal(S, tube, { shadeSide: 1, lines: 0, groove: false });
  for (const s of [-0.55, 0, 0.5]) S.ink(smooth(sample((t) => tube.P(0.1 + t * 0.88, s), 14), false), { closed: false, opacity: 0.3, width: 0.75 });
  const M = tube.tip;
  const d = dirOf(axis);
  const n = { x: -d.y, y: d.x };
  // 꽃잎 끝: 입구에서 바깥으로 퍼졌다가 뒤로 젖혀짐
  const flares = [[-1, axis - 92, 62, -0.32], [-0.35, axis - 34, 54, -0.2], [0.45, axis + 30, 54, 0.22], [1, axis + 88, 60, 0.34]];
  // 뒤쪽 꽃잎 먼저
  for (const [k, a, l, b] of [flares[1], flares[2]]) {
    const start = pt(M.x + n.x * 34 * k, M.y + n.y * 34 * k);
    whitePetal(S, organ({ curve: arc(start, a, l, b, b * 2.4), width: 15, profile: profiles.lance, steps: 32 }), { lines: 2, shadeSide: -1 });
  }
  // 목 안쪽 그늘
  S.wash(ellipsePoints(M.x, M.y, 34, 12, axis + 90, 28), { fill: '#c7ce9a', opacity: 0.75, filter: 'wc3' });
  for (const a of [axis - 14, axis, axis + 12]) stamen(S, polar(M, axis, -10), a, 50, 0.04);
  for (const [k, a, l, b] of [flares[0], flares[3]]) {
    const start = pt(M.x + n.x * 34 * k, M.y + n.y * 34 * k);
    whitePetal(S, organ({ curve: arc(start, a, l, b, b * 2.4), width: 16, profile: profiles.lance, steps: 32 }), { lines: 2, shadeSide: k });
  }

  // 정면을 향한 큰 꽃
  const C = pt(292, 250);
  const T = frame(C, -6, 0.86);
  const outer = [[-150, 128, 30, -0.04], [-30, 134, 30, 0.05], [90, 120, 29, 0.03]];
  const inner = [[-90, 140, 36, 0.02], [30, 130, 35, 0.04], [150, 128, 35, -0.04]];
  for (const [a, l, w, b] of outer) {
    whitePetal(S, radialPetal(T, { angle: a, length: l, width: w, profile: profiles.lance, bend: b, bend2: b * 2.5, inner: 8 }), { shadeSide: b > 0 ? 1 : -1 });
  }
  for (const [a, l, w, b] of inner) {
    whitePetal(S, radialPetal(T, { angle: a, length: l, width: w, profile: profiles.ovate, bend: b, bend2: b * 2.5, inner: 6 }), { shadeSide: b > 0 ? -1 : 1 });
  }
  // 목(안쪽)
  S.radialWash(ellipsePoints(C.x, C.y + 2, 30, 26, 0, 30), { center: C, r: 32, stops: [[0, '#a9b866'], [0.65, '#d5dba8', 0.7], [1, '#eef0dc', 0]], opacity: 0.9, filter: 'wc3' });
  // 수술 6개 + 암술
  for (const [a, l, b] of [[-128, 94, -0.08], [-84, 104, 0.02], [-44, 98, 0.08], [-4, 90, 0.1], [-168, 84, -0.12], [36, 82, 0.12]]) stamen(S, C, a, l, b);
  const pistil = arc(C, -64, 116, 0.05);
  S.brush(sample(pistil, 16), { color: '#a2b072', width: 2.6 });
  const st = pistil(1);
  S.wash(ellipsePoints(st.x, st.y, 6.5, 5.5, 0, 18), { fill: '#86994f', opacity: 0.92, filter: 'wc2' });

  return S.toSVG();
}
