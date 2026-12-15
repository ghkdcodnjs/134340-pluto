// 페이지 진입과 새로고침 시 이전 스크롤 위치를 복원하지 않는다.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

function resetPageScroll() {
  window.scrollTo(0, 0);
}

// 해시 대상과 브라우저의 초기 위치 처리가 끝난 뒤에도 맨 위를 유지한다.
window.addEventListener('pageshow', () => {
  requestAnimationFrame(() => requestAnimationFrame(resetPageScroll));
});

const navigation = document.querySelector('#navigation');
const menuButton = document.querySelector('.toggle');
const sections = [...document.querySelectorAll('main > section')];
const detailScreens = [...document.querySelectorAll('[data-route]')];

function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  menuButton.textContent = open ? '×' : '☰';
}

// 제목의 원을 매번 다른 순서로 점멸시킨다.
function prepareHomeSignals() {
  const title = document.querySelector('#home h1');
  const dots = [...title.querySelectorAll('.title-dots circle')];
  const order = dots.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  dots.forEach((dot, index) => {
    dot.style.setProperty('--signal-delay', (order[index] / Math.max(1, dots.length - 1) * 3.45).toFixed(3) + 's');
    dot.classList.toggle('signal-bright', Math.random() < .22);
  });
  title.classList.add('signals-ready');
}

function showRoute(moveFocus = false) {
  const route = location.hash.slice(1);
  const [sectionId] = route.split('/');
  const section = sections.find(item => item.id === sectionId) || sections[0];
  const detail = detailScreens.find(item => item.dataset.route === route);
  if (section.id === 'home' && !section.classList.contains('is-current')) prepareHomeSignals();

  for (const item of sections) item.classList.toggle('is-current', item === section);
  for (const item of detailScreens) item.hidden = item !== detail;
  for (const link of navigation.querySelectorAll('a')) {
    if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  document.querySelector('.system').hidden = detail?.closest('section').id === 'moons';
  document.querySelector('.structure-overview').hidden = detail?.closest('section').id === 'structure';
  setMenu(false);

  if (moveFocus) {
    const target = detail?.querySelector('h2') || section;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    resetPageScroll();
    requestAnimationFrame(resetPageScroll);
  }
}

menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!window.matchMedia('(max-width: 700px)').matches ||
      menuButton.getAttribute('aria-expanded') !== 'true') return;
  if (!navigation.contains(event.target) && !menuButton.contains(event.target)) {
    setMenu(false);
  }
});
document.querySelector('header').addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  event.preventDefault();
  setMenu(false);
  const destination = new URL(link.href);
  destination.searchParams.set('_reload', String(Date.now()));
  window.location.assign(destination.href);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuButton.focus();
  }
});
window.addEventListener('hashchange', () => showRoute(true));
document.documentElement.classList.add('has-routing');
showRoute();

const comparison = document.querySelector('#compare table');
comparison.tHead.addEventListener('click', event => {
  const headerCell = event.target.closest('th');
  const button = headerCell?.querySelector('[data-column]');
  if (!button) return;
  const selected = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', String(selected));
  headerCell.classList.toggle('selected', selected);
  for (const row of comparison.tBodies[0].rows) {
    const cell = row.cells[Number(button.dataset.column)];
    cell.classList.toggle('selected', selected);
    cell.firstElementChild.hidden = !selected;
  }
});

const timeline = document.querySelector('.timeline');
const header = document.querySelector('header');
const timelineHeading = timeline.querySelector(':scope > h2');
const timelineDot = timeline.querySelector('.timeline-dot');
const timelineSummaries = [...timeline.querySelectorAll('summary')];
const timelineMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let timelineFrame = 0;
let timelineAnchorY = null;
let dotPosition = null;
let trailPosition = null;
let lastTimelineFrame = 0;

