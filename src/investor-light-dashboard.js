import { allocateWeights, coreDollarAllocations, readPortfolioDraft } from './builder.js';

function openScheduleSheet(sheet, trigger) {
  if (sheet.open) return;
  sheet.dataset.anchored = '';
  sheet.showModal();

  const viewport = window.visualViewport;
  const leftEdge = viewport?.offsetLeft ?? 0;
  const topEdge = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? document.documentElement.clientWidth;
  const height = viewport?.height ?? window.innerHeight;
  const gutter = 10;
  const field = trigger.getBoundingClientRect();
  sheet.style.maxWidth = Math.max(0, width - 2 * gutter) + 'px';
  sheet.style.maxHeight = Math.max(0, height - 2 * gutter) + 'px';

  const panel = sheet.getBoundingClientRect();
  const rightEdge = leftEdge + width;
  const bottomEdge = topEdge + height;
  const left = Math.max(leftEdge + gutter, Math.min(field.left, rightEdge - panel.width - gutter));
  const below = field.bottom + gutter;
  const above = field.top - panel.height - gutter;
  const preferredTop = below + panel.height <= bottomEdge - gutter ? below : above;
  const top = Math.max(topEdge + gutter, Math.min(preferredTop, bottomEdge - panel.height - gutter));
  sheet.style.left = left + 'px';
  sheet.style.top = top + 'px';
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const originX = field.left + field.width / 2 - left;
    const originY = field.top + field.height / 2 - top;
    sheet.style.transformOrigin = originX + 'px ' + originY + 'px';
    sheet.animate([{ opacity: 0, scale: .92 }, { opacity: 1, scale: 1 }], {
      duration: 240, easing: 'cubic-bezier(.2,.65,.25,1)'
    });
  }
}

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
      const dialog = document.getElementById(element.dataset.lightDialog);
      if (dialog?.hasAttribute('data-checkout-portfolio')) openCheckout(dialog, element);
      else if (dialog?.classList.contains('schedule-sheet')) openScheduleSheet(dialog, element);
      else dialog?.showModal();
    } else if (element.dataset.impactTab) {
      const period = element.dataset.impactTab;
      choose('data-impact-tab', 'data-impact-panel', period);
    } else if (element.dataset.lightWallet) {
      chooseWallet(element.dataset.lightWallet);
      element.closest('dialog').close();
    } else {
      choose('data-project-tab', 'data-project-panel', element.dataset.projectTab);
      element.closest('[data-project-view]').dataset.projectView = element.dataset.projectTab;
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
  const useBalance = document.querySelector('[data-core-use-balance]');
  useBalance?.addEventListener('click', () => {
    useBalance.form.elements.total.value = useBalance.dataset.coreUseBalance;
  });
  const checkoutWeights = [...document.querySelectorAll('[data-core-checkout-weight]')];
  const center = core.querySelector('[data-core-estimate]');
  const showEstimates = core.hasAttribute('data-core-estimates');
  const isIndex = core.hasAttribute('data-index-builder');
  const centerName = core.querySelector('[data-core-name]');
  const locked = inputs.map(() => false);
  let weights = readPortfolioDraft() || inputs.map(input => Number(input.value));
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
      checkoutWeights[index].value = weight;
      card.style.setProperty('--fill', weight + '%');
      if (showEstimates) {
        totals[0] += weight * Number(card.dataset.min) / 100;
        totals[1] += weight * Number(card.dataset.max) / 100;
      }
      const end = edge - weight * 1.76;
      const gap = Math.min(10, (edge - end) / 2.5);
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
    const band = isIndex || active === -1 ? totals.map(Math.round) : [cards[active].dataset.min, cards[active].dataset.max];
    const allocation = weights[active] ?? weights.reduce((total, weight) => total + weight, 0);
    center.value = (showEstimates ? band.join('–') : allocation) + '%';
    center.textContent = center.value;
    centerName.textContent = isIndex && showEstimates ? 'Blended target' : names[active] ?? (showEstimates ? 'Gridacre Core' : 'Allocated');
  }
  for (const [index, input] of inputs.entries()) {
    input.addEventListener('input', () => { weights = allocateWeights(weights, locked, index, Number(input.value), 10); active = index; render(); });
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
  const amountDisplay = calculator.querySelector('[data-calculator-amount-display]');
  const years = calculator.querySelector('[data-calculator-years]');
  const yearsLabel = calculator.querySelector('[data-calculator-years-label]');
  const principalOutput = calculator.querySelector('[data-calculator-principal]');
  const dividendOutput = calculator.querySelector('[data-calculator-dividends]');
  const principalLine = calculator.querySelector('[data-calculator-principal-line]');
  const dividendLine = calculator.querySelector('[data-calculator-dividend-line]');
  const modes = [...calculator.querySelectorAll('[data-calculator-mode]')];
  const money = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
  const monthlyRate = Number(calculator.dataset.monthlyRate);
  const chart = calculator.querySelector('.calculator-chart');
  const guide = calculator.querySelector('[data-calculator-guide]');
  const dot = calculator.querySelector('[data-calculator-dot]');
  const fill = ['share','dividend'].map(name=>calculator.querySelector('[data-calculator-'+name+'-fill]'));
  const details = Object.fromEntries([...calculator.querySelectorAll('[data-calculator-detail]')].map(node=>[node.dataset.calculatorDetail,node]));
  const axes = [...calculator.querySelectorAll('[data-calculator-axis]')];
  const date = calculator.querySelector('[data-calculator-date]');
  let monthly = false;
  let focus = .78;
  let values = [];
  let max = 1;
  const x = index => 295 * index / Math.max(1, values.length - 1);
  const y = value => 218 - 200 * value / max;
  const coordinate = (index, value) => x(index).toFixed(1) + ' ' + y(value).toFixed(1);
  const clock = year => new Date().getFullYear() + year;
  const shortMoney = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:0});

  function showMoney(target, value) {
    const parts = money.formatToParts(value);
    const cents = parts.findIndex(part => part.type === 'decimal');
    const dollars = parts.findIndex(part => part.type === 'currency');
    const symbol = document.createElement('span');
    symbol.className = 'money-symbol';
    symbol.textContent = parts[dollars].value;
    const whole = document.createElement('span');
    whole.textContent = parts.slice(dollars+1,cents).map(part => part.value).join('');
    target.classList.toggle('money-long', whole.textContent.length > 10);
    const fraction = document.createElement('span');
    fraction.className = 'money-fraction';
    fraction.textContent = parts.slice(cents).map(part=>part.value).join('');
    target.replaceChildren(symbol,whole,fraction);
  }

  function inspect() {
    const index = Math.round(focus * (values.length - 1));
    const [principal, dividends, monthlyDividend] = values[index];
    guide.setAttribute('x1',x(index));
    guide.setAttribute('x2',x(index));
    dot.setAttribute('cx',x(index));
    dot.setAttribute('cy',y(principal));
    date.textContent = 'Year ' + index + ' · ' + clock(index);
    showMoney(details.value, principal);
    showMoney(details.monthly, monthlyDividend);
    details.yield.textContent = (monthlyRate * 100).toFixed(2) + '%';
    showMoney(details.paid, dividends);
    showMoney(details.total, principal + dividends);
  }

  function draw() {
    const investment = Math.max(0, Math.min(1000000, Number(amount.value.replaceAll(',', '')) || 0));
    values = Array.from({length:Number(years.value)+1}, (_, year) => {
      const months = year * 12;
      const growth = (1 + monthlyRate) ** months;
      const principal = monthly ? investment * months : investment;
      const future = monthlyRate === 0 ? principal : monthly ? investment * (growth - 1) / monthlyRate : investment * growth;
      return [principal, future - principal, future * monthlyRate];
    });
    const [principal, dividends] = values.at(-1);
    max = Math.max(1,principal,dividends);
    const line = index => values.map((point,offset)=>(offset?'L':'M')+coordinate(offset,point[index])).join('');
    for (const [index,path] of [principalLine,dividendLine].entries()) {
      path.setAttribute('d',line(index));
      fill[index].setAttribute('d',line(index)+' L295 218H0Z');
    }
    axes.forEach((axis,i)=>{ axis.textContent = shortMoney.format(max*(5-i)/5); });
    yearsLabel.textContent = years.value + (years.value === '1' ? ' year' : ' years');
    showMoney(amountDisplay,investment);
    showMoney(principalOutput,principal);
    showMoney(dividendOutput,dividends);
    inspect();
  }
  chart.addEventListener('pointerdown', event => {
    const bounds = chart.getBoundingClientRect();
    focus = Math.max(0,Math.min(1,(event.clientX-bounds.left)/bounds.width*340/295));
    inspect();
  });
  chart.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    focus = Math.max(0,Math.min(1,focus+(event.key === 'ArrowRight' ? 1 : -1)/(values.length-1)));
    inspect();
  });
  calculator.addEventListener('input', draw);
  document.addEventListener('pointerdown', event => {
    if (document.activeElement === amount && !event.target.closest('.calculator-amount')) amount.blur();
  });
  amount.addEventListener('blur', () => {
    const value = Number(amount.value.replaceAll(',', ''));
    amount.value = Math.max(0,Math.min(1000000,Number.isFinite(value)?value:0)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    amount.setSelectionRange(amount.value.length, amount.value.length);
    draw();
  });
  for (const option of modes) option.addEventListener('click', () => {
    monthly = option.dataset.calculatorMode === 'monthly';
    for (const mode of modes) mode.setAttribute('aria-pressed', String(mode === option));
    draw();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      calculator.querySelector('.calculator-tiles').animate(
        [{ opacity:.4, translate: monthly ? '12px 0' : '-12px 0' }, { opacity:1, translate:'0 0' }],
        { duration:460, easing:'ease-out' }
      );
    }
  });
  draw();
}

