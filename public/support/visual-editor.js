const pageList = document.querySelector('#visual-pages');
const portfolioList = document.querySelector('#visual-portfolios');
const pageTitle = document.querySelector('#visual-page-title');
const home = document.querySelector('#visual-home');
const frameWindow = document.querySelector('#visual-frame-window');
const inspector = document.querySelector('#visual-inspector');
const empty = document.querySelector('#visual-empty');
const deviceButtons = [...document.querySelectorAll('[data-visual-device]')];
const compact = matchMedia('(max-width:760px)');
const frame = document.querySelector('#visual-frame');
const publish = document.querySelector('#visual-save');
const published = document.querySelector('#visual-published');
const status = document.querySelector('#visual-status');
const form = document.querySelector('#visual-field-form');
const title = document.querySelector('#visual-title');
const amount = document.querySelector('#visual-amount');
const note = document.querySelector('#visual-note');
const restore = document.querySelector('[data-restore]');

const siteForm = document.querySelector('#visual-site-form');
const siteFields = document.querySelector('#visual-site-fields');
const siteTitle = document.querySelector('#visual-site-title');
const siteStatus = document.querySelector('#visual-site-status');
const applySite = document.querySelector('#visual-site-apply');
const pageRoutes = {
  homepage: '/', offerings: '/investments/', index: '/product/1/', reports: '/annual-report/', jobs: '/careers/', reviews: '/reviews/'
};
const pageNames = {
  homepage: 'Homepage', offerings: 'Open portfolios', index: 'Gridacre Index', reports: 'Annual reports', jobs: 'Careers', reviews: 'Reviews'
};
const pageSections = {
  homepage: [['heroCopy', 'Homepage headline and subtitle'], ['homepage', 'Hero figures'], ['offerings', 'Visible portfolios'], ['portfolioReturns', 'Portfolio returns'], ['targetIrr','Gridacre Index estimated return'], ['reviews','Reviews']],
  offerings: [['offerings', 'Visible portfolios'], ['portfolioReturns', 'Portfolio returns'], ['targetIrr', 'Estimated IRR']],
  index: [['targetIrr', 'Gridacre Index estimated return']],
  reports: [['reports', 'Annual reports']],
  jobs: [['jobs', 'Job postings']],
  reviews: [['reviews', 'Reviews']]
};
let pageId = 'homepage';
let canvasUrl;
let canvasRevision = 0;
let homepageOfferingTarget;
const heroLabels = {
  heroLead:'Headline opening', heroAccent:'Highlighted word', heroLine:'Headline second line', heroSubtitle:'Subtitle'
};
const heroDefaults = {
  heroLead:'Invest in', heroAccent:'Energy', heroLine:'Infrastructure', heroSubtitle:'Diversify with direct access to private markets'
};
let activeSection;
let activeItem;
let pendingInputs = false;
let device = compact.matches ? 'phone' : 'desktop';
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

const taskDialog = document.querySelector('#visual-task-dialog');
const draftDialog = document.querySelector('#visual-draft-dialog');
const draftFrame = document.querySelector('#visual-draft-frame');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let taskTrigger;
let taskAnimation;
let closingTask = false;

