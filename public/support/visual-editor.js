const selector = document.querySelector('#visual-portfolio');
const frame = document.querySelector('#visual-frame');
const publish = document.querySelector('#visual-save');
const published = document.querySelector('#visual-published');
const status = document.querySelector('#visual-status');
const dialog = document.querySelector('#visual-dialog');
const form = document.querySelector('#visual-field-form');
const title = document.querySelector('#visual-title');
const amount = document.querySelector('#visual-amount');
const note = document.querySelector('#visual-note');
const restore = document.querySelector('[data-restore]');

const sectionButton = document.querySelector('#visual-section');
const siteDialog = document.querySelector('#visual-site-dialog');
const siteForm = document.querySelector('#visual-site-form');
const siteFields = document.querySelector('#visual-site-fields');
const siteTitle = document.querySelector('#visual-site-title');
const siteStatus = document.querySelector('#visual-site-status');
const applySite = document.querySelector('#visual-site-apply');
const pageRoutes = {
  homepage: '/', offerings: '/investments/', reports: '/annual-report/', jobs: '/careers/', reviews: '/reviews/'
};
let siteDraft;
let figureFields;
let portfolioNames;
let portfolioReturns;
let collectSite;
let uploading = false;
let fields;
let draft;
let revision;
let activeField;
let activePortfolio;
let dirty = false;
let saving = false;

function sendDraft() {
  frame.contentWindow?.postMessage({
    type: 'gridacre-portfolio-draft', id: selector.value, entries: draft[selector.value] || {}
  }, location.origin);
}

function parseAmount(value, monetary = false) {
  const raw = String(value || '').trim().replaceAll(',', '');
  const parts = (monetary ? /^\$?\s*([+-]?[\d.]+)\s*([kmbt])?$/i : /^([+-]?[\d.]+)\s*(?:%|mw)?$/i).exec(raw);
  return parts ? Number(parts[1]) * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[parts[2]?.toLowerCase()] ?? 1) : NaN;
}

function showPortfolio(restoreScroll = false) {
  const path = pageRoutes[selector.value] || '/investment/' + selector.value + '/';
  const scroll = restoreScroll && new URL(frame.src).pathname === path ? frame.contentWindow?.scrollY || 0 : 0;
  const saved = siteDraft.figures;
  const figures = {
    totalInvested: parseAmount(saved.value1, true), realizedIrr: parseAmount(saved.value2),
    megawatts: parseAmount(saved.value3), targetIrrLow: parseAmount(saved.targetIrrLow), targetIrrHigh: parseAmount(saved.targetIrrHigh)
  };
  sessionStorage.setItem('gridacre-visual-draft', JSON.stringify({
    portfolioDetails: draft, presentation: siteDraft.presentation, reports: siteDraft.reports, figures
  }));
  sectionButton.hidden = !Object.hasOwn(pageRoutes, selector.value);
  if (scroll && restoreScroll) frame.addEventListener('load', () => frame.contentWindow?.scrollTo(0, scroll), { once: true });
  published.href = path;
  frame.src = path + '?gridacre-edit=1';
}

function updateDraft(entry) {
  const portfolio = draft[activePortfolio] ||= {};
  if (entry) portfolio[activeField] = entry;
  else delete portfolio[activeField];
  dirty = true;
  publish.disabled = saving;
  status.textContent = 'Unpublished changes';
  dialog.close();
  if (Object.hasOwn(pageRoutes, selector.value)) showPortfolio(true);
  else sendDraft();
}

window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow || !draft) return;
  const data = event.data;
  if (data?.type === 'gridacre-site-select' && !saving && !siteDialog.open) {
    openSiteSection(data.field);
    return;
  }
  if (!Object.hasOwn(portfolioNames || {}, data?.id)) return;
  if (data.type === 'gridacre-portfolio-ready' && data.id === selector.value) {
    sendDraft();
    return;
  }
  if (data.type !== 'gridacre-portfolio-select' || !Object.hasOwn(fields, data.field) || saving || dialog.open || siteDialog.open ||
    (data.id !== selector.value && selector.value !== 'offerings' && selector.value !== 'homepage')) return;
  activePortfolio = data.id;
  const current = draft[activePortfolio]?.[data.field];
  activeField = data.field;
  title.textContent = Object.hasOwn(pageRoutes, selector.value) ? portfolioNames[activePortfolio] + ' · ' + fields[activeField] : fields[activeField];
  amount.value = current?.value ?? String(data.value ?? '').slice(0, 140);
  note.value = current?.note ?? '';
  restore.disabled = !current;
  dialog.showModal();
  amount.focus();
  amount.select();
});