const orderForm = document.querySelector('[data-order-form]');
const orderTotal = orderForm?.querySelector('[data-order-total]');
const checkoutSlot = orderForm?.querySelector('.checkout-panel-slot');
const wideCheckout = matchMedia('(min-width: 1000px)');
let openedCheckout;

function displayCheckoutAmount(field) {
  const output = field.parentElement.querySelector('.checkout-amount-display');
  const value = /^(\d+)(?:\.(\d{1,2}))?$/.exec(field.value.trim() || '0');
  if (!output) return;
  output.hidden = !value;
  if (!value) return;
  const sign = document.createElement('small');
  sign.textContent = '$';
  const decimal = document.createElement('small');
  decimal.textContent = '.' + (value[2] ?? '').padEnd(2,'0');
  output.replaceChildren(sign, BigInt(value[1]).toLocaleString('en-US'), decimal);
}

function openCheckout(dialog, trigger) {
  if (dialog.open) return;
  if (openedCheckout?.open) {
    openedCheckout.close();
    const previous = openedCheckout;
    openedCheckout = null;
    closeCheckout(previous);
  }
  openedCheckout = dialog;
  const card = trigger.closest('.order-card');
  orderForm.elements['selected-portfolio'].value = dialog.dataset.checkoutPortfolio;
  card.dataset.selected = '';
  trigger.setAttribute('aria-expanded', 'true');
  if (wideCheckout.matches && checkoutSlot) {
    checkoutSlot.append(dialog);
    checkoutSlot.hidden = false;
    dialog.show();
    dialog.querySelector('h2')?.setAttribute('tabindex', '-1');
    dialog.querySelector('h2')?.focus({ preventScroll: true });
  } else {
    dialog.showModal();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const from = trigger.getBoundingClientRect();
      const to = dialog.getBoundingClientRect();
      dialog.animate([{
        transform:`translateY(${from.top + from.height / 2 - to.top - to.height / 2}px) scale(.91)`,
        opacity:.5
      },{transform:'none',opacity:1}],{duration:270,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
}

function closeCheckout(dialog) {
  const card = document.getElementById('offer-' + dialog.dataset.checkoutPortfolio);
  if (dialog.parentElement === checkoutSlot) card.append(dialog);
  const trigger = card.querySelector('.portfolio-choice');
  delete card.dataset.selected;
  trigger.setAttribute('aria-expanded', 'false');
  if (!openedCheckout && checkoutSlot) checkoutSlot.hidden = true;
}

if (checkoutSlot) {
  const dollars = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
  const fields = [...orderForm.querySelectorAll('input[type="text"][name^="amount:"]')];
  for (const dialog of orderForm.querySelectorAll('[data-checkout-portfolio]')) {
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      const isActive = openedCheckout === dialog;
      if (isActive) openedCheckout = null;
      closeCheckout(dialog);
      if (isActive) document.getElementById('offer-' + dialog.dataset.checkoutPortfolio)
        .querySelector('.portfolio-choice').focus({ preventScroll: true });
    });
  }
  wideCheckout.addEventListener('change', () => {
    const dialog = openedCheckout;
    if (!dialog?.open) return;
    const trigger = document.getElementById('offer-' + dialog.dataset.checkoutPortfolio).querySelector('.portfolio-choice');
    dialog.close();
    openedCheckout = null;
    closeCheckout(dialog);
    openCheckout(dialog, trigger);
  });
  if (document.querySelector('[data-order-preview]')) {
    const split = coreDollarAllocations(new URLSearchParams(location.search));
    for (const field of fields) {
      const amount = split?.amounts[field.name.slice(7)];
      if (amount && amount !== '0.00') field.value = amount;
    }
  }
  for (const field of fields) {
    field.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      orderForm.requestSubmit(field.closest('dialog').querySelector('button[value="review"]'));
    });
  }
  const updateOrder = () => {
    for (const field of fields) {
      displayCheckoutAmount(field);
      const value = Number(field.value);
      const output = document.getElementById('offer-' + field.name.slice(7)).querySelector('[data-portfolio-amount]');
      output.textContent = Number.isFinite(value) && value > 0 ? dollars.format(value) : '';
    }
    if (!orderTotal) return;
    const total = fields.reduce((sum, input) => {
      if (input.matches(':disabled')) return sum;
      const match = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(input.value.trim());
      return match ? sum + Number(match[1])*100 + Number((match[2] || '').padEnd(2,'0')) : sum;
    }, 0);
    orderTotal.value = dollars.format(total / 100);
    orderTotal.closest('.order-footer').hidden = total <= 0;
  };
  const tabs = document.querySelector('[data-offering-tabs]');
  if (tabs) {
    const links = [...tabs.querySelectorAll('[data-offering-tab]')];
    const panels = [...orderForm.querySelectorAll('[data-offering-list]')];
    const initial = orderForm.elements.view.value;
    let current = links.findIndex(link => link.dataset.offeringTab === initial);
    tabs.dataset.activeTab = String(Math.max(0,current));
    let slide;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    function switchOfferings(view) {
      const next = links.findIndex(link => link.dataset.offeringTab === view);
      if (next < 0 || next === current) return;
      const dialog = openedCheckout;
      if (dialog?.open) {
        openedCheckout = null;
        dialog.close();
        closeCheckout(dialog);
      }
      orderForm.elements['selected-portfolio'].value = '';
      orderForm.elements.view.value = view;
      for (const [index, link] of links.entries()) {
        if (index === next) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      const panel = panels[next];
      for (const item of panels) item.hidden = item.disabled = item !== panel;
      slide?.cancel();
      if (!reduced.matches) {
        const distance = next > current ? 26 : -26;
        slide = panel.animate([{ transform:`translateX(${distance}px)`, opacity:.35 }, { transform:'translateX(0)', opacity:1 }], {
          duration:300, easing:'cubic-bezier(.2,.65,.25,1)'
        });
      }
      current = next;
      tabs.dataset.activeTab = String(next);
      updateOrder();
    }

    tabs.addEventListener('click', event => {
      const link = event.target.closest('[data-offering-tab]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.dataset.offeringTab !== orderForm.elements.view.value) {
        history.pushState(null, '', link.href);
        switchOfferings(link.dataset.offeringTab);
      }
    });
    addEventListener('popstate', () => switchOfferings(new URLSearchParams(location.search).get('view') || initial));
  }
  orderForm.addEventListener('input',updateOrder);
  updateOrder();
}

