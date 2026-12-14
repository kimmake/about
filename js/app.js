import {
  ANSWER_OPTIONS,
  ANSWER_ADVANCE_DELAY_MS,
  KEYWORD_PICK_COUNT,
  KEYWORD_WEIGHT,
  LOADING_DURATION_MS,
} from './config.js';
import { QUESTIONS } from './data/questions.js';
import { KEYWORDS } from './data/keywords.js';
import { RESULTS, RESULT_SECTIONS, resultTitle } from './data/results.js';
import { CORE_MOTIVES, TIEBREAK_PROMPT } from './data/tiebreak.js';
import { applyTiebreak, buildQuestionOrder, resolveResult, scoreTypes, shuffle } from './scoring.js';
import { canvasToBlob, copulaFor, drawStoryCanvas, saveImage, shareLink } from './share.js';
import { replaySprig, sprigMarkup } from './sprig.js';

/* =========================================================
   상태
   ========================================================= */
const TOTAL = QUESTIONS.length;

const state = {
  started: false,
  order: [], // 섞인 문항 순서
  answers: {}, // questionId → 0~4 (같은 문항을 다시 고르면 덮어써서 중복 합산되지 않음)
  keywordOrder: [],
  selected: [], // 선택한 키워드 id
  tiebreak: null, // { candidates, options }
  resultType: null,
  step: 'intro',
  token: 0, // 화면이 바뀌면 증가 → 지연 실행 중인 작업을 무효화
  busy: false,
  story: null, // { type, promise: Promise<Blob> }
};

/* =========================================================
   DOM
   ========================================================= */
const $ = (sel, root = document) => root.querySelector(sel);
const ref = (name) => $(`[data-ref="${name}"]`);
const screens = [...document.querySelectorAll('.screen')];
const metaTheme = $('meta[name="theme-color"]');

const el = {
  qCurrent: ref('qCurrent'),
  qTotal: ref('qTotal'),
  progressBar: ref('progressBar'),
  questionBody: ref('questionBody'),
  questionText: ref('questionText'),
  answers: ref('answers'),
  chips: ref('chips'),
  keywordCount: ref('keywordCount'),
  submitKeywords: $('[data-action="submit-keywords"]'),
  tiebreakEyebrow: ref('tiebreakEyebrow'),
  tiebreakTitle: ref('tiebreakTitle'),
  tiebreakOptions: ref('tiebreakOptions'),
  resultScreen: $('[data-screen="result"]'),
  resultImage: ref('resultImage'),
  resultLatin: ref('resultLatin'),
  resultTitle: ref('resultTitle'),
  resultKeywords: ref('resultKeywords'),
  resultQuote: ref('resultQuote'),
  report: ref('report'),
  sheet: ref('sheet'),
  sheetImage: ref('sheetImage'),
  sheetDownload: ref('sheetDownload'),
  toast: ref('toast'),
};

/* =========================================================
   유틸
   ========================================================= */
const pad2 = (n) => String(n).padStart(2, '0');

function escapeHTML(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const linesToHTML = (lines) => lines.map(escapeHTML).join('<br>');

let toastTimer = 0;
function toast(message, ms = 2200) {
  el.toast.textContent = message;
  el.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('is-visible'), ms);
}

function restartAnimation(node, className) {
  node.classList.remove(className);
  void node.offsetWidth;
  node.classList.add(className);
}

function isAllAnswered() {
  return state.order.length === TOTAL && state.order.every((q) => Number.isInteger(state.answers[q.id]));
}

function firstUnansweredIndex() {
  const i = state.order.findIndex((q) => !Number.isInteger(state.answers[q.id]));
  return i === -1 ? TOTAL - 1 : i;
}

/** 답변이나 키워드가 바뀌면 이전 결과는 더 이상 유효하지 않습니다. */
function invalidateResult() {
  state.resultType = null;
  state.tiebreak = null;
  state.story = null;
}

/* =========================================================
   화면 전환 / 히스토리
   ========================================================= */
