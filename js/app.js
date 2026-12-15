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
import { applyTiebreak, buildKeywordRounds, buildQuestionOrder, rankNeighbors, resolveResult, scoreTypes, shuffle } from './scoring.js';
import { canvasToBlob, copulaFor, drawStoryCanvas, saveImage, shareLink } from './share.js';
import { replaySprig, sprigMarkup } from './sprig.js';

/* =========================================================
   상태
   ========================================================= */
const TOTAL = QUESTIONS.length;
const ROUNDS = KEYWORD_PICK_COUNT;
const APP = 'about-flower';

const state = {
  started: false,
  order: [], // 섞인 문항 순서
  answers: {}, // questionId → 0~4 (같은 문항을 다시 고르면 덮어써서 중복 합산되지 않음)
  rounds: [], // 키워드 9개씩 3묶음
  picks: [], // 묶음마다 고른 키워드 id (같은 묶음에서 다시 고르면 덮어씀)
  tiebreak: null, // { candidates, options }
  resultType: null,
  step: 'intro',
  token: 0, // 화면이 바뀌면 증가 → 지연 실행 중인 작업을 무효화
  busy: false,
  story: null, // { type, promise: Promise<Blob> }
};

const selectedKeywords = () => state.picks.filter(Boolean);

/* =========================================================
   DOM
   ========================================================= */
const $ = (sel, root = document) => root.querySelector(sel);
const ref = (name) => $(`[data-ref="${name}"]`);
const screens = [...document.querySelectorAll('.screen')];

