import { siteIcon } from './site-icons.js';

const header = document.querySelector('.topbar');
const toggle = document.querySelector('.nav-toggle');
const resources = document.querySelector('.resource');
const motion = matchMedia('(prefers-reduced-motion: no-preference)').matches;
const retirement = document.querySelector('.retirement');
const investmentStack = retirement?.querySelector('.investment-stack');

function updateScroll() {
  header.classList.toggle('scrolled', scrollY > 50);
}
let pending = false;
addEventListener('scroll', () => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    updateScroll();
    pending = false;
  });
}, { passive: true });
updateScroll();

function closeMenu() {
  header.classList.remove('menu-open');
  toggle.setAttribute('aria-expanded', 'false');
  resources.open = false;
}
toggle.addEventListener('click', () => {
  if (header.classList.contains('menu-open')) closeMenu();
  else {
    header.classList.add('menu-open');
    toggle.setAttribute('aria-expanded', 'true');
  }
});
document.querySelectorAll('#main-nav a, #main-nav .nav-mobile-action').forEach(link => link.addEventListener('click', closeMenu));
if (location.protocol === 'about:') {
  document.querySelectorAll('a[href^="/#"], a[href^="#"]').forEach(link => link.addEventListener('click', event => {
    const id = link.getAttribute('href').split('#')[1];
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView();
  }));
}
document.addEventListener('click', event => {
  if (!header.contains(event.target)) closeMenu();
  if (!resources.contains(event.target)) resources.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !dialog.open) closeMenu();
});

const trendPanel = document.querySelector('.trend-panel');
trendPanel?.querySelectorAll('.trend').forEach((card, index) => {
  const activateCard = () => { trendPanel.dataset.active = index === 0 ? 'left' : 'right'; };
  card.addEventListener('pointerenter', activateCard);
  card.addEventListener('focusin', activateCard);
});
trendPanel?.addEventListener('pointerleave', () => { if (!trendPanel.matches(':focus-within')) delete trendPanel.dataset.active; });
trendPanel?.addEventListener('focusout', event => { if (!trendPanel.contains(event.relatedTarget)) delete trendPanel.dataset.active; });
document.querySelectorAll('[data-tags]').forEach(list => {
  const labels = list.textContent.split('·').map(label => label.trim()).filter(Boolean);
  list.replaceChildren(...labels.map(label => {
    const item = document.createElement('span');
    item.innerHTML = siteIcon('check');
    item.append(' ', label);
    return item;
  }));
});
if (investmentStack) {
  const positions = [
    { top: 29, scale: 1, opacity: 1, order: 4 },
    { top: 73, scale: .9, opacity: .87, order: 3 },
    { top: 116, scale: .81, opacity: .69, order: 2 },
    { top: -14, scale: .87, opacity: .7, order: 1 }
  ];
  const cards = [...investmentStack.children];
  let index = 0;
  function drawStack() {
    cards.forEach((card, offset) => {
      const layout = positions[(offset - index + cards.length) % cards.length];
      card.style.setProperty('--stack-top', layout.top + 'px');
      card.style.setProperty('--stack-scale', layout.scale);
      card.style.setProperty('--stack-opacity', layout.opacity);
      card.style.setProperty('--stack-order', layout.order);
    });
  }
  drawStack();
  if (motion) {
    const stackObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      stackObserver.disconnect();
      requestAnimationFrame(() => {
        index = 1;
        drawStack();
      });
    }, { threshold: .45 });
    stackObserver.observe(investmentStack);
  }
}

if (motion) {
  document.body.classList.add('motion');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('shown');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.05 });
  document.querySelectorAll('.reveal').forEach(item => observer.observe(item));

  const counterObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      counterObserver.unobserve(target);
      const text = target.textContent;
      const match = text.match(/^(\D*)(\d[\d,]*(?:\.\d+)?)(\D*)$/);
      if (!match) continue;
      const value = Number(match[2].replaceAll(',', ''));
      const decimal = match[2].split('.')[1]?.length ?? 0;
      const start = performance.now();
      function tick(now) {
        const progress = Math.min(1, (now - start) / 1050);
        const eased = 1 - (1 - progress) ** 3;
        target.textContent = progress === 1 ? text : match[1] + (value * eased).toFixed(decimal) + match[3];
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
  }, { threshold: .4 });
  document.querySelectorAll('[data-count]').forEach(item => counterObserver.observe(item));
}