const orderPreview = document.querySelector('[data-order-preview]');
if (orderPreview) {
  const dialog = orderPreview.querySelector('#preview-order');
  const summary = dialog.querySelector('[data-preview-summary]');
  const confirm = dialog.querySelector('[data-preview-confirm]');
  const format = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'});
  orderForm.addEventListener('submit', event => {
    event.preventDefault();
    const amounts = [...orderForm.querySelectorAll('input[type="text"][name^="amount:"]')].filter(field => field.value.trim() && Number(field.value) !== 0);
    const list = document.createElement('dl');
    let total = 0;
    let valid = amounts.length > 0;
    for (const field of amounts) {
      const value = Number(field.value);
      if (!/^\d+(\.\d{1,2})?$/.test(field.value) || value < 100) valid = false;
      const card = document.getElementById('offer-' + field.name.slice(7));
      const line = document.createElement('div');
      const name = document.createElement('dt');
      const amount = document.createElement('dd');
      name.textContent = card.querySelector('.portfolio-choice strong').textContent;
      amount.textContent = format.format(value);
      line.append(name,amount);
      list.append(line);
      total += value;
    }
    valid &&= total <= 1000;
    const message = document.createElement('p');
    message.textContent = valid ? 'Total ' + format.format(total) + ' · Wallet after purchase ' + format.format(1000-total)
      : 'Choose at least $100 per portfolio, up to the $1,000 preview balance.';
    summary.replaceChildren(...(valid ? [list,message] : [message]));
    dialog.querySelector('h2').textContent = 'Review investment';
    confirm.hidden = !valid;
    dialog.querySelector('.preview-order-emblem').hidden = true;
    dialog.showModal();
    confirm.onclick = () => {
      dialog.querySelector('h2').textContent = 'Purchase completed';
      message.textContent = 'Preview purchase · ' + format.format(total);
      confirm.hidden = true;
      dialog.querySelector('.preview-order-emblem').hidden = false;
    };
  });
  dialog.querySelector('[data-preview-close]').addEventListener('click',()=>dialog.close());
}

