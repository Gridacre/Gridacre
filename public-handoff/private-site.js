(() => {
  const homeRail = document.createElement('script');
  homeRail.src = '/branding/home-portfolio-rail.js';
  document.head.append(homeRail);
  const chatStyles = document.createElement('link');
  chatStyles.rel = 'stylesheet';
  chatStyles.href = '/support/chat.css';
  document.head.append(chatStyles);
  const chatScript = document.createElement('script');
  chatScript.type = 'module';
  chatScript.src = '/support/chat.js';
  document.addEventListener('DOMContentLoaded', () => document.head.append(chatScript), {once:true});
  const isVisualEditor = window.parent !== window && new URLSearchParams(location.search).get('gridacre-edit') === '1';
  if (isVisualEditor) {
    const editStyles = document.createElement('link');
    editStyles.rel = 'stylesheet';
    editStyles.href = '/support/portfolio-edit-mode.css';
    document.head.append(editStyles);
  }
  const managedStyle = document.createElement('link');
  managedStyle.rel = 'stylesheet';
  managedStyle.href = '/support/managed-content.css';
  document.head.append(managedStyle);
  const managedScript = document.createElement('script');
  managedScript.type = 'module';
  managedScript.src = '/support/managed-content.js';
  document.head.append(managedScript);

  const localFetch = window.fetch.bind(window);
  // The build replaces null with the names of the fixture files it emitted.
  const fixtureNames = null;
  const originalHosts = new Set(['energea.com', 'www.energea.com']);
  const canonicalize = value => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
    }
    return value;
  };
  const signature = (query, variables) => JSON.stringify([(query ?? '').replace(/\s+/g, ' ').trim(), canonicalize(variables ?? {})]);
  const sessionVisible = /^(?!\/(?:admin|investor|dashboard|login|signup|get-started|support)(?:[/.]|$))/.test(location.pathname);
  let signedIn = false;
  const loginLinks = /^(?:log[ -]?in|sign[ -]?in)$/i;
  const signupLinks = /^(?:create (?:an )?account|sign up|register|get started)$/i;
  const dedicatedAuthPaths = /^\/(?:login|get-started|register|signup|investor\/(?:login|signup))(?:\/|$)/i;

  function applyInvestorSession() {
    if (!signedIn) return;
    for (const control of document.querySelectorAll('a[href], button, [role="button"]')) {
      const label = (control.getAttribute('aria-label') || control.textContent).trim();
      if (control.matches('[data-gridacre-dashboard-entry],[data-gridacre-signed-in-hidden]')) continue;
      const route = control instanceof HTMLAnchorElement ? new URL(control.href,location.href) : null;
      if (!(route?.origin === location.origin && dedicatedAuthPaths.test(route.pathname)) &&
          !loginLinks.test(label) && !signupLinks.test(label)) continue;

      // In a navigation group, keep one dashboard link when the two public auth links coexist.
      const group = control.closest('header, [role="banner"], .MuiAppBar-root, .MuiDrawer-paper, [role="menu"], body > nav');
      if (!group) continue;
      if (group?.querySelector('[data-gridacre-dashboard-entry]')) {
        control.hidden = true;
        control.setAttribute('data-gridacre-signed-in-hidden','');
        continue;
      }
      control.setAttribute('data-gridacre-dashboard-entry','');
      control.setAttribute('aria-label','Dashboard');
      if (route) control.href = '/dashboard';
      const text = [...control.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
      if (text) text.textContent = 'Dashboard';
      else control.textContent = 'Dashboard';
    }
  }

  if (sessionVisible && !isVisualEditor) {
    localFetch('/api/investor-session', { cache:'no-store', signal:AbortSignal.timeout(5000) })
      .then(response => response.ok ? response.json() : null)
      .then(session => {
        if (!session?.signedIn) return;
        signedIn = true;
        const styles = document.createElement('link');
        styles.rel = 'stylesheet';
        styles.href = '/support/signed-in-navigation.css';
        document.head.append(styles);
        applyInvestorSession();
        const sessionObserver = new MutationObserver(applyInvestorSession);
        sessionObserver.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
      }).catch(() => {});
  }

  const fixtureRequests = new Map();
  let publicSettingsRequest;
  let referenceProductionRequest;
  let solarProjectsRequest;

  function publishedSolarProjects() {
    solarProjectsRequest ??= localFetch('/api/solar-projects', { signal: AbortSignal.timeout(5000) })
      .then(response => response.ok ? response.json() : [])
      .then(projects => Array.isArray(projects) ? projects : [])
      .catch(() => []);
    return solarProjectsRequest;
  }

  const solarPortfolioPage = /^\/investment\/(5|7|9|48)\/?$/.exec(location.pathname);
  if (solarPortfolioPage) {
    publishedSolarProjects().then(projects => {
      const rows = projects.filter(project => String(project.portfolio) === solarPortfolioPage[1]);
      if (!rows.length) return;

      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = '/support/solar-projects.css';
      document.head.append(css);

      const section = document.createElement('section');
      section.className = 'solar-public-projects';
      section.setAttribute('aria-labelledby', 'solar-public-projects-title');
      const heading = document.createElement('h2');
      heading.id = 'solar-public-projects-title';
      heading.textContent = 'Solar projects';
      const cards = document.createElement('div');
      cards.className = 'solar-project-grid';
      for (const project of rows) {
        const card = document.createElement('a');
        card.className = 'solar-record';
        card.href = '/solar-project?project=' + encodeURIComponent(project.id);
        const photo = document.createElement('img');
        photo.loading = 'lazy';
        photo.alt = '';
        photo.src = project.photo;
        const details = document.createElement('div');
        const status = document.createElement('small');
        status.textContent = project.status;
        const name = document.createElement('strong');
        name.textContent = project.name;
        const capacity = document.createElement('span');
        const size = Number(project.capacity);
        capacity.textContent = size > 0 ? new Intl.NumberFormat(document.documentElement.lang || 'en', {
          maximumFractionDigits: 2
        }).format(size < 1 ? size * 1000 : size) + (size < 1 ? ' kW' : ' MW') : 'Capacity undisclosed';
        details.append(status, name, capacity);
        card.append(photo, details);
        cards.append(card);
      }
      section.append(heading, cards);
      const mount = () => {
        if (section.isConnected) return;
        const footer = document.querySelector('footer, [role="contentinfo"]');
        if (footer) footer.before(section);
      };
      mount();
      const keepMounted = new MutationObserver(mount);
      keepMounted.observe(document.body, { childList:true, subtree:true });
    });
  }

  function mergeSolarProjects(portfolio, projects) {
    if (!Array.isArray(portfolio?.activeProjects)) return portfolio;
    const additions = projects.filter(project => String(project.portfolio) === String(portfolio.id));
    if (!additions.length) return portfolio;
    const activeProjects = [...portfolio.activeProjects];
    for (const project of additions) {
      const knownId = /^\w[\w-]*-(\d{1,6})$/.exec(project.id)?.[1];
      const index = knownId ? activeProjects.findIndex(item => String(item.id) === knownId) : -1;
      const previous = activeProjects[index];
      const key = Array.from(project.id).reduce((hash, character) => (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0, 0);
      const item = {
        ...previous, id:previous?.id ?? (knownId ? Number(knownId) : 100000 + key),
        __typename:'Project', name:project.name, shortSummary:project.summary, countryName:project.country,
        systemSizeDC:project.capacity, latitude:project.latitude, longitude:project.longitude,
        primaryImage:{ ...previous?.primaryImage, __typename:'ProjectImage', url:project.photo },
        projectInvestmentStatus:{ ...previous?.projectInvestmentStatus, __typename:'ProjectInvestmentStatus', name:project.status },
        portfolio:{ id:portfolio.id, __typename:'Portfolio' }
      };
      if (index >= 0) activeProjects[index] = item;
      else activeProjects.unshift(item);
    }
    return { ...portfolio, activeProjects };
  }

  function mergeSolarProduction(metrics, projects) {
    if (!metrics?.projectProduction) return metrics;
    const records = new Map(metrics.projectProduction.map(project => [project.id, project]));
    for (const project of projects) {
      if (!project.monthly.length || project.latitude === null || project.longitude === null) continue;
      const existing = records.get(project.id);
      const monthlyProduction = project.monthly.map(([month,mwh]) => ({ month, mwh }));
      records.set(project.id, {
        ...existing, id:project.id, name:project.name, country:project.country, portfolioId:project.portfolio,
        latitude:project.latitude, longitude:project.longitude, systemSizeDC:project.capacity, imageUrl:project.photo,
        generatedMWh:existing?.generatedMWh ?? monthlyProduction.reduce((sum, row) => sum + row.mwh, 0), monthlyProduction
      });
    }
    return { ...metrics, projectProduction:[...records.values()] };
  }

  function readPublicSettings() {
    publicSettingsRequest ??= localFetch('/api/public-settings', { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then(response =>
      response.ok ? response.json() : null).catch(() => null).then(settings => {
      if (!isVisualEditor) return settings;
      try {
        const draft = JSON.parse(sessionStorage.getItem('gridacre-visual-draft') || 'null');
        return draft ? { ...settings, ...draft } : settings;
      } catch { return settings; }
    });
    return publicSettingsRequest;
  }
  window.gridacreReadPublicSettings = readPublicSettings;

  function withPublishedFigures(snapshot, settings) {
    if (!settings || !snapshot?.data) return snapshot;
    const { figures, presentation, portfolioDetails } = settings;
    const data = { ...snapshot.data };
    if (figures) {
      if (Object.hasOwn(data, 'getAUM')) data.getAUM = figures.totalInvested;
      if (Object.hasOwn(data, 'getTotalMWCached')) data.getTotalMWCached = figures.megawatts;
      if (data.getLatestNAVBasedIRRCached) {
        data.getLatestNAVBasedIRRCached = {
          ...data.getLatestNAVBasedIRRCached, navBasedIRR: figures.realizedIrr
        };
      }
    }
    const product = data.getBlendedProduct;
    if (figures && String(product?.id) === '1' && product.projectedCOCYield) {
      data.getBlendedProduct = {
        ...product, projectedCOCYield: `${figures.targetIrrLow}-${figures.targetIrrHigh}%`
      };
    }
    const visible = presentation?.visiblePortfolioIds;
    const number = value => {
      const parts = /^\$?\s*([+-]?[\d,.]+)\s*([kmb])?\s*%?$/i.exec(value || '');
      return parts ? Number(parts[1].replaceAll(',', '')) * ({ k: 1e3, m: 1e6, b: 1e9 }[parts[2]?.toLowerCase()] ?? 1) : NaN;
    };
    function publishedCard(portfolio) {
      if (String(portfolio.id) === '1' && figures?.targetIrrLow != null && figures?.targetIrrHigh != null) {
        return { ...portfolio, projectedCOCYield: `${figures.targetIrrLow}-${figures.targetIrrHigh}%` };
      }
      const changes = portfolioDetails?.[portfolio.id];
      if (!changes) return portfolio;
      const irr = number(changes.irr?.value);
      const invested = number(changes.invested?.value);
      return {
        ...portfolio,
        ...(Number.isFinite(irr) ? { realizedIRR: irr, projectedCOCYield: changes.irr.value.includes('%') ? changes.irr.value : irr + '%' } : {}),
        ...(Number.isFinite(invested) && portfolio.currentEquityData
          ? { currentEquityData: { ...portfolio.currentEquityData, totalNetRaised: invested } } : {})
      };
    }
    for (const key of ['allHomePagePortfolios', 'allPublicNonClosedPortfolios', 'allPublicPortfoliosAcceptingInvestments']) {
      if (Array.isArray(data[key])) data[key] = data[key]
        .filter(portfolio => !Array.isArray(visible) || !['5', '7', '9', '48'].includes(String(portfolio.id)) || visible.includes(String(portfolio.id)))
        .map(publishedCard);
    }
    return { ...snapshot, data };
  }

  function fixtures(query) {
    const name = /^\s*query\s+([_A-Za-z]\w*)/.exec(query)?.[1] || 'anonymous';
    if (fixtureNames && !fixtureNames.has(name)) return new Map();
    if (!fixtureRequests.has(name)) {
      const request = localFetch('/public-queries/' + name + '.json', { signal: AbortSignal.timeout(8000) })
        .then(response => response.ok ? response.json() : [])
        .then(rows => new Map(rows.map(({ query, variables, response }) => [signature(query, variables), response])))
        .catch(error => { fixtureRequests.delete(name); throw error; });
      fixtureRequests.set(name, request);
    }
    return fixtureRequests.get(name);
  }

  function sitePath(url) {
    const { pathname, search, hash } = url;
    if (pathname.startsWith('/media/')) return pathname + search + hash;
    if (/^\/users(?:\/|$)/.test(pathname)) return '/login/';
    const path = pathname === '/' || /\.[a-z0-9]+$/i.test(pathname) ? pathname : pathname.replace(/\/*$/, '/');
    return path + search + hash;
  }

  const archived=new Set(/*archived*/[]);
  let articleSection=false;
  localFetch('/api/articles-enabled',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
    if(data?.enabled===true){articleSection=true;localizeLinks(document.documentElement)}
  }).catch(()=>{});
  function localizeLink(anchor) {
    if (!anchor.hasAttribute('href')) return;
    const raw = anchor.getAttribute('href');
    if (raw.startsWith('#') || /^(mailto:|tel:|data:|blob:)/i.test(raw)) return;
    let url;
    try { url = new URL(raw, document.baseURI); } catch { return; }
    if (url.origin === location.origin && /^\/cdn-cgi\/l\/email-protection\/?$/.test(url.pathname)) {
      anchor.setAttribute('href', 'mailto:support@gridacre.xyz');
      if (anchor.textContent.trim() === '[email protected]') anchor.textContent = 'support@gridacre.xyz';
      return;
    }
    if (originalHosts.has(url.hostname) || url.origin === location.origin) {
      const pathname=url.pathname.replace(/\/$/,'');
      if (pathname==='/articles') {
        anchor.style.display=articleSection?'':'none';
        anchor.hidden=!articleSection;
      } else if(archived.has(pathname)) {
        anchor.removeAttribute('href');
        anchor.style.pointerEvents='none';
        return;
      }
      if (articleSection && pathname==='/faq' && anchor.closest('nav,header,footer,[role=menu],ul.MuiList-root') &&
          !anchor.closest('nav,header,footer,[role=menu],ul.MuiList-root').querySelector('a[href^="/articles"]')) {
        const item=anchor.cloneNode(true);
        for(const attr of ['id','aria-current','aria-labelledby','target'])item.removeAttribute(attr);
        item.setAttribute('aria-label','Articles');
        item.href='/articles/';
        const walker=document.createTreeWalker(item,NodeFilter.SHOW_TEXT);
        let text,changed=false;
        while((text=walker.nextNode()))if(/^faq$/i.test(text.nodeValue.trim())){text.nodeValue='Articles';changed=true}
        if(!changed)item.textContent='Articles';
        anchor.after(item);
      }
      const href = sitePath(url);
      if (href !== raw) anchor.setAttribute('href', href);
    } else if (/(^|\.)(auth|auth0)\.energea\.com$|^energea\.auth0\.com$/.test(url.hostname)) {
      anchor.setAttribute('href', '/login/');
    }
  }

  function localizeLinks(node) {
    if (!(node instanceof Element)) return;
    if (node.matches('a[href]')) localizeLink(node);
    node.querySelectorAll('a[href]').forEach(localizeLink);
  }

  // The archived public UI renders these operations through its existing client.
  // Never proxy arbitrary queries or account mutations to a third party.
  const operations = new Map([
    ['CreateDeveloperProject',['project','createDeveloperProject',true]],
    ['SendContactUsEmail',['contact','sendContactUsEmail',true]],
    ['CreateFeedbackItem',['feedback','createFeedbackItem',true]],
    ['JoinWealthAdvisorsEmailList',['wealth','joinWealthAdvisorsEmailList']],
    ['JoinGlobalArtExchangeEmailList',['art','joinGlobalArtExchangeEmailList']],
    ['SendPortfolioFollowRequest',['follow','sendPortfolioFollowRequest']],
    ['CreateHubSpotRentMyRoofDealAndContact',['roof','createHubSpotRentMyRoofDealAndContact']]
  ]);
  let draft;
  async function submitPublic(body) {
    if (isVisualEditor) throw Error('Open this form outside the editor.');
    draft ??= crypto.randomUUID();
    const response=await localFetch('/api/public-forms',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({...body,draft}),signal:AbortSignal.timeout(30000)
    });
    const result=await response.json();
    if (!response.ok || !result?.id) throw Error('Could not save your request.');
    return result;
  }
  window.gridacreUploadProposal=async file=>{
    if (!file.size || file.size>10485760) throw Error('Check the document size.');
    const {url,id}=await submitPublic({kind:'upload',name:file.name,size:file.size});
    const response=await localFetch(url,{method:'PUT',credentials:'omit',referrerPolicy:'no-referrer',
      headers:{'content-type':'application/octet-stream','x-upsert':'false'},
      body:file.slice(0,file.size,'application/octet-stream'),signal:AbortSignal.timeout(120000)});
    if(!response.ok) throw Error('Upload failed.');
    return {Key:id};
  };
  async function submitMutation(query) {
    const name=/^\s*mutation\s+(\w+)/.exec(query?.query)?.[1];
    const action=name==='SendContactUsEmail' && /\bsendFeedbackEmail\s*\(/.test(query.query)
      ? ['feedback','sendFeedbackEmail',true] : operations.get(name);
    if (!action) return {errors:[{message:'This operation is unavailable. Please contact Gridacre support.'}]};
    const [kind,field,object]=action;
    try {
      const {id}=await submitPublic({kind,input:query.variables?.input??query.variables});
      return {data:{[field]:object?{id}:true}};
    } catch {
      return {errors:[{message:'Unable to save your submission. Check your entries and try again.'}]};
    }
  }


  window.fetch = async (input, options) => {
    const raw = input instanceof Request ? input.url : input;
    const url = new URL(raw, location.origin);
    if (url.pathname !== '/graphql' || !(url.origin === location.origin || originalHosts.has(url.hostname))) {
      return localFetch(input, options);
    }
    const body = options?.body ?? (input instanceof Request ? await input.clone().text() : null);
    let payload;
    try { payload = JSON.parse(body); }
    catch { return Response.json({ errors: [{ message: 'Invalid request' }] }, { status: 400 }); }
    const settingsRequest = readPublicSettings();
    async function reply(query) {
      if (!/^\s*(?:query\b|\{)/i.test(query?.query ?? '')) {
        return submitMutation(query);
      }
      const [lookup, settings] = await Promise.all([fixtures(query.query), settingsRequest]);
      const snapshot = lookup.get(signature(query.query, query.variables));
      if (/^\s*query\s+ImpactPageMetrics\b/.test(query.query || '') && !snapshot?.data?.impactPageMetrics?.monthlyProduction?.length) {
        referenceProductionRequest ??= localFetch('/reference-production.json', { signal: AbortSignal.timeout(8000) }).then(response =>
          response.ok ? response.json() : null).catch(() => null);
        return { data: { impactPageMetrics: mergeSolarProduction(await referenceProductionRequest, await publishedSolarProjects()) } };
      }
      const response = withPublishedFigures(snapshot, settings) ?? { data: null };
      const data = response.data ? { ...response.data } : null;
      if (data?.portfolio?.activeProjects || data?.impactPageMetrics ||
          /^\s*query\s+PublicProjectsQuery\b/.test(query.query || '')) {
        const projects = await publishedSolarProjects();
        if (!projects.length) return response;
        if (data.portfolio) data.portfolio = mergeSolarProjects(data.portfolio, projects);
        if (data.impactPageMetrics) data.impactPageMetrics = mergeSolarProduction(data.impactPageMetrics, projects);
        if (/^\s*query\s+PublicProjectsQuery\b/.test(query.query || '') && data.allPublicPortfoliosAcceptingInvestments) {
          data.allPublicPortfoliosAcceptingInvestments = data.allPublicPortfoliosAcceptingInvestments.map(portfolio => mergeSolarProjects(portfolio, projects));
        }
        return { ...response, data };
      }
      return response;
    }
    return Response.json(Array.isArray(payload) ? await Promise.all(payload.map(reply)) : await reply(payload));
  };

  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') localizeLinks(record.target);
      else record.addedNodes.forEach(localizeLinks);
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  document.addEventListener('DOMContentLoaded', () => localizeLinks(document.documentElement), { once: true });
  document.addEventListener('click', event => {
    const portfolio = event.target.closest('[data-gridacre-card-irr]');
    if (isVisualEditor && portfolio) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const rect = portfolio.getBoundingClientRect().toJSON();
      window.parent.postMessage(portfolio.dataset.gridacreCardIrr === '1'
        ? { type: 'gridacre-site-select', field: 'targetIrr', rect }
        : { type: 'gridacre-portfolio-select', id: portfolio.dataset.gridacreCardIrr, rect,
          field: 'irr', value: portfolio.textContent.trim() }, location.origin);
      return;
    }
    const marker = event.target.closest('[data-gridacre-setting]');
    if (isVisualEditor && marker) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.parent.postMessage({ type: 'gridacre-site-select', field: marker.dataset.gridacreSetting, index: marker.hasAttribute('data-gridacre-index') ? Number(marker.dataset.gridacreIndex) : undefined, rect: marker.getBoundingClientRect().toJSON() }, location.origin);
      return;
    }
    const control = event.target.closest('a, button, [role="button"]');
    if (!control) return;
    if (signedIn && control.hasAttribute('data-gridacre-dashboard-entry') &&
        event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.gridacreNavigation?.navigate('/dashboard');
      location.assign('/dashboard');
      return;
    }
    const normalizedLabel = (control.getAttribute('aria-label') || control.textContent).trim();
    if (/^watch video$/i.test(normalizedLabel) && /^\/investment\/(?:5|9)(?:\/|$)/.test(location.pathname)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (isVisualEditor && control instanceof HTMLAnchorElement) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const url = new URL(control.href, location.href);
      if (url.origin === location.origin && /^\/product\/1\/?$/.test(url.pathname)) {
        window.parent.postMessage({ type: 'gridacre-preview-index' }, location.origin);
      }
      return;
    }
    if (control instanceof HTMLAnchorElement) localizeLink(control);
    if(control instanceof HTMLAnchorElement && control.pathname.replace(/\/$/,'')==='/articles' && control.origin===location.origin){
      event.preventDefault();
      event.stopImmediatePropagation();
      if(articleSection){window.gridacreNavigation?.navigate('/articles/');location.assign('/articles/')}
      return;
    }
    const label = (control.getAttribute('aria-label') || control.textContent).trim();
    const path = control instanceof HTMLAnchorElement ? new URL(control.href, location.href).pathname : '';
    if (/^\/get-started(?:\/|$)/.test(path) || /^(?:create (?:an )?account|get started)$/i.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.gridacreNavigation?.navigate('/get-started/');
      location.assign('/get-started/');
    } else if (/^log\s*in$/i.test(label)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.gridacreNavigation?.navigate('/login/');
      location.assign('/login/');
    }
  }, true);
  if (isVisualEditor) {
    function enableCanvasTargets() {
      for (const marker of document.querySelectorAll(':is([data-gridacre-setting],[data-gridacre-card-irr]):not(button):not([role="button"])')) {
        marker.tabIndex = 0;
        marker.setAttribute('role', 'button');
      }
    }
    new MutationObserver(enableCanvasTargets).observe(document.documentElement, { childList:true, subtree:true });
    enableCanvasTargets();
  }
  if (isVisualEditor) document.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-gridacre-card-irr],[data-gridacre-setting]:not(button)')) {
      event.preventDefault();
      event.target.click();
    }
  });
  document.addEventListener('submit', event => {
    if (event.target.matches('[data-gridacre-application]')) return;
    event.preventDefault();
    // Keep browser navigation off, but let each form's own handler run.
  }, true);
})();