function showTask(trigger = document.activeElement, triggerRect = trigger?.getBoundingClientRect()) {
  if (taskDialog.open) return;
  taskTrigger = trigger;
  taskDialog.showModal();
  const target = taskDialog.getBoundingClientRect();
  const x = triggerRect ? triggerRect.left + triggerRect.width / 2 - target.left - target.width / 2 : 0;
  const y = triggerRect ? triggerRect.top + triggerRect.height / 2 - target.top - target.height / 2 : 0;
  if (!reducedMotion.matches) taskAnimation = taskDialog.animate(
    [{ transform: `translate(${x}px,${y}px) scale(.82)`, opacity: .15 }, { transform: 'none', opacity: 1 }],
    { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' }
  );
}

async function closeTask() {
  if (!taskDialog.open || closingTask || uploading) return;
  if (pendingInputs) {
    siteStatus.textContent = 'Use Done to keep this edit or Cancel to discard it.';
    return;
  }
  closingTask = true;
  if (!reducedMotion.matches && taskAnimation) {
    taskAnimation.reverse();
    await taskAnimation.finished.catch(() => {});
  }
  taskDialog.close();
}
taskDialog.addEventListener('cancel', event => { event.preventDefault(); closeTask(); });
taskDialog.addEventListener('close', () => {
  taskAnimation?.cancel();
  taskAnimation = null;
  closingTask = false;
  taskTrigger?.focus({ preventScroll: true });
});
document.querySelector('#visual-close-task').addEventListener('click', closeTask);

function localTrigger(rect) {
  if (!rect || !['left','top','width','height'].every(key => Number.isFinite(rect[key]))) return frame.getBoundingClientRect();
  const outer = frame.getBoundingClientRect();
  const scale = outer.width / frame.offsetWidth;
  return { left: outer.left + rect.left * scale, top: outer.top + rect.top * scale, width: rect.width * scale, height: rect.height * scale };
}

function sizeDraft(deviceName) {
  const stage = draftFrame.parentElement;
  if (!stage.clientWidth) return;
  const width = deviceName === 'phone' ? 390 : 1280;
  const scale = Math.min(1, stage.clientWidth / width);
  draftFrame.style.width = width + 'px';
  draftFrame.style.height = Math.ceil(stage.clientHeight / scale) + 'px';
  draftFrame.style.transform = `scale(${scale})`;
  draftFrame.style.left = Math.max(0, (stage.clientWidth - width * scale) / 2) + 'px';
  draftDialog.dataset.device = deviceName;
  for (const button of draftDialog.querySelectorAll('[data-draft-device]')) {
    button.setAttribute('aria-pressed', String(button.dataset.draftDevice === deviceName));
  }
}
new ResizeObserver(() => sizeDraft(draftDialog.dataset.device || device)).observe(draftFrame.parentElement);
for (const button of draftDialog.querySelectorAll('[data-draft-device]')) {
  button.addEventListener('click', () => sizeDraft(button.dataset.draftDevice));
}
document.querySelector('#visual-open-preview').addEventListener('click', () => {
  if (!draft || pendingInputs || uploading) {
    status.textContent = 'Apply your current edit with Done to preview it.';
    return;
  }
  draftDialog.showModal();
  sizeDraft(device);
  draftFrame.contentWindow.location.replace(canvasUrl.href);
});
draftFrame.addEventListener('load', () => { if (draftDialog.open && draft) sendDraft(draftFrame); });
document.querySelector('#visual-close-preview').addEventListener('click', () => draftDialog.close());
draftDialog.addEventListener('close', () => draftFrame.contentWindow.location.replace('about:blank'));

function sendDraft(target = frame) {
  target.contentWindow?.postMessage({
    type: 'gridacre-portfolio-draft', id: pageId, entries: draft[pageId] || {}
  }, location.origin);
}

function parseAmount(value, monetary = false) {
  const raw = String(value || '').trim().replaceAll(',', '');
  const parts = (monetary ? /^\$?\s*([+-]?[\d.]+)\s*([kmbt])?$/i : /^([+-]?[\d.]+)\s*(?:%|mw)?$/i).exec(raw);
  return parts ? Number(parts[1]) * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[parts[2]?.toLowerCase()] ?? 1) : NaN;
}

