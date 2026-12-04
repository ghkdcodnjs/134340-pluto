const navigation = document.querySelector('#navigation');
const menuButton = document.querySelector('.toggle');
const sections = [...document.querySelectorAll('main > section')];
const detailScreens = [...document.querySelectorAll('[data-route]')];

function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  menuButton.textContent = open ? '×' : '☰';
}

function showRoute(moveFocus = false) {
  const route = location.hash.slice(1);
  const [sectionId] = route.split('/');
  const section = sections.find(item => item.id === sectionId) || sections[0];
  const detail = detailScreens.find(item => item.dataset.route === route);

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
    window.scrollTo(0, 0);
  }
}

menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
navigation.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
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
for (const button of comparison.querySelectorAll('[data-column]')) {
  button.addEventListener('click', () => {
    const selected = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(selected));
    button.closest('th').classList.toggle('selected', selected);
    for (const row of comparison.tBodies[0].rows) {
      const cell = row.cells[Number(button.dataset.column)];
      cell.classList.toggle('selected', selected);
      cell.firstElementChild.hidden = !selected;
    }
  });
}
