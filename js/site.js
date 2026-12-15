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

const plutoTabImages = {
  home: '#home .hero',
  history: '#history .history-pluto',
  moons: '#moons .system .center',
  structure: '#structure .cutaway img',
};
const siteHeader = document.querySelector('header');
let plutoTransition;

function cancelPlutoTransition() {
  plutoTransition?.abort();
}

function tabFadeElements(section, image) {
  const elements = [siteHeader];
  for (let node = image; node !== section; node = node.parentElement) {
    elements.push(...[...node.parentElement.children].filter(sibling => sibling !== node));
  }
  return elements;
}

function switchPlutoTab(destination) {
  const current = sections.find(section => section.classList.contains('is-current'));
  const route = destination.hash.slice(1);
  const sourceRoute = location.hash.slice(1) || 'home';
  const source = document.querySelector(plutoTabImages[current?.id] || ':not(*)');
  const target = document.querySelector(plutoTabImages[route] || ':not(*)');
  if (!source || !target || source === target || sourceRoute.includes('/') ||
      !source.complete || !source.naturalWidth || !source.animate ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return false;

  const start = source.getBoundingClientRect();
  if (!start.width || start.bottom <= 0 || start.top >= innerHeight) return false;

  const animations = [];
  const proxy = new Image();
  proxy.src = source.currentSrc || source.src;
  proxy.alt = '';
  proxy.setAttribute('aria-hidden', 'true');
  Object.assign(proxy.style, {
    position: 'fixed', inset: '0 auto auto 0', margin: '0', maxWidth: 'none',
    pointerEvents: 'none', zIndex: '999', transformOrigin: 'top left',
    width: start.width + 'px', height: start.height + 'px',
    objectFit: getComputedStyle(source).objectFit,
    transform: `translate(${start.left}px, ${start.top}px)`,
  });

  const controller = new AbortController();
  const cleanup = () => {
    for (const animation of animations) animation.cancel();
    proxy.remove();
    if (plutoTransition === controller) plutoTransition = undefined;
  };
  controller.signal.addEventListener('abort', cleanup, { once: true });
  plutoTransition = controller;

  const animate = (element, frames, duration, easing = 'ease-in-out') => {
    const animation = element.animate(frames, { duration, easing, fill: 'both' });
    animations.push(animation);
    return animation;
  };
  const hold = (element, styles) => animate(element, [styles, styles], 1);
  const navigate = () => {
    const oldURL = location.href;
    history.pushState(null, '', destination);
    window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL, newURL: location.href }));
  };

  async function run() {
    const outgoing = tabFadeElements(current, source);
    document.body.append(proxy);
    hold(source, { visibility: 'hidden' });
    await Promise.all(outgoing.map(element => animate(element, [{ opacity: getComputedStyle(element).opacity }, { opacity: 0 }], 200).finished));

    for (const animation of animations) animation.cancel();
    navigate();
    const end = target.getBoundingClientRect();
    if (!end.width || !end.height) return;

    const incoming = tabFadeElements(target.closest('section'), target);
    const hidden = incoming.map(element => hold(element, { opacity: 0 }));
    const hiddenTarget = hold(target, { visibility: 'hidden' });
    await animate(proxy, [
      { transform: proxy.style.transform },
      { transform: `translate(${end.left}px, ${end.top}px) scale(${end.width / start.width}, ${end.height / start.height})` },
    ], 650, 'cubic-bezier(.22,.75,.24,1)').finished;

    proxy.remove();
    hiddenTarget.cancel();
    for (const animation of hidden) animation.cancel();
    await Promise.all(incoming.map(element =>
      animate(element, [{ opacity: 0 }, { opacity: getComputedStyle(element).opacity }], 280).finished));
  }

  run().catch(() => {
    if (!controller.signal.aborted && location.hash !== destination.hash) navigate();
  }).finally(cleanup);
  return true;
}

window.addEventListener('popstate', cancelPlutoTransition);

menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!window.matchMedia('(max-width: 700px)').matches ||
      menuButton.getAttribute('aria-expanded') !== 'true') return;
  if (!navigation.contains(event.target) && !menuButton.contains(event.target)) {
    setMenu(false);
  }
});
document.addEventListener('click', event => {
  const link = event.target.closest('header a[href^="#"], #home .cta[href="#history"]');
  if (!link) return;
  event.preventDefault();
  setMenu(false);
  const destination = new URL(link.href);
  const wasTransitioning = Boolean(plutoTransition);
  cancelPlutoTransition();
  if (!wasTransitioning && switchPlutoTab(destination)) return;
  if (wasTransitioning) {
    location.hash = destination.hash;
    return;
  }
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
const timelineEvents = [...timeline.querySelectorAll('.event')];
let timelineFrame = 0;

function updateTimeline() {
  timelineFrame = 0;
  const bounds = timeline.getBoundingClientRect();
  if (!bounds.height) return;

  const scrollRoot = document.scrollingElement;
  const scrollRange = scrollRoot.scrollHeight - scrollRoot.clientHeight;
  const progress = scrollRange > 0
    ? Math.max(0, Math.min(1, scrollRoot.scrollTop / scrollRange))
    : 0;
  timeline.style.setProperty('--dot-progress', (progress * 100) + '%');

  for (const event of timelineEvents) {
    const summary = event.firstElementChild.getBoundingClientRect();
    const center = summary.top + summary.height / 2 - bounds.top;
    event.classList.toggle('is-passed', progress * bounds.height >= center);
  }
}

function scheduleTimeline() {
  if (!timelineFrame) timelineFrame = requestAnimationFrame(updateTimeline);
}

window.addEventListener('scroll', scheduleTimeline, { passive: true });
window.addEventListener('hashchange', scheduleTimeline);
window.addEventListener('resize', scheduleTimeline);
timeline.addEventListener('toggle', scheduleTimeline, true);
if ('ResizeObserver' in window) {
  const timelineResizeObserver = new ResizeObserver(scheduleTimeline);
  timelineResizeObserver.observe(timeline);
}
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

document.querySelector('.history-top-button').addEventListener('click', () => {
  window.scrollTo({
    top: 0,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
});
