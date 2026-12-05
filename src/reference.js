import { siteIcon } from './site-icons.js';

const referenceBody = document.querySelector('.reference-body');
const filter = referenceBody.querySelector('[data-page-filter]');
if (filter) {
  const items = [...referenceBody.querySelectorAll('[data-page-item]')];
  const status = referenceBody.querySelector('[data-page-count]');
  filter.addEventListener('input', () => {
    const search = filter.value.trim().toLocaleLowerCase();
    let count = 0;
    for (const item of items) {
      item.hidden = !item.textContent.toLocaleLowerCase().includes(search);
      count += Number(!item.hidden);
    }
    status.textContent = count + (count === 1 ? ' result' : ' results');
  });
}

const onboarding = referenceBody.querySelector('.onboarding');
if (onboarding) {
  const screens = [...onboarding.querySelectorAll('[data-onboarding-screen]')];
  function show(index) {
    screens.forEach((screen, position) => { screen.hidden = position !== index; });
    screens[index].querySelector('h1').focus();
  }
  onboarding.querySelectorAll('[data-onboarding-next]').forEach(button => button.addEventListener('click', () => show(Number(button.dataset.onboardingNext))));
}

for (const list of referenceBody.querySelectorAll('[role=tablist]')) {
  const tabs = [...list.querySelectorAll('[role=tab][aria-controls]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  if (!panels.length || panels.some(panel => !panel)) continue;
  function select(selected, moveFocus) {
    tabs.forEach((tab, index) => {
      const active = index === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[index].hidden = !active;
      if (active && moveFocus) tab.focus();
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index, false));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      select((index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length, true);
    });
  });
}

const photos = [...referenceBody.querySelectorAll('[data-reference-photo]')];
if (photos.length) {
  const dialog = document.createElement('dialog');
  dialog.id = 'reference-image-dialog';
  dialog.setAttribute('aria-label', 'Project photo');
  const close = document.createElement('button');
  close.className = 'close';
  close.innerHTML = siteIcon('close');
  close.setAttribute('aria-label', 'Close photo');
  close.addEventListener('click', () => dialog.close());
  const image = document.createElement('img');
  dialog.append(close, image);
  document.body.append(dialog);
  for (const photo of photos) photo.addEventListener('click', () => {
    image.src = photo.querySelector('img').src;
    image.alt = photo.textContent.trim();
    dialog.showModal();
  });
}

for (const chart of referenceBody.querySelectorAll('.wealth-chart')) {
  const segments = [...chart.querySelectorAll('[data-allocation-segment]')];
  const highlight = active => {
    chart.toggleAttribute('data-active', active != null);
    segments.forEach(segment => segment.classList.toggle('is-active', segment.dataset.allocationSegment === active));
  };
  for (const item of chart.querySelectorAll('[data-allocation-legend]')) {
    item.addEventListener('pointerenter', () => highlight(item.dataset.allocationLegend));
    item.addEventListener('pointerleave', () => highlight(null));
    item.addEventListener('focus', () => highlight(item.dataset.allocationLegend));
    item.addEventListener('blur', () => highlight(null));
  }
}

for (const explorer of referenceBody.querySelectorAll('[data-impact-explorer]')) {
  const projects = [...explorer.querySelectorAll('[data-impact-project]')];
  const choices = [...explorer.querySelectorAll('[data-impact-select]')];
  for (const choice of choices) {
    choice.addEventListener('click', () => {
      for (const project of projects) project.hidden = choice.dataset.impactSelect !== project.dataset.impactProject;
      for (const option of choices) option.setAttribute('aria-pressed', String(option === choice));
    });
  }
}

for (const chart of referenceBody.querySelectorAll('[data-production-chart]')) {
  const bars = [...chart.querySelectorAll('[data-production-bar]')];
  for (const bar of bars) {
    const select = () => {
      bars.forEach(item => item.setAttribute('aria-pressed', String(item === bar)));
      chart.querySelector('[data-production-month]').textContent = bar.dataset.month;
      chart.querySelector('[data-production-value]').textContent = bar.dataset.value + ' MWh';
    };
    bar.addEventListener('focus', select);
    bar.addEventListener('pointerenter', select);
    bar.addEventListener('click', select);
  }
}

for (const card of referenceBody.querySelectorAll('.mui-1lmq1wp:has(.mui-10russg)')) {
  card.classList.add('partner-profile');
  card.tabIndex = 0;
  const heading = card.querySelector('h3');
  if (heading) card.setAttribute('aria-label', heading.textContent.trim() + ' profile');
  const social = card.querySelector('a[aria-label*="LinkedIn"]');
  if (social) social.innerHTML = siteIcon('arrow-up-right');
  const readMore = card.querySelector('.mui-1usbpm0');
  if (readMore) {
    const button = document.createElement('button');
    button.className = 'partner-read-more';
    button.type = 'button';
    button.setAttribute('aria-expanded','false');
    button.textContent = 'Read More';
    readMore.replaceWith(button);
    button.addEventListener('click', () => {
      const expanded = card.toggleAttribute('data-partner-expanded');
      button.setAttribute('aria-expanded',String(expanded));
      button.textContent = expanded ? 'Read Less' : 'Read More';
    });
  }
  card.addEventListener('click', event => {
    if (!event.target.closest('a,button')) card.focus();
  });
  card.addEventListener('keydown', event => {
    if (event.key === 'Escape') card.blur();
  });
}
