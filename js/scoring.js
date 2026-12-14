/**
 * 점수 계산과 결과 판정 (화면과 분리된 순수 함수)
 *
 * 유형별 최종 점수 = 해당 유형 일반 문항 2개의 점수 합
 *                  + 해당 유형의 선택된 키워드 개수 × KEYWORD_WEIGHT
 *
 * 동점 처리 순서
 *   1. 일반 문항 점수가 더 높은 유형
 *   2. 내면의 동기를 묻는 두 번째 문항(motive) 점수가 더 높은 유형
 *   3. 그래도 동점이면 → 동점 유형들의 핵심 동기를 묻는 추가 질문 (사용자 선택)
 * 유형 번호순이나 무작위로 결과를 정하지 않습니다.
 */
import { KEYWORD_WEIGHT as DEFAULT_KEYWORD_WEIGHT } from './config.js';

export const TYPE_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * @param {Record<string, number>} answers  questionId → 0~4
 * @param {string[]} selectedKeywordIds
 * @param {{questions: Array, keywords: Array, keywordWeight?: number}} data
 */
export function scoreTypes(answers, selectedKeywordIds, { questions, keywords, keywordWeight = DEFAULT_KEYWORD_WEIGHT }) {
  const selected = new Set(selectedKeywordIds);
  return TYPE_IDS.map((type) => {
    let general = 0;
    let motive = 0;
    let behavior = 0;
    for (const q of questions) {
      if (q.type !== type) continue;
      const value = Number.isInteger(answers[q.id]) ? answers[q.id] : 0;
      general += value;
      if (q.kind === 'motive') motive += value;
      else behavior += value;
    }
    const keywordCount = keywords.filter((k) => k.type === type && selected.has(k.id)).length;
    const keywordScore = keywordCount * keywordWeight;
    return { type, general, behavior, motive, keywordCount, keywordScore, total: general + keywordScore };
  });
}

function topBy(list, key) {
  const max = Math.max(...list.map((s) => s[key]));
  return list.filter((s) => s[key] === max);
}

/**
 * @returns {{status: 'resolved', type: number, rule: string, scores: Array}
 *         | {status: 'tiebreak', candidates: number[], scores: Array}}
 */
export function resolveResult(scores) {
  let pool = topBy(scores, 'total');
  if (pool.length === 1) return { status: 'resolved', type: pool[0].type, rule: 'total', scores };

  pool = topBy(pool, 'general');
  if (pool.length === 1) return { status: 'resolved', type: pool[0].type, rule: 'general', scores };

  pool = topBy(pool, 'motive');
  if (pool.length === 1) return { status: 'resolved', type: pool[0].type, rule: 'motive', scores };

  return { status: 'tiebreak', candidates: pool.map((s) => s.type), scores };
}

/** 추가 질문에서 고른 유형이 동점 후보인지 확인하고 결과로 확정합니다. */
export function applyTiebreak(candidates, chosenType) {
  if (!candidates.includes(chosenType)) {
    throw new Error(`tiebreak choice ${chosenType} is not one of ${candidates.join(',')}`);
  }
  return chosenType;
}

/* ---------------- 출제 순서 ---------------- */

export function shuffle(list, random = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function hasAdjacentSameType(list) {
  for (let i = 1; i < list.length; i++) {
    if (list[i].type === list[i - 1].type) return true;
  }
  return false;
}

/**
 * 일상 행동 문항 9개를 먼저, 내면 동기 문항 9개를 뒤에 섞어 배치합니다.
 * 같은 유형의 문항이 연달아 나오지 않도록 합니다.
 */
export function buildQuestionOrder(questions, random = Math.random) {
  const behavior = questions.filter((q) => q.kind === 'behavior');
  const motive = questions.filter((q) => q.kind === 'motive');
  for (let attempt = 0; attempt < 200; attempt++) {
    const order = [...shuffle(behavior, random), ...shuffle(motive, random)];
    if (!hasAdjacentSameType(order)) return order;
  }
  // 이론상 도달하지 않지만, 안전하게 섞기만 한 순서를 반환
  return [...shuffle(behavior, random), ...shuffle(motive, random)];
}
