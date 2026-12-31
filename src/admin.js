import { mountThemeEditor } from '/theme-editor.js';

const studio = document.querySelector('[data-studio]');
const form = document.querySelector('#content-form');
const mediaPage = document.querySelector('#theme-page');
const upload = document.querySelector('#upload');
const previewLogo = document.querySelector('#logo-preview');
const status = document.querySelector('#editor-status');
const previewStatus = document.querySelector('#studio-preview-status');
const previewButton = document.querySelector('#preview');
const saveButton = document.querySelector('#save');
const publishedLink = document.querySelector('#studio-published');
const previewFrame = document.querySelector('#preview-frame');
const frameWindow = document.querySelector('#studio-frame-window');
const phone = matchMedia('(max-width: 760px)');
const panels = [...studio.querySelectorAll('[data-studio-panel]')];
const sectionButtons = [...studio.querySelectorAll('.studio-section-list button')];
const deviceButtons = [...studio.querySelectorAll('[data-preview-device]')];
const inputs = new Map();

let revision = 0;
let logo = '';
let busy = true;
let uploading = false;
let editor;
let previewRequest;
let device = 'desktop';
let activePanel = 'text';
let displayedPage;
let restoreScroll = 0;
let refreshTimer;
let savedDraft;

function setBusy(value) {
  busy = value;
  previewButton.disabled = value || uploading;
  saveButton.disabled = value || uploading;
}

function showView(view, focus = true) {
  const panel = panels.find(item => item.dataset.studioPanel === view);
  if (panel) activePanel = view;
  studio.dataset.view = view;
  const focusedHeading = panel?.querySelector('h3') || studio.querySelector(view === 'preview' ? '.studio-canvas h2' : '.studio-inspector h2');
  for (const item of panels) item.hidden = item.dataset.studioPanel !== activePanel;
  for (const button of sectionButtons) button.setAttribute('aria-pressed', String(button.dataset.studioView === activePanel));
  if (focus && phone.matches && focusedHeading) {
    focusedHeading.tabIndex = -1;
    focusedHeading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

for (const button of studio.querySelectorAll('[data-studio-view]')) {
  button.addEventListener('click', () => {
    const view = button.dataset.studioView;
    if (view === 'comparison' && editor && mediaPage.value !== '/') {
      mediaPage.value = '/';
      mediaPage.dispatchEvent(new Event('change'));
    }
    showView(view);
    if (view === 'preview' && !busy && !uploading) void refreshPreview();
  });
}
showView('page', false);

function sizePreview() {
  const available = frameWindow.clientWidth;
  if (!available) return;
  const preferred = phone.matches || device === 'phone' ? 390 : 1280;
  const scale = Math.min(1, available / preferred);
  previewFrame.style.width = preferred + 'px';
  previewFrame.style.height = Math.round(frameWindow.clientHeight / scale) + 'px';
  previewFrame.style.transform = 'scale(' + scale + ')';
  frameWindow.style.setProperty('--preview-edge', Math.max(0, (available - preferred * scale) / 2) + 'px');
}

new ResizeObserver(sizePreview).observe(frameWindow);
for (const button of deviceButtons) {
  button.addEventListener('click', () => {
    device = button.dataset.previewDevice;
    for (const toggle of deviceButtons) toggle.setAttribute('aria-pressed', String(toggle === button));
    sizePreview();
  });
}
previewFrame.addEventListener('load', () => {
  const document = previewFrame.contentDocument;
  if (!document) return;
  document.addEventListener('click', event => {
    if (event.target.closest?.('a')) event.preventDefault();
  });
  previewFrame.contentWindow.scrollTo(0, restoreScroll);
});

function setLogo(value) {
  logo = value;
  previewLogo.src = logo || '/assets/gridacre-wordmark-dark.webp';
}
function inputLabel(key) {
  const figureLabels = {
    value1: 'Total invested (USD, e.g. $510M)', value2: 'Realized return (annualized IRR, %)',
    value3: 'Total capacity (MW)', targetIrrLow: 'Estimated annualized IRR, low (%)',
    targetIrrHigh: 'Estimated annualized IRR, high (%)'
  };
  return figureLabels[key] ?? key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/(\d)([A-Z])/g, '$1 $2').replace(/^./, first => first.toUpperCase());
}
function renderFields(groups, content) {
  const brandFields = document.querySelector('#brand-fields');
  const templateFields = document.createElement('section');
  templateFields.id = 'template-fields';
  templateFields.className = 'studio-template-fields';
  const templateLabel = document.createElement('h4');
  templateLabel.textContent = 'Template text';
  templateFields.append(templateLabel);
  const pageCopy = document.querySelector('#theme-page-copy');
  pageCopy.before(templateFields);
  for (const [group, values] of Object.entries(groups)) {
    const section = document.createElement('section');
    section.className = 'studio-field-group';
    const brand = group === 'Brand and navigation';
    if (!brand) section.dataset.templatePage = group === 'Solarize Africa' ? '/investment/9' : '/';
    const summary = document.createElement('h5');
    summary.textContent = group;
    const grid = document.createElement('div');
    grid.className = 'editor-grid';
    for (const [key, original] of Object.entries(values)) {
      const label = document.createElement('label');
      const control = document.createElement(original.length > 75 ? 'textarea' : 'input');
      label.textContent = inputLabel(key);
      control.required = true;
      control.maxLength = 600;
      control.value = content[key];
      inputs.set(key, control);
      label.append(control);
      grid.append(label);
    }
    section.append(summary, grid);
    (brand ? brandFields : templateFields).append(section);
  }
}

function updatePageContext() {
  const path = mediaPage.value;
  publishedLink.href = path;
  const template = document.querySelector('#template-fields');
  template.hidden = !['/', '/investment/9'].includes(path);
  template.querySelector('h4').textContent = path === '/' ? 'Homepage headline & template text' : 'Portfolio heading & template text';
  for (const group of template.querySelectorAll('[data-template-page]')) group.hidden = group.dataset.templatePage !== path;
}

function collect() {
  return Object.fromEntries([...Array.from(inputs, ([key, control]) => [key, control.value]), ['logo', logo]]);
}
function showInvalid() {
  for (const [key, control] of inputs) {
    if (control.validity.valid && control.value.trim()) continue;
    const group = control.closest('.studio-field-group');
    if (group.dataset.templatePage && mediaPage.value !== group.dataset.templatePage) {
      mediaPage.value = group.dataset.templatePage;
      mediaPage.dispatchEvent(new Event('change'));
    }
    const template = group.closest('#template-fields');
    showView(template ? 'text' : 'brand', false);
    control.focus();
    status.textContent = 'Fill in ' + inputLabel(key) + '.';
    return true;
  }
  return false;
}

form.noValidate = true;
async function send(path, method, signal) {
  const response = await fetch(path, {
    method, signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content: collect(), theme: editor?.snapshot(), revision, page: mediaPage.value })
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.error || 'The request failed. Try again.');
  }
  return response;
}

