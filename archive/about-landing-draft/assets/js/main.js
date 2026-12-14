document.documentElement.classList.add('js');

/* 히어로 인사말 넘기기 (자동 재생 없음) */
(function heroSlides() {
  const slides = document.querySelectorAll('[data-slide]');
  const dots = document.querySelectorAll('.dot');
  if (!slides.length || slides.length !== dots.length) return;

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      slides.forEach((s, j) => { s.hidden = j !== i; });
      dots.forEach((d, j) => {
        d.classList.toggle('is-active', j === i);
        d.setAttribute('aria-pressed', String(j === i));
      });
    });
  });
})();

/* 작업 목록 탭 */
(function works() {
  const tabs = Array.from(document.querySelectorAll('.work-list [role="tab"]'));
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const current = document.querySelector('[data-current]');
  const total = document.querySelector('[data-total]');
  if (!tabs.length) return;
  if (total) total.textContent = tabs.length;

  let index = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  if (index < 0) index = 0;

  function select(i, focus) {
    index = (i + tabs.length) % tabs.length;
    tabs.forEach((t, j) => {
      const on = j === index;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (panels[j]) panels[j].hidden = !on;
    });
    if (current) current.textContent = index + 1;
    if (focus) tabs[index].focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (e) => {
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (e.key in keys) { e.preventDefault(); select(index + keys[e.key], true); }
      if (e.key === 'Home') { e.preventDefault(); select(0, true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
    });
  });

  document.querySelectorAll('.work-nav [data-step]').forEach((btn) => {
    btn.addEventListener('click', () => select(index + Number(btn.dataset.step)));
  });
})();

/* 스크롤 등장 */
(function reveal() {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  items.forEach((el) => io.observe(el));
})();