function showPortfolio(restoreScroll = false) {
  const path = pageRoutes[pageId] || '/investment/' + pageId + '/';
  const scroll = restoreScroll && canvasUrl?.pathname === path ? frame.contentWindow.scrollY : 0;
  const offeringTarget = restoreScroll && pageId === 'homepage' ? homepageOfferingTarget : undefined;
  const saved = siteDraft.figures;
  const figures = {
    totalInvested: parseAmount(saved.value1, true), realizedIrr: parseAmount(saved.value2),
    megawatts: parseAmount(saved.value3), targetIrrLow: parseAmount(saved.targetIrrLow), targetIrrHigh: parseAmount(saved.targetIrrHigh)
  };
  sessionStorage.setItem('gridacre-visual-draft', JSON.stringify({
    portfolioDetails: draft, presentation: siteDraft.presentation, reports: siteDraft.reports, heroCopy: siteDraft.heroCopy, figures
  }));
  if (scroll || offeringTarget) frame.addEventListener('load', () => {
    const preview = frame.contentWindow;
    preview.scrollTo(0, scroll);
    if (!offeringTarget) return;
    const doc = preview.document;
    const observer = new MutationObserver(restoreOffering);
    const timeout = setTimeout(() => observer.disconnect(), 5000);
    function restoreOffering() {
      const marker = doc.querySelector(offeringTarget);
      if (!marker) return;
      observer.disconnect();
      clearTimeout(timeout);
      requestAnimationFrame(() => marker.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
    }
    observer.observe(doc.documentElement, { childList: true, subtree: true });
    restoreOffering();
  }, { once: true });
  published.href = path;
  frame.title = pageTitle.textContent + " preview";
  canvasUrl = new URL(path, location.origin);
  canvasUrl.searchParams.set('gridacre-edit', '1');
  canvasUrl.searchParams.set('canvas', 'visual-' + ++canvasRevision);
  frame.contentWindow.location.replace(canvasUrl.href);
}

function updateDraft(entry) {
  const portfolio = draft[activePortfolio] ||= {};
  if (entry) portfolio[activeField] = entry;
  else delete portfolio[activeField];
  dirty = true;
  status.textContent = 'Unpublished changes';
  pendingInputs = false;
  updatePublish();
  if (entry) restore.disabled = false;
  else {
    form.hidden = true;
    empty.hidden = false;
  }
  if (Object.hasOwn(pageRoutes, pageId)) showPortfolio(true);
  else sendDraft();
}

function sizePreview() {
  const available = frameWindow.clientWidth;
  if (!available) return;
  const width = device === 'phone' ? Math.min(390, available) : 1080;
  const scale = Math.min(1, available / width);
  frame.style.width = width + 'px';
  frame.style.height = Math.ceil(frameWindow.clientHeight / scale) + 'px';
  frame.style.transform = 'scale(' + scale + ')';
  frameWindow.style.setProperty('--frame-edge', Math.max(0, (available - width * scale) / 2) + 'px');
  for (const button of deviceButtons) button.setAttribute('aria-pressed', String(button.dataset.visualDevice === device));
}

new ResizeObserver(sizePreview).observe(frameWindow);
for (const button of deviceButtons) button.addEventListener('click', () => {
  device = button.dataset.visualDevice;
  sizePreview();
});

function updatePublish() {
  publish.disabled = saving || uploading || pendingInputs || !dirty;
}

function markPending() {
  pendingInputs = true;
  status.textContent = 'Inputs waiting to be applied';
  siteStatus.textContent = 'Apply your inputs to update the preview.';
  updatePublish();
}

function canChangePanel() {
  if (saving || uploading) return false;
  if (!pendingInputs) return true;
  siteStatus.textContent = 'Apply or reset the current inputs before switching.';
  return false;
}

function addNavigation(container, id, label) {
  const button = element('button', label, 'button');
  button.dataset.page = id;
  const thumbnails = { homepage:'hero.webp', offerings:'index-brazil.webp', index:'index-brazil.webp', reports:'hero.webp',
    jobs:'africa-hero.webp', reviews:'hero.webp', '5':'index-brazil.webp', '7':'hero.webp',
    '9':'index-africa.webp', '48':'index-latam.webp' };
  if (thumbnails[id]) {
    const photo = document.createElement('img');
    photo.src = '/assets/' + thumbnails[id];
    photo.alt = '';
    photo.loading = 'lazy';
    photo.width = 64;
    photo.height = 40;
    button.prepend(photo);
  }
  button.addEventListener('click', () => selectPage(id));
  container.append(button);
}

function editorPageUrl(id) {
  const url = new URL(location.href);
  if (id === 'homepage') url.searchParams.delete('page');
  else url.searchParams.set('page', id);
  return url;
}

function requestedPage() {
  const id = new URLSearchParams(location.search).get('page');
  return Object.hasOwn(pageNames, id) || Object.hasOwn(portfolioNames, id) ? id : 'homepage';
}

function selectPage(id, navigation = 'push') {
  if ((navigation !== 'initial' && pageId === id) || !canChangePanel()) return;
  pageId = id;
  homepageOfferingTarget = undefined;
  if (navigation === 'push') history.pushState(null, '', editorPageUrl(id));
  if (navigation === 'initial') history.replaceState(null, '', editorPageUrl(id));
  pageTitle.textContent = pageNames[id] || portfolioNames[id];
  home.hidden = id === 'homepage';
  for (const button of document.querySelectorAll('[data-page]')) {
    if (button.dataset.page === id) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  form.hidden = true;
  siteForm.hidden = true;
  empty.hidden = Object.hasOwn(pageSections, id);
  activeSection = undefined;
  siteStatus.textContent = '';
  showPortfolio();
}

home.addEventListener('click', () => {
  selectPage('homepage');
  if (pageId === 'homepage') pageTitle.focus({ preventScroll: true });
});
window.addEventListener('popstate', () => {
  if (!draft) return;
  if (canChangePanel()) {
    if (taskDialog.open) taskDialog.close();
    selectPage(requestedPage(), 'history');
  } else history.replaceState(null, '', editorPageUrl(pageId));
});

function focusInspector(heading) {
  heading.focus({ preventScroll: true });
  if (compact.matches) inspector.scrollIntoView({ block: 'start' });
}

window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow || !draft) return;
  const data = event.data;
  if (data?.type === 'gridacre-preview-index') {
    selectPage('index');
    return;
  }
  if (data?.type === 'gridacre-site-select') {
    const section = (pageSections[pageId] || []).some(([key]) => key === data.field) ? data.field :
      pageId === 'homepage' && ['value1', 'value2', 'value3'].includes(data.field) ? 'homepage' :
      ['homepage','offerings'].includes(pageId) && ['targetIrrLow', 'targetIrrHigh'].includes(data.field) ? 'targetIrr' : null;
    const item = typeof data.index === 'number' && Number.isInteger(data.index) && data.index >= 0 ? data.index : undefined;
    if (section && openSiteSection(section, item)) {
      homepageOfferingTarget = pageId !== 'homepage' ? undefined :
        section === 'targetIrr' ? '[data-gridacre-card-irr="1"]' :
        section === 'offerings' ? '[data-gridacre-setting="offerings"]' : undefined;
      showTask(frame, localTrigger(data.rect));
      focusInspector(siteTitle);
    }
    return;
  }
  if (!Object.hasOwn(portfolioNames || {}, data?.id)) return;
  if (data.type === 'gridacre-portfolio-ready' && data.id === pageId) {
    sendDraft();
    return;
  }
  if (data.type !== 'gridacre-portfolio-select' || !Object.hasOwn(fields, data.field) || !canChangePanel() ||
    (data.id !== pageId && pageId !== 'offerings' && pageId !== 'homepage')) return;
  activePortfolio = data.id;
  homepageOfferingTarget = pageId === 'homepage' ? `[data-gridacre-card-irr="${data.id}"]` : undefined;
  const current = draft[activePortfolio]?.[data.field];
  activeField = data.field;
  title.textContent = Object.hasOwn(pageRoutes, pageId) ? portfolioNames[activePortfolio] + ' · ' + fields[activeField] : fields[activeField];
  amount.value = current?.value ?? String(data.value ?? '').slice(0, 140);
  note.value = current?.note ?? '';
  restore.disabled = !current;
  siteForm.hidden = true;
  empty.hidden = true;
  form.hidden = false;
  siteStatus.textContent = '';
  showTask(frame, localTrigger(data.rect));
  focusInspector(title);
});