const el = {
  qCurrent: ref('qCurrent'),
  qTotal: ref('qTotal'),
  progressBar: ref('progressBar'),
  introShadows: ref('introShadows'),
  questionBody: ref('questionBody'),
  questionText: ref('questionText'),
  answers: ref('answers'),
  roundCurrent: ref('roundCurrent'),
  roundTotal: ref('roundTotal'),
  roundSegments: ref('roundSegments'),
  keywordBody: ref('keywordBody'),
  tiles: ref('tiles'),
  pickedSlots: ref('pickedSlots'),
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
  ranks: ref('ranks'),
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

function firstUnpickedRound() {
  const i = state.picks.findIndex((id) => !id);
  return i === -1 ? ROUNDS - 1 : i;
}

const allPicked = () => selectedKeywords().length === ROUNDS;

/** 답변이나 키워드가 바뀌면 이전 결과는 더 이상 유효하지 않습니다. */
function invalidateResult() {
  state.resultType = null;
  state.tiebreak = null;
  state.story = null;
}

/* =========================================================
   화면 전환 / 히스토리
   ========================================================= */
const appRoot = document.getElementById('app');

function showScreen(name) {
  if (name !== 'intro') stopShadows();
  appRoot.dataset.view = name; // 넓은 화면에서 화면별 배치를 바꾸는 데 씁니다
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
  if (step.startsWith('kw-')) {
    const r = Number(step.slice(3));
    if (!Number.isInteger(r) || r < 0 || r >= ROUNDS) return `kw-${firstUnpickedRound()}`;
    return `kw-${Math.min(r, firstUnpickedRound())}`;
  }
  if (!allPicked()) return `kw-${firstUnpickedRound()}`;
  if (step === 'tiebreak') return state.tiebreak && state.resultType == null ? 'tiebreak' : `kw-${ROUNDS - 1}`;
  if (step === 'loading' || step === 'result') return state.resultType != null ? 'result' : `kw-${ROUNDS - 1}`;
  return 'intro';
}

function go(step, { replace = false } = {}) {
  const entry = { app: APP, step };
  if (replace) history.replaceState(entry, '');
  else history.pushState(entry, '');
  render(step);
}

function back() {
  if (history.state?.app === APP && history.length > 1) {
    history.back();
    return;
  }
  go(previousStep(state.step), { replace: true }); // 히스토리가 없는 경우(새로고침 직후 등)의 대비
}

function previousStep(step) {
  if (step.startsWith('q-')) {
    const i = Number(step.slice(2));
    return i > 0 ? `q-${i - 1}` : 'intro';
  }
  if (step.startsWith('kw-')) {
    const r = Number(step.slice(3));
    return r > 0 ? `kw-${r - 1}` : `q-${TOTAL - 1}`;
  }
  if (step === 'tiebreak' || step === 'result') return `kw-${ROUNDS - 1}`;
  return 'intro';
}

window.addEventListener('popstate', (event) => {
  if (!el.sheet.hidden) closeSheet();
  const requested = event.state?.app === APP ? event.state.step : 'intro';
  const step = sanitize(requested);
  if (step !== requested) history.replaceState({ app: APP, step }, '');
  render(step);
});

function render(step) {
  const prevStep = state.step;
  state.step = step;
  state.token += 1;
  state.busy = false;

  if (step === 'intro') return renderIntro();
  if (step.startsWith('q-')) return renderQuestion(Number(step.slice(2)), prevStep);
  if (step.startsWith('kw-')) return renderRound(Number(step.slice(3)), prevStep);
  if (step === 'tiebreak') return renderTiebreak();
  if (step === 'loading') return renderLoading();
  if (step === 'result') return renderResult();
}

/** 같은 카드 안에서 내용만 바꿀 때: 살짝 밀려나고 다음 내용이 들어오기 */
function swapContent(body, fill, done) {
  const token = state.token;
  state.busy = true;
  body.classList.remove('is-entering');
  body.classList.add('is-leaving');
  setTimeout(() => {
    if (token !== state.token) return;
    fill();
    body.classList.remove('is-leaving');
    restartAnimation(body, 'is-entering');
    window.scrollTo(0, 0);
    state.busy = false;
    done?.();
  }, 190);
}

/* =========================================================
   1. 메인
   ========================================================= */
const thumbOf = (r) => r.image.replace('assets/plants/', 'assets/plants/thumb/');
const shadowOf = (r) => r.image.replace('assets/plants/', 'assets/plants/shadow/');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// 바람에 창문이 열리면, 안에 어떤 꽃인지 모를 그림자가 비칩니다.
// 그림자는 아홉 가지 꽃 모양으로 천천히 바뀝니다.
el.introShadows.innerHTML = Object.values(RESULTS)
  .map((r, i) => `<img src="/${shadowOf(r)}" alt="" width="480" height="640" decoding="async"${i === 0 ? ' class="is-active"' : ''}>`)
  .join('');
const shadows = [...el.introShadows.children];
let shadowIndex = 0;
let shadowTimer = 0;

function nextShadow() {
  for (let step = 1; step < shadows.length; step++) {
    const i = (shadowIndex + step) % shadows.length;
    if (shadows[i].complete && shadows[i].naturalWidth > 0) {
      shadows[shadowIndex].classList.remove('is-active');
      shadows[i].classList.add('is-active');
      shadowIndex = i;
      return;
    }
  }
}

function startShadows() {
  stopShadows();
  if (reduceMotion.matches) return;
  shadowTimer = setTimeout(function tick() {
    if (!document.hidden) nextShadow();
    shadowTimer = setTimeout(tick, 2400);
  }, 3600);
}

function stopShadows() {
  clearTimeout(shadowTimer);
  shadowTimer = 0;
}

function renderIntro() {
  showScreen('intro');
  startShadows();
}

function startTest() {
  if (state.busy) return;
  state.started = true;
  state.order = buildQuestionOrder(QUESTIONS);
  state.answers = {};
  state.rounds = buildKeywordRounds(KEYWORDS, ROUNDS);
  state.picks = Array(ROUNDS).fill(null);
  invalidateResult();
  go('q-0');
}

/* =========================================================
   2. 문항
   ========================================================= */
el.qTotal.textContent = pad2(TOTAL);

function optionButtons(selectedScore) {
  // 점의 크기가 '그렇다'의 정도를 나타냅니다.
  return ANSWER_OPTIONS.map(({ score, label }) => `<button class="option" type="button" role="radio" aria-checked="${selectedScore === score}" data-score="${score}">
      <span class="option__dot" style="--s:${score}" aria-hidden="true"></span>
      <span class="option__label">${escapeHTML(label)}</span>
    </button>`).join('');
}

function setProgress(index) {
  const ratio = (index + 1) / TOTAL;
  el.progressBar.style.setProperty('--p', ratio);
}

function fillQuestion(index) {
  const q = state.order[index];
  el.qCurrent.textContent = pad2(index + 1);
  el.questionText.textContent = q.text;
  el.answers.innerHTML = optionButtons(state.answers[q.id]);
  setProgress(index);
}

function renderQuestion(index, prevStep) {
  const screen = $('[data-screen="question"]');
  if (screen.hidden || !prevStep?.startsWith('q-')) {
    fillQuestion(index);
    showScreen('question');
    focusHeading(el.questionText);
    return;
  }
  setProgress(index);
  swapContent(el.questionBody, () => fillQuestion(index), () => focusHeading(el.questionText));
}

el.answers.addEventListener('click', (event) => {
  const button = event.target.closest('.option');
  if (!button || state.busy || !state.step.startsWith('q-')) return;
  const index = Number(state.step.slice(2));
  const q = state.order[index];
  if (!q) return;

  state.busy = true; // 연속 터치 방지
  state.answers[q.id] = Number(button.dataset.score);
  invalidateResult();
  for (const b of el.answers.querySelectorAll('.option')) b.setAttribute('aria-checked', String(b === button));
  restartAnimation(button, 'is-picked');

  const token = state.token;
  setTimeout(() => {
    if (token !== state.token) return; // 그 사이 뒤로 가기 등으로 화면이 바뀐 경우
    state.busy = false;
    go(index < TOTAL - 1 ? `q-${index + 1}` : 'kw-0');
  }, ANSWER_ADVANCE_DELAY_MS);
});

/* =========================================================
   3. 키워드: 9개(3×3) 중 하나씩, 3번
   ========================================================= */
el.roundTotal.textContent = ROUNDS;
el.roundSegments.innerHTML = '<span></span>'.repeat(ROUNDS);

function wordOf(id) {
  return KEYWORDS.find((k) => k.id === id)?.word ?? '';
}

function setRoundMeter(r) {
  el.roundCurrent.textContent = r + 1;
  [...el.roundSegments.children].forEach((seg, i) => seg.classList.toggle('is-on', i <= r));
}

function fillRound(r) {
  setRoundMeter(r);
  el.tiles.innerHTML = state.rounds[r]
    .map((k) => `<button class="tile" type="button" role="radio" aria-checked="${state.picks[r] === k.id}" data-id="${k.id}"><span class="tile__word">${escapeHTML(k.word)}</span></button>`)
    .join('');
  fillSlots(r);
}

function fillSlots(current) {
  el.pickedSlots.innerHTML = state.picks
    .map((id, i) => {
      const cls = ['slot', id ? 'is-filled' : '', i === current ? 'is-current' : ''].join(' ').replace(/\s+/g, ' ').trim();
      const label = id ? escapeHTML(wordOf(id)) : `${i + 1}`;
      const extra = id ? ` aria-label="${i + 1}번째 키워드 ${escapeHTML(wordOf(id))}, 눌러서 바꾸기"` : ' disabled';
      return `<button class="${cls}" type="button" data-round="${i}"${extra}>${label}</button>`;
    })
    .join('');
}

function renderRound(r, prevStep) {
  const screen = $('[data-screen="keywords"]');
  if (screen.hidden || !prevStep?.startsWith('kw-')) {
    fillRound(r);
    showScreen('keywords');
    focusHeading($('#keywords-title'));
    return;
  }
  setRoundMeter(r);
  fillSlots(r);
  swapContent(el.keywordBody, () => fillRound(r));
}

el.tiles.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile || state.busy || !state.step.startsWith('kw-')) return;
  const r = Number(state.step.slice(3));

  state.busy = true;
  if (state.picks[r] !== tile.dataset.id) invalidateResult();
  state.picks[r] = tile.dataset.id; // 같은 묶음에서는 하나만 → 다시 고르면 바뀜
  for (const t of el.tiles.querySelectorAll('.tile')) t.setAttribute('aria-checked', String(t === tile));
  restartAnimation(tile, 'is-pop');
  fillSlots(r);

  const token = state.token;
  setTimeout(() => {
    if (token !== state.token) return;
    state.busy = false;
    if (r < ROUNDS - 1) go(`kw-${r + 1}`);
    else submitKeywords();
  }, ANSWER_ADVANCE_DELAY_MS);
});

