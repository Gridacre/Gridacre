(() => {
  if (window.self !== window.top) return;
  let rail = null;
  let scheduled = false;

  function update() {
    scheduled = false;
    const hero = location.pathname === '/' && document.querySelector('.site main .gridacre-energy-hero');
    if (!hero) {
      rail?.removeAttribute('data-home-rail');
      rail = null;
      return;
    }
    const cards = [...hero.closest('main').querySelectorAll('[data-gridacre-card-irr]')];
    // Only opt in when the public cards share a single collection.
    const branches = cards.map(card => {
      let item = card;
      while (item.parentElement && item.parentElement.querySelectorAll('[data-gridacre-card-irr]').length === 1) item = item.parentElement;
      return item;
    });
    const candidate = branches.length > 1 && branches.every(item => item.parentElement === branches[0].parentElement)
      ? branches[0].parentElement : null;
    if (rail !== candidate) {
      rail?.removeAttribute('data-home-rail');
      rail = candidate;
      rail?.setAttribute('data-home-rail', '');
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  const root = document.querySelector('#root');
  if (!root) return;
  new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === Node.ELEMENT_NODE))) schedule();
  }).observe(root, { childList: true, subtree: true });
  addEventListener('popstate', schedule);
  schedule();
})();
