import { renderAdminNavigation } from '../../src/admin-shell.js';
import { adminWorkspaceHead, adminCard } from './admin-workspace.mjs';
import { escape, pageLoaderHead, pageLoader } from './investor-dashboard-view.mjs';
import { capacity, projectPhoto, renderProject } from './investor-catalog.mjs';
import reference from './investor-catalog-data.mjs';
import { solarCatalog } from './solar-model.mjs';

export const adminSolarProjectsPath = '/admin/solar-projects';
export const publicSolarProjectsPath = '/api/solar-projects';
export const publicSolarProjectPath = '/solar-project';
const states = ['Cash Flowing', 'Operating', 'Construction', 'Development', 'Inactive', 'Sold'];
const slug = /^[a-z0-9][a-z0-9-]{0,79}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const media = /^\/media\/[0-9a-f-]{36}$/;
const numeric = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,6})?$/;
const portfolioIds = new Set(reference.portfolios.map(portfolio => portfolio.id));
const portfolioLinks = { 'community-solar-brazil': 5, 'solar-usa': 7, 'solarize-africa': 9, 'latam-energy': 48 };
const numberText = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
const monthText = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const readMethods = ['GET', 'HEAD'];
const link = (value = '') => adminSolarProjectsPath + value;

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1900-01-01' &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function decimal(value, max, required = false) {
  if (!value && !required) return null;
  if (!numeric.test(value) || Number(value) > max) throw new Error('Check the numeric fields.');
  return Number(value);
}

function coordinate(value, max) {
  if (!/^-?\d{1,3}(?:\.\d{1,7})?$/.test(value) || Math.abs(Number(value)) > max) throw new Error('Enter valid map coordinates.');
  return Number(value);
}

const field = (name, label, value = '', options = {}) =>
  `<label>${label}<input name="${name}" value="${escape(value)}" ${options.attrs || ''}></label>`;

const dropdown = (name, label, value, items) =>
  `<div class="solar-field"><label for="solar-${name}">${label}</label><select id="solar-${name}" name="${name}" required>${items.map(([id, title]) =>
    `<option value="${escape(id)}"${id === value ? ' selected' : ''}>${escape(title)}</option>`).join('')}</select></div>`;

function photoFor(project) {
  const portfolio = reference.portfolios.find(item => item.id === project.portfolio_id);
  return projectPhoto(project, portfolio?.image ?? 'brazil');
}

function adminPage(request, title, body, status = 200) {
  return new Response(request.method === 'HEAD' ? null : `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} | Gridacre</title>
  <meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">
  <link rel="stylesheet" href="/support/solar-projects.css"><script src="/support/solar-projects.js" defer></script>
  ${adminWorkspaceHead}${pageLoaderHead}</head><body class="editor theme-editor crm-shell admin-workspace">
  ${pageLoader}${renderAdminNavigation('solar')}${body}</body></html>`, { status, headers: {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' https://res.cloudinary.com blob:; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
  }});
}

function adminFrame(title, content, action = '') {
  return `<div class="crm-workspace"><main class="operations cash-operations solar-admin">
    <header class="solar-admin-head"><div><h1>${escape(title)}</h1></div>${action}</header>${content}</main></div>`;
}

function listPage(catalog, params) {
  const selected = portfolioIds.has(params.get('portfolio')) ? params.get('portfolio') : reference.portfolios[0].id;
  const assets = catalog.projects.filter(project => project.portfolio_id === selected);
  return adminFrame('Solar projects', `<p class="admin-section-note">Manage project pages, map pins, photos, and production readings.</p>
    <nav class="solar-admin-tabs" aria-label="Solar project tools"><a href="${link('?portfolio=' + selected)}" aria-current="page">Projects</a>
    <a href="${link('?view=impact&portfolio=' + selected)}">Impact settings</a></nav>
    <nav class="solar-admin-portfolios" aria-label="Filter by portfolio">${reference.portfolios.map(({ id, title }) =>
      `<a href="${link('?portfolio=' + id)}"${id === selected ? ' aria-current="page"' : ''}>${escape(title)}</a>`).join('')}</nav>
    ${params.has('published') ? '<p class="operations-note" role="status">Project published.</p>' : ''}
    <section class="solar-project-grid" aria-label="Projects in this portfolio">${assets.map(project => `<a class="solar-record"
      href="${link('?project=' + project.id)}"><img loading="lazy" src="${escape(photoFor(project))}" alt="">
      <div><small>${project.published ? 'Published' : 'Draft'} · ${escape(project.status)}</small>
      <strong>${escape(project.name)}</strong><span>${capacity(Number(project.capacity_mw))}</span></div></a>`).join('') ||
      '<p>No projects in this portfolio yet.</p>'}</section>`,
    `<a class="cta green" href="${link('?new=1&portfolio=' + selected)}">Add project</a>`);
}

