const startingComparison = {
  headings: ['Year', '', 'Public REITs', 'S&P 500'],
  rows: [
    ['2025', '11.7%', '2.3%', '17.4%'],
    ['2024', '12.2%', '4.3%', '25.0%'],
    ['2023', '13.1%', '11.5%', '26.3%'],
    ['2022', '13.7%', '-25.1%', '-18.1%'],
    ['2021', '13.7%', '39.9%', '28.7%'],
    ['2020', '11.3%', '-5.9%', '18.4%']
  ]
};

const filePattern = /^\/media\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/;
const mediaPrefix = 'files/';
const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
const imageLimit = 12 * 1024 * 1024;
const pdfLimit = 25 * 1024 * 1024;

function themeDefaults() {
  return { comparison: startingComparison, pages: {} };
}

function escapeTheme(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function unescapeTheme(value) {
  return value.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (entity, code) => {
    const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
    if (Object.hasOwn(entities, code)) return entities[code];
    if (code.startsWith('#')) {
      const number = code[1].toLowerCase() === 'x' ? Number.parseInt(code.slice(2), 16) : Number(code.slice(1));
      if (number >= 0 && number <= 0x10ffff) return String.fromCodePoint(number);
    }
    return entity;
  });
}

function renderComparison(theme, content, logo) {
  const { headings, rows } = theme.comparison;
  const sources = ['1', '2', '3'];
  const headers = headings.map((heading, index) => {
    const label = index === 1 && !heading ? '<img src="' + escapeTheme(logo) + '" alt="' + escapeTheme(content.brand) + '">' : escapeTheme(heading);
    return '<th scope="col">' + label + (index ? '<sup>' + sources[index - 1] + '</sup>' : '') + '</th>';
  });
  const body = rows.map(row => '<tr><th scope="row">' + escapeTheme(row[0]) + '</th>' +
    row.slice(1).map(value => '<td' + (/^[-−]/.test(value) ? ' class="negative"' : '') + '>' + escapeTheme(value) + '</td>').join('') + '</tr>');
  return '<table aria-label="Annual return comparison table"><thead><tr>' + headers.join('') + '</tr></thead><tbody>' + body.join('') + '</tbody></table>';
}

const namedImages = {
  '/assets/hero.webp': 'Homepage hero image · desktop',
  '/assets/hero-mobile.webp': 'Homepage hero image · mobile',
  '/assets/retirement.webp': 'Retirement background · desktop',
  '/assets/retirement-mobile.webp': 'Retirement background · mobile',
  '/assets/retirement-layer.webp': 'Retirement foreground person · transparent image',
  '/assets/contact.webp': 'Contact section background',
  '/assets/gridacre-app-preview.webp': 'Contact section phone',
  '/assets/gridacre-step1.webp': 'How it works · first step',
  '/assets/gridacre-step2.webp': 'How it works · second step',
  '/assets/gridacre-step3.webp': 'How it works · third step'
};

