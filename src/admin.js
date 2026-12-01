import { mountThemeEditor } from '/theme-editor.js';

const form = document.querySelector('#content-form');
const fieldRoot = document.querySelector('#fields');
const upload = document.querySelector('#upload');
const previewLogo = document.querySelector('#logo-preview');
const status = document.querySelector('#editor-status');
const previewButton = document.querySelector('#preview');
const saveButton = document.querySelector('#save');
const previewDialog = document.querySelector('#preview-dialog');
const previewFrame = document.querySelector('#preview-frame');
let revision = 0;
let logo = '';
let busy = true;
let uploading = false;
let editor;
const inputs = new Map();

function setBusy(value) {
  busy = value;
  previewButton.disabled = value || uploading;
  saveButton.disabled = value || uploading;
}
function setLogo(value) {
  logo = value;
  previewLogo.src = logo || '/assets/gridacre-wordmark-dark.webp';
}
function inputLabel(key) {
  return key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/(\d)([A-Z])/g, '$1 $2').replace(/^./, first => first.toUpperCase());
}
function renderFields(groups, content) {
  for (const [group, values] of Object.entries(groups)) {
    const section = document.createElement('details');
    section.open = group === 'Hero';
    const summary = document.createElement('summary');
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
    fieldRoot.append(section);
  }
}
function collect() {
  return Object.fromEntries([...Array.from(inputs, ([key, control]) => [key, control.value]), ['logo', logo]]);
}
function showInvalid() {
  for (const control of inputs.values()) {
    if (!control.validity.valid || !control.value.trim()) {
      control.closest('details').open = true;
      control.focus();
      status.textContent = 'Fill in ' + inputLabel([...inputs].find(([, input]) => input === control)[0]) + '.';
      return true;
    }
  }
  return false;
}

form.noValidate = true;
async function send(path, method) {
  const response = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content: collect(), theme: editor?.snapshot(), revision, page: document.querySelector('#preview-page').value })
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.error || 'The request failed. Try again.');
  }
  return response;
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
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || uploading || showInvalid()) return;
  setBusy(true);
  status.textContent = 'Saving…';
  try {
    const result = await (await send('/api/editor', 'PUT')).json();
    revision = result.revision;
    status.textContent = 'Changes saved.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    setBusy(false);
  }
});
previewButton.addEventListener('click', async () => {
  if (busy || uploading || showInvalid()) return;
  setBusy(true);
  status.textContent = 'Preparing preview…';
  try {
    previewFrame.srcdoc = await (await send('/api/preview', 'POST')).text();
    previewDialog.showModal();
    status.textContent = 'Preview opened.';
  } catch (error) {
    status.textContent = error.message;
  } finally {
    setBusy(false);
  }
});
previewDialog.querySelector('.close').addEventListener('click', () => previewDialog.close());
previewDialog.addEventListener('close', () => previewFrame.removeAttribute('srcdoc'));

try {
  const response = await fetch('/api/editor');
  if (!response.ok) throw new Error('Unable to load the editor. Reload to try again.');
  const { content, groups, theme, revision: savedRevision } = await response.json();
  revision = savedRevision;
  renderFields(groups, content);
  setLogo(content.logo);
  editor = await mountThemeEditor(
    theme, document.querySelector('#preview-page'),
    message => { status.textContent = message; },
    value => { uploading = value; setBusy(busy); }
  );
  status.textContent = 'Ready to edit.';
  setBusy(false);
} catch (error) {
  status.textContent = error.message;
}
