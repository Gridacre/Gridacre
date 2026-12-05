const editablePortfolios = Object.freeze({
  '5': 'Community Solar in Brazil',
  '7': 'U.S. Energy Infrastructure',
  '9': 'Solarize Africa',
  '48': 'LATAM Energy'
});

const portfolioDetailLabels = Object.freeze({
  irr: 'Portfolio IRR',
  invested: 'Total invested',
  raise: 'Target raise',
  distributions: 'Distributions',
  term: 'Target term',
  liquidity: 'Liquidity',
  tax: 'Tax document',
  structure: 'Offering structure',
  minimum: 'Investment minimum'
});

function validatePortfolioDetails(portfolioDetails) {
  if (!portfolioDetails || typeof portfolioDetails !== 'object' || Array.isArray(portfolioDetails)) return null;
  const clean = {};
  for (const [id, fields] of Object.entries(portfolioDetails)) {
    if (!Object.hasOwn(editablePortfolios, id) || !fields || typeof fields !== 'object' || Array.isArray(fields)) return null;
    const values = {};
    for (const [field, entry] of Object.entries(fields)) {
      if (!Object.hasOwn(portfolioDetailLabels, field) || !entry || typeof entry !== 'object' || typeof entry.value !== 'string'
        || !entry.value.trim() || entry.value.length > 140 || typeof entry.note !== 'string' || entry.note.length > 500) return null;
      values[field] = { value: entry.value.trim(), note: entry.note.trim() };
    }
    if (Object.keys(values).length) clean[id] = values;
  }
  return clean;
}

const websiteFigureFields = Object.freeze({
  value1: 'Total invested (USD, e.g. $510M)',
  value2: 'Realized IRR (%)',
  value3: 'Total capacity (MW)',
  targetIrrLow: 'Estimated annualized IRR, low (%)',
  targetIrrHigh: 'Estimated annualized IRR, high (%)'
});
const emptyPresentation = { visiblePortfolioIds: null, jobs: [], reviews: [] };

function validatePresentation(value) {
  if (!value || typeof value !== 'object') return null;
  const { visiblePortfolioIds, jobs, reviews } = value;
  if (visiblePortfolioIds !== null && (!Array.isArray(visiblePortfolioIds) ||
    new Set(visiblePortfolioIds).size !== visiblePortfolioIds.length ||
    !visiblePortfolioIds.every(id => Object.hasOwn(editablePortfolios, id)))) return null;
  if (!Array.isArray(jobs) || jobs.length > 20 || !Array.isArray(reviews) || reviews.length > 40) return null;
  const read = (entries, keys) => entries.map(entry => {
    if (!entry || Object.entries(keys).some(([key, limit]) => typeof entry[key] !== 'string' ||
      !entry[key].trim() || entry[key].length > limit)) return null;
    return Object.fromEntries(Object.keys(keys).map(key => [key, entry[key].trim()]));
  });
  const nextJobs = read(jobs, { id: 64, title: 120, location: 120, description: 2400 });
  const nextReviews = read(reviews, { title: 140, author: 100, text: 1600 });
  if (nextJobs.some(row => !row || !/^[a-z0-9-]+$/.test(row.id)) ||
    new Set(nextJobs.map(row => row.id)).size !== nextJobs.length || nextReviews.some(row => !row)) return null;
  return { visiblePortfolioIds, jobs: nextJobs, reviews: nextReviews };
}