function impactSettings(catalog, params, notice = '') {
  const selected = portfolioIds.has(params.get('portfolio')) ? params.get('portfolio') : reference.portfolios[0].id;
  const history = catalog.rules.filter(rule => rule.portfolio === selected).slice().reverse();
  const active = history[0];
  const projects = catalog.projects.filter(project => project.portfolio_id === selected);
  return adminFrame('Solar project impact settings', `<a class="solar-back" href="${link('?portfolio=' + selected)}">Back to projects</a>
    <p class="admin-section-note">Set the outstanding shares and, where it applies, a common ownership stake. These figures allocate the measured electricity already in the project records.</p>
    <nav class="solar-admin-portfolios" aria-label="Choose portfolio">${reference.portfolios.map(({ id, title }) =>
      `<a href="${link('?view=impact&amp;portfolio=' + id)}"${id === selected ? ' aria-current="page"' : ''}>${escape(title)}</a>`).join('')}</nav>
    <p>${projects.filter(project => project.monthly.length).length} of ${projects.length} projects in this portfolio have generation readings.</p>
    ${notice || params.has('saved') ? `<p class="operations-note" role="${notice ? 'alert' : 'status'}">${escape(notice || 'Impact settings saved.')}</p>` : ''}
    <form class="operations-form solar-form" method="post" action="${link()}">
      <input type="hidden" name="action" value="impact"><input type="hidden" name="portfolio" value="${selected}">
      ${field('effective', 'Effective date', '', { attrs: 'type="date" required' })}
      ${field('shares', 'Actual shares outstanding', '', { attrs: 'inputmode="decimal" required' })}
      ${field('defaultStake', 'Common project ownership (%)', '', { attrs: 'type="number" min="0" max="100" step="0.0001"' })}
      <p>Leave common ownership blank if it varies by project. A project-specific ownership record takes precedence.</p>
      <button type="submit" class="cta green">Save impact settings</button>
    </form>
    ${active ? `<section><h2>Effective-dated records</h2><ul class="operations-list">${history.map(rule =>
      `<li><strong>${escape(rule.on)}</strong><span>${numberText.format(Number(rule.shares) / 1e6)} shares · ${rule.defaultStake == null ? 'Project-specific ownership' : escape(rule.defaultStake) + '% common ownership'}</span></li>`).join('')}</ul></section>` :
      '<p class="admin-section-note">Set the first effective-dated record to enable allocation for this portfolio.</p>'}`);
}

