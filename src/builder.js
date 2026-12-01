export function allocateWeights(weights, locked, changed, requested) {
  if (locked[changed]) return weights;
  const open = weights.map((_, index) => index).filter(index => !locked[index] && index !== changed);
  if (!open.length) return weights;
  const lockedTotal = weights.reduce((sum, value, index) => sum + (locked[index] ? value : 0), 0);
  const newWeight = Math.min(100 - lockedTotal, Math.max(0, Math.round(requested)));
  const remainder = 100 - lockedTotal - newWeight;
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

const builder = globalThis.document?.querySelector('[data-builder]');
if (builder) {
  const inputs = [...builder.querySelectorAll('[data-allocation]')];
  const locks = [...builder.querySelectorAll('.builder-lock')];
  const outputs = [...builder.querySelectorAll('[data-weight-output]')];
  const dial = builder.querySelector('.builder-dial');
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
    summary.textContent = weights.every((weight, index) => weight === original[index]) ? initialSummary : '100% allocated';
  }

  inputs.forEach((input, index) => {
    input.addEventListener('input', () => {
      weights = allocateWeights(weights, locked, index, Number(input.value));
      render();
    });
    locks[index].addEventListener('click', () => {
      locked[index] = !locked[index];
      locks[index].setAttribute('aria-pressed', String(locked[index]));
      input.disabled = locked[index];
    });
  });
  render();
}