frame.addEventListener('load', () => { if (draft) sendDraft(); });
selector.addEventListener('change', showPortfolio);
document.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
restore.addEventListener('click', () => updateDraft(null));
form.addEventListener('submit', event => {
  event.preventDefault();
  if (amount.value.trim()) updateDraft({ value: amount.value.trim(), note: note.value.trim() });
});

publish.addEventListener('click', async () => {
  if (!dirty || saving) return;
  publish.disabled = true;
  saving = true;
  status.textContent = 'Publishing…';
  try {
    const response = await fetch('/api/editor/portfolio-details', {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ portfolioDetails: draft, ...siteDraft, revision })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to publish the portfolio details.');
    revision = result.revision;
    draft = result.portfolioDetails;
    siteDraft = { figures: result.figures, presentation: result.presentation, reports: result.reports };
    dirty = false;
    status.textContent = 'Changes published.';
    if (Object.hasOwn(pageRoutes, selector.value)) showPortfolio(true);
    else sendDraft();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    saving = false;
    publish.disabled = !dirty;
  }
});

window.addEventListener('beforeunload', event => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
});

try {
  const response = await fetch('/api/editor/portfolio-details', { cache: 'no-store' });
  if (!response.ok) throw new Error('Unable to load portfolio details. Sign in to the editor again and retry.');
  const data = await response.json();
  fields = data.fields;
  draft = data.portfolioDetails;
  revision = data.revision;
  siteDraft = { figures: data.figures, presentation: data.presentation, reports: data.reports };
  figureFields = data.figureFields;
  portfolioNames = data.portfolios;
  for (const [id, name] of Object.entries({
    homepage: 'Homepage', offerings: 'Open portfolios', reports: 'Annual Reports', jobs: 'Careers', reviews: 'Reviews'
  })) selector.add(new Option(name, id));
  for (const [id, name] of Object.entries(portfolioNames)) selector.add(new Option(name, id));
  selector.value = 'homepage';
  selector.disabled = false;
  status.textContent = 'Click a highlighted detail to edit.';
  showPortfolio();
} catch (error) {
  status.textContent = error.message;
}

function element(tag, text = '', type = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (type) node.type = type;
  return node;
}
function field(label, value, maxLength, multiline = false) {
  const wrapper = element('label', label);
  const input = element(multiline ? 'textarea' : 'input');
  input.value = value;
  input.maxLength = maxLength;
  input.required = true;
  wrapper.append(input);
  return { wrapper, input };
}

function numericFields(keys) {
  const inputs = keys.map(key => {
    const control = field(figureFields[key], siteDraft.figures[key], 40);
    siteFields.append(control.wrapper);
    return [key, control.input];
  });
  return () => {
    const figures = { ...siteDraft.figures, ...Object.fromEntries(inputs.map(([key, input]) => [key, input.value.trim()])) };
    if (!Number.isFinite(parseAmount(figures.value1, true)) ||
      !['value2', 'value3', 'targetIrrLow', 'targetIrrHigh'].every(key => Number.isFinite(parseAmount(figures[key]))) ||
      parseAmount(figures.targetIrrLow) > parseAmount(figures.targetIrrHigh)) {
      throw new Error('Enter valid figures. The lower annualized estimate must be at or below the upper estimate.');
    }
    siteDraft.figures = figures;
  };
}