function projectEditor(project, notice = '', saved = '') {
  const lockedPortfolio = project.published || project.monthly.length;
  const choices = reference.portfolios.map(({ id, title }) => [id, title]);
  const statusOptions = [...new Set([project.status, ...states])].map(status => [status, status]);
  const photo = photoFor(project);
  return adminFrame(project.revision ? 'Edit solar project' : 'Add solar project',
    `<a class="solar-back" href="${link('?portfolio=' + project.portfolio_id)}">Back to projects</a>
    ${notice || saved ? `<p role="${notice ? 'alert' : 'status'}" class="operations-note">${escape(notice || saved)}</p>` : ''}
    <div class="solar-editor-grid">
    <form class="operations-form solar-form" action="${link()}" method="post" data-solar-form>
      <input type="hidden" name="action" value="project">
      <input type="hidden" name="id" value="${escape(project.id)}">
      <input type="hidden" name="revision" value="${escape(project.revision || '')}">
      <input type="hidden" name="image" value="${escape(project.image_url || '')}">
      <div class="solar-form-fields">
      ${field('name', 'Project name', project.name, { attrs: 'required maxlength="120"' })}
      ${lockedPortfolio ? `<label>Portfolio<input readonly value="${escape(choices.find(([id]) => id === project.portfolio_id)?.[1] || project.portfolio_id)}"></label><input type="hidden" name="portfolio" value="${escape(project.portfolio_id)}">` :
        dropdown('portfolio', 'Portfolio', project.portfolio_id, choices)}
      ${field('country', 'Country', project.country, { attrs: 'required maxlength="100"' })}
      ${dropdown('status', 'Status', project.status, statusOptions)}
      ${field('size', 'Capacity (MW)', project.capacity_mw, { attrs: 'type="number" min="0" max="100000" step="0.000001" required' })}
      ${field('latitude', 'Latitude', project.latitude, { attrs: 'inputmode="decimal" placeholder="-20.20"' })}
      ${field('longitude', 'Longitude', project.longitude, { attrs: 'inputmode="decimal" placeholder="-45.69"' })}
      <label class="solar-wide">Description<textarea name="summary" maxlength="2400" rows="4">${escape(project.summary)}</textarea></label>
      <label class="solar-wide">Project photo<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" data-solar-photo></label>
      </div>
      <details class="solar-options"${project.revision ? '' : ' open'}>
      <summary>Generation and impact</summary>
      <p>Existing readings stay with this project. To add or correct a month, enter a reading here.</p>
      <div class="solar-form-fields">
      ${field('month', 'Reading month', '', { attrs: 'type="month"' })}
      ${field('mwh', 'Measured production (MWh)', '', { attrs: 'type="number" min="0" step="0.001"' })}
      ${field('stakeOn', 'Ownership effective date', '', { attrs: 'type="date"' })}
      ${field('stake', 'Project ownership override (%)', '', { attrs: 'type="number" min="0" max="100" step="0.0001"' })}
      ${field('emissions', 'Grid emissions factor (metric tons CO₂/MWh)', project.emissions_factor, { attrs: 'type="number" min="0" max="20" step="0.00001"' })}
      ${field('forecast', 'Remaining lifetime generation estimate (MWh)', project.forecast_mwh, { attrs: 'type="number" min="0" step="0.001"' })}
      </div>${project.stakes.length ? `<p>Latest project ownership record: ${escape(project.stakes.at(-1).percent)}% from ${escape(project.stakes.at(-1).on)}.</p>` : ''}
      ${project.monthly.length ? `<ul class="solar-readings">${project.monthly.slice(-12).reverse().map(([month, mwh]) =>
        `<li><span>${monthText.format(new Date(month))}</span><strong>${numberText.format(mwh)} MWh</strong></li>`).join('')}</ul>` : ''}
      </details>
      <p role="status" data-solar-status></p>
      <div class="solar-publish">
        ${project.published ? '' : '<button class="cta" type="submit" name="stage" value="draft">Save draft</button>'}
        <button class="cta green" type="submit" name="stage" value="publish">${project.published ? 'Save changes' : 'Publish project'}</button>
      </div>
    </form>
    <aside class="solar-edit-preview"><h2>Project preview</h2>
      <article class="solar-preview-card"><img src="${escape(photo)}" alt="" data-solar-preview-photo>
        <div><small data-solar-preview-status>${escape(project.status)}</small><strong data-solar-preview-name>${escape(project.name || 'Project name')}</strong>
        <p data-solar-preview-country>${escape(project.country || 'Location')}</p><b data-solar-preview-size>${capacity(Number(project.capacity_mw))}</b>
        <p data-solar-preview-summary>${escape(project.summary)}</p></div></article>
      ${project.revision ? `<a class="solar-preview-link" href="${link('?project=' + project.id + '&preview=1')}">Preview project page</a>` : ''}
      ${project.published ? `<a class="solar-preview-link" href="${publicSolarProjectPath}?project=${escape(project.id)}">Open published project</a>` : ''}
    </aside></div>`);
}

