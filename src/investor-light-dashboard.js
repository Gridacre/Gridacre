import { allocateWeights } from './builder.js';

const app = document.querySelector('.light-dashboard');
if (app) {
  function choose(buttonAttribute, panelAttribute, value) {
    for (const button of app.querySelectorAll('[' + buttonAttribute + ']')) {
      button.setAttribute('aria-pressed', String(button.getAttribute(buttonAttribute) === value));
    }
    for (const panel of app.querySelectorAll('[' + panelAttribute + ']')) {
      panel.hidden = panel.getAttribute(panelAttribute) !== value;
    }
  }
  const walletSwitcher = app.querySelector('[data-wallet-picker]');
  function chooseWallet(account) {
    choose('data-light-wallet', 'data-light-wallet-panel', account);
    const selected = app.querySelector('[data-light-wallet="' + account + '"]');
    walletSwitcher.replaceChildren(...[...selected.children].map(child => child.cloneNode(true)), ' ⌄');
  }
  walletSwitcher?.addEventListener('click', () => document.getElementById('wallet-account-picker').showModal());
  app.addEventListener('click', event => {
    const element = event.target.closest('[data-light-dialog], [data-impact-tab], [data-light-wallet], [data-project-tab]');
    if (!element) return;
    if (element.dataset.lightDialog) {
      document.getElementById(element.dataset.lightDialog)?.showModal();
    } else if (element.dataset.impactTab) {
      const period = element.dataset.impactTab;
      choose('data-impact-tab', 'data-impact-panel', period);
      for (const item of app.querySelectorAll('[data-impact-copy]')) item.hidden = item.dataset.impactCopy !== period;
    } else if (element.dataset.lightWallet) {
      chooseWallet(element.dataset.lightWallet);
      element.closest('dialog').close();
    } else {
      choose('data-project-tab', 'data-project-panel', element.dataset.projectTab);
    }
  });
  if (walletSwitcher && new URLSearchParams(location.search).get('account') === 'ira') {
    chooseWallet('ira');
  }
}

const core = document.querySelector('[data-core]');
if (core) {
  const cards = [...core.querySelectorAll('[data-core-weight]')];
  const inputs = cards.map(card => card.querySelector('input'));
  const outputs = cards.map(card => card.querySelector('output'));
  const locks = cards.map(card => card.querySelector('[data-core-lock]'));
  const names = cards.map(card => card.querySelector('label span').textContent);
  const arcs = [...core.querySelectorAll('[data-core-arc]')];
  const arcLabels = [...core.querySelectorAll('[data-core-arc-label]')];
  const review = [...document.querySelectorAll('[data-core-review]')];
  const center = core.querySelector('[data-core-estimate]');
  const showEstimates = core.hasAttribute('data-core-estimates');
  const centerName = core.querySelector('[data-core-name]');
  const locked = inputs.map(() => false);
  let weights = inputs.map(input => Number(input.value));
  let active = -1;
  const point = (angle, radius = 127) => {
    const radians = angle * Math.PI / 180;
    return [180 + radius * Math.cos(radians), 162 - radius * Math.sin(radians)];
  };
  const coordinate = points => points.map(value => value.toFixed(1)).join(' ');

  function render() {
    let edge = 178;
    const totals = [0, 0];
    for (const [index, weight] of weights.entries()) {
      const card = cards[index];
      inputs[index].value = weight;
      outputs[index].value = weight + '%';
      outputs[index].textContent = weight + '%';
      review[index].textContent = weight + '%';
      card.style.setProperty('--fill', weight + '%');
      if (showEstimates) {
        totals[0] += weight * Number(card.dataset.min) / 100;
        totals[1] += weight * Number(card.dataset.max) / 100;
      }
      const end = edge - weight * 1.76;
      const gap = Math.min(11, (edge - end) / 2.5);
      const startAngle = edge - gap;
      const endAngle = end + gap;
      const middle = (startAngle + endAngle) / 2;
      const [x, y] = point(middle);
      const muted = active !== -1 && active !== index;
      arcs[index].setAttribute('d', weight ? 'M' + coordinate(point(startAngle)) + ' A127 127 0 0 1 ' + coordinate(point(endAngle)) : 'M0 0');
      arcs[index].classList.toggle('is-muted', muted);
      arcLabels[index].textContent = weight >= 10 ? weight + '%' : '';
      arcLabels[index].setAttribute('transform', 'translate(' + x + ' ' + (y + 4) + ') rotate(' + (90 - middle) + ')');
      arcLabels[index].classList.toggle('is-muted', muted);
      edge = end;
    }
    const band = active === -1 ? totals.map(Math.round) : [cards[active].dataset.min, cards[active].dataset.max];
    const allocation = weights[active] ?? weights.reduce((total, weight) => total + weight, 0);
    center.value = (showEstimates ? band.join('–') : allocation) + '%';
    center.textContent = center.value;
    centerName.textContent = names[active] ?? (showEstimates ? 'Gridacre Core' : 'Allocated');
  }
  for (const [index, input] of inputs.entries()) {
    input.addEventListener('input', () => { weights = allocateWeights(weights, locked, index, Number(input.value)); active = index; render(); });
    input.addEventListener('blur', () => { active = -1; render(); });
    locks[index].addEventListener('click', () => {
      locked[index] = !locked[index];
      input.disabled = locked[index];
      locks[index].setAttribute('aria-pressed', String(locked[index]));
    });
    arcs[index].addEventListener('pointerenter', () => { active = index; render(); });
    arcs[index].addEventListener('pointerleave', () => { active = -1; render(); });
  }
  render();
}

