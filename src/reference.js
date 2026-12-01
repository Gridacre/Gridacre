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
  close.textContent = '×';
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
