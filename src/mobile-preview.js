const frame = document.querySelector('#phone-preview');
const width = document.querySelector('#phone-width');
const links = [...document.querySelectorAll('.mobile-review-pages a')];

width.addEventListener('change', () => {
  frame.parentElement.style.setProperty('--phone-width', Number(width.value) + 'px');
});

frame.addEventListener('load', () => {
  let page;
  try { page = frame.contentWindow.location.pathname; } catch { page = ''; }
  for (const link of links) {
    const active = link.pathname === page;
    if (active) {
      link.setAttribute('aria-current', 'page');
      frame.title = link.textContent + ' at phone width';
    } else {
      link.removeAttribute('aria-current');
    }
  }
});