async function refreshPreview() {
  previewRequest?.abort();
  const request = new AbortController();
  previewRequest = request;
  const path = mediaPage.value;
  previewStatus.textContent = 'Updating…';
  try {
    const html = await (await send('/api/preview', 'POST', request.signal)).text();
    if (request.signal.aborted) return;
    restoreScroll = displayedPage === path ? previewFrame.contentWindow.scrollY : 0;
    displayedPage = path;
    previewFrame.srcdoc = html;
    previewStatus.textContent = 'Current draft';
    sizePreview();
  } catch (error) {
    if (request.signal.aborted) return;
    previewStatus.textContent = error.message;
  }
}

upload.addEventListener('change', () => {
  const file = upload.files[0];
  if (!file) return;
  if (file.size > 400000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    upload.value = '';
    status.textContent = 'Choose a PNG, JPEG, or WebP under 400 KB.';
    return;
  }
  const reader = new FileReader();
  setBusy(true);
  reader.addEventListener('load', () => {
    setLogo(String(reader.result));
    status.textContent = 'Logo ready to save.';
  });
  reader.addEventListener('error', () => { status.textContent = 'The logo could not be read.'; });
  reader.addEventListener('loadend', () => setBusy(false));
  reader.readAsDataURL(file);
});
document.querySelector('#reset-logo').addEventListener('click', () => {
  upload.value = '';
  setLogo('');
  status.textContent = 'Gridacre logo restored in this draft.';
  noteDraftChange();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || uploading || showInvalid()) return;
  setBusy(true);
  status.textContent = 'Saving…';
  const submittedDraft = draftFingerprint();
  const finish = window.gridacreFeedback?.(document.querySelector('#save'));
  try {
    const result = await (await send('/api/editor', 'PUT')).json();
    revision = result.revision;
    savedDraft = submittedDraft;
    await finish?.(true);
    status.textContent = 'Changes saved.';
    void refreshPreview();
  } catch (error) {
    await finish?.(false);
    status.textContent = error.message;
  } finally {
    setBusy(false);
  }
});
previewButton.addEventListener('click', () => void refreshPreview());
mediaPage.addEventListener('change', () => {
  updatePageContext();
  if (editor) void refreshPreview();
});
form.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.type === 'search') event.preventDefault();
});
function noteDraftChange() {
  clearTimeout(refreshTimer);
  previewStatus.textContent = 'Draft changed';
  if (!busy && !uploading && (!phone.matches || studio.dataset.view === 'preview')) {
    refreshTimer = setTimeout(() => {
      if (!busy && !uploading) void refreshPreview();
    }, 500);
  }
}
form.addEventListener('input', event => {
  if (event.target.closest('.studio-panels') && event.target.type !== 'search' && event.target.type !== 'file') noteDraftChange();
});
function draftFingerprint() {
  return JSON.stringify([collect(), editor?.snapshot()]);
}
window.addEventListener('beforeunload', event => {
  if (savedDraft && draftFingerprint() !== savedDraft) {
    event.preventDefault();
    event.returnValue = '';
  }
});

try {
  const response = await fetch('/api/editor');
  if (!response.ok) throw new Error('Unable to load the editor. Reload to try again.');
  const { content, groups, theme, revision: savedRevision } = await response.json();
  revision = savedRevision;
  renderFields(groups, content);
  setLogo(content.logo);
  editor = await mountThemeEditor(
    theme,
    message => { status.textContent = message; previewStatus.textContent = 'Refresh to see edits'; },
    value => { uploading = value; setBusy(busy); }
  );
  updatePageContext();
  savedDraft = draftFingerprint();
  status.textContent = 'Ready to edit.';
  setBusy(false);
  void refreshPreview();
} catch (error) {
  status.textContent = error.message;
  previewStatus.textContent = 'Preview unavailable';
}
