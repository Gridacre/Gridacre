(() => {
  const oldMail = /\b[\w.+-]+@(?:[\w-]+\.)*energea\.com\b/gi;
  const oldSite = /(?:https?:\/\/)?(?:www\.)?energea\.com(?:\.br)?(?:\/[\w./%?&=#+-]*)?/gi;
  const oldName = /energea/gi;
  const copyAttributes = ['alt', 'title', 'aria-label', 'aria-description', 'placeholder'];
  const copyMeta = /^(description|application-name|author|keywords|og:(title|description|site_name)|twitter:(title|description))$/i;
  const structuredData = 'script[type="application/ld+json"]';
  const nonCopy = 'script:not([type="application/ld+json"]), style, noscript';
  const schemaCopyKeys = new Set(['name', 'headline', 'description', 'alternateName', 'text', 'caption', 'brand']);

  function rebrand(value) {
    return value.replace(oldMail, 'the Gridacre team').replace(oldSite, 'this website').replace(oldName, match =>
      match === match.toUpperCase() ? 'GRIDACRE' : 'Gridacre');
  }

  function replaceAttribute(element, name) {
    const value = element.getAttribute(name);
    if (!value) return;
    const updated = rebrand(value);
    if (updated !== value) element.setAttribute(name, updated);
  }

  function updateStructuredData(element) {
    const source = element.textContent;
    if (!/energea/i.test(source)) return;
    let updated;
    try {
      updated = JSON.parse(source, (key, value) => {
        if (typeof value !== 'string') return value;
        if (schemaCopyKeys.has(key)) return rebrand(value);
        if (['@id', 'url', 'item', 'mainEntityOfPage'].includes(key)) {
          return value.replace(/^https?:\/\/(?:www\.)?energea\.com(?=\/|#|\?|$)/i, location.origin);
        }
        return value;
      });
    } catch { return; }
    const json = JSON.stringify(updated);
    if (JSON.stringify(JSON.parse(source)) !== json) element.textContent = json;
  }

  function updateElement(element) {
    for (const name of copyAttributes) if (element.hasAttribute(name)) replaceAttribute(element, name);
    if (element.matches('meta') && copyMeta.test(element.getAttribute('name') || element.getAttribute('property') || '')) {
      replaceAttribute(element, 'content');
    }
    if (element.matches(structuredData)) updateStructuredData(element);
    if (element.matches('a[download][href*="/assets/logos/"]')) {
      const filename = element.getAttribute('download') || element.getAttribute('href').split('/').at(-1);
      const updated = filename.replace(/energea/gi, 'gridacre');
      if (updated !== filename) element.setAttribute('download', updated);
    }
    if (element.matches('a[href]') && /^mailto:[^?]*@(?:[\w-]+\.)*energea\.com(?:$|\?)/i.test(element.getAttribute('href'))) {
      element.removeAttribute('href');
    }
  }

  function updateText(node) {
    if (node.parentElement?.matches(structuredData)) {
      updateStructuredData(node.parentElement);
      return;
    }
    if (node.parentElement?.closest(nonCopy)) return;
    const updated = rebrand(node.data);
    if (updated !== node.data) node.data = updated;
  }

  function updateTree(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      updateText(node);
      return;
    }
    if (!(node instanceof Element) || node.matches(nonCopy)) return;
    updateElement(node);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: child => child instanceof Element && child.matches(nonCopy)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
    });
    while (walker.nextNode()) {
      if (walker.currentNode.nodeType === Node.TEXT_NODE) updateText(walker.currentNode);
      else updateElement(walker.currentNode);
    }
  }

  new MutationObserver(records => {
    const added = new Set();
    for (const record of records) {
      if (record.type === 'characterData') updateText(record.target);
      else if (record.type === 'attributes') updateElement(record.target);
      else record.addedNodes.forEach(node => added.add(node));
    }
    for (const node of added) {
      if (!node.isConnected) continue;
      let ancestor = node.parentNode;
      while (ancestor && !added.has(ancestor)) ancestor = ancestor.parentNode;
      if (!ancestor) updateTree(node);
    }
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...copyAttributes, 'content', 'href'],
  });

  updateTree(document.documentElement);
})();
