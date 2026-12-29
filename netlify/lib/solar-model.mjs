import reference from './investor-catalog-data.mjs';

const dayMs = 86_400_000;
const homeAnnualMwh = 10.791; // EIA, average U.S. residential customer electricity use in 2022.
const initialProjects = reference.portfolios.flatMap(portfolio =>
  portfolio.assets.map(project => ({
    ...project, portfolio_id: portfolio.id, capacity_mw: project.size,
    reference_total_mwh: project.generated, reference_through: project.updatedThrough,
    monthly: project.monthly ?? [], stakes: [], published: true
  })));

export async function solarCatalog(client, includeDrafts = false) {
  const { data, error } = await client.rpc('gridacre_solar_catalog', { p_include_drafts: includeDrafts });
  if (!error) return data;
  if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code)) {
    return { projects: initialProjects, rules: [], setupRequired: true };
  }
  throw error;
}

export function solarPortfolios(catalog) {
  if (!catalog) return reference.portfolios;
  return reference.portfolios.map(portfolio => {
    const assets = catalog.projects.filter(project => project.portfolio_id === portfolio.id).map(project => {
      const latest = project.monthly.at(-1)?.[0];
      const monthsAfterReference = project.monthly.filter(([month]) => !project.reference_through ||
        month.slice(0, 7) > project.reference_through.slice(0, 7));
      const added = monthsAfterReference.reduce((total, [, mwh]) => total + Number(mwh), 0);
      const lastMonth = latest ? nextMonth(latest) - dayMs : null;
      return {
        ...project, size: project.capacity_mw == null ? null : Number(project.capacity_mw),
        generated: project.reference_total_mwh == null && !project.monthly.length ? null : Number(project.reference_total_mwh ?? 0) + added,
        updatedThrough: monthsAfterReference.length ? new Date(lastMonth).toISOString().slice(0, 10) : project.reference_through
      };
    });
    const addedCapacity = assets.filter(asset => !portfolio.assets.some(original => original.id === asset.id))
      .reduce((sum, asset) => sum + (asset.size ?? 0), 0);
    return { ...portfolio, assets, megawatts: (portfolio.megawatts ?? 0) + addedCapacity };
  });
}