function cleanLabel(value) {
  return unescapeTheme(value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ')).trim().slice(0, 130);
}

function fileLabel(source) {
  const path = source.split('?')[0];
  try { return decodeURIComponent(path.split('/').at(-1)); } catch { return path.split('/').at(-1); }
}

function isThemeImage(source) {
  return source.length <= 1900 && /^(?:\/assets\/|https:\/\/)/i.test(source) && !/\.(?:woff2?|ttf|otf|css|js)(?:[?#]|$)/i.test(source);
}

function isThemeDocument(source, title) {
  return source.length <= 1900 && /^https:\/\//i.test(source) && (
    /\.pdf(?:[?#]|$)|\/project-docs\//i.test(source) ||
    /offering circular|fact sheet|project memo|investment documents?|download (?:the )?(?:report|pdf)|\bpdf\b/i.test(title)
  );
}

function transformThemeMedia(html, overrides = {}, collect) {
  function media(kind, raw, label) {
    const source = unescapeTheme(raw);
    const valid = kind === 'image' ? isThemeImage(source) : isThemeDocument(source, label || '');
    if (!valid) return raw;
    const key = kind + ':' + source;
    collect?.({ key, kind, source, label: namedImages[source] || label || fileLabel(source) });
    return Object.hasOwn(overrides, key) ? escapeTheme(overrides[key]) : raw;
  }

  let processed = html.replace(/<(img|source|video)\b[^>]*>/gi, (tag, name) => {
    const label = cleanLabel(tag.match(/\balt=(['"])(.*?)\1/i)?.[2] || '');
    return tag.replace(/\s(src|srcset|poster)=(['"])(.*?)\2/gi, (full, attr, quote, raw) => {
      if ((name.toLowerCase() === 'video' && attr !== 'poster') || /\.(?:mp4|webm)(?:[?#]|$)/i.test(raw)) return full;
      const value = attr === 'srcset'
        ? raw.split(/,\s+(?=\S)/).map(candidate => candidate.replace(/^([^\s]+)(.*)$/, (_, url, density) => media('image', url, label) + density)).join(', ')
        : media('image', raw, label);
      return ' ' + attr + '=' + quote + value + quote;
    });
  });
  processed = processed.replace(/<a\b([^>]*?\bhref=(["'])(.*?)\2[^>]*?)>([\s\S]*?)<\/a>/gi, (full, attrs, quote, href, body) => {
    const next = media('pdf', href, cleanLabel(body));
    return next === href ? full : '<a' + attrs.replace(/\bhref=(["'])(.*?)\1/i, () => 'href=' + quote + next + quote) + '>' + body + '</a>';
  });
  return processed.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (full, quote, source) => 'url(' + quote + media('image', source.trim()) + quote + ')');
}

function transformThemeCopy(html, overrides = {}, collect) {
  let position = 0;
  return html.replace(/(<main\b[^>]*>)([\s\S]*?)(<\/main>)/i, (_, opening, content, closing) =>
    opening + content.replace(/(<(h[1-6]|p|a|button|strong|span|li|dt|dd)\b[^>]*>)([^<>]+)(<\/\2>)/gi, (full, tag, element, value, end) => {
      const namedPosition = tag.match(/\sdata-theme-copy=["'](\d{1,5})["']/i)?.[1];
      const key = 'text:' + (namedPosition ?? position++);
      const original = unescapeTheme(value.trim());
      if (!original) return full;
      collect?.({ key, kind: 'text', label: element.toLowerCase(), value: original });
      return Object.hasOwn(overrides, key) ? tag + escapeTheme(overrides[key]) + end : full;
    }) + closing);
}

function applyTheme(html, settings) {
  if (!settings) return html;
  const media = Object.keys(settings.media).length ? transformThemeMedia(html, settings.media) : html;
  const result = Object.keys(settings.copy || {}).length ? transformThemeCopy(media, settings.copy) : media;
  if (!settings.documents.length) return result;
  const links = settings.documents.map(doc => '<a href="' + escapeTheme(doc.url) + '" target="_blank" rel="noopener">' + escapeTheme(doc.title) + ' <i>↗</i></a>').join('');
  const documents = '<section class="portfolio-section theme-documents" aria-label="Documents"><h2>Documents</h2><div class="docs-grid">' + links + '</div></section>';
  return result.replace('</main>', () => documents + '</main>');
}

function arrayOfStrings(value, length, limit) {
  return Array.isArray(value) && value.length === length && value.every(cell => typeof cell === 'string' && cell.length <= limit);
}

function validateTheme(theme) {
  if (!theme || typeof theme !== 'object' || !arrayOfStrings(theme.comparison?.headings, 4, 60)) return null;
  const { headings, rows } = theme.comparison;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 25 ||
      rows.some(row => !arrayOfStrings(row, 4, 60) || row.some(value => !value.trim()))) return null;
  const comparison = { headings: headings.map(value => value.trim()), rows: rows.map(row => row.map(value => value.trim())) };
  const pages = Object.create(null);
  if (!theme.pages || typeof theme.pages !== 'object' || Array.isArray(theme.pages)) return null;
  for (const [route, page] of Object.entries(theme.pages)) {
    if (!/^\/(?:[a-z\d/_-]*)$/i.test(route) || route.length > 155 || !page || !page.media || typeof page.media !== 'object' || Array.isArray(page.media) ||
        !Array.isArray(page.documents) || page.documents.length > 60) return null;
    const media = Object.create(null);
    for (const [key, target] of Object.entries(page.media)) {
      if (!/^(?:image|pdf):/.test(key) || key.length > 1920 || typeof target !== 'string' || !filePattern.test(target)) return null;
      media[key] = target;
    }
    const documents = [];
    for (const item of page.documents) {
      if (!item || typeof item.title !== 'string' || item.title.length > 140 || !item.title.trim() ||
          typeof item.url !== 'string' || !filePattern.test(item.url)) return null;
      documents.push({ title: item.title.trim(), url: item.url });
    }
    const copy = Object.create(null);
    if (page.copy !== undefined) {
      if (!page.copy || typeof page.copy !== 'object' || Array.isArray(page.copy)) return null;
      for (const [key, value] of Object.entries(page.copy)) {
        if (!/^text:\d{1,5}$/.test(key) || typeof value !== 'string' || value.length > 3500) return null;
        copy[key] = value;
      }
    }
    if (Object.keys(media).length || documents.length || Object.keys(copy).length) pages[route] = { media, documents, copy };
  }
  return { comparison, pages };
}

async function validateMediaReferences(theme, stored, bucket) {
  const added = new Map();
  for (const [route, { media, documents }] of Object.entries(theme.pages)) {
    for (const [slot, url] of Object.entries(media)) {
      if (stored.pages[route]?.media[slot] !== url) added.set(slot.split(':', 1)[0] + ':' + url, { url, kind: slot.startsWith('image:') ? 'image' : 'pdf' });
    }
    for (const document of documents) {
      if (!stored.pages[route]?.documents.some(item => item.url === document.url)) added.set('pdf:' + document.url, { url: document.url, kind: 'pdf' });
    }
  }
  if (added.size > 300 || (added.size && !bucket)) return false;
  const entries = [...added.values()];
  for (let index = 0; index < entries.length; index += 12) {
    const chunk = entries.slice(index, index + 12);
    const results = await Promise.all(chunk.map(async ({ url, kind }) => {
      const object = await bucket.head(mediaPrefix + filePattern.exec(url)[1]);
      return object?.customMetadata?.kind === kind;
    }));
    if (results.includes(false)) return false;
  }
  return true;
}

function fileSignature(bytes, type) {
  const at = (start, value) => Array.from(value).every((character, index) => bytes[start + index] === character.charCodeAt(0));
  switch (type) {
    case 'application/pdf': return at(0, '%PDF-');
    case 'image/png': return bytes[0] === 137 && at(1, 'PNG\r\n\x1a\n');
    case 'image/jpeg': return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case 'image/webp': return at(0, 'RIFF') && at(8, 'WEBP');
    case 'image/gif': return at(0, 'GIF87a') || at(0, 'GIF89a');
    case 'image/avif': return at(4, 'ftyp') && (at(8, 'avif') || at(8, 'avis'));
    default: return false;
  }
}

function publicFilename(value) {
  return value.replace(/[\u0000-\u001f\u007f"/\\]/g, '').trim().slice(0, 160) || 'untitled';
}

function libraryItem(object) {
  return { url: '/media/' + object.key.slice(mediaPrefix.length), name: object.customMetadata?.name || 'Untitled',
    type: object.httpMetadata?.contentType, kind: object.customMetadata?.kind, size: object.size };
}

async function listMedia(bucket, cursor) {
  if (!bucket) return json({ error: 'Media storage is unavailable.' }, 503);
  const result = await bucket.list({ prefix: mediaPrefix, limit: 100, include: ['httpMetadata', 'customMetadata'], cursor: cursor || undefined });
  return json({ items: result.objects.map(libraryItem), next: result.truncated ? result.cursor : null });
}

async function uploadMedia(request, bucket) {
  if (!bucket) return json({ error: 'Media storage is unavailable.' }, 503);
  const type = request.headers.get('content-type')?.split(';')[0];
  const kind = type === 'application/pdf' ? 'pdf' : imageTypes.includes(type) ? 'image' : null;
  if (!kind || !request.body) return json({ error: 'Choose a PDF, PNG, JPEG, WebP, GIF or AVIF file.' }, 400);
  const limit = kind === 'pdf' ? pdfLimit : imageLimit;
  if (Number(request.headers.get('content-length')) > limit) return json({ error: 'The file is too large.' }, 413);
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return json({ error: 'The file is too large.' }, 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const file = new Blob(chunks, { type });
  if (!fileSignature(new Uint8Array(await file.slice(0, 18).arrayBuffer()), type)) {
    return json({ error: 'The file contents do not match the selected format.' }, 400);
  }
  let filename;
  try { filename = decodeURIComponent(request.headers.get('x-file-name') || 'untitled'); }
  catch { filename = 'untitled'; }
  const object = await bucket.put(mediaPrefix + crypto.randomUUID(), file, {
    httpMetadata: { contentType: type },
    customMetadata: { kind, name: publicFilename(filename) }
  });
  return json(libraryItem(object), 201);
}

function fileRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || !size || (!match[1] && !match[2])) return null;
  const from = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const to = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || from > to) return null;
  return { offset: from, length: to - from + 1 };
}

async function serveMedia(request, bucket, id) {
  if (!bucket) return respond('File unavailable.', 'text/plain', 404);
  const key = mediaPrefix + id;
  const info = await bucket.head(key);
  if (!info) return respond('File unavailable.', 'text/plain', 404);
  const header = request.method === 'GET' && request.headers.get('range');
  const range = header ? fileRange(header, info.size) : null;
  const headers = {
    'cache-control': 'private, max-age=3600',
    'accept-ranges': 'bytes',
    'content-disposition': 'inline; filename*=UTF-8\'\'' + encodeURIComponent(info.customMetadata?.name || 'untitled').replaceAll("'", '%27')
  };
  if (header && !range) return respond(null, 'text/plain', 416, { ...headers, 'content-range': 'bytes */' + info.size });
  if (range) headers['content-range'] = 'bytes ' + range.offset + '-' + (range.offset + range.length - 1) + '/' + info.size;
  headers['content-length'] = String(range?.length ?? info.size);
  const file = request.method === 'HEAD' ? null : await bucket.get(key, range ? { range } : undefined);
  return respond(file?.body ?? null, info.httpMetadata?.contentType || 'application/octet-stream', range ? 206 : 200, headers);
}
