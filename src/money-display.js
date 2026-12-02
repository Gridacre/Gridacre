(() => {
  const skip = 'script,style,template,noscript,textarea,select,code,pre,svg,[contenteditable],[data-keep-money-text],.display-money';
  const amount = /\$[ \u00a0]*(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?![\dA-Za-z]|[.,]\d)/g;

  function formatText(node) {
    if (!node.parentElement || node.parentElement.closest(skip) || !node.data.includes('$')) return;
    const matches = [...node.data.matchAll(amount)];
    if (!matches.length) return;
    const fragment = document.createDocumentFragment();
    let end = 0;
    for (const match of matches) {
      const value = match[0];
      fragment.append(node.data.slice(end, match.index));
      const wrapper = document.createElement('span');
      wrapper.className = 'display-money';
      const cents = document.createElement('span');
      cents.className = 'display-money-cents';
      cents.textContent = value.slice(-3);
      wrapper.append(value.slice(0, -3), cents);
      fragment.append(wrapper);
      end = match.index + value.length;
    }
    fragment.append(node.data.slice(end));
    node.replaceWith(fragment);
  }

  function format(root) {
    if (root.nodeType === Node.TEXT_NODE) return formatText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.closest(skip)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const fields = [];
    for (let field = walker.nextNode(); field; field = walker.nextNode()) {
      if (field.data.includes('$')) fields.push(field);
    }
    fields.forEach(formatText);
  }

  format(document.body);
  const options = { childList:true, characterData:true, subtree:true };
  const observer = new MutationObserver(records => {
    observer.disconnect();
    try {
      for (const record of records) {
        if (record.type === 'characterData') format(record.target);
        else for (const node of record.addedNodes) format(node);
      }
    } finally {
      observer.observe(document.body, options);
    }
  });
  observer.observe(document.body, options);
})();
