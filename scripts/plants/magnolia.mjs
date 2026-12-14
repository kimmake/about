import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, hairs, backdrop } from './lib.mjs';

const BRANCH = { dark: '#5a5048', mid: '#7a6e62' };
const W = { paper: '#fcfaf5', blush: '#d8aeb6', shade: '#cfc8cc', green: '#c6c9a2' };

function tepal(S, o, shade = 1, blush = 0.5) {
  S.under(o.outline, W.paper);
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, W.blush, blush], [0.4, '#efe3e2', 0.25], [1, W.paper, 0]] }, opacity: 0.95 });
  S.wash(sample((t) => o.P(0.06 + t * 0.88, 0.2 * shade), 14).concat(sample((t) => o.P(0.94 - t * 0.88, shade), 14)), { fill: W.shade, opacity: 0.45, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.55, width: 1 });
  S.petalLines(o, { count: 5, spread: 0.6, to: 0.8, opacity: 0.13, width: 0.6 });
}

function branch(S, curve, w0, w1) {
  const o = organ({ curve, width: w0, widthFn: (t) => w0 + (w1 - w0) * t, steps: 60 });
  S.wash(o.outline, { fill: BRANCH.mid, opacity: 0.92, filter: 'wc2' });
  S.wash(sample((t) => o.P(t, 0.1), 20).concat(sample((t) => o.P(1 - t, -1), 20)), { fill: BRANCH.dark, opacity: 0.45, filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.5, width: 0.85 });
  return o;
}

/** 털이 보송한 겨울눈 */
function furBud(S, base, angle, len, w) {
  const o = organ({ curve: arc(base, angle, len, 0.04), width: w, profile: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.8), steps: 36 });
  S.under(o.outline, '#eeeadc');
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, '#8a8470'], [1, '#bdb89c']] }, opacity: 0.9 });
  S.wash(sample((t) => o.P(0.1 + t * 0.8, 0.3), 10).concat(sample((t) => o.P(0.9 - t * 0.8, 0.9), 10)), { fill: '#f4f1e4', opacity: 0.55, blend: 'normal', filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.4, width: 0.8 });
  hairs(S, o.outline, { every: 1, len: 3.5, opacity: 0.35, width: 0.45, color: '#6e6a58' });
  return o;
}

export default function magnolia() {
  const S = new Sheet({ seed: 808 });
  backdrop(S, 320, 290, 200, 180, '#d9b6bc', 0.12, -10);

  // 굵은 가지 (잎 없이 꽃이 먼저 핌)
  const main = bez(pt(120, 800), pt(200, 640), pt(260, 520), pt(318, 380));
  branch(S, main, 10, 5);
  const side = bez(main(0.5), pt(300, 560), pt(400, 520), pt(470, 440));
  branch(S, side, 5.5, 3);
  const small = bez(main(0.28), pt(150, 640), pt(110, 560), pt(110, 500));
  branch(S, small, 4, 2.2);

  // 겨울눈
  furBud(S, small(1), -8, 52, 13);
  furBud(S, main(0.75), -70, 30, 8);

  // 반쯤 핀 꽃 (옆 가지)
  const B2 = side(1);
  const cup2 = (a, l, w, b, sh) => tepal(S, organ({ curve: arc(B2, a, l, b, b * 1.4), width: w, profile: profiles.obovate, steps: 44 }), sh, 0.6);
  furBud(S, B2, 160, 16, 12);
  cup2(14, 92, 30, 0.04, 1);
  cup2(-12, 96, 30, -0.06, -1);
  cup2(4, 86, 32, 0.0, 1);

  // 활짝 핀 큰 꽃: 9장의 꽃잎이 술잔처럼
  const C = pt(318, 372);
  S.brush(sample(arc(C, 0, 20, 0), 6), { color: BRANCH.mid, width: 9 });
  const back = [[-34, 168, 52, -0.08], [32, 166, 52, 0.08], [-2, 176, 50, 0.0]];
  for (const [a, l, w, b] of back) tepal(S, organ({ curve: arc(pt(C.x, C.y - 16), a, l, b, b * 1.6), width: w, profile: profiles.obovate, steps: 50 }), b >= 0 ? 1 : -1, 0.55);
  // 가운데 암술군(초록빛 원뿔)과 수술
  const core = organ({ curve: arc(pt(C.x, C.y - 30), 0, 52, 0), width: 11, profile: (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 0.7), steps: 24 });
  S.under(core.outline, '#eceed4');
  S.wash(core.outline, { fill: '#b9bf86', opacity: 0.85, filter: 'wc2' });
  S.ink(core.outline, { opacity: 0.4, width: 0.7 });
  for (let i = 0; i < 12; i++) S.dot(C.x + S.r(-14, 14), C.y - 34 + S.r(-4, 6), 2.2, { fill: '#c98f8f', opacity: 0.8 });
  const mid = [[-64, 150, 50, -0.16], [62, 148, 50, 0.16]];
  for (const [a, l, w, b] of mid) tepal(S, organ({ curve: arc(pt(C.x, C.y - 12), a, l, b, b * 1.8), width: w, profile: profiles.obovate, steps: 50 }), b >= 0 ? 1 : -1, 0.6);
  const front = [[-22, 140, 54, -0.1], [24, 138, 54, 0.1], [-88, 112, 44, -0.18], [86, 110, 44, 0.2]];
  for (const [a, l, w, b] of front) tepal(S, organ({ curve: arc(pt(C.x, C.y - 6), a, l, b, b * 1.8), width: w, profile: profiles.obovate, steps: 50 }), b >= 0 ? -1 : 1, 0.75);
  return S.toSVG();
}
