import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, backdrop } from './lib.mjs';

const Y = { deep: '#d9a011', mid: '#efc02e', light: '#f7da6a' };
const BRANCH = '#85765c';

/** 네 갈래로 깊게 갈라진 꽃 */
function bloom(S, c, size, rot, squash, facing = 0) {
  const T = frame(c, rot, squash);
  const angles = facing ? [-70, -20, 25, 75].map((a) => a + facing) : [0, 90, 180, 270].map((a) => a + S.r(-12, 12));
  // 꽃받침/통
  S.dot(c.x, c.y, size * 0.18, { fill: '#8f9a45', opacity: 0.9, filter: 'wc2' });
  for (const a of angles) {
    const o = radialPetal(T, { angle: a, length: size, width: size * 0.26, profile: profiles.elliptic, bend: S.r(-0.12, 0.12), inner: size * 0.1, steps: 22 });
    S.under(o.outline);
    S.wash(o.outline, { fill: Y.mid, opacity: 0.9, filter: 'wc2' });
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, Y.deep, 0.7], [1, Y.light, 0]] }, opacity: 0.85, filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.42, width: 0.65, color: '#6a4a0a' });
    S.ink(smooth(sample((t) => o.P(0.1 + t * 0.7, 0), 6), false), { closed: false, opacity: 0.22, width: 0.5, color: '#6a4a0a' });
  }
}

function branch(S, curve, w0, w1) {
  const o = organ({ curve, width: w0, widthFn: (t) => w0 + (w1 - w0) * t, steps: 60 });
  S.wash(o.outline, { fill: BRANCH, opacity: 0.9, filter: 'wc2' });
  S.ink(o.outline, { opacity: 0.42, width: 0.75 });
  // 껍질눈
  for (let i = 0; i < 14; i++) {
    const p = o.P(S.r(0.05, 0.9), S.r(-0.4, 0.4));
    S.ink(`M${p.x.toFixed(1)},${p.y.toFixed(1)} l2.4,0.4`, { closed: false, opacity: 0.35, width: 0.6 });
  }
  return o;
}

function leafBud(S, p, angle) {
  for (const a of [angle - 18, angle + 18]) {
    const o = organ({ curve: arc(p, a, 18, 0.06), width: 4.5, profile: profiles.lance, steps: 16 });
    S.wash(o.outline, { fill: '#9db86a', opacity: 0.9, filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.35, width: 0.55 });
  }
}

export default function forsythia() {
  const S = new Sheet({ seed: 707 });
  backdrop(S, 300, 380, 230, 260, '#f0d27a', 0.14, 25);

  const branches = [
    bez(pt(140, 800), pt(170, 560), pt(320, 330), pt(520, 170)),
    bez(pt(210, 800), pt(250, 600), pt(200, 380), pt(90, 210)),
    bez(pt(260, 800), pt(330, 640), pt(450, 560), pt(560, 520)),
    bez(pt(180, 800), pt(230, 620), pt(310, 460), pt(330, 240)),
  ];
  const widths = [[6.5, 2], [5.5, 1.8], [5, 1.8], [5, 1.6]];
  branches.forEach((c, i) => branch(S, c, ...widths[i]));
  // 잔가지
  const twigs = [bez(branches[0](0.6), pt(400, 300), pt(430, 230), pt(420, 160)), bez(branches[1](0.55), pt(160, 400), pt(120, 380), pt(70, 390))];
  for (const t of twigs) branch(S, t, 2.4, 1.2);

  // 마디마다 1~3송이
  const all = [...branches, ...twigs];
  all.forEach((c, bi) => {
    const n = bi < 4 ? 9 : 4;
    for (let i = 0; i < n; i++) {
      const t = 0.3 + (i / n) * 0.68 + S.r(-0.02, 0.02);
      if (t > 0.98) continue;
      const p = c(t);
      const q = c(Math.min(1, t + 0.02));
      const dir = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + 90;
      const cnt = S.rand() < 0.5 ? 2 : 1;
      for (let k = 0; k < cnt; k++) {
        const side = k ? 1 : -1;
        const fc = polar(p, dir + side * 70 + S.r(-15, 15), S.r(10, 16));
        const front = S.rand() < 0.45;
        bloom(S, fc, S.r(20, 25), S.r(0, 90), front ? S.r(0.8, 1) : S.r(0.5, 0.7), front ? 0 : dir + side * 80);
      }
    }
    leafBud(S, c(1), (() => { const a = c(0.98), b = c(1); return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90; })());
  });
  return S.toSVG();
}
