const mediaSection = document.querySelector('#theme-media');
const mediaPage = document.querySelector('#theme-page');
const mediaSlots = document.querySelector('#theme-slots');
const pdfSlots = document.querySelector('#theme-pdf-slots');
const mediaDocuments = document.querySelector('#theme-documents');
const pageCopy = document.querySelector('#theme-page-copy');
const uploadLibrary = document.querySelector('#theme-upload');
const allFiles = document.querySelector('#theme-library');
const table = document.querySelector('#theme-comparison');
const formats = {
  image: '.png,.jpg,.jpeg,.webp,.gif,.avif,image/png,image/jpeg,image/webp,image/gif,image/avif',
  pdf: '.pdf,application/pdf'
};
const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', avif: 'image/avif', pdf: 'application/pdf'
};

async function api(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'The request failed. Try again.');
  return body;
}

async function uploadDirect(file, type) {
  const headers = { 'content-type': 'application/json' };
  const { id, uploadUrl } = await api('/api/theme/upload', {
    method: 'POST', headers, body: JSON.stringify({ name: file.name, type, size: file.size })
  });
  const response = await fetch(uploadUrl, {
    method: 'PUT', headers: { 'content-type': type, 'x-upsert': 'false' }, body: file
  });
  if (!response.ok) throw new Error('The upload failed. Try again.');
  return api('/api/theme/upload/finish', { method: 'POST', headers, body: JSON.stringify({ id }) });
}