function updateTimeline(now) {
  timelineFrame = 0;
  const bounds = timeline.getBoundingClientRect();
  if (!bounds.height) {
    dotPosition = trailPosition = timelineAnchorY = null;
    lastTimelineFrame = 0;
    return;
  }
  const heading = timelineHeading.getBoundingClientRect();
  const headingCenter = heading.top + heading.height / 2;
  if (timelineAnchorY === null) {
    timelineAnchorY = Math.max(header.getBoundingClientRect().bottom + 12,
      Math.min(headingCenter, window.innerHeight * .55));
  }
  const start = headingCenter - bounds.top;
  const target = Math.min(bounds.height - 8, Math.max(start, timelineAnchorY - bounds.top));
  const elapsed = lastTimelineFrame ? Math.min(50, now - lastTimelineFrame) : 16;
  lastTimelineFrame = now;
  if (dotPosition === null || timelineMotion.matches) dotPosition = target;
  else dotPosition += (target - dotPosition) * (1 - Math.exp(-elapsed / 105));
  if (trailPosition === null || timelineMotion.matches) trailPosition = dotPosition;
  else trailPosition += (dotPosition - trailPosition) * (1 - Math.exp(-elapsed / 180));

  const screenY = bounds.top + dotPosition;
  let glow = 0;
  for (const summary of timelineSummaries) {
    const rect = summary.getBoundingClientRect();
    const distance = Math.abs(screenY - (rect.top + rect.height / 2));
    const reach = Math.max(38, rect.height * .45);
    glow = Math.max(glow, Math.max(0, 1 - distance / reach));
  }
  const progress = Math.max(0, Math.min(1, dotPosition / Math.max(1, bounds.height - 8)));
  const trailOffset = trailPosition - dotPosition;
  timelineDot.style.setProperty('--dot-y', dotPosition.toFixed(2) + 'px');
  timelineDot.style.setProperty('--dot-size', (8 + progress * 7).toFixed(2) + 'px');
  timelineDot.style.setProperty('--dot-glow', glow.toFixed(3));
  timelineDot.style.setProperty('--trail-offset', trailOffset.toFixed(2) + 'px');
  timelineDot.style.setProperty('--trail-opacity', Math.min(.32, Math.abs(trailOffset) / 35).toFixed(3));

  if (!timelineMotion.matches && (Math.abs(target - dotPosition) > .1 || Math.abs(trailOffset) > .1)) {
    scheduleTimeline();
  } else {
    lastTimelineFrame = 0;
  }
}

function scheduleTimeline() {
  if (!timelineFrame) timelineFrame = requestAnimationFrame(updateTimeline);
}

function resetTimeline() {
  timelineAnchorY = dotPosition = trailPosition = null;
  lastTimelineFrame = 0;
  scheduleTimeline();
}

window.addEventListener('scroll', scheduleTimeline, { passive: true });
window.addEventListener('hashchange', resetTimeline);
window.addEventListener('resize', resetTimeline);
timelineMotion.addEventListener('change', resetTimeline);
timeline.addEventListener('toggle', scheduleTimeline, true);
if ('ResizeObserver' in window) {
  const timelineResizeObserver = new ResizeObserver(scheduleTimeline);
  timelineResizeObserver.observe(timeline);
}
document.fonts?.ready.then(resetTimeline);
scheduleTimeline();

