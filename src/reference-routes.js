let cachedReference;

function getReferenceData() {
  if (!cachedReference) {
    const compressed = Uint8Array.from(atob(referenceDataEncoded), character => character.charCodeAt(0));
    cachedReference = new Response(
      new Response(compressed).body.pipeThrough(new DecompressionStream('gzip'))
    ).json();
  }
  return cachedReference;
}

function escapeReference(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

const referenceArtwork = [
  [/\/about-us\/about-us-banner\.(?:webp|png)$/i, '/assets/africa-hero.webp'],
  [/\/connecting-communities-energea-community-solar-brazil\/Energea_connect_2(?:\.webp)?$/i, '/assets/hero.webp'],
  [/\/Hecate_Global_Renewables\.png$/i, '/assets/hero.webp'],
  [/\/south-africa-backup-power-math\/open-graph-img-1200x630\.png$/i, '/assets/africa-hero.webp'],
  [/\/infrastructure-investments-not-created-equal\.png$/i, '/assets/lulekani.webp'],
  [/\/retirement-investing-autopilot-index-funds-private-markets\/1200x627\.png$/i, '/assets/retirement.webp'],
  [/\/ira-investing-energy-infrastructure-og\.png$/i, '/assets/retirement.webp'],
  [/\/renewable-energy-cash-flow-feed\.jpg$/i, '/assets/hero.webp'],
  [/\/npr-social-landing\.jpg$/i, '/assets/hero.webp'],
  [/\/IRA_open_graph_img\.png$/i, '/assets/retirement.webp'],
  [/\/films-og\.png$/i, '/assets/contact.webp'],
  [/\/market-intelligence\/Energea_-_Market_Intelligence_Report_.*\.jpg$/i, '/assets/hero.webp']
];

function brandedReferenceArtwork(url) {
  if (!url.startsWith('https://res.cloudinary.com/energea/')) return url;
  return referenceArtwork.find(([pattern]) => pattern.test(url))?.[1] ?? url;
}

function brandReferenceImages(html) {
  return html.replace(/https:\/\/res\.cloudinary\.com\/energea\/[^"'\s<>&)]+/gi, brandedReferenceArtwork);
}

function referenceImage(url) {
  if (typeof url === 'string' && /^\/assets\/[\w.-]+$/.test(url)) return url;
  try {
    const source = new URL(url);
    return ['res.cloudinary.com', 'www.energea.com'].includes(source.hostname) && source.protocol === 'https:' ? brandedReferenceArtwork(source.href) : '';
  } catch {
    return '';
  }
}

function catalogEntry(entry, path) {
  const image = path === '/annual-report' ? '/assets/hero.webp' : referenceImage(entry.image);
  return '<a data-page-item href="' + escapeReference(path) + '">' +
    (image ? '<img src="' + escapeReference(image) + '" alt="" loading="lazy">' : '') +
    '<span>' + escapeReference(entry.title) + '</span></a>';
}

const mainPages = new Set([
  '/', '/investments', '/core', '/get-started', '/about-us', '/impact', '/wealth',
  '/energy-infrastructure-investing', '/investing-in-private-markets', '/how-it-works',
  '/performance', '/ira', '/annual-report', '/liquidity', '/articles',
  '/faq', '/reviews', '/npr', '/globalcitizen',
  '/mobile', '/rise-of-alternatives', '/suncast', '/developers', '/careers',
  '/press-kit', '/press-kits/gridacre', '/logos', '/styleguide', '/glossary',
  '/market-intelligence', '/ccpa-data-subject-request', '/privacy-policy', '/terms-of-service',
  '/account-deletion-policy', '/sms-consent-policy', '/beneficiary-agreement', '/referral-program-terms'
]);

const currentOfferings = [
  ['/product/1', 'Gridacre Index', '7–14%', 'Est. IRR', 'Build Portfolio', 'africa'],
  ['/investment/5', 'Community Solar in Brazil', '13.9%', 'Realized IRR', 'View Portfolio', 'brazil'],
  ['/investment/9', 'Solarize Africa', '10.4%', 'Realized IRR', 'View Portfolio', 'africa'],
  ['/investment/48', 'LATAM Energy', '10–12%', 'Est. IRR', 'View Portfolio', 'latam'],
  ['/investment/7', 'U.S. Energy Infrastructure', '7.3%', 'Realized IRR', 'View Portfolio', 'us']
];

const investorEntryPaths = new Set(['/get-started', '/signup', '/sign-up', '/register', '/create-account', '/investor/signup']);
const retiredPages = new Set(['/referral-program', '/quarterly-webinars', '/2024-q3-investor-webinar-recap', '/films', '/tax-center','/mobile', '/preview/mobile', ...investorEntryPaths]);

function renderCatalog(path, title, routes) {
  const symbol = path === '/articles' ? 'Articles' : 'Explore Gridacre';
  const items = Object.entries(routes)
    .filter(([href]) => !retiredPages.has(href))
    .filter(([href]) => path !== '/articles' || (!mainPages.has(href) && !/^\/(?:investment|product|market)\//.test(href)))
    .sort(([, left], [, right]) => left.title.localeCompare(right.title));
  return '<section class="reference-catalog reveal"><p class="eyebrow">' + symbol + '</p><h1>' + title +
    '</h1><p class="intro-text">Browse ' + (path === '/articles' ? 'news, market analysis, and insights from Gridacre.' : 'Gridacre pages and resources.') +
    '</p><label>Search <input type="search" data-page-filter placeholder="Search by title"></label>' +
    '<p data-page-count aria-live="polite">' + items.length + ' results</p><div class="reference-listing">' +
    items.map(([href, entry]) => catalogEntry(entry, href)).join('') + '</div></section>';
}

function renderInvestments(routes, brand) {
  const launch = { 5: 'Nov 2020', 9: 'Aug 2021', 7: 'Jul 2021' };
  const offerings = currentOfferings.slice(1).map(([href, title, rate, label]) => {
    const id = href.split('/').at(-1);
    const data = referencePortfolioData.portfolio[id];
    const image = '/assets/investment-offering-' + id + '.webp';
    const summary = id === '9'
      ? 'Rooftop solar and battery storage for schools, retirement communities and businesses across South Africa.'
      : data?.summary;
    const invested = id === '9' ? '$18.1M' : id === '7' ? '$12.0M' : data?.raised
      ? '$' + (data.raised / 1000000).toFixed(1) + 'M' : '—';
    return '<article class="builder-offering investment-offering reveal"><img src="' + escapeReference(image) + '" alt="" loading="lazy">' +
      '<div><p class="investment-rate"><strong>' + rate.replace('%', '<small>%</small>') + '</strong><span>' + label + '</span></p><h2>' + title + '</h2><p>' +
      escapeReference(summary) + '</p><dl><div><dt>Invested</dt><dd>' + invested + '</dd></div><div><dt>Projects</dt><dd>' +
      (id === '9' ? 16 : data?.projects.length ?? '—') + '</dd></div><div><dt>Launch</dt><dd>' + (launch[id] ?? '—') +
      '</dd></div></dl><a class="cta green" href="' + href + '">View Portfolio <i>{{icon:arrow-right}}</i></a></div></article>';
  });
  return renderIndexBuilder(routes, true) +
    '<section class="investment-list" aria-label="Open Portfolios"><header><p class="eyebrow">Open Portfolios</p><p>4 open · every one starts at $100</p></header>' +
    '<div class="builder-offerings">' + offerings.join('') + '</div><p class="offering-disclosure">Realized IRR is calculated in real time since each portfolio’s inception, net of management fees, and reflects Class A share performance. Past performance is not indicative of future results. All investments involve risk and may result in partial or total loss.</p></section>' +
    '<section class="investment-contact"><div class="feature-wrap reveal">' + featureLabel('Get in Touch','chat') +
    '<h2>Questions about ' + escapeReference(brand) + '?<br>We would love to hear from you</h2>' +
    '<button class="cta green" type="button" data-modal="contact">Contact Us <i>{{icon:arrow-right}}</i></button></div>' +
    '<div class="investment-contact-art reveal"><img src="/assets/gridacre-app-preview.webp" alt="" loading="lazy"></div></section>';
}

function portfolioMedia(id, type = 'image') {
  if (typeof id !== 'string' || !/^energea\/[\w/.-]+$/.test(id)) return '';
  return 'https://res.cloudinary.com/energea/' + type + '/upload/' +
    (type === 'video' ? 'c_scale,q_auto,w_1280/v1/' + id + '.mp4' : 'c_scale,q_auto,w_1600/v1/' + id + '.webp');
}

function renderGlobe(label, longitude, latitude, { rotate = false, pins = [] } = {}) {
  const markers = pins.filter(project => Number.isFinite(project.longitude) && Number.isFinite(project.latitude))
    .map(project => '<span hidden data-longitude="' + project.longitude + '" data-latitude="' + project.latitude + '"></span>').join('');
  return '<div class="project-map reveal"><h2>Map</h2><div class="globe-frame">' +
    '<canvas class="project-globe" data-project-globe data-center-longitude="' + longitude + '" data-center-latitude="' + latitude + '"' +
    (rotate ? ' data-auto-rotate' : '') + ' aria-label="' + escapeReference(label) + '"></canvas>' +
    '<div class="globe-controls"><button type="button" data-zoom="1" aria-label="Zoom in">{{icon:plus}}</button>' +
    '<button type="button" data-zoom="-1" aria-label="Zoom out">{{icon:minus}}</button></div>' + markers +
    '<p data-map-selection role="status"></p></div></div>';
}

function renderAllocation(allocations) {
  const total = allocations?.reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) return '';
  const colors = ['#a0ed6d', '#b8cbb3', '#d3d6d3', '#01362e'];
  let edge = 0;
  const segments = allocations.map((value, index) => {
    const start = edge;
    edge += value / total * 100;
    return colors[index] + ' ' + start + '% ' + edge + '%';
  });
  return '<article class="detail-card allocation"><h3>Investment Allocations</h3><div class="donut" style="background:conic-gradient(' +
    segments.join(',') + ')" role="img" aria-label="Portfolio investment allocations"></div><ul class="chart-legend">' +
    '<li>Project Equity</li><li>Loans &amp; Convertible Loans</li><li>Short-Term Investments</li><li>Cash</li></ul></article>';
}

function projectSize(size) {
  if (!Number.isFinite(size) || size <= 0) return 'Convertible loan';
  if (size < .5) return Math.round(size * 1000).toLocaleString('en-US') + ' kW (DC)';
  return Number(size.toFixed(2)).toLocaleString('en-US') + ' MW (DC)';
}

function renderPortfolio(portfolio) {
  const banner = portfolioMedia(portfolio.banner);
  const mobile = portfolioMedia(portfolio.mobile);
  const video = portfolioMedia(portfolio.video, 'video');
  const offering = referenceImage(portfolio.offering);
  const money = dollars => Number.isFinite(dollars)
    ? Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(dollars)
    : '—';
  const irr = Number.isFinite(portfolio.realized) ? portfolio.realized.toFixed(1) + '%' : '—';
  const total = Number.isFinite(portfolio.megawatts) ? portfolio.megawatts.toLocaleString('en-US') + ' MW' : '—';
  const sources = (mobile ? '<source media="(max-width:650px)" srcset="' + escapeReference(mobile) + '">' : '') +
    (banner ? '<img src="' + escapeReference(banner) + '" alt="" fetchpriority="high">' : '');
  const pageHero = '<section class="africa-hero reference-investment-hero">' +
    (sources ? '<picture>' + sources + '</picture>' : '') + '<div><h1>' + escapeReference(portfolio.title) + '</h1><p>' +
    escapeReference(portfolio.summary) + '</p><div class="hero-actions">' +
    (video ? '<button class="cta light" data-modal="referenceVideo" data-video="' + escapeReference(video) + '">Watch Video <i>{{icon:play}}</i></button>' : '') +
    '<!-- INVESTOR LOGIN --><button class="cta green investment-login" data-modal="login">Log In</button><!-- /INVESTOR LOGIN --></div></div></section>';
  const details = '<section class="portfolio-section"><h2 class="reveal">Details</h2><div class="details-grid reveal">' +
    '<article class="detail-card"><h3>Portfolio Metrics</h3><dl><div><dt>Realized Portfolio IRR</dt><dd>' +
    irr + '</dd></div><div><dt>Total Invested</dt><dd>' + money(portfolio.raised) +
    '</dd></div><div><dt>Target Raise</dt><dd>' + money(portfolio.target) + '</dd></div></dl></article>' +
    '<article class="detail-card"><h3>Schedule</h3><dl><div><dt>Distributions</dt><dd>Monthly</dd></div>' +
    '<div><dt>Target Term</dt><dd>Open-ended</dd></div><div><dt>Liquidity</dt><dd>3-year hold period</dd></div></dl></article>' +
    '<article class="detail-card"><h3>Structure</h3><dl><div><dt>Offering Structure</dt><dd>' +
    escapeReference(portfolio.regulation || '—') + '</dd></div><div><dt>Generating capacity</dt><dd>' + total +
    '</dd></div></dl></article>' + renderAllocation(portfolio.allocations) +
    '<article class="detail-card overview"><h3>Overview</h3>' +
    portfolio.overview.map(paragraph => '<p>' + escapeReference(paragraph) + '</p>').join('') +
    '</article></div></section>';
  const mapped = portfolio.projects.filter(project => Number.isFinite(project.longitude) && Number.isFinite(project.latitude));
  const projectRows = portfolio.projects.map(project => {
    const content = '<span><strong>' + escapeReference(project.name) + '</strong><small>' +
      projectSize(project.size) + '</small></span><span class="asset-status' +
      (project.status === 'Cash Flowing' ? '' : ' other-status') + '">' + escapeReference(project.status || 'Project') + '</span>';
    return mapped.includes(project) ? '<li><button type="button" aria-pressed="false" data-longitude="' + project.longitude +
      '" data-latitude="' + project.latitude + '">' + content + '</button></li>' : '<li class="asset-static">' + content + '</li>';
  });
  const center = mapped[0];
  const projectSection = projectRows.length ? '<section class="portfolio-section projects">' +
    (center ? renderGlobe('Globe showing ' + portfolio.title + ' projects', center.longitude, center.latitude) : '') +
    '<div class="reveal"><h2>Assets</h2><ul class="asset-list">' + projectRows.join('') + '</ul></div></section>' : '';
  const history = ['Reg A+ Tier 2', 'Reg A'].includes(portfolio.regulation) && irr !== '—' ?
    '<section class="portfolio-section"><h2 class="reveal">Historical Performance</h2><div class="history-card reveal">' +
    '<div class="history-head"><div><p>Realized IRR</p><strong data-count>' + irr +
    '</strong></div></div><p class="chart-note">Past performance is not indicative of future results.</p></div></section>' : '';
  const riskRows = portfolio.risks.map(risk => '<details name="risk"><summary>' + escapeReference(risk.title) +
    '</summary><div class="risk-copy"><p>' + escapeReference(risk.description) +
    '</p><div><h3>Mitigating factors</h3><span>Solution {{icon:check}}</span><p>' + escapeReference(risk.mitigation) + '</p></div></div></details>');
  const riskSection = riskRows.length ? '<section class="portfolio-section"><h2 class="reveal">Risk Management</h2>' +
    (offering ? '<a class="offering" href="' + escapeReference(offering) + '" target="_blank" rel="noopener">For a complete list of risks, please see the Offering Circular <i>{{icon:arrow-up-right}}</i></a>' : '') +
    '<div class="risk-grid reveal">' + riskRows.join('') + '</div></section>' : '';
  const cards = portfolio.projects.filter(project => portfolioMedia(project.image)).map(project =>
    '<button class="gallery-card" type="button" data-reference-photo><img src="' + escapeReference(portfolioMedia(project.image)) +
    '" alt="" loading="lazy"><span>' + escapeReference(project.name) + '</span></button>');
  const gallery = cards.length ? '<section class="portfolio-section gallery-section"><div class="intro reveal"><h2>Photo Gallery</h2></div>' +
    '<div class="gallery-rail reveal" tabindex="0" aria-label="Project photo gallery">' + cards.join('') + '</div></section>' : '';
  const documents = offering ? '<section class="portfolio-section"><h2 class="reveal">Investment Documents</h2><div class="docs-grid reveal">' +
    '<a href="' + escapeReference(offering) + '" target="_blank" rel="noopener">Offering Circular <i>{{icon:arrow-up-right}}</i></a></div></section>' : '';
  return pageHero + details + history + projectSection + riskSection + gallery + documents;
}

function renderIndexBuilder(routes, investmentPage = false) {
  const positions = referencePortfolioData.index?.positions || [];
  const icons = { 9: 'africa', 5: 'brazil', 48: 'latam', 7: 'us' };
  const positionsById = positions.filter(position => icons[position.id] && routes['/investment/' + position.id]);
  const allocations = positionsById.map(position => {
    const title = position.id === 9 ? 'Solarize Africa' : referencePortfolioData.portfolio[position.id]?.title;
    return '<div class="builder-allocation"><label for="weight-' + position.id + '"><img src="/assets/index-' +
      icons[position.id] + '.webp" alt="">' + escapeReference(title) + '</label><output data-weight-output>' + position.weight +
      '%</output><button class="builder-lock" type="button" aria-label="Lock ' + escapeReference(title) +
      ' allocation" aria-pressed="false"><span class="lock-open">{{icon:unlock}}</span><span class="lock-closed">{{icon:lock}}</span></button><input type="range" id="weight-' + position.id +
      '" min="0" max="100" step="' + (investmentPage ? '0.1' : '1') + '" value="' + position.weight + '" data-allocation' +
      (investmentPage ? ' data-investment-portfolio="' + icons[position.id] + '"' : '') + '></div>';
  });
  const dial = investmentPage ? `<div class="investment-dial">
      <svg viewBox="0 0 300 152" aria-hidden="true"><defs><pattern id="investment-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="4" height="4" fill="#f9faf9"/><path d="M0 0v4" stroke="#e2e6e2" stroke-width=".8"/></pattern></defs>${investmentInitial.paths.map(path =>
        '<path data-investment-segment d="' + path + '"/>').join('')}</svg>
      <div class="builder-dial-label"><span data-builder-label>Blended Target</span><strong data-builder-summary aria-live="polite">${investmentInitial.target}</strong></div>
    </div>` : '<div class="builder-dial" aria-hidden="true"></div><div class="builder-dial-label">Gridacre Index<strong data-builder-summary>10–11%</strong></div>';
  const lead = investmentPage ? '<p class="eyebrow">Gridacre Index</p><h1>Diversify across <strong>four portfolios.</strong></h1>' :
    '<p class="eyebrow"><i>{{icon:layers}}</i> Portfolio Builder</p><h1>Gridacre Index</h1><p>' +
    escapeReference(referencePortfolioData.index?.summary) + '</p>';
  const controls = dial + '<div class="builder-allocations">' + allocations.join('') +
    (investmentPage ? '<button class="investment-reset" type="button" data-builder-reset disabled>Start Over</button>' : '') + '</div>';
  if (investmentPage) {
    return '<section class="index-builder investment-builder reveal" data-builder>' + lead +
      '<div class="investment-controls">' + controls + '</div>' +
      '<div class="investment-start"><a class="cta green" href="/get-started" data-builder-continue>Build Portfolio <i>{{icon:arrow-right}}</i></a>' +
      '<span>$100 minimum · dividends paid monthly</span></div>' +
      '</section>';
  }
  return '<section class="index-builder reveal" data-builder>' + lead + controls + '</section>';
}

function renderIndex(routes) {
  const positionsById = (referencePortfolioData.index?.positions || []).filter(position =>
    [9, 5, 48, 7].includes(position.id) && routes['/investment/' + position.id]);
  const cards = positionsById.map(position => {
    const path = '/investment/' + position.id;
    const data = referencePortfolioData.portfolio[position.id];
    const title = data?.title || 'Solarize Africa';
    const image = position.id === 9 ? '/assets/africa-hero.webp' : portfolioMedia(data.banner);
    return '<article class="builder-offering reveal"><img src="' + escapeReference(image) + '" alt="" loading="lazy">' +
      '<div><h2>' + escapeReference(title) + '</h2><a class="cta green" href="' + path + '">View Portfolio <i>{{icon:arrow-right}}</i></a></div></article>';
  });
  const pins = positionsById.flatMap(position => referencePortfolioData.portfolio[position.id]?.projects || []);
  return renderIndexBuilder(routes) + '<section class="builder-offerings">' +
    cards.join('') + '</section><section class="portfolio-section index-map">' +
    renderGlobe('Map of projects in the Gridacre Index', -47, -16, { rotate: true, pins }) + '</section>';
}

function renderDividendReinvestment(preview) {
  const progress = preview ? `<div class="account-progress" aria-label="29% complete">
    <span aria-hidden="true"></span>29%<br>Complete!</div>
    <p class="account-warning">{{icon:warning}} Missing required profile information</p>` : '';
  const info = preview ? 'You must make an investment before enabling dividend reinvestment.'
    : 'An eligible holding and an investment provider are required to enable dividend reinvestment.';
  return `<section class="dividend-page">${progress}<details class="dividend-selector">
    <summary>{{icon:check}}Dividend Reinvestment</summary>
    <a href="/dashboard">My Dashboard</a>
  </details><article><h1>Dividend Reinvestment</h1><p class="investor-info">{{icon:info}} ${info}</p></article></section>`;
}

function brandReferencePage(path, html, logo, brand) {
  const brandName = escapeReference(brand || 'Gridacre');
  const wordmark = escapeReference(logo || '/assets/gridacre-wordmark-light.webp');
  const darkWordmark = escapeReference(logo || '/assets/gridacre-wordmark-dark.webp');
  const branded = normalizeCapturedIcons(brandReferenceImages(html))
    .replaceAll('alt="Gridacre mobile app preview"', 'alt=""')
    .replace(/(alt="Market Intelligence Report Issue \d+ PDF) preview"/gi, '$1 cover"')
    .replace(/<svg\b([^>]*alt="Gridacre Logo"[^>]*)>[\s\S]*?<\/svg>/gi, (_, attributes) => {
    if (/\bjss19\b/.test(attributes)) {
      return `<img class="reference-comparison-wordmark" src="${darkWordmark}" alt="${brandName}" width="100" height="36">`;
    }
    return `<img class="reference-wordmark" src="${wordmark}" alt="${brandName}" width="75" height="27">`;
  });
  if (path === '/referral-program-terms') {
    return branded.replace(/<a\b[^>]*href="(?:https?:\/\/[^"/]+)?\/referral-program"[^>]*>([\s\S]*?)<\/a>/gi, '$1');
  }
  if (path === '/about-us') {
    return branded.replace(/<p\b[^>]*>From the start, we set out[^<]*<a href="\/mobile">Gridacre mobile app<\/a>[\s\S]*?<\/p>/,
      '<p>Gridacre focuses on making renewable energy investing more accessible.</p>');
  }
  if (path !== '/annual-report') return branded;

  return branded
    .replace(/https:\/\/res\.cloudinary\.com[^"'\s<>()]+\/annual-report-banner\.webp/i, '/assets/hero.webp')
    .replace(/<img\b[^>]*src="(https:\/\/res\.cloudinary\.com[^"]+\/((?:20)\d{2})[^"]+\.webp)"[^>]*>/gi, (_, photo, year) =>
      `<div class="annual-cover annual-cover-${year}" role="img" aria-label="${year} annual report cover">
        <img class="annual-cover-photo" src="${escapeReference(photo)}" alt="" loading="lazy" decoding="async">
        <img class="annual-cover-logo" src="${wordmark}" alt="" width="100" height="36">
        <div class="annual-cover-caption"><strong>${year}</strong><span>Annual Report</span></div>
      </div>`)
    .replace(/<a\b(?=[^>]*href="https:\/\/[^"]+(?:\.pdf|\.mp4|demio\.com\/recording\/[^"]+)")[^>]*>/gi, anchor =>
      anchor.replace(/>$/, ' title="Opens the original publication" >'));
}

async function getReferencePage(path, logo, brand) {
  const { routes, rules } = await getReferenceData();
  if (retiredPages.has(path)) return null;
  if (path === '/site-map') return { title: 'Site Map', html: renderCatalog(path, 'Site Map', routes), css: '' };
  const entry = Object.hasOwn(routes, path) ? routes[path] : null;
  if (!entry) return null;
  if (path === '/wealth') return { title: entry.title, html: renderWealth(brand), css: '' };
  if (path === '/market-intelligence') return { title: entry.title, html: renderMarket(brand), css: '' };
  if (path === '/impact') return { title: entry.title, html: renderImpact(brand), css: '' };
  if (path === '/faq' && !entry.html?.includes('What am I actually buying')) return { title: 'Frequently Asked Questions', html: renderFaq(), css: '' };
  if (path === '/articles') return { title: 'Articles', html: renderCatalog(path, 'Articles', routes), css: '' };
  if (path === '/investments') return { title: 'Investments', html: renderInvestments(routes, brand), css: '' };
  if (path === '/product/1' || path === '/core') return { title: 'Gridacre Index', html: renderIndex(routes), css: '' };
  const portfolioId = /^\/investment\/(\d+)$/.exec(path)?.[1];
  if (portfolioId && Object.hasOwn(referencePortfolioData.portfolio, portfolioId)) {
    const portfolio = referencePortfolioData.portfolio[portfolioId];
    return { title: portfolio.title + ' — Gridacre', html: renderPortfolio(portfolio), css: '' };
  }
  if (entry.html) {
    const body = entry.html.replace(/<main(?=\s|>)/gi, '<section').replace(/<\/main>/gi, '</section>');
    return { title: entry.title, html: brandReferencePage(path, body, logo, brand), css: brandReferenceImages(entry.styles.map(id => rules[id]).join('\n')) };
  }

  const photo = referenceImage(entry.image);
  const video = entry.video?.startsWith('https://res.cloudinary.com/energea/video/') ? entry.video : '';
  const html = '<article class="reference-fallback"><h1 class="reveal">' + escapeReference(entry.title.replace(/\s*[-|]\s*Gridacre\s*$/i, '')) + '</h1>' +
    (entry.description ? '<p class="intro-text reveal">' + escapeReference(entry.description) + '</p>' : '') +
    (photo ? '<img class="reveal" src="' + escapeReference(photo) + '" alt="">' : '') +
    (video ? '<a class="cta green" href="' + escapeReference(video) + '" target="_blank" rel="noopener">Watch source video <i>{{icon:arrow-up-right}}</i></a> ' : '') +
    '<a class="cta pale" href="' + escapeReference(entry.url) + '" target="_blank" rel="noopener">View original source <i>{{icon:arrow-up-right}}</i></a></article>';
  return { title: entry.title, html, css: '' };
}
