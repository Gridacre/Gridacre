const time = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });

export async function supportRequest(path, input) {
  const options = { signal: AbortSignal.timeout(15000) };
  if (input) {
    options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(input);
  }
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Support is unavailable right now.');
  return result;
}

export function renderMessages(container, result, names, earlier = false) {
  const nearEnd = container.scrollHeight - container.scrollTop - container.clientHeight < 48;
  const previousHeight = container.scrollHeight;
  if (!earlier && result.messages.length) container.querySelector('[data-empty]')?.remove();
  const rows = document.createDocumentFragment();
  for (const message of result.messages) {
    if (container.querySelector('[data-message="' + Number(message.id) + '"]')) continue;
    const article = document.createElement('article');
    article.dataset.message = String(message.id);
    article.className = 'support-message support-message-' + message.sender;
    const meta = document.createElement('small');
    meta.textContent = names[message.sender] + ' · ' + time.format(new Date(message.created_at));
    const body = document.createElement('p');
    body.textContent = message.body;
    article.append(meta, body);
    rows.append(article);
  }
  if (earlier) {
    container.prepend(rows);
    container.scrollTop += container.scrollHeight - previousHeight;
  } else {
    container.append(rows);
    if (nearEnd) container.scrollTop = container.scrollHeight;
  }
}
