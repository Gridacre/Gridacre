const dashboard = document.querySelector('.dashboard-page, .light-dashboard');

if (dashboard) {
  function selectOption(attribute, panelAttribute, selected) {
    for (const button of dashboard.querySelectorAll('[' + attribute + ']')) {
      button.setAttribute('aria-pressed', String(button.getAttribute(attribute) === selected));
    }
    for (const panel of dashboard.querySelectorAll('[' + panelAttribute + ']')) {
      panel.hidden = panel.getAttribute(panelAttribute) !== selected;
    }
  }

  if (dashboard.querySelector('.desktop-dashboard-summary')) {
    const desktop = matchMedia('(min-width:761px)');
    function enterDesktop() {
      if (!desktop.matches) return;
      selectOption('data-chart-mode', 'data-mode-panel', 'actual');
      selectOption('data-chart-period', 'data-period-panel', '7D');
    }
    enterDesktop();
    desktop.addEventListener('change', enterDesktop);
  }

  dashboard.addEventListener('click', event => {
    const trigger = event.target.closest('[data-dashboard-dialog], [data-chart-mode], [data-chart-period], [data-wallet-option]');
    if (!trigger) return;
    if (trigger.dataset.dashboardDialog) {
      if (trigger.dataset.walletTarget) {
        selectOption('data-wallet-option', 'data-wallet-panel', trigger.dataset.walletTarget);
      }
      const openSheet = trigger.closest('.dashboard-dialog');
      const sheet = document.getElementById(trigger.dataset.dashboardDialog);
      if (openSheet === sheet) return;
      openSheet?.close();
      sheet?.showModal();
    } else if (trigger.dataset.chartMode) {
      selectOption('data-chart-mode', 'data-mode-panel', trigger.dataset.chartMode);
    } else if (trigger.dataset.walletOption) {
      selectOption('data-wallet-option', 'data-wallet-panel', trigger.dataset.walletOption);
    } else {
      selectOption('data-chart-period', 'data-period-panel', trigger.dataset.chartPeriod);
    }
  });

  function openLinkedPanel() {
    const wallet = document.getElementById('wallet-sheet');
    if (wallet && location.hash === '#cash-balances' && !wallet.open) wallet.showModal();
    const history = document.getElementById('activity-history');
    if (history && location.hash === '#activity-history') history.open = true;
  }
  openLinkedPanel();
  window.addEventListener('hashchange', openLinkedPanel);

  for (const plot of dashboard.querySelectorAll('[data-performance-plot]')) {
    const range = plot.querySelector('[data-plot-inspect]');
    const detail = plot.querySelector('[data-plot-detail]');
    const points = [...plot.querySelector('[data-plot-data]').content.children];
    const cursor = plot.querySelector('[data-crosshair]');
    const dot = plot.querySelector('[data-point]');
    function showPoint() {
      const point = points[Number(range.value)];
      const { x, y, label } = point.dataset;
      range.setAttribute('aria-valuetext', label);
      detail.replaceChildren(point.cloneNode(true));
      cursor.setAttribute('d', 'M' + x + ' 18V294');
      dot.setAttribute('d', 'M' + (Number(x) - .01) + ' ' + y + 'h.02');
      cursor.removeAttribute('hidden');
      dot.removeAttribute('hidden');
      detail.hidden = false;
    }
    range.setAttribute('aria-valuetext', points[Number(range.value)].dataset.label);
    if (range.hasAttribute('data-plot-preview')) showPoint();
    range.addEventListener('input', showPoint);
    range.addEventListener('focus', showPoint);
    range.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || event.buttons) return;
      const bounds = range.getBoundingClientRect();
      const x = 9 + 503 * (event.clientX - bounds.left) / bounds.width;
      const closest = points.reduce((best, point, index) =>
        Math.abs(Number(point.dataset.x) - x) < Math.abs(Number(points[best].dataset.x) - x) ? index : best, 0);
      range.value = String(closest);
      showPoint();
    });
    function hidePoint() {
      cursor.setAttribute('hidden', '');
      dot.setAttribute('hidden', '');
      detail.hidden = true;
    }
    range.addEventListener('pointerleave', () => {
      if (document.activeElement !== range) hidePoint();
    });
    range.addEventListener('blur', hidePoint);
  }
}