function showScreen(name) {
  for (const screen of screens) {
    const on = screen.dataset.screen === name;
    if (on && screen.hidden) {
      screen.hidden = false;
      restartAnimation(screen, 'is-entering');
    } else if (!on) {
      screen.hidden = true;
      screen.classList.remove('is-entering');
    }
  }
  const forest = name === 'intro';
  document.body.dataset.theme = forest ? 'forest' : 'ivory';
  metaTheme?.setAttribute('content', forest ? '#19231B' : '#F8F5EC');
  window.scrollTo(0, 0);
}

function focusHeading(node) {
  if (!node) return;
  requestAnimationFrame(() => node.focus({ preventScroll: true }));
}

/** 지금 상태로 갈 수 있는 화면인지 확인하고, 아니면 갈 수 있는 화면으로 바꿉니다. */
function sanitize(step) {
  if (step === 'intro' || !state.started) return 'intro';
  if (step.startsWith('q-')) {
    const i = Number(step.slice(2));
    if (!Number.isInteger(i) || i < 0 || i >= TOTAL) return `q-${firstUnansweredIndex()}`;
    const limit = isAllAnswered() ? TOTAL - 1 : firstUnansweredIndex();
    return `q-${Math.min(i, limit)}`;
  }
  if (!isAllAnswered()) return `q-${firstUnansweredIndex()}`;
  if (step === 'keywords') return 'keywords';
  if (step === 'tiebreak') return state.tiebreak && state.resultType == null ? 'tiebreak' : 'keywords';
  if (step === 'loading' || step === 'result') return state.resultType != null ? 'result' : 'keywords';
  return 'intro';
}

function go(step, { replace = false } = {}) {
  const entry = { app: 'about-plant', step };
  if (replace) history.replaceState(entry, '');
  else history.pushState(entry, '');
  render(step);
}

function back() {
  if (history.state?.app === 'about-plant' && history.length > 1) {
    history.back();
    return;
  }
  // 히스토리가 없는 경우(새로고침 직후 등)의 대비
  const prev = previousStep(state.step);
  go(prev, { replace: true });
}

function previousStep(step) {
  if (step.startsWith('q-')) {
    const i = Number(step.slice(2));
    return i > 0 ? `q-${i - 1}` : 'intro';
  }
  if (step === 'keywords') return `q-${TOTAL - 1}`;
  if (step === 'tiebreak' || step === 'result') return 'keywords';
  return 'intro';
}

window.addEventListener('popstate', (event) => {
  if (!el.sheet.hidden) closeSheet();
  const requested = event.state?.app === 'about-plant' ? event.state.step : 'intro';
  const step = sanitize(requested);
  if (step !== requested) history.replaceState({ app: 'about-plant', step }, '');
  render(step);
});

function render(step) {
  const prevStep = state.step;
  state.step = step;
  state.token += 1;
  state.busy = false;

  if (step === 'intro') return renderIntro();
  if (step.startsWith('q-')) return renderQuestion(Number(step.slice(2)), prevStep);
  if (step === 'keywords') return renderKeywords();
  if (step === 'tiebreak') return renderTiebreak();
  if (step === 'loading') return renderLoading();
  if (step === 'result') return renderResult();
}

/* =========================================================
   1. 메인
   ========================================================= */
const introSprig = $('[data-sprig="intro"]');
const loadingSprig = $('[data-sprig="loading"]');
introSprig.innerHTML = sprigMarkup();
loadingSprig.innerHTML = sprigMarkup();

function renderIntro() {
  const wasHidden = $('[data-screen="intro"]').hidden;
  showScreen('intro');
  if (wasHidden || !introSprig.querySelector('.is-growing')) replaySprig(introSprig);
}

function startTest() {
  if (state.busy) return;
  state.started = true;
  state.order = buildQuestionOrder(QUESTIONS);
  state.answers = {};
  state.keywordOrder = shuffle(KEYWORDS);
  state.selected = [];
  invalidateResult();
  buildChips();
  go('q-0');
}

/* =========================================================
   2. 문항
   ========================================================= */
el.qTotal.textContent = pad2(TOTAL);

function answerButtons(selectedScore) {
  return ANSWER_OPTIONS.map(({ score, label }) => {
    const checked = selectedScore === score;
    const size = 6 + score * 2; // 0 → 6px … 4 → 14px
    return `<button class="answer" type="button" role="radio" aria-checked="${checked}" data-score="${score}">
      <span class="answer__dot" style="--s:${size}px" aria-hidden="true"></span>
      <span class="answer__label">${escapeHTML(label)}</span>
    </button>`;
  }).join('');
}

