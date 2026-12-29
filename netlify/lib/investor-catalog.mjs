import { dashboardHeading } from './investor-brand.mjs';
import { offeringListPath } from './wallet-orders.mjs';
import { icon } from './investor-navigation.mjs';
import { escape, day } from './investor-dashboard-view.mjs';
import reference from './investor-catalog-data.mjs';
import { solarPortfolios } from './solar-model.mjs';

const count = new Intl.NumberFormat('en-US', { maximumFractionDigits:2 });
const monthFormat = new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
const monthLabel = iso => monthFormat.format(new Date(iso+'T00:00:00Z'));
export const projectPhoto = (asset,image) => asset.image_url || (asset.id === 'solarize-africa-93' ? '/assets/nhimbe.webp' : asset.photo
  ? 'https://res.cloudinary.com/energea/image/upload/c_fill,g_auto,w_680,h_430,q_auto,f_auto/v1/' + asset.photo
  : '/assets/index-' + image + '.webp');
export const capacity = size => size == null || size === 0 ? 'Capacity undisclosed' : size < 1 ? count.format(size*1000)+' kW' : count.format(size)+' MW';
export const assetIds = reference.portfolios.flatMap(portfolio => portfolio.assets.map(asset => asset.id));
const legacyProjects = {lulekani:'solarize-africa-64',bosmansdam:'solarize-africa-406',nhimbe:'solarize-africa-93',brazil:'community-solar-brazil',usa:'solar-usa'};

export function productionBars(months) {
  const largest = Math.max(1, ...months.map(([,v]) => v));
  const targetStep = largest / 4;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const step = [1,2,2.5,5,10].map(value => value * magnitude).find(value => value >= targetStep);
  const ceiling = step * 4;
  const [latestMonth, latestValue] = months.at(-1);
  return `<div class="production-chart" data-production-chart>
    <div class="production-chart-reading" aria-live="polite"><span data-production-month>${monthLabel(latestMonth)}</span><strong data-production-value>${count.format(latestValue)} <small>MWh</small></strong></div>
    <div class="production-plot" role="group" aria-label="Monthly measured production">
      <div class="production-axis" aria-hidden="true">${[4,3,2,1,0].map(i => `<span>${count.format(step*i)}</span>`).join('')}</div>
      <div class="production-bars">${months.map(([month,value],i) => {
        const label = monthLabel(month);
        const amount = count.format(value);
        const height = (value/ceiling*100).toFixed(2);
        return `<button type="button" data-production-bar data-month="${label}" data-value="${amount}" aria-pressed="${i===months.length-1}" aria-label="${label}, ${amount} megawatt-hours"><svg viewBox="0 0 24 100" preserveAspectRatio="none" aria-hidden="true"><rect width="24" y="${100-height}" height="${height}" rx="6"/></svg></button>`;
      }).join('')}</div>
    </div>
    <div class="production-range" aria-hidden="true"><span>${monthLabel(months[0][0])}</span><span>${monthLabel(latestMonth)}</span></div>
  </div>
  <details class="production-data"><summary>${icon('document')} Monthly figures <span class="dashboard-panel-chevron">${icon('chevron')}</span></summary><dl>${months.map(([month,value])=>`<div><dt>${monthLabel(month)}</dt><dd>${count.format(value)} MWh</dd></div>`).join('')}</dl></details>`;
}

export function measuredProduction() {
  const data = reference.publicImpact;
  return `<section class="production-card" id="measured-production"><header class="production-heading"><span class="dashboard-panel-icon">${icon('chart')}</span><div><h2>Monthly measured production</h2>
  <p>Reference platform data through ${day(data.updatedThrough)}</p></div></header>
  <dl class="production-kpis"><div><dt>Last complete month</dt><dd>${count.format(data.monthly.at(-1)[1])} <small>MWh</small></dd></div>
  <div><dt>Lifetime generation</dt><dd>${count.format(data.total)} <small>MWh</small></dd></div></dl>
  ${productionBars(data.monthly)}</section>`;
}

