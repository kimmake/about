import { Sheet, organ, arc, bez, pt, profiles, frame, radialPetal, polar, smooth, sample, ellipsePoints, hairs, backdrop } from './lib.mjs';

const GREEN = { dark: '#4c6b33', mid: '#6d8c45', light: '#9db174' };
const Y = { deep: '#d18a17', mid: '#e7ab25', light: '#f3cd4c' };

function bigLeaf(S, origin, angle, len, w, bend, petiole = 50) {
  const pet = arc(origin, angle, petiole, bend * 0.6);
  S.brush(sample(pet, 12), { color: GREEN.mid, width: 4 });
  const o = organ({ curve: arc(pet(1), angle + bend * 40, len, bend, bend * 1.5), width: w,
    widthFn: (t) => w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.55)), 0.75) * (t < 0.08 ? 0.6 + t * 5 : 1),
    serr: { n: 14, depth: 0.05, from: 0.1, to: 0.94 }, steps: 120 });
  S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, GREEN.dark], [1, GREEN.mid]] }, opacity: 0.86 });
  S.wash(sample((t) => o.P(0.1 + t * 0.8, 0.1), 16).concat(sample((t) => o.P(0.9 - t * 0.8, 0.9), 16)), { fill: GREEN.light, opacity: 0.3, blend: 'normal', filter: 'wc3' });
  S.ink(o.outline, { opacity: 0.5, width: 0.9 });
  S.veins(o, { pairs: 6, from: 0.06, to: 0.78, reach: 0.78, opacity: 0.26, width: 0.65, midOpacity: 0.45 });
}

export default function sunflower() {
  const S = new Sheet({ seed: 303 });
  backdrop(S, 300, 250, 200, 170, '#e8c26a', 0.12, 10);

  // 굵은 줄기 (잔털)
  const stem = bez(pt(318, 800), pt(296, 640), pt(318, 460), pt(304, 330));
  const so = organ({ curve: stem, width: 8.5, profile: (t) => 1 - 0.25 * t, steps: 60 });
  S.wash(so.outline, { fill: GREEN.mid, opacity: 0.9, filter: 'wc2' });
  S.ink(so.outline, { opacity: 0.45, width: 0.8 });
  hairs(S, sample((t) => so.P(t, 1), 60), { every: 2, len: 4, opacity: 0.3 });
  hairs(S, sample((t) => so.P(t, -1), 60), { every: 2, len: 4, opacity: 0.3, outward: -1 });

  // 심장형 큰 잎
  bigLeaf(S, stem(0.18), -62, 170, 66, -0.06, 56);
  bigLeaf(S, stem(0.4), 58, 160, 62, 0.08, 52);
  bigLeaf(S, stem(0.64), -48, 128, 50, -0.08, 40);

  // 곁에 달린 봉오리
  const side = bez(stem(0.55), pt(250, 520), pt(196, 470), pt(170, 430));
  S.brush(sample(side, 18), { color: GREEN.mid, width: 4.2 });
  const sb = frame(pt(168, 422), -30, 0.8);
  for (let i = 0; i < 14; i++) {
    const o = radialPetal(sb, { angle: i * 26, length: 30 + (i % 2) * 6, width: 7, profile: profiles.lance, inner: 4, bend: 0.06 });
    S.wash(o.outline, { fill: GREEN.mid, opacity: 1, blend: 'normal', filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.45, width: 0.7 });
  }
  S.wash(ellipsePoints(168, 422, 15, 12, -30, 20), { fill: GREEN.dark, opacity: 0.9, filter: 'wc2' });

  // 꽃 머리 (비스듬히)
  const C = pt(300, 250);
  const T = frame(C, -14, 0.8);
  // 총포(초록 꽃받침 조각)
  for (let i = 0; i < 26; i++) {
    const o = radialPetal(T, { angle: i * (360 / 26) + 5, length: 36, width: 9, profile: profiles.lance, inner: 58, bend: 0.1 });
    S.wash(o.outline, { fill: GREEN.mid, opacity: 1, blend: 'normal', filter: 'wc2' });
    S.ink(o.outline, { opacity: 0.4, width: 0.7 });
  }
  // 혀꽃 두 겹
  const ray = (angle, len, w, light) => {
    const o = radialPetal(T, { angle, length: len, width: w, profile: profiles.ray, inner: 56, bend: S.r(-0.08, 0.08), steps: 36 });
    S.wash(o.outline, { fill: light ? Y.light : Y.mid, opacity: 1, blend: 'normal', filter: 'wc2' });
    S.wash(o.outline, { grad: { from: o.base, to: o.tip, stops: [[0, Y.deep, 0.9], [0.6, Y.mid, 0.2], [1, Y.light, 0]] }, opacity: 0.85 });
    S.ink(o.outline, { opacity: 0.45, width: 0.8, color: '#6a4a12' });
    S.petalLines(o, { count: 3, spread: 0.45, to: 0.85, opacity: 0.22, width: 0.6, color: '#8a5a10' });
  };
  for (let i = 0; i < 21; i++) ray(i * (360 / 21) + 8, S.r(88, 100), 16, false);
  for (let i = 0; i < 21; i++) ray(i * (360 / 21) + 17, S.r(78, 92), 15, true);
  // 대롱꽃 원반: 나선 배열(황금각)
  const disc = [];
  for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; disc.push(T(pt(Math.cos(a) * 62, Math.sin(a) * 62))); }
  S.wash(disc, { fill: '#5a3a1e', opacity: 1, blend: 'normal', filter: 'wc2' });
  S.radialWash(disc, { center: T(pt(-8, -10)), r: 70, stops: [[0, '#3a2414'], [0.7, '#5c3d1f', 0.7], [1, '#7a5a26', 0.6]], opacity: 0.9, filter: 'wc3' });
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 1; i < 520; i++) {
    const r = 2.65 * Math.sqrt(i);
    if (r > 60) break;
    const a = i * golden;
    const p = T(pt(Math.cos(a) * r, Math.sin(a) * r));
    const edge = r > 48;
    S.dot(p.x, p.y, edge ? 2.1 : 1.6, { fill: edge ? (i % 2 ? '#a7822e' : '#c99a2e') : (i % 3 ? '#2e1c10' : '#6b4a24'), opacity: edge ? 0.9 : 0.85 });
  }
  S.ink(disc, { opacity: 0.4, width: 0.8 });
  return S.toSVG();
}