function make(tag, text, attributes = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function button(text, action, css = 'text-link') {
  const result = make('button', text, { type: 'button', class: css });
  result.addEventListener('click', action);
  return result;
}

export async function mountThemeEditor(initial, notify, setUploading) {
  const draft = structuredClone(initial);
  const items = new Map();
  let pending = 0;
  let version = 0;
  let currentSlots = [];

  function pageSettings() {
    const path = mediaPage.value;
    if (!Object.hasOwn(draft.pages, path)) draft.pages[path] = { media: {}, documents: [], copy: {} };
    const settings = draft.pages[path];
    settings.copy ||= {};
    return settings;
  }

  function addMedia(item) {
    items.set(item.url, item);
  }

  function mediaSelect(kind, placeholder) {
    const select = make('select', '', { 'aria-label': placeholder });
    select.append(new Option(placeholder, ''));
    for (const item of [...items.values()].sort((a, b) => a.name.localeCompare(b.name))) {
      if (!kind || item.kind === kind) select.append(new Option(item.name, item.url));
    }
    return select;
  }

  async function upload(file, kind, onSuccess) {
    if (!file) return;
    const type = MIME[file.name.split('.').at(-1)?.toLowerCase()] || file.type;
    const isPdf = type === MIME.pdf;
    if (!Object.values(MIME).includes(type) || (kind && (isPdf ? 'pdf' : 'image') !== kind)) {
      notify('Choose a compatible image or PDF file.');
      return;
    }
    if (file.size > (isPdf ? 25 : 12) * 1024 * 1024) {
      notify(isPdf ? 'Choose a PDF up to 25 MB.' : 'Choose an image up to 12 MB.');
      return;
    }
    pending++;
    setUploading(true);
    notify('Uploading ' + file.name + '…');
    try {
      const item = document.querySelector('meta[name="gridacre-upload"]')
        ? await uploadDirect(file, type)
        : await api('/api/theme/media', { method: 'POST', body: file, headers: {
          'content-type': type, 'x-file-name': encodeURIComponent(file.name)
        } });
      addMedia(item);
      onSuccess?.(item);
      renderPageMedia();
      renderLibrary();
      notify(onSuccess ? 'File uploaded. Save changes to apply it.' : 'File added to the media library.');
    } catch (error) {
      notify(error.message);
    } finally {
      pending--;
      if (!pending) setUploading(false);
    }
  }

  function renderTable() {
    const headers = make('div', '', { class: 'theme-table-row' });
    draft.comparison.headings.forEach((value, index) => {
      const label = make('label', ['Year heading', 'Brand heading', 'Column 3 heading', 'Column 4 heading'][index]);
      const input = make('input', '', { maxlength: '60' });
      input.value = value;
      if (index === 1) input.placeholder = 'Use site logo';
      input.addEventListener('input', () => { draft.comparison.headings[index] = input.value; });
      label.append(input);
      headers.append(label);
    });
    table.replaceChildren(headers);
    draft.comparison.rows.forEach((cells, index) => {
      const row = make('div', '', { class: 'theme-table-row' });
      cells.forEach((value, column) => {
        const field = make('input', '', {
          maxlength: '60', 'aria-label': 'Row ' + (index + 1) + ' ' + ['year', 'company value', 'REIT value', 'market index value'][column]
        });
        field.value = value;
        field.addEventListener('input', () => { cells[column] = field.value; });
        row.append(field);
      });
      const remove = button('Remove row', () => {
        draft.comparison.rows.splice(index, 1);
        renderTable();
      });
      remove.disabled = draft.comparison.rows.length <= 1;
      row.append(remove);
      table.append(row);
    });
    const add = button('Add row', () => {
      if (draft.comparison.rows.length >= 25) return;
      draft.comparison.rows.push(['', '', '', '']);
      renderTable();
      table.querySelectorAll('.theme-table-row').item(draft.comparison.rows.length)?.querySelector('input')?.focus();
    }, 'cta pale');
    add.disabled = draft.comparison.rows.length >= 25;
    table.append(add);
  }

  function addDocument(item, page) {
    if (page.documents.length >= 60) {
      notify('This page already has 60 additional documents.');
      return;
    }
    page.documents.push({ title: item.name.replace(/\.pdf$/i, '').slice(0, 140) || 'Document', url: item.url });
  }

  function openMediaPicker(trigger, slot, kind, page) {
    const dialog = make('dialog', '', { class: 'studio-media-picker', 'aria-label': 'Replace ' + slot.label });
    const heading = make('h2', 'Replace ' + slot.label);
    const done = button('Close', () => dialog.close());
    const toolbar = make('div', '', { class: 'studio-media-toolbar' });
    toolbar.append(heading, done);
    dialog.append(toolbar);
    const library = make('div', '', { class: 'studio-media-grid' });
    const search = make('input', '', { type: 'search', placeholder: 'Search uploaded files', 'aria-label': 'Search uploaded files' });
    const choices = [...items.values()].filter(item => item.kind === kind).sort((a, b) => a.name.localeCompare(b.name));
    function filter() {
      const visible = choices.filter(item => item.name.toLowerCase().includes(search.value.trim().toLowerCase()));
      library.replaceChildren(...visible.map(item => {
        const itemButton = button(item.name, () => {
          page.media[slot.key] = item.url;
          dialog.close();
          renderPageMedia();
          notify('Replacement selected. Save changes to publish it.');
        }, 'studio-media-tile');
        if (kind === 'image') itemButton.prepend(make('img', '', { src: item.url, alt: '', loading: 'lazy' }));
        return itemButton;
      }));
      if (!visible.length) library.append(make('p', 'No matching files in the library.'));
    }
    search.addEventListener('input', filter);
    const uploadField = make('input', '', { type: 'file', accept: formats[kind], 'aria-label': 'Upload replacement for ' + slot.label });
    uploadField.addEventListener('change', () => {
      const file = uploadField.files[0];
      if (!file) return;
      dialog.close();
      void upload(file, kind, item => { page.media[slot.key] = item.url; });
    });
    dialog.append(search, library, uploadField);
    if (page.media[slot.key]) dialog.append(button('Restore original', () => {
      delete page.media[slot.key];
      dialog.close();
      renderPageMedia();
      notify('Original restored in this draft.');
    }));
    document.body.append(dialog);
    const origin = trigger.getBoundingClientRect();
    filter();
    dialog.showModal();
    const target = dialog.getBoundingClientRect();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const x = origin.left + origin.width / 2 - target.left - target.width / 2;
      const y = origin.top + origin.height / 2 - target.top - target.height / 2;
      dialog.animate([{ transform: `translate(${x}px,${y}px) scale(.8)`, opacity: .2 }, { transform: 'none', opacity: 1 }],
        { duration: 350, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    dialog.addEventListener('close', () => {
      dialog.remove();
      (trigger.isConnected ? trigger : document.querySelector('[data-studio-view="images"]'))?.focus({ preventScroll: true });
    }, { once: true });
  }

  function renderPageMedia() {
    const page = pageSettings();
    const groups = { image: [], pdf: [], text: [] };
    for (const item of currentSlots) groups[item.kind].push(item);
    const fields = make('div', '', { class: 'editor-grid' });
    const search = make('input', '', { type: 'search', placeholder: 'Find text on this page', 'aria-label': 'Find text on this page' });
    search.addEventListener('input', () => {
      const term = search.value.toLocaleLowerCase();
      for (const label of fields.children) {
        const field = label.querySelector('input,textarea');
        label.hidden = !(field.value + ' ' + field.defaultValue).toLocaleLowerCase().includes(term);
      }
    });
    const textKinds = { p: 'Paragraph', a: 'Link', button: 'Button', li: 'List item', dt: 'Label', dd: 'Value' };
    for (const slot of groups.text) {
      const label = make('label', (/^h[1-6]$/.test(slot.label) ? 'Heading' : textKinds[slot.label] || 'Text') + ' · ' + slot.value.slice(0, 50));
      const field = make(slot.value.length > 85 ? 'textarea' : 'input', '', { maxlength: '3500' });
      field.defaultValue = slot.value;
      field.value = page.copy[slot.key] ?? slot.value;
      field.addEventListener('input', () => {
        if (field.value === slot.value) delete page.copy[slot.key];
        else page.copy[slot.key] = field.value;
      });
      label.append(field);
      fields.append(label);
    }
    pageCopy.replaceChildren(...(groups.text.length ? [search, fields] : [make('p', 'This page has no editable text blocks.')]));
    mediaSlots.replaceChildren();
    pdfSlots.replaceChildren();
    for (const kind of ['image', 'pdf']) {
      if (!groups[kind].length) continue;
      const section = make('div', '', { class: 'theme-slots-group' });
      if (kind === 'pdf') section.append(make('h4', 'Existing document links'));
      for (const slot of groups[kind]) {
        const current = page.media[slot.key];
        const card = make('article', '', { class: 'theme-slot' });
        if (kind === 'image') {
          card.append(make('img', '', { src: current || slot.source, alt: '', loading: 'lazy' }));
        } else {
          card.append(make('a', 'Open PDF ↗', { href: current || slot.source, target: '_blank', rel: 'noopener', class: 'theme-pdf-link' }));
        }
        const description = make('div', '', { class: 'theme-slot-main' });
        description.append(make('strong', slot.label));
        const replace = button('Replace ' + (kind === 'image' ? 'image' : 'PDF'), () => openMediaPicker(replace, slot, kind, page), 'cta pale');
        description.append(replace);
        card.append(description);
        section.append(card);
      }
      (kind === 'image' ? mediaSlots : pdfSlots).append(section);
    }
    if (!groups.image.length) mediaSlots.append(make('p', 'This page has no replaceable images.'));

    mediaDocuments.replaceChildren(make('h4', mediaPage.value === '/annual-report' ? 'Published annual reports' : 'Additional PDFs'));
    for (const doc of page.documents) {
      const line = make('div', '', { class: 'theme-document-row' });
      const title = make('input', '', { maxlength: '140', 'aria-label': 'Document title' });
      title.value = doc.title;
      title.addEventListener('input', () => { doc.title = title.value; });
      const view = make('a', 'Open PDF ↗', { href: doc.url, target: '_blank', rel: 'noopener', class: 'text-link' });
      line.append(title, view, button('Remove', () => {
        page.documents.splice(page.documents.indexOf(doc), 1);
        renderPageMedia();
      }));
      mediaDocuments.append(line);
    }
    const choose = mediaSelect('pdf', 'Add PDF from library');
    const add = make('input', '', { type: 'file', accept: formats.pdf, 'aria-label': 'Upload and add a PDF to this page' });
    choose.addEventListener('change', () => {
      if (!choose.value) return;
      addDocument(items.get(choose.value), page);
      renderPageMedia();
    });
    add.addEventListener('change', () => upload(add.files[0], 'pdf', item => addDocument(item, page)));
    mediaDocuments.append(choose, add);
  }

  async function loadSlots() {
    const request = ++version;
    const path = mediaPage.value;
    currentSlots = [];
    mediaSlots.replaceChildren(make('p', 'Loading page assets…'));
    mediaDocuments.replaceChildren();
    pageCopy.replaceChildren(make('p', 'Loading page text…'));
    pdfSlots.replaceChildren(make('p', 'Loading documents…'));
    try {
      const slots = await api('/api/theme/slots?page=' + encodeURIComponent(path));
      if (request !== version) return;
      currentSlots = slots;
      renderPageMedia();
    } catch (error) {
      if (request === version) {
        for (const region of [mediaSlots, pageCopy, pdfSlots]) region.replaceChildren(make('p', error.message));
      }
    }
  }

  function renderLibrary() {
    const links = [...items.values()].sort((a, b) => a.name.localeCompare(b.name)).map(item =>
      make('a', item.name, { href: item.url, target: '_blank', rel: 'noopener', class: 'text-link' })
    );
    allFiles.replaceChildren(...(links.length ? links : [make('p', 'No files uploaded yet.')]));
  }

  function updatePages(pages) {
    const options = [...pages].sort((a, b) => a.value === '/' ? -1 : b.value === '/' ? 1 : a.label.localeCompare(b.label));
    const search = document.getElementById('studio-page-search');
    const results = document.getElementById('studio-page-results');
    const empty = document.getElementById('studio-page-empty');
    const current = document.getElementById('studio-current-page');
    const requested = new URLSearchParams(location.search).get('page');
    mediaPage.replaceChildren(...options.map(option => new Option(option.label, option.value)));
    if (options.some(option => option.value === requested)) mediaPage.value = requested;
    const pageButtons = options.map(option => {
      const entry = button(option.label, () => {
        if (mediaPage.value === option.value) return;
        mediaPage.value = option.value;
        mediaPage.dispatchEvent(new Event('change'));
      }, 'studio-page-entry');
      entry.dataset.page = option.value;
      return [entry, (option.label + ' ' + option.value).toLocaleLowerCase()];
    });
    results.replaceChildren(...pageButtons.map(([entry]) => entry));
    function updateSelection() {
      current.textContent = mediaPage.selectedOptions[0]?.text || 'Homepage';
      for (const [entry] of pageButtons) {
        if (entry.dataset.page === mediaPage.value) entry.setAttribute('aria-current', 'page');
        else entry.removeAttribute('aria-current');
      }
    }
    search.addEventListener('input', () => {
      const term = search.value.trim().toLocaleLowerCase();
      let matches = 0;
      for (const [entry, text] of pageButtons) {
        entry.hidden = !text.includes(term);
        if (!entry.hidden) matches++;
      }
      empty.hidden = matches > 0;
    });
    mediaPage.addEventListener('change', () => {
      const url = new URL(location.href);
      if (mediaPage.value === '/') url.searchParams.delete('page');
      else url.searchParams.set('page', mediaPage.value);
      history.replaceState(null, '', url);
      updateSelection();
      void loadSlots();
    });
    updateSelection();
  }

  async function loadLibrary() {
    let cursor;
    do {
      const result = await api('/api/theme/media' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
      result.items.forEach(addMedia);
      cursor = result.next;
    } while (cursor);
    renderLibrary();
    renderPageMedia();
  }

  renderTable();
  uploadLibrary.addEventListener('change', () => void upload(uploadLibrary.files[0]).finally(() => { uploadLibrary.value = ''; }));
  try {
    updatePages(await api('/api/theme/pages'));
    mediaSection.disabled = false;
    await Promise.all([loadSlots(), loadLibrary()]);
  } catch (error) {
    notify(error.message);
  }
  return { snapshot: () => draft };
}