function assetMap(paths, portfolio, preview, embedded, active) {
  return `<section class="asset-map"${embedded ? ` data-project-panel="${portfolio.id}"${active ? '' : ' hidden'}` : ''}>
    <div><canvas data-project-globe data-lime-pins${embedded ? ' data-auto-rotate' : ''} data-center-longitude="${portfolio.assets[0]?.longitude ?? 0}" data-center-latitude="${portfolio.assets[0]?.latitude ?? 0}" aria-label="Globe of portfolio projects"></canvas></div>
    <div class="asset-list">${(embedded ? portfolio.assets.slice(0, 8) : portfolio.assets).map(asset => {
      const name = escape(asset.name);
    const hasLocation = asset.latitude != null && asset.longitude != null;
      const photo = `<img loading="lazy" src="${projectPhoto(asset,portfolio.image)}" data-project-fallback="/assets/index-${portfolio.image}.webp" alt="">`;
      const label = `<span>${escape(portfolio.title)}</span>`;
      const projectUrl = preview ? '/dashboard-project-'+asset.id+'.html' : paths.project+'?asset='+asset.id;
      const locate = `data-longitude="${asset.longitude}" data-latitude="${asset.latitude}" data-project="${name}" data-project-name="${name}" aria-label="Locate ${name} on globe" aria-pressed="false"`;
      return `<article class="asset-card">
        ${embedded ? `<button class="desktop-project-select" type="button" ${locate}>${photo}${label}<span class="desktop-project-title">${name}</span></button>` :
          `${hasLocation ? `<button type="button" ${locate}>${photo}</button>` : photo}${label}<a href="${projectUrl}">${name}</a>`}
        <b class="${asset.status === 'Construction' ? 'construction' : ''}">${escape(asset.status)}</b><strong>${capacity(asset.size)}</strong></article>`;
    }).join('')}</div>
    <p class="sr-only" data-map-selection role="status"></p></section>`;
}

export function renderAssets(paths, selected, preview, embedded = false, catalog) {
  const portfolios = solarPortfolios(catalog);
  const filters = embedded ? portfolios.filter(p => p.group === 'renewable') : portfolios;
  const portfolio = filters.find(p=>p.id===selected) || filters[0];
  const heading = `<header class="asset-heading"><span>Investment variety</span>${dashboardHeading('Portfolio Assets', icon('layers'))}</header>`;
  const filterHref = p => embedded
    ? paths.home + '?portfolio=' + p.id + '#desktop-projects'
    : preview ? '/dashboard-assets-' + p.id + '.html' : paths.assets + '?portfolio=' + p.id;
  return `<${embedded ? 'section class="asset-catalog desktop-projects" id="desktop-projects" data-project-selector aria-label="Portfolio assets"' : 'main class="asset-catalog" id="main"'}>${embedded ? '' : heading}
  <nav aria-label="Select portfolio" class="asset-filters">${filters.map(p=>`<a href="${filterHref(p)}"${embedded ? ` data-project-filter="${p.id}"` : ''}${p===portfolio?' aria-current="page"':''}>${escape(p.title)}</a>`).join('')}</nav>
  ${embedded ? filters.map(p=>assetMap(paths,p,preview,true,p===portfolio)).join('') : assetMap(paths,portfolio,preview,false,true)}
  ${embedded ? '' : `<section class="asset-summary"><h2>${escape(portfolio.title)}</h2><p>${escape(portfolio.summary)}</p>
  <strong>${portfolio.assets.length} projects${portfolio.megawatts ? ' · '+capacity(portfolio.megawatts)+' portfolio capacity':''}</strong></section>`}
  </${embedded ? 'section' : 'main'}>`;
}

function generationExample() {
  const weeks = [[590,560,690,680,865,623,465],[470,430,515,610,793,380,380]];
  return `<div class="generation-legend"><span>This week</span><span>Last week</span></div>
  <svg class="weekly-chart" viewBox="0 0 342 221" role="img" aria-label="Illustrative weekly generation in kilowatt-hours">
  ${[0,200,400,600,800].map(value=>`<path d="M28 ${196-value/5}H342"/><text x="0" y="${195-value/5}">${value}</text>`).join('')}
  ${['Thu','Fri','Sat','Sun','Mon','Tue','Wed'].map((label,i)=>`<rect x="${33+i*44}" y="${196-weeks[0][i]/5}" width="16" height="${weeks[0][i]/5}" rx="4"/><rect class="prior" x="${51+i*44}" y="${196-weeks[1][i]/5}" width="16" height="${weeks[1][i]/5}" rx="4"/><text x="${42+i*44}" y="211">${label}</text>`).join('')}
  </svg><p class="light-footnote">Illustrative weekly generation</p>`;
}