document.addEventListener('click', event => {
  const control = event.target.closest('.hotspot[data-topic], .spectrum-trigger[data-topic]');
  const detail = control?.closest('.detail-screen');
  if (!detail) return;

  const show = control.getAttribute('aria-pressed') !== 'true';
  for (const button of detail.querySelectorAll('.hotspot[data-topic], .spectrum-trigger[data-topic]')) {
    const selected = show && button === control;
    button.setAttribute('aria-pressed', String(selected));
    if (button.classList.contains('hotspot')) {
      button.querySelector('.hotspot-symbol').textContent = selected ? '−' : '+';
      const label = button.getAttribute('aria-label');
      if (label) button.setAttribute('aria-label', label.replace(/설명 (보기|닫기)$/, selected ? '설명 닫기' : '설명 보기'));
    }
  }
  for (const panel of detail.querySelectorAll('[data-topic-panel]')) {
    panel.hidden = !show || panel.dataset.topicPanel !== control.dataset.topic;
  }
});

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// 숫자의 원래 위치와 폭을 유지하면서 글자만 바꾼다.
function animateMetric(value) {
  value.setAttribute('aria-label', value.textContent.trim());
  const walker = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const slots = [];
  for (const node of nodes) {
    if (!/[0-9⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(node.data)) continue;
    const fragment = document.createDocumentFragment();
    for (const character of node.data) {
      if (!/[0-9⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(character)) {
        fragment.append(document.createTextNode(character));
        continue;
      }
      const slot = document.createElement('span');
      slot.className = 'metric-digit-slot';
      slot.setAttribute('aria-hidden', 'true');
      const reference = document.createElement('span');
      reference.className = 'metric-digit-reference';
      reference.textContent = character;
      const output = document.createElement('span');
      output.className = 'metric-digit-output';
      slot.append(reference, output);
      fragment.append(slot);
      slots.push({ slot, output, character });
    }
    node.replaceWith(fragment);
  }
  const start = performance.now();
  let lastTick = -1;
  function draw(now) {
    const elapsed = now - start;
    const active = Math.floor(elapsed / 500) - 1;
    if (reducedMotion.matches || active >= slots.length) {
      for (const { slot, character } of slots) slot.replaceWith(document.createTextNode(character));
      return;
    }
    const tick = Math.floor(elapsed / 65);
    if (tick !== lastTick) {
      slots.forEach(({ output, character }, index) => {
        const pool = /[0-9]/.test(character) ? '0123456789' : '⁰¹²³⁴⁵⁶⁷⁸⁹';
        output.textContent = index < active ? character
          : index === active ? pool[Math.floor(Math.random() * pool.length)] : '';
      });
      lastTick = tick;
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

const metricValues = [...document.querySelectorAll('#numbers .metric-number')];
if (!reducedMotion.matches && 'IntersectionObserver' in window) {
  const metricObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio < .25) continue;
      metricObserver.unobserve(entry.target);
      animateMetric(entry.target);
    }
  }, { threshold: [.25], rootMargin: '-' + Math.ceil(header.offsetHeight) + 'px 0px -12% 0px' });
  for (const value of metricValues) metricObserver.observe(value);
} else if (!reducedMotion.matches) {
  const animateVisibleMetrics = () => {
    for (const value of metricValues) {
      if (value.dataset.animated) continue;
      const rect = value.getBoundingClientRect();
      if (rect.top < header.offsetHeight || rect.bottom > window.innerHeight * .88) continue;
      value.dataset.animated = 'true';
      animateMetric(value);
    }
  };
  window.addEventListener('scroll', animateVisibleMetrics, { passive: true });
  window.addEventListener('resize', animateVisibleMetrics);
  animateVisibleMetrics();
}

const metricRows = [...document.querySelectorAll('#numbers .metric-row')];
for (const row of metricRows) {
  const reference = row.querySelector('.metric-medium:first-child, .metric-small:nth-child(3)');
  if (!reference) continue;

  const matchCardWidth = () => {
    const width = reference.getBoundingClientRect().width;
    if (width > 0) row.style.setProperty('--matched-card-width', width + 'px');
  };

  matchCardWidth();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(matchCardWidth);
    observer.observe(reference);
  } else {
    window.addEventListener('resize', matchCardWidth);
  }
}

// 모바일 상세 화살표를 각 이미지의 세로 중앙에 맞춘다.
const mobileDetails = window.matchMedia('(max-width: 700px)');
let arrowFrame = 0;
let observedVisual = null;
const detailPositionObserver = new ResizeObserver(scheduleDetailArrows);