function projectPage(request, project, catalog, draft, mediaOrigin) {
  const projectRoutes = {
    assets: draft ? link('?project=' + project.id) : '/investment/' + (portfolioLinks[project.portfolio_id] ?? '5') + '/',
  };
  const body = renderProject(projectRoutes, project.id, false, '', catalog, { investment:
    draft ? link('?project=' + project.id) : projectRoutes.assets, back:projectRoutes.assets });
  return new Response(request.method === 'HEAD' ? null : `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(project.name)} | Gridacre</title>
  ${draft ? '<meta name="robots" content="noindex">' : ''}<link rel="stylesheet" href="/investor-dashboard.css">
  <link rel="stylesheet" href="/investor-light-dashboard.css"><link rel="stylesheet" href="/support/solar-projects.css">
  <script type="module" src="/investor-light-dashboard.js"></script>${pageLoaderHead}</head><body class="light-dashboard">
  <div class="light-page light-page-project solar-project-detail"><header><a href="${draft ? link('?project=' + project.id) : '/'}"><img src="/assets/gridacre-wordmark-dark.webp" alt="Gridacre" width="112"></a>
  <a href="${draft ? link('?project=' + project.id) : projectRoutes.assets}">${draft ? 'Back to editor' : 'Back to portfolio'}</a></header>${body}
  <footer><a href="/">Gridacre</a><a href="/impact/">Impact</a><a href="/privacy-policy/">Privacy policy</a></footer></div></body></html>`, {headers:{
    'content-type':'text/html; charset=utf-8', 'cache-control': draft ? 'private, no-store' : 'public, max-age=60',
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https://res.cloudinary.com" +
      (mediaOrigin ? ' ' + mediaOrigin : '') + "; frame-ancestors 'none'; base-uri 'none'"
  }});
}

export async function publicSolarProjects(request, service, mediaOrigin) {
  if (!readMethods.includes(request.method)) return new Response(null, { status:405, headers:{ allow:'GET, HEAD' } });
  const url = new URL(request.url);
  const catalog = await solarCatalog(service);
  if (url.pathname.replace(/\/$/, '') === publicSolarProjectPath) {
    const project = catalog.projects.find(item => item.id === url.searchParams.get('project'));
    return project ? projectPage(request, project, catalog, false, mediaOrigin) : new Response(null, { status:404 });
  }
  const projects = catalog.projects.filter(project => project.revision && project.updated_at >= '2001')
    .map(project => ({
      id: project.id, portfolio: portfolioLinks[project.portfolio_id], name: project.name, country: project.country,
      capacity: Number(project.capacity_mw ?? 0), summary: project.summary, status: project.status,
      latitude: project.latitude == null ? null : Number(project.latitude), longitude: project.longitude == null ? null : Number(project.longitude),
      photo: photoFor(project), monthly: project.monthly
    }));
  const headers = { 'cache-control':'public, max-age=30', 'content-type':'application/json', 'x-content-type-options':'nosniff' };
  return new Response(request.method === 'HEAD' ? null : JSON.stringify(projects), { headers });
}

