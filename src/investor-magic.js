const confirmation = document.querySelector('[data-magic-confirm]');
const token = new URLSearchParams(location.hash.slice(1)).get('token_hash') || '';
if (confirmation) {
  history.replaceState(null, '', location.pathname);
  if (/^(?:[a-f0-9]{56}|[a-f0-9]{64})$/i.test(token)) {
    confirmation.elements.token_hash.value = token;
    confirmation.querySelector('button').disabled = false;
    if (confirmation.hasAttribute('data-magic-autocontinue')) {
      function continueWhenVisible() {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', continueWhenVisible);
        confirmation.requestSubmit();
      }
      document.addEventListener('visibilitychange', continueWhenVisible);
      continueWhenVisible();
    }
  } else {
    document.querySelector('[data-magic-status]').textContent = 'This link is incomplete. Request a new link below.';
  }
}

const wizard = document.querySelector('[data-signup-wizard]');
if (wizard) {
  const steps = [...wizard.querySelectorAll('[data-signup-step]')];
  const back = wizard.querySelector('[data-signup-back]');
  const next = wizard.querySelector('[data-signup-next]');
  const send = wizard.querySelector('[type="submit"]');
  const firstIncomplete = steps.findIndex(step => [...step.elements].some(input => !input.validity.valid));
  let current = wizard.hasAttribute('data-signup-error') ? (firstIncomplete < 0 ? steps.length - 1 : firstIncomplete) : 0;

  function renderStep(focus = false) {
    steps.forEach((step, index) => { step.hidden = current !== index; });
    back.hidden = current === 0;
    next.hidden = current === steps.length - 1;
    send.hidden = !next.hidden;
    const fields = [...steps[current].elements];
    next.disabled = fields.some(field => !field.validity.valid);
    if (focus) {
      const heading = steps[current].querySelector('legend');
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  wizard.addEventListener('change', () => { renderStep(); });
  next.addEventListener('click', () => { current += 1; renderStep(true); });
  back.addEventListener('click', () => { current -= 1; renderStep(true); });
  wizard.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.target.matches('button') || current === steps.length - 1) return;
    event.preventDefault();
    if (!next.disabled) next.click();
  });
  renderStep();
}