function nextMonth(month) {
  const date = new Date(month + 'T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.getTime();
}

function indexed(items, key) {
  const result = new Map();
  for (const item of items) {
    const group = item[key];
    if (!result.has(group)) result.set(group, []);
    result.get(group).push(item);
  }
  return result;
}

function ownershipChanges(project, events, rules) {
  return [
    ...events.map(event => ({ when: Date.parse(event.executed_on), shares: Number(event.shares_micros) * (event.kind === 'sale' ? -1 : 1) })),
    ...rules.map(entry => ({ when: Date.parse(entry.on), rule: entry })),
    ...project.stakes.map(entry => ({ when: Date.parse(entry.on), stake: Number(entry.percent) }))
  ].sort((a, b) => a.when - b.when);
}

function ownershipDays(changes, start, end) {
  let held = 0;
  let rule;
  let stake;
  let heldDays = 0;
  let knownDays = 0;
  let fractions = 0;
  let cursor = start;
  function add(until) {
    if (until <= cursor) return;
    if (held > 0) {
      const days = (until - cursor) / dayMs;
      heldDays += days;
      const issued = Number(rule?.shares);
      const percent = stake ?? rule?.defaultStake;
      if (issued >= held && percent != null) {
        knownDays += days;
        fractions += days * (held / issued) * Number(percent) / 100;
      }
    }
    cursor = until;
  }
  for (const change of changes) {
    if (change.when >= end) break;
    add(change.when);
    if (change.rule) rule = change.rule;
    if (change.stake != null) stake = change.stake;
    held += change.shares ?? 0;
  }
  add(end);
  return { heldDays, knownDays, fractions };
}

export function measureSolarImpact(snapshot, catalog, account = 'all') {
  if (!catalog) return null;
  const activity = snapshot.activity.filter(event => event.kind !== 'dividend' &&
    (account === 'all' || (event.funding_account === 'ira' ? 'ira' : 'individual') === account));
  const eventsByPortfolio = indexed(activity, 'portfolio_id');
  const rulesByPortfolio = indexed(catalog.rules, 'portfolio');
  const asOf = Date.parse(snapshot.as_of);
  const actual = { energy: 0, carbon: 0, projects: 0, gaps: 0, carbonGaps: 0 };
  const lifetime = { energy: 0, carbon: 0, projects: 0, gaps: 0, carbonGaps: 0 };
  let through = null;
  const lastCompleted = Date.parse(snapshot.as_of.slice(0, 7) + '-01');
  for (const project of catalog.projects) {
    const events = eventsByPortfolio.get(project.portfolio_id);
    if (!events?.length) continue;
    const rules = rulesByPortfolio.get(project.portfolio_id) ?? [];
    const changes = ownershipChanges(project, events, rules);
    const current = ownershipDays(changes, asOf, asOf + dayMs);
    if (current.heldDays) {
      if (project.forecast_mwh != null && current.knownDays === 1) {
        add(lifetime, Number(project.forecast_mwh) * current.fractions, project.emissions_factor);
        lifetime.projects++;
      } else lifetime.gaps++;
    }

    let counted = false;
    let incomplete = false;
    const reportedMonths = new Set(project.monthly.map(([month]) => month));
    const firstReading = project.monthly[0]?.[0];
    const firstHolding = events.map(event => event.executed_on).sort()[0];
    const coverageStart = firstReading && firstReading > firstHolding ? firstReading : firstHolding.slice(0, 7) + '-01';
    if (firstReading) {
      for (let month = coverageStart; Date.parse(month) < lastCompleted; month = new Date(nextMonth(month)).toISOString().slice(0, 10)) {
        if (!reportedMonths.has(month) && ownershipDays(changes, Date.parse(month), nextMonth(month)).heldDays) {
          incomplete = true;
          break;
        }
      }
    }
    for (const [month, mwh] of project.monthly) {
      const start = Date.parse(month);
      const last = nextMonth(month);
      // Some reference readings end before the last calendar day. Attribute only the known period.
      const referenceEnd = project.reference_through?.slice(0, 7) === month.slice(0, 7)
        ? Date.parse(project.reference_through) + dayMs : last;
      const end = Math.min(last, referenceEnd);
      if (start >= end || end > asOf + dayMs) continue;
      const period = ownershipDays(changes, start, end);
      if (period.knownDays > 0) {
        counted = true;
        const endDate = new Date(end - dayMs).toISOString().slice(0, 10);
        if (!through || endDate > through) through = endDate;
        add(actual, Number(mwh) * period.fractions / ((end - start) / dayMs), project.emissions_factor);
      }
      if (period.heldDays > period.knownDays) incomplete = true;
    }
    if (counted) actual.projects++;
    if (incomplete || (!counted && current.heldDays)) actual.gaps++;
  }
  function values(result) {
    const ready = result.projects > 0;
    return { energy: ready ? result.energy : null, homes: ready ? result.energy / homeAnnualMwh : null,
      carbon: ready && !result.carbonGaps ? result.carbon : null, projects: result.projects, gaps: result.gaps };
  }
  return { actual: { ...values(actual), through }, lifetime: values(lifetime) };
}

function add(result, mwh, factor) {
  result.energy += mwh;
  if (factor != null) result.carbon += mwh * Number(factor);
  else if (mwh > 0) result.carbonGaps++;
}

export function handoffSolarProjects(catalog) {
  if (!catalog) return {};
  const regions = { 'community-solar-brazil': 'brazil', 'solar-usa': 'us', 'solarize-africa': 'africa', 'latam-energy': 'latam' };
  return Object.fromEntries(solarPortfolios(catalog).filter(portfolio => regions[portfolio.id]).map(portfolio => [
    regions[portfolio.id], portfolio.assets.map(asset => ({
      id: asset.id, name: asset.name, capacityMW: asset.size, latitude: asset.latitude == null ? null : Number(asset.latitude),
      longitude: asset.longitude == null ? null : Number(asset.longitude), country: asset.country, status: asset.status
    }))
  ]));
}