function fillQuestion(index) {
  const q = state.order[index];
  el.qCurrent.textContent = pad2(index + 1);
  el.questionText.textContent = q.text;
  el.answers.innerHTML = answerButtons(state.answers[q.id]);
  el.progressBar.style.setProperty('--p', (index + 1) / TOTAL);
}

function renderQuestion(index, prevStep) {
  const screen = $('[data-screen="question"]');
  const sameScreen = !screen.hidden && prevStep?.startsWith('q-');
  const token = state.token;

  if (!sameScreen) {
    fillQuestion(index);
    showScreen('question');
    focusHeading(el.questionText);
    return;
  }

  // 문항 사이 전환: 살짝 사라졌다가 다음 문항이 떠오르기
  state.busy = true;
  el.questionBody.classList.remove('is-entering');
  el.questionBody.classList.add('is-leaving');
  el.progressBar.style.setProperty('--p', (index + 1) / TOTAL);
  setTimeout(() => {
    if (token !== state.token) return;
    fillQuestion(index);
    el.questionBody.classList.remove('is-leaving');
    restartAnimation(el.questionBody, 'is-entering');
    window.scrollTo(0, 0);
    state.busy = false;
    focusHeading(el.questionText);
  }, 200);
}

el.answers.addEventListener('click', (event) => {
  const button = event.target.closest('.answer');
  if (!button || state.busy) return;
  const index = Number(state.step.slice(2));
  const q = state.order[index];
  if (!q) return;

  state.busy = true; // 연속 터치 방지
  const score = Number(button.dataset.score);
  state.answers[q.id] = score;
  invalidateResult();

  for (const b of el.answers.querySelectorAll('.answer')) {
    b.setAttribute('aria-checked', String(b === button));
  }
  restartAnimation(button, 'is-picked');

  const token = state.token;
  setTimeout(() => {
    if (token !== state.token) return; // 그 사이 뒤로 가기 등으로 화면이 바뀐 경우
    state.busy = false;
    go(index < TOTAL - 1 ? `q-${index + 1}` : 'keywords');
  }, ANSWER_ADVANCE_DELAY_MS);
});

/* =========================================================
   3. 키워드
   ========================================================= */
function buildChips() {
  el.chips.innerHTML = state.keywordOrder
    .map((k) => `<button class="chip" type="button" aria-pressed="false" data-id="${k.id}">${escapeHTML(k.word)}</button>`)
    .join('');
  syncChips();
}

function syncChips() {
  const count = state.selected.length;
  for (const chip of el.chips.children) {
    chip.setAttribute('aria-pressed', String(state.selected.includes(chip.dataset.id)));
  }
  el.chips.classList.toggle('is-full', count >= KEYWORD_PICK_COUNT);
  el.keywordCount.innerHTML = `<b>${count}</b> / ${KEYWORD_PICK_COUNT}`;
  el.submitKeywords.disabled = count !== KEYWORD_PICK_COUNT;
}

function renderKeywords() {
  syncChips();
  showScreen('keywords');
  focusHeading($('#keywords-title'));
}

el.chips.addEventListener('click', (event) => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  const id = chip.dataset.id;
  const at = state.selected.indexOf(id);
  if (at >= 0) {
    state.selected.splice(at, 1);
  } else if (state.selected.length >= KEYWORD_PICK_COUNT) {
    restartAnimation(chip, 'is-denied');
    restartAnimation(el.keywordCount, 'is-denied');
    toast(`키워드는 ${KEYWORD_PICK_COUNT}개까지 고를 수 있어요.`);
    return;
  } else {
    state.selected.push(id);
    restartAnimation(chip, 'is-pop');
  }
  invalidateResult();
  syncChips();
});

function submitKeywords() {
  if (state.busy || state.selected.length !== KEYWORD_PICK_COUNT || !isAllAnswered()) return;
  state.busy = true;
  invalidateResult();
  const scores = scoreTypes(state.answers, state.selected, { questions: QUESTIONS, keywords: KEYWORDS, keywordWeight: KEYWORD_WEIGHT });
  const outcome = resolveResult(scores);
  if (outcome.status === 'tiebreak') {
    state.tiebreak = { candidates: outcome.candidates, options: shuffle(outcome.candidates) };
    go('tiebreak');
    return;
  }
  state.resultType = outcome.type;
  go('loading');
}

