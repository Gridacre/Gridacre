export function allocateWeights(weights, locked, changed, requested, precision = 1) {
  if (precision === 1) return redistribute(weights, locked, changed, requested, 100);
  return redistribute(weights.map(weight => Math.round(weight * precision)), locked, changed, requested * precision, 100 * precision)
    .map(weight => weight / precision);
}

function redistribute(weights, locked, changed, requested, total) {
  if (locked[changed]) return weights;
  const open = weights.map((_, index) => index).filter(index => !locked[index] && index !== changed);
  if (!open.length) return weights;
  const lockedTotal = weights.reduce((sum, value, index) => sum + (locked[index] ? value : 0), 0);
  const newWeight = Math.min(total - lockedTotal, Math.max(0, Math.round(requested)));
  const remainder = total - lockedTotal - newWeight;
  const openTotal = open.reduce((sum, index) => sum + weights[index], 0);
  const result = weights.slice();
  result[changed] = newWeight;
  let assigned = 0;
  open.forEach((index, position) => {
    const share = openTotal ? weights[index] / openTotal : 1 / open.length;
    result[index] = position === open.length - 1
      ? remainder - assigned
      : Math.min(remainder - assigned, Math.round(remainder * share));
    assigned += result[index];
  });
  return result;
}

export const corePortfolios = [
  { id:'solar-usa', label:'Solar in the USA', color:'us', percent:25, range:[7,9] },
  { id:'solarize-africa', label:'Solarize Africa', color:'africa', percent:25, range:[9,11] },
  { id:'community-solar-brazil', label:'Community Solar in Brazil', color:'brazil', percent:25, range:[14,16] },
  { id:'latam-energy', label:'LATAM Energy', color:'latam', percent:25, range:[10,12] }
];

const portfolioDraftKey = 'gridacre-portfolio-weights';
const draftAge = 24 * 60 * 60 * 1000;

// Tenths of a percent keep both validation and cash splitting exact.
function allocationUnits(value) {
  if (value == null || !/^\d{1,3}(?:\.\d)?$/.test(String(value))) return null;
  const units = Math.round(Number(value) * 10);
  return units <= 1000 ? units : null;
}

export function readPortfolioDraft() {
  try {
    const { time, weights } = JSON.parse(localStorage.getItem(portfolioDraftKey) || '{}');
    if (!Number.isFinite(time) || Date.now() - time > draftAge || !Array.isArray(weights) || weights.length !== corePortfolios.length) return null;
    const units = weights.map(allocationUnits);
    return units.every(weight => weight !== null) && units.reduce((sum, weight) => sum + weight, 0) === 1000
      ? units.map(weight => weight / 10) : null;
  } catch {
    return null;
  }
}

// The arc and its target share the same weights as the sliders.
export function investmentAllocationPaths(weights) {
  const outer = 146;
  const inner = 97;
  const corner = 7;
  const point = (degrees, radius) => {
    const angle = degrees * Math.PI / 180;
    return [150 - Math.cos(angle) * radius, 148 - Math.sin(angle) * radius]
      .map(value => value.toFixed(2)).join(' ');
  };
  let offset = 0;
  return weights.map(weight => {
    const sweep = weight * 1.8;
    const gap = Math.min(sweep / 4, 1.35);
    const start = offset + gap;
    const end = offset + sweep - gap;
    offset += sweep;
    if (weight === 0) return '';
    const trim = Math.min((end - start) / 3, 3.4);
    return [
      'M', point(start, outer - corner),
      'Q', point(start, outer), point(start + trim, outer),
      'A', outer, outer, 0, 0, 1, point(end - trim, outer),
      'Q', point(end, outer), point(end, outer - corner),
      'L', point(end, inner + corner),
      'Q', point(end, inner), point(end - trim, inner),
      'A', inner, inner, 0, 0, 0, point(start + trim, inner),
      'Q', point(start, inner), point(start, inner + corner), 'Z'
    ].join(' ');
  });
}

const targetFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
export function investmentBlendedTarget(weights, ranges) {
  if (ranges.some(range => !range)) return '—';
  return [0, 1].map(bound => targetFormat.format(
    weights.reduce((total, weight, index) => total + weight * ranges[index][bound], 0) / 100
  )).join('–') + '%';
}

export function coreDollarAllocations(params) {
  const amount = params.get('total') || '';
  if (!/^(?:0|[1-9][0-9]{0,10})(?:\.[0-9]{1,2})?$/.test(amount)) return null;
  const units = corePortfolios.map((_, index) => allocationUnits(params.get('weight' + index)));
  if (units.some(weight => weight === null) || units.reduce((sum, weight) => sum + weight, 0) !== 1000) return null;
  const weights = units.map(weight => weight / 10);

  const [whole, fractional = ''] = amount.split('.');
  const total = BigInt(whole)*100n + BigInt(fractional.padEnd(2,'0'));
  if (total <= 0n || total > 1000000000000n) return null;
  const parts = units.map((weight,index) => ({index, units:total*BigInt(weight)}));
  const cents = parts.map(({units}) => units/1000n);
  const left = Number(total-cents.reduce((sum,value) => sum+value,0n));
  const ranked = parts.sort((a,b) => Number(b.units%1000n-a.units%1000n));
  for (const {index} of ranked.slice(0,left)) cents[index] += 1n;
  const ids = corePortfolios.map(portfolio => portfolio.id);
  const amounts = Object.fromEntries(ids.map((id,i) => [id,(cents[i]/100n)+'.'+String(cents[i]%100n).padStart(2,'0')]));
  return {amounts,weights,ids};
}