function positionDetailArrows() {
  arrowFrame = 0;
  const screen = detailScreens.find(item => !item.hidden && /^(moons|structure)\//.test(item.dataset.route));
  const visual = screen?.querySelector('.hotspot-image, .air-composition-stage, .moon-magnifier, .detail-visual > img');
  if (observedVisual !== visual) {
    detailPositionObserver.disconnect();
    observedVisual = visual || null;
    if (visual) {
      detailPositionObserver.observe(visual);
      detailPositionObserver.observe(screen);
    }
  }
  if (!mobileDetails.matches || !visual) return;
  const imageBounds = visual.getBoundingClientRect();
  const screenBounds = screen.getBoundingClientRect();
  if (imageBounds.height) {
    screen.style.setProperty('--detail-image-center', (imageBounds.top - screenBounds.top + imageBounds.height / 2) + 'px');
  }
}

function scheduleDetailArrows() {
  if (!arrowFrame) arrowFrame = requestAnimationFrame(positionDetailArrows);
}

window.addEventListener('hashchange', scheduleDetailArrows);
window.addEventListener('resize', scheduleDetailArrows);
mobileDetails.addEventListener('change', scheduleDetailArrows);
document.addEventListener('load', event => {
  if (event.target instanceof HTMLImageElement) scheduleDetailArrows();
}, true);
scheduleDetailArrows();

// 일대기 제목은 전체 높이를 유지하면서 글자 단위로 4초 동안 표시한다.
const historyTitle = document.querySelector('#history .timeline > h2');
const typingMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const historyTitleText = historyTitle.textContent.trim();
const historyTimeline = historyTitle.closest('.timeline');
let typingFrame = 0;
let typingOutput = null;
let typingCaret = null;

function stopHistoryTyping() {
  historyTimeline.classList.remove('is-typed');
  if (typingFrame) cancelAnimationFrame(typingFrame);
  typingFrame = 0;
  if (typingOutput) typingOutput.data = historyTitleText;
  if (typingCaret) typingCaret.remove();
}

function startHistoryTyping() {
  stopHistoryTyping();
  if (location.hash !== '#history') return;
  if (typingMotion.matches) {
    historyTimeline.classList.add('is-typed');
    return;
  }
  if (!typingOutput) {
    historyTitle.textContent = '';
    historyTitle.classList.add('timeline-title-typing');
    historyTitle.setAttribute('aria-label', historyTitleText);
    const reference = document.createElement('span');
    reference.className = 'timeline-title-reference';
    reference.setAttribute('aria-hidden', 'true');
    reference.textContent = historyTitleText;
    const output = document.createElement('span');
    output.className = 'timeline-title-output';
    output.setAttribute('aria-hidden', 'true');
    typingOutput = document.createTextNode('');
    output.append(typingOutput);
    typingCaret = document.createElement('span');
    typingCaret.className = 'timeline-caret';
    historyTitle.append(reference, output);
  }
  const output = typingOutput.parentElement;
  typingOutput.data = '';
  output.append(typingCaret);
  const characters = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(historyTitleText)].map(part => part.segment)
    : Array.from(historyTitleText);
  let started;
  function typeFrame(now) {
    if (started === undefined) started = now;
    const count = Math.min(characters.length, Math.floor((now - started) / 4000 * characters.length));
    typingOutput.data = characters.slice(0, count).join('');
    if (count < characters.length) typingFrame = requestAnimationFrame(typeFrame);
    else {
      typingFrame = 0;
      typingCaret.remove();
      historyTimeline.classList.add('is-typed');
    }
  }
  typingFrame = requestAnimationFrame(typeFrame);
}

window.addEventListener('hashchange', startHistoryTyping);
typingMotion.addEventListener('change', startHistoryTyping);
startHistoryTyping();

// 위성 사진의 실제 표시 크기에 맞춰 확대 영역을 이동한다.
for (const figure of document.querySelectorAll('.moon-magnifier')) {
  const image = figure.querySelector('img');
  const lens = figure.querySelector('.moon-lens');
  figure.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const bounds = image.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (!bounds.width || !bounds.height || x < 0 || y < 0 || x > bounds.width || y > bounds.height) return;
    const zoom = 2.5;
    const radius = lens.offsetWidth / 2;
    lens.style.left = x + 'px';
    lens.style.top = y + 'px';
    lens.style.backgroundImage = 'url("' + image.currentSrc + '")';
    lens.style.backgroundSize = bounds.width * zoom + 'px ' + bounds.height * zoom + 'px';
    lens.style.backgroundPosition = (radius - x * zoom) + 'px ' + (radius - y * zoom) + 'px';
    figure.classList.add('is-magnifying');
  });
  figure.addEventListener('pointerleave', () => figure.classList.remove('is-magnifying'));
  figure.addEventListener('pointercancel', () => figure.classList.remove('is-magnifying'));
}

// 포인터 이동과 키보드 탐색의 포커스 표시를 구분한다.
document.addEventListener('pointerdown', () => {
  document.documentElement.classList.add('pointer-navigation');
}, true);
document.addEventListener('keydown', () => {
  document.documentElement.classList.remove('pointer-navigation');
}, true);