frame.addEventListener('load', () => { if (draft) sendDraft(); });
form.addEventListener('input', markPending);
siteForm.addEventListener('input', event => {
  if (event.target.type !== 'file') markPending();
});
document.querySelector('[data-cancel]').addEventListener('click', () => {
  pendingInputs = false;
  updatePublish();
  status.textContent = dirty ? 'Unpublished changes' : 'Ready to edit';
  siteStatus.textContent = '';
  form.hidden = true;
  if (activeSection) openSiteSection(activeSection);
  else empty.hidden = false;
  closeTask();
});
restore.addEventListener('click', () => updateDraft(null));
form.addEventListener('submit', event => {
  event.preventDefault();
  if (amount.value.trim()) {
    updateDraft({ value: amount.value.trim(), note: note.value.trim() });
    closeTask();
  }
});

publish.addEventListener('click', async () => {
  if (!dirty || saving || pendingInputs || uploading) return;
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
    siteDraft = { figures: result.figures, heroCopy: result.heroCopy ?? siteDraft.heroCopy, presentation: result.presentation, reports: result.reports };
    dirty = false;
    status.textContent = 'Changes published.';
    if (Object.hasOwn(pageRoutes, pageId)) showPortfolio(true);
    else sendDraft();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    saving = false;
    updatePublish();
  }
});

