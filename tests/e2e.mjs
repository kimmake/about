/**
 * 브라우저 E2E 검증 (Playwright + Chromium)
 *
 * 사용법: npm run test:e2e            (로컬 서버를 띄워 검사)
 *        BASE_URL=https://... npm run test:e2e   (배포된 주소를 검사)
 *        E2E_ONLY=동점 npm run test:e2e          (이름으로 일부만 실행)
 *
 * 검사 항목
 * - 18문항(유형별 2개) 1회씩 출제, 같은 유형 연속 출제 없음, 진행 중 유형 번호 미노출
 * - 키워드: 9개씩 3번(유형마다 1개), 3×3 같은 크기 칸, 한 화면에 하나만 선택·다시 고르면 교체
 * - 9개 결과 모두 도달 가능 + 결과 제목에 번호 표시
 * - 동점 규칙: 일반 문항 점수 우선, 추가 질문 화면 동작
 * - 이전 문항으로 돌아가 수정해도 점수가 중복 합산되지 않음, 브라우저 뒤로 가기
 * - 결과 이미지 PNG 1080×1920 저장, 링크 공유(복사)
 * - 320~430px 화면에서 가로 넘침·글자 잘림 없음, 문항·키워드 화면은 스크롤 없이 한 화면
 * - 사업·행사 관련 문구, 빼기로 한 문구 미노출 / 첫 화면 제목 '나는 어떤 꽃일까요?'
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { startServer } from '../scripts/serve.mjs';
import { QUESTIONS } from '../js/data/questions.js';
import { KEYWORDS } from '../js/data/keywords.js';
import { RESULTS } from '../js/data/results.js';
import { CORE_MOTIVES } from '../js/data/tiebreak.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FORBIDDEN = ['체험권', '머랭', '지원금', '보조금', '리뷰', '후기', '신청', '마음 식물도감', '검증', '이벤트', '증정', '무료', '상담 예약', '회원가입', '전화번호', '18개의 질문', '식물'];
const INTRO_TITLE = '나는 어떤 꽃일까요?';
const ROUNDS = 3;
const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 375, height: 548 }, // iPhone SE 사파리(주소창·툴바 포함)
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

const questionByText = new Map(QUESTIONS.map((q) => [q.text, q]));
const keywordByWord = new Map(KEYWORDS.map((k) => [k.word, k]));
const keywordById = new Map(KEYWORDS.map((k) => [k.id, k]));

let server;
let base = process.env.BASE_URL?.replace(/\/$/, '');
if (!base) {
  server = await startServer(0);
  base = `http://127.0.0.1:${server.address().port}`;
}

const browser = await chromium.launch();
const results = [];

const ONLY = process.env.E2E_ONLY; // 이름에 이 문자열이 들어간 검사만 실행

async function check(name, fn) {
  if (ONLY && !name.includes(ONLY)) return;
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name} (${((Date.now() - started) / 1000).toFixed(1)}s)`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`  ✗ ${name}\n    ${error.stack?.split('\n').slice(0, 4).join('\n    ')}`);
  }
}

async function newPage(viewport = { width: 390, height: 844 }, options = {}) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    acceptDownloads: true,
    ...options,
  });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(`${base}/`);
  await page.waitForSelector('[data-screen="intro"]:not([hidden])');
  return page;
}

const visibleScreen = (page) => page.evaluate(() => document.querySelector('.screen:not([hidden])')?.dataset.screen);

async function waitScreen(page, name) {
  await page.waitForSelector(`[data-screen="${name}"]:not([hidden])`, { timeout: 8000 });
}

async function currentQuestion(page) {
  const text = await page.textContent('[data-ref="questionText"]');
  const no = await page.textContent('[data-ref="qCurrent"]');
  const q = questionByText.get(text.trim());
  assert.ok(q, `알 수 없는 문항: ${text}`);
  return { q, no: Number(no) };
}

/** 현재 문항에 답하고 다음 화면으로 넘어갈 때까지 기다립니다. */
async function answer(page, score) {
  const { no } = await currentQuestion(page);
  await page.click(`[data-ref="answers"] .option[data-score="${score}"]`);
  if (no === 18) {
    await waitRound(page, 0);
  } else {
    await page.waitForFunction((n) => {
      const body = document.querySelector('[data-ref="questionBody"]');
      return Number(document.querySelector('[data-ref="qCurrent"]').textContent) === n + 1 && !body.classList.contains('is-leaving');
    }, no);
  }
}