/* =========================================================
   3-1. 동점 추가 질문
   ========================================================= */
el.tiebreakEyebrow.textContent = TIEBREAK_PROMPT.eyebrow;
el.tiebreakTitle.innerHTML = linesToHTML(TIEBREAK_PROMPT.title.split('\n'));

function renderTiebreak() {
  el.tiebreakOptions.innerHTML = state.tiebreak.options
    .map(
      (type) => `<button class="answer" type="button" role="radio" aria-checked="false" data-type="${type}">
        <span class="answer__dot" style="--s:8px" aria-hidden="true"></span>
        <span class="answer__label">${escapeHTML(CORE_MOTIVES[type])}</span>
      </button>`,
    )
    .join('');
  showScreen('tiebreak');
  focusHeading(el.tiebreakTitle);
}

el.tiebreakOptions.addEventListener('click', (event) => {
  const button = event.target.closest('.answer');
  if (!button || state.busy || !state.tiebreak) return;
  state.busy = true;
  for (const b of el.tiebreakOptions.querySelectorAll('.answer')) {
    b.setAttribute('aria-checked', String(b === button));
  }
  restartAnimation(button, 'is-picked');
  const type = applyTiebreak(state.tiebreak.candidates, Number(button.dataset.type));
  const token = state.token;
  setTimeout(() => {
    if (token !== state.token) return;
    state.resultType = type;
    state.busy = false;
    // 추가 질문 화면은 히스토리에서 결과 분석 화면으로 대체 → 결과에서 뒤로 가면 키워드 화면
    go('loading', { replace: true });
  }, ANSWER_ADVANCE_DELAY_MS);
});

/* =========================================================
   4. 결과 분석 로딩
   ========================================================= */
function renderLoading() {
  if (state.resultType == null) {
    go('keywords', { replace: true });
    return;
  }
  showScreen('loading');
  replaySprig(loadingSprig);
  prepareStory(state.resultType); // 기다리는 동안 저장용 이미지를 미리 그려 둡니다.
  preloadImage(RESULTS[state.resultType].image);
  state.busy = true;
  const token = state.token;
  setTimeout(() => {
    if (token !== state.token) return;
    state.busy = false;
    go('result', { replace: true });
  }, LOADING_DURATION_MS);
}

function preloadImage(src) {
  const img = new Image();
  img.src = src;
}

/* =========================================================
   5. 결과
   ========================================================= */
