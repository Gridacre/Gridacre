import catalog from '../../dist/server/open-portfolios.js';
import { escape } from './investor-dashboard-view.mjs';
import { icon } from './investor-navigation.mjs';

const artwork = { 5: 'brazil', 7: 'us', 9: 'africa', 48: 'latam' };

const orderIds = {5:'community-solar-brazil', 7:'solar-usa', 9:'solarize-africa', 48:'latam-energy'};

// Keep the same portfolio order as the wallet's weight0...weight3 fields.
export function indexAllocation(items) {
  return items.map(item => {
    const entry = catalog.portfolios.find(p => orderIds[p.id] === item.id);
    const range = entry?.projectedCOCYield?.match(/^([\d.]+)[–-]([\d.]+)%$/);
    return {...item, label:entry?.subtitle || item.label,
      range:range ? range.slice(1).map(Number) : null};
  });
}

function portfolioCard({ name, images, rate, label, href, action }) {
  const percent = rate.endsWith('%');
  const value = percent ? rate.slice(0, -1) : rate;
  return `<li class="open-portfolio-card">
    <a href="${href}">
      <svg class="open-portfolio-surface" aria-hidden="true" viewBox="0 0 360 210" preserveAspectRatio="none">
        <path d="M360 0H294a26 26 0 0 0-26 26v33a26 26 0 0 1-26 26H26a26 26 0 0 0-26 26v99h360Z" fill="currentColor"/>
      </svg>
      <span class="open-portfolio-images">${images.map(image =>
        `<img src="/assets/index-${image}.webp" width="56" height="56" alt="" loading="lazy" decoding="async">`).join('')}</span>
      <h3>${escape(name)}</h3>
      <span class="open-portfolio-rate"><strong>${escape(value)}${percent ? '<span>%</span>' : ''}</strong><small>${label}</small></span>
      <span class="open-portfolio-action">${action}</span>
    </a>
  </li>`;
}

export function renderOpenPortfolios(settings = {}, compact = false) {
  const visible = settings?.presentation?.visiblePortfolioIds;
  const cards = settings === null ? '' : catalog.portfolios.filter(({ id }) => visible == null || visible.includes(String(id))).map(portfolio => {
      const { id, subtitle, showRealizedIRR, realizedIRR, projectedCOCYield } = portfolio;
      const override = settings.portfolioDetails?.[id]?.irr?.value;
      const parsed = /^\s*([+-]?[\d,.]+)\s*%?\s*$/.exec(override || '');
      const rate = parsed ? Number(parsed[1].replaceAll(',', '')) : realizedIRR;
      const realized = Number(id) !== 48 && showRealizedIRR && rate > 0;
      const estimate = parsed && Number.isFinite(rate) ? rate + '%' : projectedCOCYield;
      const href = '/dashboard/build?portfolio=' + orderIds[id] + '&amp;details=1';
      if (compact) return `<li><a href="${href}"><img src="/assets/index-${artwork[id]}.webp" width="46" height="46" alt="">
        <span>${escape(subtitle)}</span><span class="index-rate">${escape(realized ? rate.toFixed(1) + '%' : (estimate || '—'))}<small>${realized ? 'Realized IRR' : 'Est. IRR'}</small></span>${icon('chevron')}</a></li>`;
      return portfolioCard({
        name: subtitle, images: artwork[id] ? [artwork[id]] : [],
        rate: realized ? rate.toFixed(1) + '%' : (estimate || '—'),
        label: realized ? 'Realized IRR' : 'Est. IRR', href, action: 'View Portfolio'
      });
    }).join('');
  if (compact) return `<section class="index-offers"><h2>Open Portfolios</h2>
    ${cards ? `<ul>${cards}</ul>` : '<p>Portfolio information is temporarily unavailable.</p>'}</section>`;
  return `<section class="open-portfolios" id="open-portfolios" aria-labelledby="open-portfolios-title">
    <p class="open-portfolios-eyebrow"><span>${icon('bolt')}</span>Investment offerings</p>
    <div class="open-portfolios-header">
      <h1 id="open-portfolios-title">Open Portfolios</h1>
      <a href="/dashboard/offerings">Explore all investment offerings <span aria-hidden="true">→</span></a>
    </div>
    ${cards ? `<div class="open-portfolio-carousel">
      <ul class="open-portfolio-cards" id="open-portfolio-cards">${cards}</ul>
    </div>` : '<p>Portfolio information is temporarily unavailable.</p>'}
  </section>`;
}
