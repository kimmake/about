/**
 * 마지막 단계 키워드 27개 (유형당 3개)
 *
 * - word: 화면에 표시되는 키워드
 * - type: 연결된 에니어그램 유형 번호
 *
 * 화면에서는 9개씩 3번에 나눠 보여줍니다. 한 번에 유형마다 1개씩 들어가고
 * 순서는 매번 섞입니다. (js/scoring.js 의 buildKeywordRounds)
 * 긍정적인 표현의 정도가 유형마다 비슷하도록 다음 두 단어를 다듬었습니다.
 *   3번 '성취욕이 강한' → '성취감을 즐기는'
 *   6번 '대비하는'      → '준비성 있는'
 */
export const KEYWORDS = [
  { id: 'k1a', type: 1, word: '원칙적인' },
  { id: 'k1b', type: 1, word: '꼼꼼한' },
  { id: 'k1c', type: 1, word: '책임감 있는' },

  { id: 'k2a', type: 2, word: '다정한' },
  { id: 'k2b', type: 2, word: '배려하는' },
  { id: 'k2c', type: 2, word: '정이 많은' },

  { id: 'k3a', type: 3, word: '목표지향적인' },
  { id: 'k3b', type: 3, word: '효율적인' },
  { id: 'k3c', type: 3, word: '성취감을 즐기는' },

  { id: 'k4a', type: 4, word: '감성적인' },
  { id: 'k4b', type: 4, word: '개성 있는' },
  { id: 'k4c', type: 4, word: '자기표현이 풍부한' },

  { id: 'k5a', type: 5, word: '분석적인' },
  { id: 'k5b', type: 5, word: '탐구하는' },
  { id: 'k5c', type: 5, word: '관찰력이 좋은' },

  { id: 'k6a', type: 6, word: '신중한' },
  { id: 'k6b', type: 6, word: '준비성 있는' },
  { id: 'k6c', type: 6, word: '신뢰를 중시하는' },

  { id: 'k7a', type: 7, word: '호기심 많은' },
  { id: 'k7b', type: 7, word: '자유로운' },
  { id: 'k7c', type: 7, word: '즐거움을 찾는' },

  { id: 'k8a', type: 8, word: '주도적인' },
  { id: 'k8b', type: 8, word: '당당한' },
  { id: 'k8c', type: 8, word: '결단력 있는' },

  { id: 'k9a', type: 9, word: '평화로운' },
  { id: 'k9b', type: 9, word: '수용적인' },
  { id: 'k9c', type: 9, word: '조화를 중시하는' },
];