const LEAF_SVG = `<svg class="report__leaf" viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12h14M20 12c5-8 13-9 18-8-2 6-8 11-18 8Zm0 0c5 2 11 1 16-3" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const SECTION_LABELS = {
  personality: '나의 성향',
  strength: '강점',
  tiring: '지치기 쉬운 순간',
  care: '마음 돌봄',
};

function keywordsOf(type) {
  return KEYWORDS.filter((k) => k.type === type).map((k) => k.word);
}

function renderResult() {
  const type = state.resultType;
  const r = RESULTS[type];
  const title = resultTitle(type);

  el.resultImage.src = r.image;
  el.resultImage.alt = `${r.plant} 일러스트`;
  el.resultLatin.textContent = r.latin;
  el.resultTitle.textContent = title;
  el.resultKeywords.innerHTML = keywordsOf(type).map((w) => `<li>${escapeHTML(w)}</li>`).join('');
  el.resultQuote.innerHTML = linesToHTML(r.tagline);

  const sections = RESULT_SECTIONS.map(
    ({ key, title: heading }, i) => `
      <section class="report__section reveal">
        <p class="report__label"><span class="report__no">${pad2(i + 1)}</span>${escapeHTML(SECTION_LABELS[key])}</p>
        <h2 class="report__title">${escapeHTML(heading)}</h2>
        <div class="report__body">${r[key].map((p) => `<p>${escapeHTML(p)}</p>`).join('')}</div>
      </section>`,
  ).join('');
  const message = `
      <section class="report__section report__section--message reveal">
        <p class="report__label"><span class="report__no">${pad2(RESULT_SECTIONS.length + 1)}</span>당신을 위한 한마디</p>
        <p class="report__message">${linesToHTML(r.message)}</p>
        ${LEAF_SVG}
      </section>`;
  el.report.innerHTML = sections + message;

  showScreen('result');
  restartAnimation(el.resultScreen, 'is-revealing');
  observeReveals();
  focusHeading(el.resultTitle);
  prepareStory(type);
}

let revealObserver = null;
function observeReveals() {
  const nodes = el.report.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    nodes.forEach((n) => n.classList.add('is-visible'));
    return;
  }
  revealObserver?.disconnect();
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  nodes.forEach((n) => revealObserver.observe(n));
}

/* ---------------- 결과 이미지 ---------------- */
function storyData(type) {
  const r = RESULTS[type];
  return {
    title: resultTitle(type),
    latin: r.latin,
    keywords: keywordsOf(type),
    tagline: r.tagline,
    imageSrc: r.image,
    logoSrc: '/assets/brand/about-logo.svg',
    textureSrc: '/assets/textures/paper.png',
    footer: location.host,
  };
}

function prepareStory(type) {
  if (state.story?.type === type) return state.story.promise;
  const promise = drawStoryCanvas(storyData(type)).then((canvas) => canvasToBlob(canvas));
  promise.catch(() => {
    if (state.story?.promise === promise) state.story = null;
  });
  state.story = { type, promise };
  return promise;
}

function storyFilename(type) {
  const slug = RESULTS[type].image.split('/').pop().replace(/\.\w+$/, '');
  return `about-plant-${slug}.png`;
}

let saving = false;
async function onSaveImage() {
  if (saving || state.resultType == null) return;
  saving = true;
  const type = state.resultType;
  try {
    const blob = await prepareStory(type);
    const outcome = await saveImage(blob, storyFilename(type));
    if (outcome === 'downloaded') toast('결과 이미지를 저장했어요.');
    if (outcome === 'preview') openSheet(blob, storyFilename(type));
  } catch (error) {
    console.error(error);
    toast('이미지를 만드는 중 문제가 생겼어요. 다시 시도해 주세요.');
  } finally {
    saving = false;
  }
}

let sheetURL = '';
function openSheet(blob, filename) {
  if (sheetURL) URL.revokeObjectURL(sheetURL);
  sheetURL = URL.createObjectURL(blob);
  el.sheetImage.src = sheetURL;
  el.sheetDownload.href = sheetURL;
  el.sheetDownload.download = filename;
  el.sheet.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeSheet() {
  el.sheet.hidden = true;
  document.body.style.overflow = '';
}

/* ---------------- 공유 ---------------- */
let sharing = false;
async function onShare() {
  if (sharing || state.resultType == null) return;
  sharing = true;
  const title = resultTitle(state.resultType);
  const plantName = RESULTS[state.resultType].name;
  const text = `나의 마음을 닮은 식물은 '${title}'${copulaFor(plantName)}.\n당신의 마음을 닮은 식물은 무엇일까요?`;
  try {
    const outcome = await shareLink({ title: '나는 어떤 식물일까요? · ABout', text, url: `${location.origin}/` });
    if (outcome === 'copied') toast('링크를 복사했어요. 원하는 곳에 붙여 넣어 주세요.');
    if (outcome === 'failed') toast('공유하기를 지원하지 않는 브라우저예요.');
  } finally {
    sharing = false;
  }
}

/* ---------------- 다시 하기 ---------------- */
function restart() {
  state.started = false;
  state.order = [];
  state.answers = {};
  state.selected = [];
  invalidateResult();
  go('intro');
}

/* =========================================================
   클릭·키 입력 연결
   ========================================================= */
const actions = {
  start: startTest,
  back,
  'submit-keywords': submitKeywords,
  'save-image': onSaveImage,
  share: onShare,
  restart,
  'close-sheet': closeSheet,
};

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  const action = actions[trigger.dataset.action];
  if (!action) return;
  event.preventDefault();
  action();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !el.sheet.hidden) closeSheet();
});

/* =========================================================
   시작
   ========================================================= */
history.replaceState({ app: 'about-plant', step: 'intro' }, '');
render('intro');