function portfolioReturnFields() {
  siteFields.append(element('p', 'Set the published IRR for each portfolio. Leave a field blank to use its original figure.'));
  const rows = Object.entries(portfolioNames).map(([id, name]) => {
    const input = field(name + ' IRR (%)', draft[id]?.irr?.value ?? '', 30);
    input.input.required = false;
    input.input.placeholder = 'Original portfolio figure';
    siteFields.append(input.wrapper);
    return [id, input.input];
  });
  portfolioReturns ??= fetch('/public-portfolio-returns.json', { signal: AbortSignal.timeout(8000) })
    .then(response => response.ok ? response.json() : {})
    .catch(() => { portfolioReturns = undefined; return {}; });
  portfolioReturns.then(portfolios => {
    for (const [id, input] of rows) {
      const irr = portfolios[id];
      if (Number.isFinite(irr)) input.placeholder = irr.toFixed(1) + '%';
    }
  }).catch(() => {});
  return () => {
    const next = rows.map(([id, input]) => {
      const value = input.value.trim();
      if (value && !/^[+-]?\d+(?:\.\d+)?\s*%?$/.test(value)) throw new Error('Enter a percentage for ' + portfolioNames[id] + '.');
      return [id, value ? value.replace(/\s*%?$/, '') + '%' : ''];
    });
    for (const [id, value] of next) {
      if (value) (draft[id] ||= {}).irr = { value, note: draft[id]?.irr?.note || '' };
      else if (draft[id]?.irr) delete draft[id].irr;
    }
  };
}

function offeringFields() {
  siteFields.append(element('p', 'Choose which supported portfolios appear in the public listings. Select a portfolio page to edit its return or other figures.'));
  const entries = Object.entries(portfolioNames).map(([id, name]) => {
    const wrapper = element('label');
    const checkbox = element('input', '', 'checkbox');
    checkbox.checked = siteDraft.presentation.visiblePortfolioIds?.includes(id) ?? true;
    wrapper.append(checkbox, document.createTextNode(' ' + name));
    siteFields.append(wrapper);
    return [id, checkbox];
  });
  return () => { siteDraft.presentation.visiblePortfolioIds = entries.filter(([, checkbox]) => checkbox.checked).map(([id]) => id); };
}

const repeatFields = {
  jobs: [['title', 'Job title', 120], ['location', 'Location', 120], ['description', 'Description', 2400]],
  reviews: [['title', 'Review title', 140], ['author', 'Reviewer name', 100], ['text', 'Review', 1600]],
  reports: [['title', 'Report title', 140]]
};

function listFields(kind) {
  const rows = element('div');
  const records = [];
  const initial = kind === 'reports' ? siteDraft.reports : siteDraft.presentation[kind];

  function addRow(record) {
    const section = element('fieldset');
    section.className = 'visual-item';
    const fields = repeatFields[kind].map(([key, label, limit]) => {
      const control = field(label, record[key] || '', limit, ['description', 'text'].includes(key));
      section.append(control.wrapper);
      return [key, control.input];
    });
    if (kind === 'reports') {
      const pdf = element('a', 'Open PDF');
      pdf.href = record.url;
      pdf.target = '_blank';
      pdf.rel = 'noopener';
      section.append(pdf);
    }
    const remove = element('button', 'Remove', 'button');
    remove.className = 'cta pale';
    const row = { record, fields, section };
    remove.onclick = () => { records.splice(records.indexOf(row), 1); section.remove(); };
    section.append(remove);
    records.push(row);
    rows.append(section);
  }

  siteFields.append(rows);
  initial.forEach(addRow);
  if (kind === 'reports') {
    const label = element('label', 'Upload annual report PDF');
    const upload = element('input', '', 'file');
    upload.accept = '.pdf,application/pdf';
    label.append(upload);
    siteFields.append(label);
    upload.onchange = async () => {
      const file = upload.files[0];
      if (!file) return;
      if (file.size > 25 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) {
        siteStatus.textContent = 'Choose a PDF under 25 MB.';
        return;
      }
      uploading = true;
      applySite.disabled = true;
      siteStatus.textContent = 'Uploading PDF…';
      try {
        const uploaded = await uploadReport(file);
        addRow({ title: file.name.replace(/\.pdf$/i, '').slice(0, 140), url: uploaded.url });
        siteStatus.textContent = 'Apply to draft to see the report card.';
      } catch (error) { siteStatus.textContent = error.message; }
      finally { uploading = false; applySite.disabled = false; upload.value = ''; }
    };
  } else {
    const button = element('button', kind === 'jobs' ? 'Add job posting' : 'Add review', 'button');
    button.className = 'cta pale';
    button.onclick = () => { if (records.length < (kind === 'jobs' ? 20 : 40)) addRow(kind === 'jobs' ? { id: crypto.randomUUID() } : {}); };
    siteFields.append(button);
    if (kind === 'jobs') {
      const inbox = element('details');
      inbox.append(element('summary', 'Latest applications'));
      const items = element('ul');
      inbox.append(items);
      inbox.addEventListener('toggle', async () => {
        if (!inbox.open) return;
        items.replaceChildren(element('li', 'Loading applications…'));
        try {
          const applications = await requestJson('/api/editor/career-applications');
          items.replaceChildren(...(applications.length ? applications.map(item =>
            element('li', item.name + ' · ' + item.role + ' · ' + new Date(item.received).toLocaleDateString()))
            : [element('li', 'No applications have been submitted.')]));
        } catch { items.replaceChildren(element('li', 'Unable to load applications.')); }
      });
      siteFields.append(inbox);
    }
  }
  return () => {
    const next = records.map(row => {
      const values = Object.fromEntries(row.fields.map(([key, input]) => [key, input.value.trim()]));
      if (Object.values(values).some(value => !value)) throw new Error('Fill in all fields on each card or remove the unfinished card.');
      return { ...row.record, ...values };
    });
    if (kind === 'reports') siteDraft.reports = next;
    else siteDraft.presentation[kind] = next;
  };
}

