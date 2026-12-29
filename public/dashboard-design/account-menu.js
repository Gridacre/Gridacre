const overlays = new Map(['menu', 'notifications'].map(name => [name, document.getElementById('dashboard-' + name)]));
const triggerSelector = '[data-dashboard-overlay], [data-investor-menu], [data-investor-panel="notifications"]';
const openingTriggers = new WeakMap();
const motions = new WeakMap();
const closing = new WeakSet();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function overlayName(trigger) {
  return trigger.dataset.dashboardOverlay || (trigger.hasAttribute('data-investor-menu') ? 'menu' : 'notifications');
}

function originFrame(dialog, trigger) {
  const surface = dialog.getBoundingClientRect();
  const source = trigger.getBoundingClientRect();
  const x = source.left + source.width / 2 - (surface.left + surface.width / 2);
  const y = source.top + source.height / 2 - (surface.top + surface.height / 2);
  const scale = Math.max(.065, Math.min(.2, source.width / Math.max(surface.width, surface.height)));
  return { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: 0 };
}

const settled = { transform: 'translate(0, 0) scale(1)', opacity: 1 };

function openOverlay(dialog, trigger) {
  if (dialog.open) return;
  openingTriggers.set(dialog, trigger);
  trigger.setAttribute('aria-expanded', 'true');
  dialog.showModal();
  if (!reducedMotion.matches) {
    motions.set(dialog, dialog.animate([originFrame(dialog, trigger), settled], {
      duration: 280, easing: 'cubic-bezier(.2,.75,.25,1)'
    }));
  }
}

async function closeOverlay(dialog) {
  if (!dialog.open || closing.has(dialog)) return;
  closing.add(dialog);
  const trigger = openingTriggers.get(dialog);
  if (trigger?.isConnected && !reducedMotion.matches) {
    const computed = getComputedStyle(dialog);
    const current = { transform: computed.transform, opacity: computed.opacity };
    motions.get(dialog)?.cancel();
    const animation = dialog.animate([current, originFrame(dialog, trigger)], {
      duration: 210, easing: 'cubic-bezier(.55,.05,.8,.4)', fill: 'forwards'
    });
    motions.set(dialog, animation);
    await animation.finished.catch(() => {});
    dialog.close();
    animation.cancel();
  } else {
    dialog.close();
  }
  closing.delete(dialog);
}

for (const trigger of document.querySelectorAll(triggerSelector)) {
  trigger.setAttribute('aria-controls', 'dashboard-' + overlayName(trigger));
  trigger.setAttribute('aria-expanded', 'false');
}

for (const dialog of overlays.values()) {
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeOverlay(dialog);
  });
  dialog.addEventListener('close', () => {
    const trigger = openingTriggers.get(dialog);
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.focus({ preventScroll: true });
  });
}

document.addEventListener('click', event => {
  const trigger = event.target.closest(triggerSelector);
  if (trigger) {
    event.stopImmediatePropagation();
    openOverlay(overlays.get(overlayName(trigger)), trigger);
    return;
  }
  const dialog = event.target.closest('.dashboard-overlay');
  if (!dialog) return;
  if (event.target.closest('[data-dashboard-overlay-close]')) {
    closeOverlay(dialog);
  } else if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      closeOverlay(dialog);
    }
  }
}, { capture: true });