const tabs = [...document.querySelectorAll('.steps [role=tab]')];
function activate(index, focus = false) {
  tabs.forEach((tab, position) => {
    const active = index === position;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    if (active && focus) tab.focus();
  });
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activate(index));
  tab.addEventListener('keydown', event => {
    const positions = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowDown: (index + 1) % tabs.length, ArrowUp: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (Object.hasOwn(positions, event.key)) {
      event.preventDefault();
      activate(positions[event.key], true);
    }
  });
});

const dialog = document.querySelector('#site-dialog');
const title = dialog.querySelector('#dialog-title');
const copy = dialog.querySelector('#dialog-copy');
const extra = dialog.querySelector('#dialog-extra');
const descriptions = {
  metric1: 'Total capital invested in projects.',
  metric2: 'Internal rate of return accounts for the size and timing of cash flows. Past performance does not guarantee future results.',
  metric3: 'Total generating capacity, measured in megawatts.',
  performance: 'This comparison shows historical results. Past performance does not guarantee future results.',
  trend1: 'Energy infrastructure includes assets such as solar projects that produce electricity over a long operating life.',
  trend2: 'Private markets include investments made outside public stock exchanges, such as private equity, private credit, and infrastructure.'
};
document.querySelectorAll('[data-modal]').forEach(button => {
  button.addEventListener('click', () => {
    const mode = button.dataset.modal;
    title.textContent = button.querySelector('span')?.firstChild?.textContent.trim()
      || button.getAttribute('aria-label')
      || button.firstChild.textContent.trim();
    copy.textContent = descriptions[mode] || '';
    copy.hidden = !copy.textContent;
    extra.replaceChildren();
    dialog.toggleAttribute('data-contact-open', mode === 'contact');
    if (mode === 'contact') {
      const saved = dialog.dataset.contactEmail || '';
      const email = /^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(saved) ? saved : 'support@gridacre.xyz';
      copy.textContent = 'How would you like to connect?';
      copy.hidden = false;
      const options = [
        ['Send an Email', email, 'mail', 'Gridacre inquiry']
      ];
      const cards = document.createElement('div');
      cards.className = 'contact-options';
      for (const [label, note, icon, subject] of options) {
        const link = document.createElement('a');
        link.href = 'mailto:' + email + '?subject=' + encodeURIComponent(subject);
        const symbol = document.createElement('i');
        symbol.innerHTML = siteIcon(icon);
        const name = document.createElement('strong');
        name.textContent = label;
        const description = document.createElement('span');
        description.textContent = note;
        link.append(symbol, name, description);
        cards.append(link);
      }
      extra.append(cards);
    }
    if (['video', 'africaVideo', 'referenceVideo'].includes(mode)) {
      const source = mode === 'referenceVideo' ? button.dataset.video : mode === 'africaVideo'
        ? 'https://res.cloudinary.com/energea/video/upload/c_scale,q_auto,w_1280/v1/energea/portfolios/videos/rlbfumxlfh56vjm8tcov.mp4'
        : 'https://res.cloudinary.com/energea/video/upload/c_scale,w_1280/q_auto/f_auto/v1/energea/global-videos/l4ztljjgd0fb0tljlvuq.mp4';
      const link = document.createElement('a');
      link.href = source;
      link.target = '_blank';
      link.rel = 'noopener';
      link.className = 'cta green';
      link.innerHTML = 'Watch source video ' + siteIcon('arrow-up-right');
      extra.append(link);
    }
    dialog.showModal();
  });
});
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => extra.replaceChildren());