const previewPayout = document.querySelector('[data-preview-payout]');
previewPayout?.addEventListener('submit', event => {
  event.preventDefault();
  const status = previewPayout.querySelector('[data-payout-preview-status]');
  status.textContent = 'Preview only. No payout was submitted.';
  status.hidden = false;
});

const previewTransfer = document.querySelector('[data-preview-transfer]');
previewTransfer?.addEventListener('submit', event => {
  event.preventDefault();
  document.querySelector('[data-preview-transfer-confirm]').showModal();
});
document.querySelector('dialog[data-open-on-load]')?.showModal();

for (const field of document.querySelectorAll('.transaction-amount input')) {
  if (field.type === 'number') continue;
  field.addEventListener('focus', () => field.select());
}

for (const link of document.querySelectorAll('[data-recurring-offer]')) {
  link.addEventListener('click', () => {
    const amount = link.closest('dialog').querySelector('input[name^="amount:"]').value.trim();
    if (amount) {
      const target = new URL(link.href);
      target.searchParams.set('amount',amount);
      link.href = target.href;
    }
  });
}

const previewRecurring = document.querySelector('[data-recurring-preview]');
if (previewRecurring) {
  const form = previewRecurring.querySelector('[data-preview-schedule]');
  const status = previewRecurring.querySelector('[data-preview-schedule-status]');
  const saved = new Map();
  try {
    for (const item of JSON.parse(sessionStorage.getItem('gridacre-preview-monthly') || '[]')) saved.set(item.portfolio,item);
  } catch {}
  const selected = form?.elements.namedItem('portfolio').value;
  const existing = saved.get(selected);
  if (form) {
    form.elements.namedItem('amount').value = new URLSearchParams(location.search).get('amount') || existing?.amount || '';
    if (existing) form.elements.namedItem('first').value = existing.first;
  }
  function renderPlans(message) {
    status.hidden = false;
    status.textContent = message;
    const list = previewRecurring.querySelector('.recurring-list');
    list.querySelector('.recurring-note')?.remove();
    list.querySelectorAll('.recurring-plan').forEach(plan=>plan.remove());
    const formatter = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
    for (const item of saved.values()) {
      const card = document.createElement('article');
      card.className='recurring-plan';
      const title = document.createElement('h3');
      title.textContent=item.name;
      const details = document.createElement('p');
      details.textContent=formatter.format(item.amount)+' / month · '+(item.paused?'Paused':'First investment '+item.first);
      const actions = document.createElement('div');
      actions.className='recurring-plan-actions';
      for (const type of ['Edit schedule',...(item.paused?[]:['Pause']),'Cancel']) {
        const button=document.createElement('button');
        button.type='button';
        button.textContent=type;
        button.addEventListener('click',()=>{
          if(type==='Edit schedule') {
            location.href='/dashboard-recurring-'+item.portfolio+'.html';
            return;
          }
          if (type==='Pause') item.paused=true;
          else saved.delete(item.portfolio);
          writePlans(type==='Pause'?'Schedule paused.':'Schedule cancelled.');
        });
        actions.append(button);
      }
      card.append(title,details,actions);
      list.append(card);
    }
  }
  function writePlans(message) {
    try { sessionStorage.setItem('gridacre-preview-monthly',JSON.stringify([...saved.values()])); } catch {}
    renderPlans(message);
  }
  form?.addEventListener('submit',event=>{
    event.preventDefault();
    saved.set(selected,{portfolio:selected,name:form.querySelector('h2').textContent,
      amount:form.elements.namedItem('amount').value,first:form.elements.namedItem('first').value,paused:false});
    writePlans('Monthly schedule saved in this preview.');
  });
  if (saved.size) renderPlans('Preview schedules');
}