/** scoreOf(question) 로 18문항에 답하고 등장한 문항 목록을 돌려줍니다. */
async function answerAll(page, scoreOf) {
  const seen = [];
  for (let i = 0; i < 18; i++) {
    const { q, no } = await currentQuestion(page);
    assert.equal(no, i + 1, '진행 번호');
    seen.push(q);
    await answer(page, scoreOf(q));
  }
  return seen;
}

async function start(page) {
  await page.click('[data-action="start"]');
  await waitScreen(page, 'question');
}

/** 키워드 화면의 r번째(0부터) 묶음이 완전히 표시될 때까지 기다립니다. */
async function waitRound(page, r) {
  await waitScreen(page, 'keywords');
  await page.waitForFunction((n) => {
    const body = document.querySelector('[data-ref="keywordBody"]');
    return Number(document.querySelector('[data-ref="roundCurrent"]').textContent) === n + 1
      && !body.classList.contains('is-leaving') && document.querySelectorAll('[data-ref="tiles"] .tile').length === 9;
  }, r);
}

/** 현재 묶음의 칸 정보 */
async function roundTiles(page) {
  return page.$$eval('[data-ref="tiles"] .tile', (els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { id: e.dataset.id, word: e.textContent.trim(), checked: e.getAttribute('aria-checked') === 'true', rect: [r.left, r.top, r.width, r.height] };
  }));
}

const tileOfType = (type) => `[data-ref="tiles"] .tile[data-id^="k${type}"]`;

/** 묶음마다 types[r] 유형의 키워드를 하나씩 고릅니다. 마지막 선택 후에는 자동으로 다음 단계로 넘어갑니다. */
async function pickKeywords(page, types) {
  assert.equal(types.length, ROUNDS);
  for (let r = 0; r < ROUNDS; r++) {
    await waitRound(page, r);
    await page.click(tileOfType(types[r]));
  }
}

const filledSlots = (page) => page.$$eval('[data-ref="pickedSlots"] .slot.is-filled', (els) => els.map((e) => e.textContent.trim()));

async function submitAndGetResult(page) {
  await waitScreen(page, 'loading');
  await waitScreen(page, 'result');
  return (await page.textContent('[data-ref="resultTitle"]')).trim();
}

const same = (type) => [type, type, type];
const titleOf = (type) => `${type}. ${RESULTS[type].name}`;