const builder = globalThis.document?.querySelector('[data-builder]');
if (builder) {
  const inputs = [...builder.querySelectorAll('[data-allocation]')];
  const locks = [...builder.querySelectorAll('.builder-lock')];
  const outputs = [...builder.querySelectorAll('[data-weight-output]')];
  const dial = builder.querySelector('.builder-dial');
  const segments = [...builder.querySelectorAll('[data-investment-segment]')];
  const publicPortfolios = segments.length ? inputs.map(input => corePortfolios.find(portfolio => portfolio.color === input.dataset.investmentPortfolio)) : [];
  const ranges = publicPortfolios.map(portfolio => portfolio?.range);
  const caption = builder.querySelector('[data-builder-label]');
  const reset = builder.querySelector('[data-builder-reset]');
  const buildLink = builder.querySelector('[data-builder-continue]');
  const rows = inputs.map(input => input.closest('.builder-allocation'));
  let hovered = -1;
  let focused = -1;
  let dragging = -1;

  function emphasize() {
    if (!caption) return;
    const active = dragging >= 0 ? dragging : hovered >= 0 ? hovered : focused;
    segments.forEach((segment, index) => segment.classList.toggle('is-muted', active >= 0 && active !== index));
    caption.textContent = active < 0 ? 'Blended Target' : rows[active].querySelector('label').textContent.trim();
    summary.textContent = ranges[active] ? ranges[active].join('–') + '%' : investmentBlendedTarget(weights, ranges);
  }
  const summary = builder.querySelector('[data-builder-summary]');
  const initialSummary = summary.textContent;
  const original = inputs.map(input => Number(input.value));
  const colors = ['#9bf468', '#c5efae', '#abc7a4', '#01362e'];
  const locked = inputs.map(() => false);
  let weights = original.slice();

  function render() {
    let angle = 0;
    const slices = [];
    weights.forEach((weight, index) => {
      inputs[index].value = weight;
      inputs[index].style.setProperty('--allocation', weight + '%');
      outputs[index].textContent = weight + '%';
      outputs[index].value = weight + '%';
      const next = angle + weight * 1.8;
      if (next - angle > 5) slices.push('transparent ' + angle + 'deg ' + (angle + 2.5) + 'deg',
        colors[index] + ' ' + (angle + 2.5) + 'deg ' + (next - 2.5) + 'deg',
        'transparent ' + (next - 2.5) + 'deg ' + next + 'deg');
      else if (next > angle) slices.push('transparent ' + angle + 'deg ' + next + 'deg');
      angle = next;
    });
    if (dial) dial.style.background = 'conic-gradient(from 270deg, ' + [...slices, 'transparent 180deg 360deg'].join(', ') + ')';
    if (segments.length) {
      investmentAllocationPaths(weights).forEach((path, index) => segments[index].setAttribute('d', path));
      emphasize();
      reset.disabled = weights.every((weight, index) => weight === original[index]) && !locked.some(Boolean);
    } else {
      summary.textContent = weights.every((weight, index) => weight === original[index]) ? initialSummary : '100% allocated';
    }
  }

  inputs.forEach((input, index) => {
    input.addEventListener('input', () => {
      weights = allocateWeights(weights, locked, index, Number(input.value), segments.length ? 10 : 1);
      render();
    });
    locks[index].addEventListener('click', () => {
      locked[index] = !locked[index];
      locks[index].setAttribute('aria-pressed', String(locked[index]));
      input.disabled = locked[index];
      if (reset) render();
    });
    if (segments.length) {
      rows[index].addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') { hovered = index; emphasize(); }
      });
      rows[index].addEventListener('pointerleave', () => { hovered = -1; emphasize(); });
      rows[index].addEventListener('focusin', () => { focused = index; emphasize(); });
      rows[index].addEventListener('focusout', event => {
        if (!rows[index].contains(event.relatedTarget)) { focused = -1; emphasize(); }
      });
      input.addEventListener('pointerdown', () => { dragging = index; emphasize(); });
      segments[index].addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse') { hovered = index; emphasize(); }
      });
      segments[index].addEventListener('pointerleave', () => { hovered = -1; emphasize(); });
    }
  });
  if (reset) {
    for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, () => {
      if (dragging < 0) return;
      dragging = -1;
      emphasize();
    });
    reset.addEventListener('click', () => {
      weights = original.slice();
      locked.fill(false);
      inputs.forEach((input, index) => {
        input.disabled = false;
        locks[index].setAttribute('aria-pressed', 'false');
      });
      hovered = -1;
      focused = -1;
      dragging = -1;
      render();
    });
    const saveDraft = () => {
      const ordered = corePortfolios.map(portfolio => weights[publicPortfolios.indexOf(portfolio)]);
      try {
        localStorage.setItem(portfolioDraftKey, JSON.stringify({ time: Date.now(), weights: ordered }));
      } catch {
        // Navigation still works if storage is blocked.
      }
    };
    buildLink.addEventListener('click', saveDraft);
    buildLink.addEventListener('auxclick', event => { if (event.button === 1) saveDraft(); });
  }
  render();
}