export async function adminSolarProjects(request, service, { mediaOrigin, validatePhoto } = {}) {
  const url = new URL(request.url);
  const params = url.searchParams;
  if (!readMethods.includes(request.method) && request.method !== 'POST') return new Response(null, { status:405, headers:{allow:'GET, HEAD, POST'} });
  const catalog = await solarCatalog(service, true);
  if (catalog.setupRequired) return adminPage(request, 'Solar projects',
    adminFrame('Solar projects', '<p>Run <code>supabase/solar-projects.sql</code> in the connected Supabase project to enable editing and impact settings.</p>'), 503);
  if (readMethods.includes(request.method)) {
    const project = catalog.projects.find(item => item.id === params.get('project'));
    if (project && params.has('preview')) return projectPage(request, project, catalog, true, mediaOrigin);
    let body;
    if (params.get('view') === 'impact') body = impactSettings(catalog, params);
    else if (project) body = projectEditor(project, '', params.has('saved') ? (project.published ? 'Project published.' : 'Draft saved.') : '');
    else if (params.has('new')) body = projectEditor({
      id: 'project-' + crypto.randomUUID(), name: '', country: '', summary: '', status: 'Construction',
      portfolio_id: portfolioIds.has(params.get('portfolio')) ? params.get('portfolio') : reference.portfolios[0].id,
      monthly: [], stakes: []
    });
    else if (params.has('project')) return adminPage(request, 'Project unavailable', adminFrame('Project unavailable', '<a href="/admin/solar-projects">Back to projects</a>'), 404);
    else body = listPage(catalog, params);
    return adminPage(request, 'Solar projects', body);
  }

  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return new Response(null, {status:415});
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, {status:400});
  let length = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 15_000) {
      await reader.cancel();
      return new Response(null, { status:413 });
    }
    chunks.push(value);
  }
  const form = new URLSearchParams(await new Blob(chunks).text());
  const value = name => (form.get(name) || '').trim();
  const portfolio = value('portfolio');
  if (!portfolioIds.has(portfolio)) return new Response(null, {status:400});
  const redirect = (location) => new Response(null, {status:303, headers:{location, 'cache-control':'no-store'}});

  if (value('action') === 'impact') {
    const effective = value('effective');
    const shares = value('shares');
    let record;
    try {
      if (!validDate(effective) || !numeric.test(shares) || Number(shares) <= 0) throw new Error('Enter a valid effective date and the actual outstanding share count.');
      const [whole, part = ''] = shares.split('.');
      record = { portfolio_id: portfolio, effective_on: effective, outstanding_micros: BigInt(whole + part.padEnd(6, '0')).toString(),
        default_stake_pct: decimal(value('defaultStake'), 100) };
    } catch (error) {
      return adminPage(request, 'Impact settings', impactSettings(catalog, new URLSearchParams({ portfolio }), error.message), 400);
    }
    const { error } = await service.from('gridacre_impact_portfolio_rules').upsert(record, { onConflict: 'portfolio_id,effective_on' });
    if (error) throw error;
    return redirect(link('?view=impact&portfolio=' + portfolio + '&saved=1'));
  }

  const id = value('id');
  const revision = value('revision');
  if (value('action') !== 'project' || !slug.test(id) || (revision && !uuid.test(revision))) return new Response(null, { status:400 });
  const existing = catalog.projects.find(item => item.id === id);
  const project = {
    id, portfolio_id: portfolio, name: value('name'), country: value('country'), status: value('status'),
    summary: value('summary'), capacity_mw: value('size'), latitude: value('latitude'), longitude: value('longitude'),
    image_url: value('image') || null, emissions_factor: value('emissions'), forecast_mwh: value('forecast'),
    published: existing?.published || value('stage') === 'publish'
  };
  const editor = () => ({ ...existing, ...project, published: existing?.published, revision, monthly: existing?.monthly ?? [], stakes: existing?.stakes ?? [] });
  let reading = null;
  let stake = null;
  try {
    if (!project.name || project.name.length > 120 || !project.country || project.country.length > 100 || project.summary.length > 2400 ||
        !(states.includes(project.status) || project.status === existing?.status)) throw new Error('Check the name, location, status and description.');
    if (existing && (existing.published || existing.monthly.length) && portfolio !== existing.portfolio_id) throw new Error('This project already has a portfolio history.');
    project.capacity_mw = decimal(project.capacity_mw, 100000, true);
    if (Boolean(project.latitude) !== Boolean(project.longitude)) throw new Error('Enter both map coordinates or leave both blank.');
    project.latitude = project.latitude ? coordinate(project.latitude, 90) : null;
    project.longitude = project.longitude ? coordinate(project.longitude, 180) : null;
    if (project.image_url && !media.test(project.image_url)) throw new Error('Select a project image.');
    project.emissions_factor = decimal(String(project.emissions_factor), 20);
    project.forecast_mwh = decimal(String(project.forecast_mwh), 10_000_000_000);
    if (value('month') || value('mwh')) {
      const month = value('month') + '-01';
      if (!validDate(month) || month >= new Date().toISOString().slice(0, 7) + '-01') throw new Error('Choose a completed production month.');
      reading = { month, mwh:decimal(value('mwh'), 10_000_000_000, true) };
    }
    if (value('stakeOn') || value('stake')) {
      if (!validDate(value('stakeOn'))) throw new Error('Enter a valid ownership effective date.');
      stake = { on:value('stakeOn'), percent:decimal(value('stake'), 100, true) };
    }
  } catch (error) {
    return adminPage(request, 'Solar projects', projectEditor(editor(), error.message), 400);
  }
  if (project.image_url && project.image_url !== existing?.image_url) {
    const imageId = project.image_url.slice('/media/'.length);
    const verified = validatePhoto ? await validatePhoto(imageId) :
      await service.from('gridacre_media').select('mime').eq('id', imageId).eq('ready', true).maybeSingle();
    if (verified.error) throw verified.error;
    if (!verified.data?.mime?.startsWith('image/')) return adminPage(request, 'Solar projects', projectEditor(editor(), 'The photo is unavailable. Upload it again.'), 400);
  }
  const { data, error } = await service.rpc('gridacre_save_solar_project', { p_project:project, p_revision:revision || null, p_reading:reading, p_stake:stake });
  if (error) throw error;
  if (!data) return adminPage(request, 'Solar projects', projectEditor(editor(), 'This project was edited in another window. Reload to review the latest version.'), 409);
  return redirect(link('?project=' + id + '&saved=1'));
}
