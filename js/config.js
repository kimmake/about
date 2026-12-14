/**
 * 테스트 설정값
 * 배점과 진행 방식을 바꿀 때는 이 파일만 수정하면 됩니다.
 */

/** 리커트 응답 선택지 (점수 0~4) */
export const ANSWER_OPTIONS = [
  { score: 0, label: '전혀 그렇지 않다' },
  { score: 1, label: '그렇지 않은 편이다' },
  { score: 2, label: '보통이다' },
  { score: 3, label: '그런 편이다' },
  { score: 4, label: '매우 그렇다' },
];

/** 키워드 1개당 가산점 (일반 문항은 문항당 최대 4점) */
export const KEYWORD_WEIGHT = 5;

/** 선택해야 하는 키워드 개수 = 키워드 화면 수 (9개 중 1개씩 고름) */
export const KEYWORD_PICK_COUNT = 3;

/** 결과 확인 전 로딩 시간 (ms) */
export const LOADING_DURATION_MS = 1500;

/** 답변 선택 후 다음 문항으로 넘어가기 전 대기 시간 (ms) */
export const ANSWER_ADVANCE_DELAY_MS = 320;