const returnTooltip = document.querySelector('[data-return-tooltip]');
if (returnTooltip) {
  let selected;
  for (const bar of document.querySelectorAll('[data-return-bar]')) {
    bar.addEventListener('click', () => {
      const { month, yield: dividends, appreciation } = bar.dataset;
      selected?.setAttribute('aria-pressed', 'false');
      if (selected === bar) {
        returnTooltip.hidden = true;
        selected = null;
        return;
      }
      selected = bar;
      bar.setAttribute('aria-pressed', 'true');
      returnTooltip.textContent = month + ' · Dividend yield ' + dividends + ' · Appreciation ' + appreciation;
      returnTooltip.hidden = false;
    });
  }
}

const calculator = document.querySelector('[data-return-calculator]');
if (calculator) {
  const amount = calculator.querySelector('[data-calculator-amount]');
  const years = calculator.querySelector('[data-calculator-years]');
  const yearsLabel = calculator.querySelector('[data-calculator-years-label]');
  const principalOutput = calculator.querySelector('[data-calculator-principal]');
  const dividendOutput = calculator.querySelector('[data-calculator-dividends]');
  const principalLine = calculator.querySelector('[data-calculator-principal-line]');
  const dividendLine = calculator.querySelector('[data-calculator-dividend-line]');
  const modes = [...calculator.querySelectorAll('[data-calculator-mode]')];
  const money = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
  const monthlyRate = 1.1064 ** (1 / 12) - 1;
  let monthly = false;
  function draw() {
    const investment = Math.max(0, Math.min(1000000, Number(amount.value) || 0));
    const totalMonths = Number(years.value) * 12;
    const values = Array.from({length:Number(years.value)+1}, (_, year) => {
      const months = year * 12;
      const growth = (1 + monthlyRate) ** months;
      const principal = monthly ? investment * months : investment;
      const future = monthly ? investment * (growth - 1) / monthlyRate : investment * growth;
      return [principal, future - principal];
    });
    const [principal, dividends] = values.at(-1);
    const max = Math.max(1, principal, dividends);
    const line = index => values.map((point, offset) =>
      (offset ? 'L' : 'M') + 350 * offset * 12 / totalMonths + ' ' + (130 - 112 * point[index] / max)).join('');
    yearsLabel.textContent = years.value + (years.value === '1' ? ' year' : ' years');
    principalOutput.textContent = money.format(principal);
    dividendOutput.textContent = money.format(dividends);
    principalLine.setAttribute('d', line(0));
    dividendLine.setAttribute('d', line(1));
  }
  calculator.addEventListener('input', draw);
  for (const option of modes) option.addEventListener('click', () => {
    monthly = option.dataset.calculatorMode === 'monthly';
    for (const mode of modes) mode.setAttribute('aria-pressed', String(mode === option));
    draw();
  });
  draw();
}