window.addEventListener('beforeunload', event => {
  if (!dirty && !pendingInputs) return;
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
  siteDraft = { figures: data.figures, heroCopy: data.heroCopy ?? { ...heroDefaults }, presentation: data.presentation, reports: data.reports };
  figureFields = data.figureFields;
  portfolioNames = data.portfolios;
  for (const [id, name] of Object.entries(pageNames)) addNavigation(pageList, id, name);
  for (const [id, name] of Object.entries(portfolioNames)) addNavigation(portfolioList, id, name);
  status.textContent = 'Ready to edit';
  selectPage(requestedPage(), 'initial');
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

function listFields(kind, selected) {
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
    remove.onclick = () => { records.splice(records.indexOf(row), 1); section.remove(); markPending(); };
    section.append(remove);
    records.push(row);
    rows.append(section);
  }

  siteFields.append(rows);
  initial.forEach(addRow);
  if (Number.isInteger(selected) && records[selected]) {
    const selectedRecord = records[selected];
    if (kind === 'reports') {
      const replacement = element('label', 'Replace report PDF');
      const input = element('input', '', 'file');
      input.accept = '.pdf,application/pdf';
      replacement.append(input);
      siteFields.append(replacement);
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        if (file.size > 25 * 1024 * 1024 || !/\.pdf$/i.test(file.name)) {
          siteStatus.textContent = 'Choose a PDF under 25 MB.';
          return;
        }
        uploading = true;
        updatePublish();
        applySite.disabled = true;
        siteStatus.textContent = 'Uploading PDF…';
        try {
          const uploaded = await uploadReport(file);
          selectedRecord.record = { ...selectedRecord.record, url: uploaded.url };
          markPending();
        } catch (error) {
          siteStatus.textContent = error.message;
        } finally {
          uploading = false;
          updatePublish();
          applySite.disabled = false;
          input.value = '';
        }
      });
    }
    for (const [index, row] of records.entries()) {
      row.section.hidden = index !== selected;
      for (const [,input] of row.fields) input.required = index === selected;
    }
    return () => {
      const next = records.map(row => ({
        ...row.record, ...Object.fromEntries(row.fields.map(([key, input]) => [key, input.value.trim()]))
      }));
      if (kind === 'reports') siteDraft.reports = next;
      else siteDraft.presentation[kind] = next;
    };
  }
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
      updatePublish();
      applySite.disabled = true;
      siteStatus.textContent = 'Uploading PDF…';
      try {
        const uploaded = await uploadReport(file);
        addRow({ title: file.name.replace(/\.pdf$/i, '').slice(0, 140), url: uploaded.url });
        markPending();
      } catch (error) { siteStatus.textContent = error.message; }
      finally { uploading = false; updatePublish(); applySite.disabled = false; upload.value = ''; }
    };
  } else {
    const button = element('button', kind === 'jobs' ? 'Add job posting' : 'Add review', 'button');
    button.className = 'cta pale';
    button.onclick = () => {
      if (records.length >= (kind === 'jobs' ? 20 : 40)) return;
      addRow(kind === 'jobs' ? { id: crypto.randomUUID() } : {});
      markPending();
      records.at(-1).fields[0][1].focus();
    };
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

function openSiteSection(kind, selected) {
  if (kind === activeSection && selected === activeItem && !siteForm.hidden) return true;
  if (!canChangePanel()) return false;
  const pageOptions = pageSections[pageId] || [];
  const option = pageOptions.find(([id]) => id === kind);
  if (!option) return false;
  activeSection = kind;
  activeItem = selected;
  form.hidden = true;
  empty.hidden = true;
  siteForm.hidden = false;
  siteStatus.textContent = '';
  siteFields.replaceChildren();
  siteTitle.textContent = option[1];
  if (kind === 'heroCopy') {
    const controls = Object.entries(heroLabels).map(([key,label]) => {
      const { wrapper, input } = field(label, siteDraft.heroCopy[key], 160, key === 'heroSubtitle');
      siteFields.append(wrapper);
      return [key,input];
    });
    collectSite = () => {
      siteDraft.heroCopy = Object.fromEntries(controls.map(([key,input]) => [key,input.value.trim()]));
    };
  } else if (kind === 'homepage') collectSite = numericFields(['value1', 'value2', 'value3']);
  else if (kind === 'targetIrr') collectSite = numericFields(['targetIrrLow', 'targetIrrHigh']);
  else if (kind === 'offerings') collectSite = offeringFields();
  else if (kind === 'portfolioReturns') collectSite = portfolioReturnFields();
  else collectSite = listFields(kind, selected);
  return true;
}

document.querySelector('#visual-site-cancel').onclick = () => {
  if (uploading) return;
  pendingInputs = false;
  const section = activeSection;
  activeSection = undefined;
  openSiteSection(section, activeItem);
  closeTask();
  status.textContent = dirty ? 'Unpublished changes' : 'Ready to edit';
  updatePublish();
};
siteForm.addEventListener('submit', event => {
  event.preventDefault();
  if (uploading || saving) return;
  try {
    collectSite();
    pendingInputs = false;
    dirty = true;
    updatePublish();
    status.textContent = 'Unpublished changes';
    siteStatus.textContent = 'Preview updated. Publish changes when you’re ready.';
    showPortfolio(true);
    closeTask();
  } catch (error) { siteStatus.textContent = error.message; }
});