for (const chart of document.querySelectorAll('[data-production-chart]')) {
  const bars = [...chart.querySelectorAll('[data-production-bar]')];
  const month = chart.querySelector('[data-production-month]');
  const value = chart.querySelector('[data-production-value]');
  chart.addEventListener('click', event => {
    const bar = event.target.closest('[data-production-bar]');
    if (!bar || bar.getAttribute('aria-pressed') === 'true') return;
    for (const item of bars) item.setAttribute('aria-pressed', String(item === bar));
    month.textContent = bar.dataset.month;
    value.firstChild.data = bar.dataset.value + ' ';
  });
  chart.addEventListener('keydown', event => {
    const index = bars.indexOf(event.target);
    if (index < 0 || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const next = { ArrowLeft:Math.max(0,index-1), ArrowRight:Math.min(bars.length-1,index+1), Home:0, End:bars.length-1 }[event.key];
    bars[next].focus();
    bars[next].click();
  });
}

const portfolioTrigger = document.querySelector('.recurring-portfolio-picker');
if (portfolioTrigger) portfolioTrigger.hidden = false;

const calendar = document.querySelector('#schedule-calendar');
if (calendar) {
  const form = calendar.closest('form');
  const input = form.elements.namedItem('first');
  const trigger = form.querySelector('[data-date-trigger]');
  const label = trigger.querySelector('[data-date-label]');
  const monthLabel = calendar.querySelector('[data-calendar-month]');
  const days = calendar.querySelector('[data-calendar-days]');
  const back = calendar.querySelector('[data-month-back]');
  const forward = calendar.querySelector('[data-month-forward]');
  const dateFormat = new Intl.DateTimeFormat('en-US',{ dateStyle:'medium',timeZone:'UTC' });
  const monthFormat = new Intl.DateTimeFormat('en-US',{ month:'long',year:'numeric',timeZone:'UTC' });
  const iso = date => date.toISOString().slice(0,10);
  let month;

  function updateLabel() {
    label.textContent = input.validity.valid ? dateFormat.format(input.valueAsDate) : 'Choose a date';
  }

  function renderMonth() {
    monthLabel.textContent = monthFormat.format(month);
    back.disabled = iso(month).slice(0,7) <= input.min.slice(0,7);
    forward.disabled = month.getUTCFullYear() === 9999 && month.getUTCMonth() === 11;
    const cells = [];
    for (let index=0; index<month.getUTCDay(); index++) cells.push(document.createElement('span'));
    const day = new Date(month);
    while (day.getUTCMonth() === month.getUTCMonth()) {
      const button = document.createElement('button');
      const value = iso(day);
      button.type = 'button';
      button.textContent = day.getUTCDate();
      button.dataset.date = value;
      button.disabled = value < input.min;
      button.setAttribute('aria-label', dateFormat.format(day));
      button.setAttribute('aria-pressed', String(value === input.value));
      cells.push(button);
      day.setUTCDate(day.getUTCDate()+1);
    }
    days.replaceChildren(...cells);
  }

  function openCalendar() {
    month = new Date((input.validity.valid ? input.value : input.min) + 'T00:00:00Z');
    month.setUTCDate(1);
    renderMonth();
    openScheduleSheet(calendar, trigger);
    (days.querySelector('[aria-pressed="true"]:not(:disabled)') || days.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  }

  function moveMonth(offset) {
    month.setUTCMonth(month.getUTCMonth()+offset);
    renderMonth();
    const next = offset < 0 ? back : forward;
    if (next.disabled) days.querySelector('button:not(:disabled)')?.focus();
  }

  back.addEventListener('click', () => moveMonth(-1));
  forward.addEventListener('click', () => moveMonth(1));
  days.addEventListener('click', event => {
    const choice = event.target.closest('[data-date]');
    if (!choice || choice.disabled) return;
    input.value = choice.dataset.date;
    updateLabel();
    calendar.close();
    trigger.focus();
  });
  trigger.addEventListener('click',openCalendar);
  input.addEventListener('invalid', event => {
    event.preventDefault();
    openCalendar();
  });
  form.querySelector('[data-native-date]').hidden = true;
  trigger.hidden = false;
  updateLabel();
}

const requestedOffering = document.querySelector('[data-open-offering]')?.dataset.openOffering;
if (requestedOffering) {
  if (new URLSearchParams(location.search).get('details') === '1') {
    document.getElementById(requestedOffering)?.querySelector('.offering-information')?.setAttribute('open','');
  }
  const trigger = document.querySelector(`[data-light-dialog="${CSS.escape(requestedOffering)}"]`);
  trigger?.click();
}
