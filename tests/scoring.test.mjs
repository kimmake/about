import test from 'node:test';
import assert from 'node:assert/strict';

import { QUESTIONS } from '../js/data/questions.js';
import { KEYWORDS } from '../js/data/keywords.js';
import { RESULTS, resultTitle } from '../js/data/results.js';
import { CORE_MOTIVES } from '../js/data/tiebreak.js';
import { KEYWORD_WEIGHT, KEYWORD_PICK_COUNT, ANSWER_OPTIONS } from '../js/config.js';
import { scoreTypes, resolveResult, applyTiebreak, buildQuestionOrder, TYPE_IDS } from '../js/scoring.js';

const data = { questions: QUESTIONS, keywords: KEYWORDS };
const zeros = () => Object.fromEntries(QUESTIONS.map((q) => [q.id, 0]));
const kw = (type, n) => KEYWORDS.filter((k) => k.type === type).slice(0, n).map((k) => k.id);

test('18 questions, 2 per type (1 behavior + 1 motive)', () => {
  assert.equal(QUESTIONS.length, 18);
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 18);
  for (const t of TYPE_IDS) {
    const qs = QUESTIONS.filter((q) => q.type === t);
    assert.equal(qs.length, 2, `type ${t}`);
    assert.deepEqual(qs.map((q) => q.kind).sort(), ['behavior', 'motive']);
  }
});

test('27 keywords, 3 per type, unique words', () => {
  assert.equal(KEYWORDS.length, 27);
  assert.equal(new Set(KEYWORDS.map((k) => k.word)).size, 27);
  for (const t of TYPE_IDS) assert.equal(KEYWORDS.filter((k) => k.type === t).length, 3);
});

test('config: weights and scale', () => {
  assert.equal(KEYWORD_WEIGHT, 5);
  assert.equal(KEYWORD_PICK_COUNT, 3);
  assert.deepEqual(ANSWER_OPTIONS.map((o) => o.score), [0, 1, 2, 3, 4]);
});

test('results: 9 entries with numbered titles and all sections', () => {
  const expected = {
    1: '1. 기준을 지키는 백합',
    2: '2. 온기를 건네는 동백',
    3: '3. 목표를 향해 자라는 해바라기',
    4: '4. 자기 색을 찾는 양귀비',
    5: '5. 깊이 탐구하는 도라지꽃',
    6: '6. 신뢰를 쌓는 물망초',
    7: '7. 가능성을 여는 개나리',
    8: '8. 당당히 피어나는 목련',
    9: '9. 평온을 가꾸는 데이지',
  };
  for (const t of TYPE_IDS) {
    assert.equal(resultTitle(t), expected[t]);
    const r = RESULTS[t];
    for (const key of ['tagline', 'personality', 'strength', 'tiring', 'care', 'message']) {
      assert.ok(Array.isArray(r[key]) && r[key].length > 0, `${t}.${key}`);
    }
    assert.ok(CORE_MOTIVES[t], `core motive ${t}`);
  }
});

test('spec example: type 2 (3+3+10=16) beats type 1 (4+3+5=12)', () => {
  const answers = zeros();
  answers.q1a = 4; answers.q1b = 3;
  answers.q2a = 3; answers.q2b = 3;
  const scores = scoreTypes(answers, ['k1b', 'k2a', 'k2b'], data);
  assert.equal(scores.find((s) => s.type === 1).total, 12);
  assert.equal(scores.find((s) => s.type === 2).total, 16);
  const r = resolveResult(scores);
  assert.equal(r.status, 'resolved');
  assert.equal(r.type, 2);
});

test('keyword weight constant is applied (override)', () => {
  const scores = scoreTypes(zeros(), ['k5a', 'k5b'], { ...data, keywordWeight: 7 });
  assert.equal(scores.find((s) => s.type === 5).total, 14);
});

test('every type can be the result', () => {
  for (const t of TYPE_IDS) {
    const answers = zeros();
    for (const q of QUESTIONS.filter((q) => q.type === t)) answers[q.id] = 4;
    const r = resolveResult(scoreTypes(answers, kw(t, 3), data));
    assert.deepEqual([r.status, r.type], ['resolved', t]);
  }
});

test('re-answering a question overwrites instead of adding', () => {
  const answers = zeros();
  answers.q3a = 4;
  answers.q3a = 1; // 이전 문항으로 돌아가 수정
  const s = scoreTypes(answers, [], data).find((x) => x.type === 3);
  assert.equal(s.general, 1);
});

test('tie rule 1: higher general score wins', () => {
  const answers = zeros();
  answers.q4a = 4; answers.q4b = 4;           // 4번: 8 + 0
  answers.q7a = 2; answers.q7b = 1;           // 7번: 3 + 5 = 8
  const r = resolveResult(scoreTypes(answers, ['k7a'], data));
  assert.deepEqual([r.status, r.type, r.rule], ['resolved', 4, 'general']);
});

test('tie rule 2: higher motive score wins', () => {
  const answers = zeros();
  answers.q6a = 4; answers.q6b = 2;           // 6번: 6 (동기 2)
  answers.q8a = 2; answers.q8b = 4;           // 8번: 6 (동기 4)
  const r = resolveResult(scoreTypes(answers, [], data));
  assert.deepEqual([r.status, r.type, r.rule], ['resolved', 8, 'motive']);
});

test('tie rule 3: unresolved tie asks the extra question with only tied types', () => {
  const answers = zeros();
  answers.q2a = 3; answers.q2b = 3;
  answers.q9a = 3; answers.q9b = 3;
  const r = resolveResult(scoreTypes(answers, ['k2a', 'k9a'], data));
  assert.equal(r.status, 'tiebreak');
  assert.deepEqual(r.candidates, [2, 9]);
  assert.equal(applyTiebreak(r.candidates, 9), 9);
  assert.throws(() => applyTiebreak(r.candidates, 1));
});

test('all-equal answers lead to the extra question, never to type number order', () => {
  const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, 2]));
  const r = resolveResult(scoreTypes(answers, [], data));
  assert.equal(r.status, 'tiebreak');
  assert.equal(r.candidates.length, 9);
});

test('question order: behavior first, no same type adjacent, all 18 present', () => {
  for (let i = 0; i < 300; i++) {
    const order = buildQuestionOrder(QUESTIONS);
    assert.equal(order.length, 18);
    assert.equal(new Set(order.map((q) => q.id)).size, 18);
    assert.ok(order.slice(0, 9).every((q) => q.kind === 'behavior'));
    for (let j = 1; j < order.length; j++) assert.notEqual(order[j].type, order[j - 1].type);
  }
});