export function renderProject(paths, id, preview, controls = '', catalog, { investment: destination, back: returnUrl } = {}) {
  const projects = solarPortfolios(catalog).flatMap(portfolio => portfolio.assets.map(asset => ({ ...asset, portfolio })));
  const asset = projects.find(asset=>asset.id===id) ||
    projects.find(asset=>asset.id===legacyProjects[id] || asset.portfolio.id===legacyProjects[id]) ||
    projects.find(asset=>id==='bosmansdam' && asset.name.includes('Bosmansdam')) ||
    projects.find(asset=>id==='lulekani' && /Lulekani/i.test(asset.name));
  if (!asset) return `<main id="main" class="asset-catalog"><h1>Project unavailable</h1><a href="${paths.assets}">View portfolio assets</a></main>`;
  const nhimbe = asset.id === 'solarize-africa-93';
  const stat = (label, value, symbol = 'chart') => `<div><dt>${label}</dt><dd><span class="project-stat-icon">${icon(symbol)}</span>${value}</dd></div>`;
  const title = nhimbe ? 'Nhimbe Fresh' : asset.name;
  const status = nhimbe && preview ? 'Cash flowing' : asset.status;
  const investment = destination ?? offeringListPath(asset.portfolio.group, preview) + '#offer-' + asset.portfolio.id;
  const back = returnUrl ?? (preview ? '/dashboard-assets-'+asset.portfolio.id+'.html' : paths.assets+'?portfolio='+asset.portfolio.id);
  return `<main class="project-screen" id="main" data-project-view="stats"><div class="project-photo"><img alt="" src="${projectPhoto(asset,asset.portfolio.image)}">
  <a href="${back}" aria-label="Back to portfolio assets">‹</a><div class="project-controls">${controls}</div><header><h1>${escape(title)}</h1><a class="project-invest-link" href="${investment}">View ${escape(asset.portfolio.title)} <span aria-hidden="true">›</span></a></header></div>
  <section class="project-sheet"><span class="sheet-handle" aria-hidden="true"></span>
  <div class="light-segmented" role="group" aria-label="Project details">${[['photos','Photo gallery'],['stats','Project Stats'],['generation','Generation']].map(([key,label]) =>
    `<button type="button" data-project-tab="${key}" aria-pressed="${key==='stats'}">${label}</button>`).join('')}</div>
  <div data-project-panel="photos" hidden class="sr-only">Project photo on this screen</div>
  <div data-project-panel="stats"><div class="project-heading"><h2>Project Overview</h2><span>Status: ${escape(status)}</span></div>
  ${asset.summary ? `<p>${escape(asset.summary)}</p>` : ''}
  <dl>${stat(nhimbe ? 'System Size (AC / DC)' : 'System capacity', nhimbe ? '500 kW / 510 kW' : capacity(asset.size))}
  ${nhimbe ? stat('Est. Year 1 Production', '826 MWh') + stat('Total Project Cost', '$1.20m', 'cash') + stat('Operational Date', 'December 2021', 'document') : ''}
  ${asset.generated == null ? '' : stat('Measured generation', count.format(asset.generated) + ' MWh')}
  ${asset.updatedThrough ? stat('Production through', day(asset.updatedThrough), 'document') : ''}</dl></div>
  <div data-project-panel="generation" hidden><h2>${nhimbe && preview ? 'Weekly Generation' : 'Monthly measured production'}</h2>
  ${nhimbe && preview ? generationExample() : asset.monthly?.length ? productionBars(asset.monthly) : '<p>Measured production is unavailable for this project.</p>'}</div></section></main>`;
}