el.pickedSlots.addEventListener('click', (event) => {
  const slot = event.target.closest('.slot.is-filled');
  if (!slot || state.busy) return;
  const r = Number(slot.dataset.round);
  if (`kw-${r}` !== state.step) go(`kw-${r}`);
});

function submitKeywords() {
  if (state.busy || !allPicked() || !isAllAnswered()) return;
  state.busy = true;
  invalidateResult();
  const scores = scoreTypes(state.answers, selectedKeywords(), { questions: QUESTIONS, keywords: KEYWORDS, keywordWeight: KEYWORD_WEIGHT });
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
    .map((type) => `<button class="option" type="button" role="radio" aria-checked="false" data-type="${type}">
        <span class="option__dot" style="--s:1.5" aria-hidden="true"></span>
        <span class="option__label">${escapeHTML(CORE_MOTIVES[type])}</span>
      </button>`)
    .join('');
  showScreen('tiebreak');
  focusHeading(el.tiebreakTitle);
}

el.tiebreakOptions.addEventListener('click', (event) => {
  const button = event.target.closest('.option');
  if (!button || state.busy || !state.tiebreak) return;
  state.busy = true;
  for (const b of el.tiebreakOptions.querySelectorAll('.option')) b.setAttribute('aria-checked', String(b === button));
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
const loadingSprig = $('[data-sprig="loading"]');
loadingSprig.innerHTML = sprigMarkup();

function renderLoading() {
  if (state.resultType == null) {
    go(`kw-${ROUNDS - 1}`, { replace: true });
    return;
  }
  showScreen('loading');
  replaySprig(loadingSprig);
  prepareStory(state.resultType); // 기다리는 동안 저장용 이미지를 미리 그려 둡니다.
  new Image().src = `/${RESULTS[state.resultType].image}`;
  state.busy = true;
  const token = state.token;
  setTimeout(() => {
    if (token !== state.token) return;
    state.busy = false;
    go('result', { replace: true });
  }, LOADING_DURATION_MS);
}

/* =========================================================
   5. 결과
   ========================================================= */
function keywordsOf(type) {
  return KEYWORDS.filter((k) => k.type === type).map((k) => k.word);
}

function reportMarkup(r) {
  const sections = RESULT_SECTIONS.map(
    ({ key, label }, i) => `
        <section class="report__section">
          <h2 class="report__label"><span class="report__no">${pad2(i + 1)}</span>${escapeHTML(label)}</h2>
          <p class="report__text">${escapeHTML(r[key])}</p>
        </section>`,
  ).join('');
  return `
      <div class="report__paper reveal">${sections}
      </div>
      <section class="message reveal">
        <h2 class="message__label">당신을 위한 한마디</h2>
        <p class="message__text">${linesToHTML(r.message)}</p>
      </section>`;
}

/** 점수 2위와 하위 1·2위: 번호·꽃·특징(키워드)만 보여 줍니다. */
function ranksMarkup(type) {
  const scores = scoreTypes(state.answers, selectedKeywords(), { questions: QUESTIONS, keywords: KEYWORDS, keywordWeight: KEYWORD_WEIGHT });
  const { second, bottom } = rankNeighbors(scores, type);
  const place = (group) => `${group.types.length > 1 ? '공동 ' : ''}${group.rank}위`;
  const rows = (group, low) => group.types
    .map((t) => `
          <li class="rank">
            <span class="rank__thumb" aria-hidden="true"><img src="/${thumbOf(RESULTS[t])}" alt="" width="600" height="800" decoding="async"></span>
            <div class="rank__info">
              <p class="rank__head"><span class="rank__place${low ? ' rank__place--low' : ''}">${place(group)}</span></p>
              <p class="rank__title">${escapeHTML(resultTitle(t))}</p>
              <p class="rank__keywords">${keywordsOf(t).map(escapeHTML).join(' · ')}</p>
            </div>
          </li>`)
    .join('');
  const tied = [second, ...bottom].some((g) => g && g.types.length > 1);
  return `
      <h2 class="ranks__title" id="ranks-title">점수로 본 다른 꽃</h2>
      ${tied ? '<p class="ranks__note">점수가 같은 꽃은 공동 순위로 보여 드려요.</p>' : ''}
      ${second ? `<div class="ranks__group"><p class="ranks__label">두 번째로 가까운 꽃</p><ul class="ranks__list">${rows(second, false)}</ul></div>` : ''}
      ${bottom.length ? `<div class="ranks__group"><p class="ranks__label">가장 거리가 먼 꽃</p><ul class="ranks__list">${bottom.map((g) => rows(g, true)).join('')}</ul></div>` : ''}`;
}

function renderResult() {
  const type = state.resultType;
  const r = RESULTS[type];

  el.resultImage.src = `/${r.image}`;
  el.resultImage.alt = `${r.plant} 일러스트`;
  el.resultLatin.textContent = r.latin;
  el.resultTitle.textContent = resultTitle(type);
  el.resultKeywords.innerHTML = keywordsOf(type).map((w) => `<li>${escapeHTML(w)}</li>`).join('');
  el.resultQuote.innerHTML = linesToHTML(r.tagline);
  el.report.innerHTML = reportMarkup(r);
  el.ranks.innerHTML = ranksMarkup(type);
  el.ranks.classList.remove('is-visible');

  showScreen('result');
  restartAnimation(el.resultScreen, 'is-revealing');
  observeReveals();
  focusHeading(el.resultTitle);
  prepareStory(type);
}

let revealObserver = null;
function observeReveals() {
  const nodes = el.resultScreen.querySelectorAll('.reveal');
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
    { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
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
    imageSrc: `/${r.image}`,
    logoSrc: '/assets/brand/about-logo-ivory.svg',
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
  return `about-flower-${slug}.png`;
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
  const name = RESULTS[state.resultType].name;
  const text = `나의 마음을 닮은 식물은 '${title}'${copulaFor(name)}.\n당신의 마음을 닮은 식물은 무엇일까요?`;
  try {
    const outcome = await shareLink({ title: '나는 어떤 꽃일까요? · ABout', text, url: `${location.origin}/` });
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
  state.rounds = [];
  state.picks = [];
  invalidateResult();
  go('intro');
}

/* =========================================================
   클릭·키 입력 연결
   ========================================================= */
const actions = {
  start: startTest,
  back,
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

// PC: 숫자 키로 답 고르기, Backspace로 이전 화면
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !el.sheet.hidden) {
    closeSheet();
    return;
  }
  if (!el.sheet.hidden || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (event.target.closest?.('input, textarea, [contenteditable="true"]')) return;
  const screen = appRoot.dataset.view;
  const lists = { question: el.answers, keywords: el.tiles, tiebreak: el.tiebreakOptions };

  if (/^[1-9]$/.test(event.key) && lists[screen]) {
    const items = lists[screen].querySelectorAll('.option, .tile');
    const item = items[Number(event.key) - 1];
    if (!item) return;
    event.preventDefault();
    item.focus({ preventScroll: true });
    item.click();
    return;
  }
  if (event.key === 'Backspace' && lists[screen]) {
    const back = document.querySelector(`[data-screen="${screen}"]:not([hidden]) [data-action="back"]`);
    if (!back) return;
    event.preventDefault();
    back.click();
  }
});

/* =========================================================
   시작
   ========================================================= */
history.replaceState({ app: APP, step: 'intro' }, '');
render('intro');
