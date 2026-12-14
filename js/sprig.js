/**
 * 메인 화면과 결과 분석 화면에서 쓰는 '새싹이 자라 꽃이 피는' 선 드로잉.
 * 줄기 → 잎 → 꽃봉오리 → 꽃잎 순서로 그려지며, 속도는 CSS 변수 --grow 로 조절합니다.
 */
const CX = 80;
const CY = 64;

const PETAL = `M${CX} ${CY} C ${CX - 11} ${CY - 10}, ${CX - 11} ${CY - 27}, ${CX} ${CY - 33} C ${CX + 11} ${CY - 27}, ${CX + 11} ${CY - 10}, ${CX} ${CY} Z`;

export function sprigMarkup() {
  const petals = [0, 72, 144, 216, 288]
    .map((deg, i) => `<path class="sprig__petal" style="--i:${i};--r:${deg}deg" d="${PETAL}" pathLength="1"/>`)
    .join('');
  return `
<svg class="sprig" viewBox="0 0 160 220" aria-hidden="true" focusable="false">
  <path class="sprig__stem" d="M80 216 C 79 192, 74 172, 77 148 C 80 124, 86 104, 80 76" pathLength="1"/>
  <g class="sprig__leaf sprig__leaf--l">
    <path d="M77 166 C 63 164, 47 154, 39 137 C 56 137, 70 147, 77 166 Z" pathLength="1"/>
    <path class="sprig__vein" d="M77 166 C 65 157, 53 148, 41 138" pathLength="1"/>
  </g>
  <g class="sprig__leaf sprig__leaf--r">
    <path d="M81 126 C 95 122, 110 110, 116 93 C 100 95, 88 107, 81 126 Z" pathLength="1"/>
    <path class="sprig__vein" d="M81 126 C 91 117, 102 106, 114 94" pathLength="1"/>
  </g>
  <path class="sprig__bud" d="M80 77 C 72 69, 73 54, 80 47 C 87 54, 88 69, 80 77 Z"/>
  <g class="sprig__flower">${petals}<circle class="sprig__heart" cx="${CX}" cy="${CY}" r="4.2"/></g>
</svg>`;
}

/** 애니메이션을 처음부터 다시 재생합니다. */
export function replaySprig(host) {
  const svg = host.querySelector('.sprig');
  if (!svg) return;
  svg.classList.remove('is-growing');
  // 리플로우를 강제해 같은 클래스를 다시 붙여도 애니메이션이 재시작되게 합니다.
  void svg.getBoundingClientRect();
  svg.classList.add('is-growing');
}
