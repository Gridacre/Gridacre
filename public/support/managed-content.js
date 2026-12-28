const editMode = window.parent !== window && new URLSearchParams(location.search).has('gridacre-edit');

function create(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function editButton(key, label) {
  const button = create('button', label, 'gridacre-editable-value managed-edit');
  button.type = 'button';
  button.dataset.gridacreSetting = key;
  return button;
}

class GridacreManage extends HTMLElement {
  connectedCallback() {
    if (!editMode || this.childElementCount) return;
    this.append(editButton(this.dataset.kind, this.dataset.label));
  }
}
customElements.define('gridacre-manage', GridacreManage);

class GridacreJobs extends HTMLElement {
  async connectedCallback() {
    const settings = await window.gridacreReadPublicSettings?.();
    if (!this.isConnected) return;
    const jobs = settings?.presentation?.jobs ?? [];
    this.replaceChildren(create('h2', 'Open positions'));
    if (editMode) this.append(editButton('jobs', 'Edit job postings'));
    if (!jobs.length) this.append(create('p', 'There are no open positions at the moment.'));
    for (const job of jobs) {
      const card = create('article', '', 'public-job');
      card.append(create('h3', job.title), create('p', job.location), create('p', job.description, 'public-job-description'));
      const open = create('button', 'Apply', 'public-job-action');
      open.type = 'button';
      const form = create('form', '', 'public-job-form');
      form.dataset.gridacreApplication = '';
      form.hidden = true;
      const label = create('label', 'Your name');
      const name = create('input');
      name.required = true;
      name.maxLength = 120;
      name.autocomplete = 'name';
      label.append(name);
      const submit = create('button', 'Send application', 'public-job-action');
      submit.type = 'submit';
      const message = create('p');
      message.setAttribute('role', 'status');
      form.append(label, submit, message);
      open.onclick = () => { form.hidden = false; name.focus(); };
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!name.value.trim()) return;
        if (editMode) { message.textContent = 'Applications can be sent from the published Careers page.'; return; }
        submit.disabled = true;
        try {
          const response = await fetch('/api/career-applications', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: name.value.trim(), role: job.id })
          });
          const body = await response.json();
          if (!response.ok) throw new Error(body.error || 'Unable to send the application.');
          form.reset();
          message.textContent = 'Your application was received.';
        } catch (error) {
          message.textContent = error.message;
        } finally {
          submit.disabled = false;
        }
      });
      card.append(open, form);
      this.append(card);
    }
  }
}
customElements.define('gridacre-jobs', GridacreJobs);

class GridacreReviews extends HTMLElement {
  async connectedCallback() {
    this.setAttribute('aria-busy', 'true');
    this.replaceChildren(create('div', '', 'review-skeleton'));
    const settings = await window.gridacreReadPublicSettings?.();
    if (!this.isConnected) return;
    this.removeAttribute('aria-busy');
    const reviews = settings?.presentation?.reviews ?? [];
    this.replaceChildren();
    if (editMode) this.append(editButton('reviews', 'Edit reviews'));
    if (!reviews.length) {
      const message = !settings && !editMode
        ? 'Reviews are temporarily unavailable.'
        : editMode ? 'Add a review, then publish it to display it here.' : 'No reviews have been published yet.';
      this.append(create('p', message, 'public-review-status'));
    }
    for (const [index, review] of reviews.entries()) {
      const card = create('article', '', 'public-review');
      card.dataset.gridacreSetting = 'reviews';
      card.dataset.gridacreIndex = String(index);
      const quote = create('blockquote', review.text);
      card.append(create('h3', review.title), quote, create('p', review.author));
      this.append(card);
    }
  }
}
customElements.define('gridacre-reviews', GridacreReviews);