async function assertNoOverflow(page, label) {
  const problems = await page.evaluate(() => {
    const out = [];
    const vw = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > vw + 1) out.push(`page scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
    const screen = document.querySelector('.screen:not([hidden])');
    for (const node of screen.querySelectorAll('h1, h2, p, li, button, .tile, .option__label, .slot, img')) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.right > vw + 1 || r.left < -1) out.push(`${node.className || node.tagName} 화면 밖 (${Math.round(r.left)}~${Math.round(r.right)})`);
      if (node.tagName !== 'IMG' && node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflow !== 'visible') {
        out.push(`${node.className || node.tagName} 글자 잘림`);
      }
      if (node.matches('.tile, .option, .btn, .slot') && node.scrollWidth > node.clientWidth + 1) out.push(`${node.textContent.trim()} 버튼 넘침`);
    }
    // 키워드 칸: 단어가 칸 안에 들어가고, 칸끼리 겹치지 않음
    const tiles = [...screen.querySelectorAll('.tile')].map((t) => [t, t.getBoundingClientRect()]);
    for (const [t, r] of tiles) {
      const w = t.querySelector('.tile__word').getBoundingClientRect();
      if (w.left < r.left - 0.5 || w.right > r.right + 0.5 || w.top < r.top - 0.5 || w.bottom > r.bottom + 0.5) out.push(`${t.textContent.trim()} 칸 밖으로 글자`);
    }
    for (let i = 0; i < tiles.length; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        const a = tiles[i][1];
        const b = tiles[j][1];
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push(`${tiles[i][0].textContent.trim()}·${tiles[j][0].textContent.trim()} 칸 겹침`);
      }
    }
    return out;
  });
  assert.deepEqual(problems, [], `${label}: ${problems.join(', ')}`);
}

async function assertNoForbiddenText(page, label) {
  const text = await page.evaluate(() => {
    const metas = [...document.querySelectorAll('meta[content]')].map((m) => m.content).join(' ');
    return `${document.title} ${metas} ${document.body.innerText}`;
  });
  for (const word of FORBIDDEN) assert.ok(!text.includes(word), `${label}: 노출 금지 문구 "${word}"`);
}

/** 문항·키워드 화면은 세로 스크롤 없이 한 화면에 들어와야 합니다. */
async function assertFitsScreen(page, label) {
  const [scrollH, innerH] = await page.evaluate(() => [document.documentElement.scrollHeight, window.innerHeight]);
  assert.ok(scrollH <= innerH + 1, `${label}: 세로 스크롤 생김 (${scrollH} > ${innerH})`);
}

function pngSize(buffer) {
  assert.equal(buffer.toString('ascii', 1, 4), 'PNG', 'PNG 파일 형식');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

console.log(`E2E: ${base}\n`);

/* ------------------------------------------------------------------ */
await check('문항 18개·유형별 2개·연속 유형 없음 + 첫 화면 문구', async () => {
  const page = await newPage();
  await assertNoForbiddenText(page, '메인');
  assert.equal((await page.textContent('#intro-title')).trim(), INTRO_TITLE);
  assert.match(await page.title(), /나는 어떤 꽃일까요\?/);
  assert.equal((await page.innerText('.intro-body__lead')).replace(/\s+/g, ' ').trim(), '당신의 마음속에는 어떤 꽃이 자라고 있을까요?');
  assert.equal(await page.locator('.window__inside img').count(), 9, '창문 속 꽃 그림자 9개');
  assert.equal(await page.locator('.window__door').count(), 2, '창문 문 두 짝');
  assert.equal((await page.textContent('.loading__text')).trim(), '당신의 마음을 닮은 꽃을찾고 있어요.');
  assert.equal((await page.textContent('.result-top__eyebrow')).trim(), '당신의 마음을 닮은 꽃은');
  assert.ok(!(await page.content()).includes('식물'), '페이지 어디에도 "식물" 없음');
  await start(page);
  const questionScreenText = await page.textContent('[data-screen="question"]');
  assert.ok(!/유형/.test(questionScreenText), '문항 화면에 유형 표기가 없어야 함');

  const seen = await answerAll(page, () => 2);
  assert.equal(new Set(seen.map((q) => q.id)).size, 18, '18문항 모두 한 번씩');
  for (let t = 1; t <= 9; t++) assert.equal(seen.filter((q) => q.type === t).length, 2, `유형 ${t} 문항 2개`);
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i].type, seen[i - 1].type, `${i}번째와 다음 문항 유형 연속`);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

await check('키워드: 9개씩 3번, 3×3 같은 크기, 하나만 선택·다시 고르면 교체', async () => {
  const page = await newPage();
  await start(page);
  await answerAll(page, () => 2);
  const allIds = [];

  // 1번째 묶음
  let tiles = await roundTiles(page);
  assert.equal(tiles.length, 9, '한 화면에 9개');
  assert.deepEqual(tiles.map((t) => keywordById.get(t.id)?.type).sort(), [1, 2, 3, 4, 5, 6, 7, 8, 9], '유형마다 1개씩');
  for (const t of tiles) assert.equal(keywordById.get(t.id).word, t.word, '단어 표시');
  const [w0, h0] = tiles[0].rect.slice(2);
  for (const t of tiles) {
    assert.ok(Math.abs(t.rect[2] - w0) < 0.6 && Math.abs(t.rect[3] - h0) < 0.6, `칸 크기가 모두 같아야 함 (${t.word})`);
  }
  assert.equal(new Set(tiles.map((t) => Math.round(t.rect[0]))).size, 3, '3열');
  assert.equal(new Set(tiles.map((t) => Math.round(t.rect[1]))).size, 3, '3행');
  assert.ok(!(await page.textContent('[data-screen="keywords"]')).match(/유형/), '유형 번호 미노출');
  assert.deepEqual(await filledSlots(page), [], '처음엔 고른 키워드 없음');
  allIds.push(...tiles.map((t) => t.id));

  // 1번째에서 하나 고르면 2번째 묶음으로
  const first = tiles.find((t) => keywordById.get(t.id).type === 4);
  await page.click(`[data-ref="tiles"] .tile[data-id="${first.id}"]`);
  await waitRound(page, 1);
  assert.deepEqual(await filledSlots(page), [first.word]);
  tiles = await roundTiles(page);
  assert.equal(tiles.filter((t) => t.checked).length, 0, '새 묶음은 선택 없음');
  allIds.push(...tiles.map((t) => t.id));

  // 화면의 이전 버튼 → 1번째 묶음, 이전 선택 유지 → 다른 단어로 바꾸면 교체(추가 아님)
  await page.click('[data-screen="keywords"] [data-action="back"]');
  await waitRound(page, 0);
  tiles = await roundTiles(page);
  assert.deepEqual(tiles.filter((t) => t.checked).map((t) => t.id), [first.id], '이전 선택 유지');
  const other = tiles.find((t) => keywordById.get(t.id).type === 7);
  await page.click(`[data-ref="tiles"] .tile[data-id="${other.id}"]`);
  await waitRound(page, 1);
  assert.deepEqual(await filledSlots(page), [other.word], '바꾼 단어 하나만 남음');

  // 2번째 묶음: 빠르게 두 번 눌러도 한 묶음만 진행
  await page.locator(tileOfType(2)).dblclick();
  await waitRound(page, 2);
  await page.waitForTimeout(500);
  assert.equal(await visibleScreen(page), 'keywords', '3번째 묶음에서 멈춤');
  assert.equal((await filledSlots(page)).length, 2);
  tiles = await roundTiles(page);
  allIds.push(...tiles.map((t) => t.id));
  assert.equal(new Set(allIds).size, 27, '세 묶음에 27개가 한 번씩');

  // 고른 칸을 누르면 그 묶음으로 이동
  await page.click('[data-ref="pickedSlots"] .slot[data-round="0"]');
  await waitRound(page, 0);
  assert.deepEqual((await roundTiles(page)).filter((t) => t.checked).map((t) => t.id), [other.id]);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

/* ------------------------------------------------------------------ */
const typeRuns = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((type) =>
  check(`결과 ${titleOf(type)} 도달 + 결과 화면 구성`, async () => {
    const page = await newPage();
    await start(page);
    await answerAll(page, (q) => (q.type === type ? 4 : 0));
    await pickKeywords(page, same(type));
    const title = await submitAndGetResult(page);
    assert.equal(title, titleOf(type));
    assert.match(title, /^\d\. /, '번호 포함 제목');
    const kw = await page.$$eval('[data-ref="resultKeywords"] li', (els) => els.map((e) => e.textContent.trim()));
    assert.deepEqual(kw, KEYWORDS.filter((k) => k.type === type).map((k) => k.word));
    const sections = await page.$$eval('.report__label, .message__label', (els) => els.map((e) => e.textContent.replace(/^\d+/, '').trim()));
    assert.deepEqual(sections, ['나의 성향', '강점', '지치기 쉬운 순간', '마음 돌봄', '당신을 위한 한마디']);
    const texts = await page.$$eval('.report__text', (els) => els.map((e) => e.textContent.trim()));
    assert.deepEqual(texts, [RESULTS[type].personality, RESULTS[type].strength, RESULTS[type].tiring, RESULTS[type].care]);

    // 점수 2위·하위: 번호·꽃·키워드만, 결과 유형은 빠짐
    const ranks = await page.$$eval('.ranks .rank', (els) => els.map((e) => ({
      place: e.querySelector('.rank__place').textContent.trim(),
      title: e.querySelector('.rank__title').textContent.trim(),
      keywords: e.querySelector('.rank__keywords').textContent.trim(),
      extra: e.querySelectorAll('p').length,
    })));
    assert.ok(ranks.length >= 3, '2위 1개 이상 + 하위 2개 이상');
    assert.match(ranks[0].place, /^(공동 )?2위$/);
    for (const r of ranks) {
      const no = Number(r.title.split('.')[0]);
      assert.notEqual(no, type, '결과 유형은 순위 목록에 없음');
      assert.equal(r.title, titleOf(no));
      assert.equal(r.keywords, KEYWORDS.filter((k) => k.type === no).map((k) => k.word).join(' · '));
      assert.equal(r.extra, 3, '순위·제목·키워드 외 설명 없음');
    }
    assert.ok(await page.isVisible('text=본 테스트는 자기 이해를 돕기 위한 간이 성향 테스트입니다.'));
    const loaded = await page.$eval('[data-ref="resultImage"]', (img) => img.decode().then(() => img.naturalWidth));
    assert.ok(loaded > 0, '일러스트 로드');
    await assertNoForbiddenText(page, `결과 ${type}`);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  }),
);
await Promise.all(typeRuns);

await check('점수 2위·하위 1·2위가 실제 점수 순서와 일치', async () => {
  const page = await newPage();
  await start(page);
  // 유형별 점수: 1=8, 2=7, 3=6, 4=5, 5=4, 6=3, 7=2, 8=1, 9=0 / 키워드는 모두 1번 유형
  await answerAll(page, (q) => {
    const total = 9 - q.type; // 8..0
    return q.kind === 'behavior' ? Math.min(4, total) : Math.max(0, total - 4);
  });
  await pickKeywords(page, same(1));
  assert.equal(await submitAndGetResult(page), titleOf(1));
  const ranks = await page.$$eval('.ranks .rank', (els) => els.map((e) => [e.querySelector('.rank__place').textContent.trim(), e.querySelector('.rank__title').textContent.trim()]));
  assert.deepEqual(ranks, [['2위', titleOf(2)], ['9위', titleOf(9)], ['8위', titleOf(8)]]);
  await page.context().close();
});

/* ------------------------------------------------------------------ */
await check('동점 → 추가 질문 화면 → 고른 문장의 유형으로 결정', async () => {
  const page = await newPage();
  await start(page);
  await answerAll(page, () => 2);
  // 유형 1·2·3 키워드를 하나씩 → 최종·일반·동기 점수 모두 동점
  await pickKeywords(page, [1, 2, 3]);
  await waitScreen(page, 'tiebreak');
  const options = await page.$$eval('[data-ref="tiebreakOptions"] .option__label', (els) => els.map((e) => e.textContent.trim()));
  assert.deepEqual([...options].sort(), [CORE_MOTIVES[1], CORE_MOTIVES[2], CORE_MOTIVES[3]].sort());
  assert.ok(!(await page.textContent('[data-screen="tiebreak"]')).match(/유형/), '유형 번호 미노출');
  await page.click(`text=${CORE_MOTIVES[2]}`);
  await waitScreen(page, 'loading');
  await waitScreen(page, 'result');
  assert.equal((await page.textContent('[data-ref="resultTitle"]')).trim(), titleOf(2));
  // 동점이던 나머지 둘은 공동 2위
  const second = await page.$$eval('.ranks__group:first-of-type .rank__title', (els) => els.map((e) => e.textContent.trim()));
  assert.deepEqual(second.sort(), [titleOf(1), titleOf(3)]);
  assert.ok(await page.isVisible('text=점수가 같은 꽃은 공동 순위로 보여 드려요.'));
  // 결과에서 뒤로 가면 키워드 화면 (추가 질문 화면은 건너뜀)
  await page.goBack();
  await waitRound(page, 2);
  assert.equal((await filledSlots(page)).length, 3, '선택 유지');
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

await check('동점 규칙 1: 최종 점수가 같으면 일반 문항 점수가 높은 유형', async () => {
  const page = await newPage();
  await start(page);
  // 유형1: 4+4=8, 키워드 0 → 8 / 유형2: 0+3=3, 키워드 1개(5) → 8
  await answerAll(page, (q) => {
    if (q.type === 1) return 4;
    if (q.type === 2) return q.kind === 'motive' ? 3 : 0;
    return 0;
  });
  await pickKeywords(page, [2, 3, 4]);
  assert.equal(await submitAndGetResult(page), titleOf(1));
  await page.context().close();
});

await check('동점 규칙 2: 일반 점수도 같으면 내면 동기 문항 점수가 높은 유형', async () => {
  const page = await newPage();
  await start(page);
  // 유형4: 행동 1 + 동기 3 = 4 / 유형7: 행동 3 + 동기 1 = 4 / 키워드 동일(각 1개)
  await answerAll(page, (q) => {
    if (q.type === 4) return q.kind === 'motive' ? 3 : 1;
    if (q.type === 7) return q.kind === 'motive' ? 1 : 3;
    return 0;
  });
  await pickKeywords(page, [4, 7, 1]);
  assert.equal(await submitAndGetResult(page), titleOf(4));
  await page.context().close();
});

/* ------------------------------------------------------------------ */
await check('이전 문항으로 돌아가 답을 바꿔도 중복 합산 없음 + 브라우저 뒤로 가기', async () => {
  const page = await newPage();
  await start(page);
  // 1차: 유형9 문항만 4점
  await answerAll(page, (q) => (q.type === 9 ? 4 : 0));
  // 키워드 1번째 묶음 → 화면의 이전 버튼으로 첫 문항까지 되돌아가기
  await page.click('[data-screen="keywords"] [data-action="back"]');
  await waitScreen(page, 'question');
  assert.equal((await currentQuestion(page)).no, 18);
  for (let n = 18; n > 1; n--) {
    // 이전에 고른 답이 표시되어 있어야 함
    const { q } = await currentQuestion(page);
    const checked = await page.getAttribute('[data-ref="answers"] .option[aria-checked="true"]', 'data-score');
    assert.equal(Number(checked), q.type === 9 ? 4 : 0, '이전 답 표시');
    await page.click('[data-screen="question"] [data-action="back"]');
    await page.waitForFunction((m) => Number(document.querySelector('[data-ref="qCurrent"]').textContent) === m - 1, n);
  }
  // 2차: 유형9는 0점, 유형5는 1점씩 (합 2)
  await answerAll(page, (q) => (q.type === 5 ? 1 : 0));
  // 키워드: 유형5 1개(→7), 유형1·2 1개씩(→5)
  await pickKeywords(page, [5, 1, 2]);
  // 중복 합산이었다면 유형9(8점)가 결과가 됨
  assert.equal(await submitAndGetResult(page), titleOf(5));

  // 브라우저 뒤로 가기: 결과 → 키워드 3·2·1번째 → 18번 → 17번
  await page.goBack();
  await waitRound(page, 2);
  await page.goBack();
  await waitRound(page, 1);
  await page.goBack();
  await waitRound(page, 0);
  await page.goBack();
  await waitScreen(page, 'question');
  assert.equal((await currentQuestion(page)).no, 18);
  await page.goBack();
  await page.waitForFunction(() => Number(document.querySelector('[data-ref="qCurrent"]').textContent) === 17);
  assert.deepEqual(page.errors, []);
  await page.context().close();
});

await check('연속 터치(더블 탭)로 문항을 건너뛰지 않음', async () => {
  const page = await newPage();
  await start(page);
  const first = await currentQuestion(page);
  await page.locator('[data-ref="answers"] .option[data-score="3"]').dblclick();
  await page.waitForTimeout(900);
  const after = await currentQuestion(page);
  assert.equal(after.no, 2, '한 문항만 진행');
  assert.notEqual(after.q.id, first.q.id);
  await page.context().close();
});

/* ------------------------------------------------------------------ */
await check('결과 이미지 저장: PNG 1080×1920', async () => {
  const page = await newPage();
  await start(page);
  await answerAll(page, (q) => (q.type === 3 ? 4 : 1));
  await pickKeywords(page, same(3));
  await submitAndGetResult(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="save-image"]')]);
  assert.match(download.suggestedFilename(), /^about-flower-03-sunflower\.png$/);
  const buffer = await readFile(await download.path());
  assert.deepEqual(pngSize(buffer), { width: 1080, height: 1920 });
  assert.ok(buffer.length > 200_000, '이미지 내용 있음');
  await page.context().close();
});

await check('저장이 막힌 인앱 브라우저: 길게 눌러 저장하는 미리보기', async () => {
  const page = await newPage({ width: 390, height: 844 }, {
    userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36 KAKAOTALK 10.6.0',
  });
  await start(page);
  await answerAll(page, (q) => (q.type === 8 ? 4 : 0));
  await pickKeywords(page, same(8));
  await submitAndGetResult(page);
  await page.click('[data-action="save-image"]');
  await page.waitForSelector('[data-ref="sheet"]:not([hidden])');
  const size = await page.$eval('[data-ref="sheetImage"]', (img) => img.decode().then(() => [img.naturalWidth, img.naturalHeight]));
  assert.deepEqual(size, [1080, 1920]);
  await page.click('.sheet__actions [data-action="close-sheet"]');
  assert.equal(await page.isHidden('[data-ref="sheet"]'), true);
  await page.context().close();
});

await check('공유하기: 공유 기능이 없으면 링크 복사', async () => {
  const page = await newPage({ width: 390, height: 844 }, { permissions: ['clipboard-read', 'clipboard-write'] });
  await page.evaluate(() => { delete Navigator.prototype.share; });
  await start(page);
  await answerAll(page, (q) => (q.type === 6 ? 4 : 0));
  await pickKeywords(page, same(6));
  await submitAndGetResult(page);
  await page.click('[data-action="share"]');
  await page.waitForFunction(() => document.querySelector('[data-ref="toast"]').classList.contains('is-visible'));
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(copied.includes(`'${titleOf(6)}'예요.`), copied);
  assert.ok(copied.includes('나의 마음을 닮은 꽃은') && !copied.includes('식물'), copied);
  assert.ok(copied.includes(`${base}/`), copied);
  await page.context().close();
});

/* ------------------------------------------------------------------ */
for (const viewport of VIEWPORTS) {
  await check(`${viewport.width}×${viewport.height} 화면 넘침·잘림 없음 (모든 화면)`, async () => {
    const page = await newPage(viewport);
    // 첫 화면 글·버튼이 올라오는 등장 애니메이션이 끝난 뒤 잽니다 (반복 애니메이션은 제외)
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
      .map((a) => a.finished.catch(() => {}))));
    await assertNoOverflow(page, '메인');
    // 시작 버튼이 스크롤 없이 보이는지
    const cta = await page.$eval('[data-action="start"]', (b) => b.getBoundingClientRect().bottom);
    assert.ok(cta <= viewport.height + 1, `시작 버튼이 첫 화면에 보여야 함 (${Math.round(cta)})`);
    await assertFitsScreen(page, '메인');
    await start(page);
    // 가장 긴 문항이 나올 때까지 모든 문항 확인
    for (let i = 0; i < 18; i++) {
      await assertNoOverflow(page, `문항 ${i + 1}`);
      await assertFitsScreen(page, `문항 ${i + 1}`);
      await answer(page, (i % 5));
    }
    // 세 묶음 모두 확인 (가장 긴 단어 포함)
    for (let r = 0; r < ROUNDS; r++) {
      await waitRound(page, r);
      await assertNoOverflow(page, `키워드 ${r + 1}`);
      await assertFitsScreen(page, `키워드 ${r + 1}`);
      await page.click(tileOfType(viewport.width === 320 ? 3 : 4));
    }
    await waitScreen(page, 'loading');
    await assertNoOverflow(page, '로딩');
    await waitScreen(page, 'result');
    await page.waitForTimeout(2200);
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach((n) => n.classList.add('is-visible')));
    await page.waitForTimeout(800);
    await assertNoOverflow(page, '결과');
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });
}

await check('추가 질문 화면 320px·375×548 넘침 없음', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 548 }]) {
    const page = await newPage(viewport);
    await start(page);
    await answerAll(page, () => 2);
    await pickKeywords(page, [5, 6, 9]);
    await waitScreen(page, 'tiebreak');
    await assertNoOverflow(page, `추가 질문 ${viewport.width}`);
    await assertFitsScreen(page, `추가 질문 ${viewport.width}`);
    await page.context().close();
  }
});

await check('가장 긴 결과명(해바라기) 320px에서 잘림 없음 + 폰트 적용', async () => {
  const page = await newPage({ width: 320, height: 568 });
  // 자체 호스팅 폰트 파일이 실제로 내려받아지고 적용되는지
  const fontsOk = await page.evaluate(async () => {
    const specs = [['16px MaruBuri', '가'], ['700 16px MaruBuri', '가'], ['16px Pretendard', '가'], ['500 16px Pretendard', '가'], ['600 16px Pretendard', '가'], ['700 16px Pretendard', '가'], ['italic 16px "Cormorant Garamond"', 'A']];
    const loaded = await Promise.all(specs.map(([f, t]) => document.fonts.load(f, t)));
    return loaded.map((faces) => faces.length > 0 && faces.every((face) => face.status === 'loaded'));
  });
  assert.deepEqual(fontsOk, [true, true, true, true, true, true, true]);
  await start(page);
  await answerAll(page, (q) => (q.type === 3 ? 4 : 0));
  await pickKeywords(page, same(3));
  await submitAndGetResult(page);
  await page.waitForTimeout(2200);
  await page.evaluate(() => document.querySelectorAll('.reveal').forEach((n) => n.classList.add('is-visible')));
  await page.waitForTimeout(800);
  await assertNoOverflow(page, '결과 320');
  await page.context().close();
});

await check('PC: 첫 화면 두 칸 배치·스크롤 없음·문짝이 화면 안에', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }, { width: 1920, height: 1080 }]) {
    const page = await newPage(viewport, { isMobile: false, hasTouch: false });
    const label = `${viewport.width}×${viewport.height}`;
    assert.equal((await page.textContent('#intro-title')).trim(), INTRO_TITLE);
    await page.waitForTimeout(2800); // 문이 다 열릴 때까지
    await assertFitsScreen(page, `PC 메인 ${label}`);
    const box = await page.evaluate(() => {
      const r = (sel) => document.querySelector(sel).getBoundingClientRect();
      return {
        vw: document.documentElement.clientWidth,
        scrollW: document.documentElement.scrollWidth,
        title: r('#intro-title'),
        cta: r('[data-action="start"]'),
        win: r('.window'),
        doors: [...document.querySelectorAll('.window__door')].map((d) => d.getBoundingClientRect()),
      };
    });
    assert.ok(box.scrollW <= box.vw + 1, `${label}: 가로 스크롤`);
    assert.ok(box.title.right <= box.win.left, `${label}: 제목은 문 왼쪽`);
    assert.ok(box.cta.right <= box.win.left, `${label}: 시작 버튼은 문 왼쪽`);
    for (const d of box.doors) assert.ok(d.left >= 0 && d.right <= box.vw, `${label}: 열린 문짝이 화면 밖 (${Math.round(d.left)}~${Math.round(d.right)})`);
    assert.equal(page.errors.length, 0, page.errors.join('\n'));
    await page.context().close();
  }
});

await check('PC: 키보드 숫자로 끝까지 진행 + Backspace로 이전', async () => {
  const page = await newPage({ width: 1440, height: 900 }, { isMobile: false, hasTouch: false });
  await start(page);
  assert.ok(await page.isVisible('[data-screen="question"] .kbd-hint'), 'PC에서 키보드 안내 보임');
  const waitQ = (n) => page.waitForFunction((k) => {
    const body = document.querySelector('[data-ref="questionBody"]');
    return Number(document.querySelector('[data-ref="qCurrent"]').textContent) === k && !body.classList.contains('is-leaving');
  }, n);
  await page.keyboard.press('3');
  await waitQ(2);
  await page.keyboard.press('Backspace');
  await waitQ(1);
  assert.equal(await page.getAttribute('[data-ref="answers"] .option:nth-child(3)', 'aria-checked'), 'true', '이전 답 유지');
  for (let i = 1; i <= 18; i++) {
    await waitQ(i);
    await page.keyboard.press('5');
  }
  for (let r = 0; r < ROUNDS; r++) {
    await waitRound(page, r);
    await page.keyboard.press('1');
  }
  const title = await submitAndGetResult(page).catch(async () => {
    // 동점이면 추가 질문도 숫자 키로
    await waitScreen(page, 'tiebreak');
    await page.keyboard.press('1');
    return submitAndGetResult(page);
  });
  assert.match(title, /^\d\. /);
  assert.equal(page.errors.length, 0, page.errors.join('\n'));
  await page.context().close();
});

await check('PC: 문항·키워드는 왼쪽 질문 + 오른쪽 선택지 카드, 스크롤 없음', async () => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 1280, height: 720 }]) {
    const page = await newPage(viewport, { isMobile: false, hasTouch: false });
    await start(page);
    const layout = (screen, textSel) => page.evaluate(([s, t]) => {
      const text = document.querySelector(`[data-screen="${s}"] ${t}`).getBoundingClientRect();
      const card = document.querySelector(`[data-screen="${s}"] .body`).getBoundingClientRect();
      const de = document.documentElement;
      return {
        side: text.right <= card.left,
        inView: card.top >= 0 && card.bottom <= innerHeight && card.right <= innerWidth,
        noScroll: de.scrollHeight <= innerHeight + 1 && de.scrollWidth <= innerWidth,
      };
    }, [screen, textSel]);
    const label = `${viewport.width}×${viewport.height}`;
    assert.deepEqual(await layout('question', '.top__question'), { side: true, inView: true, noScroll: true }, `${label} 문항`);
    for (let i = 1; i <= 18; i++) {
      await page.waitForFunction((k) => Number(document.querySelector('[data-ref="qCurrent"]').textContent) === k
        && !document.querySelector('[data-ref="questionBody"]').classList.contains('is-leaving'), i);
      await page.click('[data-ref="answers"] .option:nth-child(3)');
    }
    await waitRound(page, 0);
    assert.deepEqual(await layout('keywords', '.top__title'), { side: true, inView: true, noScroll: true }, `${label} 키워드`);
    await page.context().close();
  }
});

await check('모바일에서는 키보드 안내 숨김', async () => {
  const page = await newPage();
  await start(page);
  assert.equal(await page.isVisible('[data-screen="question"] .kbd-hint'), false);
  await page.context().close();
});

await browser.close();
server?.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