async function requestJson(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'The request failed.');
  return body;
}
async function uploadReport(file) {
  const method = 'POST';
  const headers = { 'content-type': 'application/json' };
  const { id, uploadUrl } = await requestJson('/api/theme/upload', {
    method, headers, body: JSON.stringify({ name: file.name, size: file.size, type: 'application/pdf' })
  });
  const response = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': 'application/pdf', 'x-upsert': 'false' }, body: file });
  if (!response.ok) throw new Error('The PDF could not be uploaded.');
  return requestJson('/api/theme/upload/finish', { method, headers, body: JSON.stringify({ id }) });
}

function openSiteSection(kind) {
  if (siteDialog.open || dialog.open || saving) return;
  siteStatus.textContent = '';
  siteFields.replaceChildren();
  const names = { homepage: 'Homepage figures', offerings: 'Open portfolios', portfolioReturns: 'Portfolio returns', targetIrr: 'Estimated annualized IRR', reports: 'Annual Reports', jobs: 'Careers', reviews: 'Reviews' };
  if (Object.hasOwn(figureFields, kind)) {
    siteTitle.textContent = figureFields[kind];
    collectSite = numericFields([kind]);
  } else if (!Object.hasOwn(names, kind)) return;
  else {
    siteTitle.textContent = names[kind];
    if (kind === 'homepage') collectSite = numericFields(['value1', 'value2', 'value3']);
    else if (kind === 'targetIrr') collectSite = numericFields(['targetIrrLow', 'targetIrrHigh']);
    else if (kind === 'offerings') collectSite = offeringFields();
    else if (kind === 'portfolioReturns') collectSite = portfolioReturnFields();
    else collectSite = listFields(kind);
  }
  if (kind === 'offerings' || kind === 'homepage') {
    const returns = element('button', 'Edit portfolio returns', 'button');
    returns.className = 'cta pale';
    returns.onclick = () => { siteDialog.close(); openSiteSection('portfolioReturns'); };
    siteFields.append(returns);
  }
  if (kind === 'offerings') {
    const estimate = element('button', 'Edit estimated annualized IRR', 'button');
    estimate.className = 'cta pale';
    estimate.onclick = () => { siteDialog.close(); openSiteSection('targetIrr'); };
    siteFields.append(estimate);
  }
  siteDialog.showModal();
}

sectionButton.onclick = () => openSiteSection(selector.value);
document.querySelector('#visual-site-cancel').onclick = () => { if (!uploading) siteDialog.close(); };
siteDialog.addEventListener('cancel', event => { if (uploading) event.preventDefault(); });
siteForm.addEventListener('submit', event => {
  event.preventDefault();
  if (uploading) return;
  try {
    collectSite();
    dirty = true;
    publish.disabled = false;
    status.textContent = 'Unpublished changes';
    siteDialog.close();
    showPortfolio(true);
  } catch (error) { siteStatus.textContent = error.message; }
});
