import catalog from '../../dist/server/open-portfolios.js';
import { escape } from './investor-dashboard-view.mjs';
import { icon } from './investor-navigation.mjs';

const artwork = { 5: 'brazil', 7: 'us', 9: 'africa', 48: 'latam' };

function portfolioCard({ name, images, rate, label, href, action, featured }) {
  const percent = rate.endsWith('%');
  const value = percent ? rate.slice(0, -1) : rate;
  return `<li class="open-portfolio-card${featured ? ' open-portfolio-index' : ''}">
    <a href="${href}">
      <svg class="open-portfolio-surface" aria-hidden="true" viewBox="0 0 360 210" preserveAspectRatio="none">
        <path d="M360 0H294a26 26 0 0 0-26 26v33a26 26 0 0 1-26 26H26a26 26 0 0 0-26 26v99h360Z" fill="currentColor"/>
      </svg>
      <span class="open-portfolio-images">${images.map(image =>
        `<img src="/assets/index-${image}.webp" width="56" height="56" alt="" loading="lazy" decoding="async">`).join('')}</span>
      <h3>${escape(name)}</h3>
      <span class="open-portfolio-rate"><strong>${escape(value)}${percent ? '<span>%</span>' : ''}</strong><small>${label}</small></span>
      <span class="open-portfolio-action">${action}${featured ? '<span aria-hidden="true">→</span>' : ''}</span>
    </a>
  </li>`;
}

export function renderOpenPortfolios(settings = {}) {
  const visible = settings?.presentation?.visiblePortfolioIds;
  const figures = settings?.figures;
  const target = figures?.targetIrrLow != null && figures?.targetIrrHigh != null
    ? `${figures.targetIrrLow}-${figures.targetIrrHigh}%`
    : catalog.indexYield;
  const cards = settings === null ? '' : [
    portfolioCard({
      name: 'Gridacre Index', images: ['africa', 'brazil', 'latam', 'us'], featured: true,
      rate: target, label: 'Est. IRR', href: '/product/1', action: 'Build Portfolio'
    }),
    ...catalog.portfolios.filter(({ id }) => visible == null || visible.includes(String(id))).map(portfolio => {
      const { id, subtitle, showRealizedIRR, realizedIRR, projectedCOCYield } = portfolio;
      const override = settings.portfolioDetails?.[id]?.irr?.value;
      const parsed = /^\s*([+-]?[\d,.]+)\s*%?\s*$/.exec(override || '');
      const rate = parsed ? Number(parsed[1].replaceAll(',', '')) : realizedIRR;
      const realized = Number(id) !== 48 && showRealizedIRR && rate > 0;
      const estimate = parsed && Number.isFinite(rate) ? rate + '%' : projectedCOCYield;
      return portfolioCard({
        name: subtitle, images: artwork[id] ? [artwork[id]] : [],
        rate: realized ? rate.toFixed(1) + '%' : (estimate || '—'),
        label: realized ? 'Realized IRR' : 'Est. IRR', href: '/investment/' + id, action: 'View Portfolio'
      });
    })
  ].join('');
  return `<section class="open-portfolios" id="open-portfolios" aria-labelledby="open-portfolios-title">
    <p class="open-portfolios-eyebrow"><span>${icon('bolt')}</span>Investment offerings</p>
    <div class="open-portfolios-header">
      <h2 id="open-portfolios-title">Open Portfolios</h2>
      <a href="/investments">Explore all investment offerings <span aria-hidden="true">→</span></a>
    </div>
    ${cards ? `<div class="open-portfolio-carousel">
      <ul class="open-portfolio-cards" id="open-portfolio-cards">${cards}</ul>
      <button class="open-portfolio-prev" type="button" aria-label="Previous portfolios" aria-controls="open-portfolio-cards" hidden><span aria-hidden="true">←</span></button>
      <button class="open-portfolio-next" type="button" aria-label="Next portfolios" aria-controls="open-portfolio-cards" hidden><span aria-hidden="true">→</span></button>
    </div>` : '<p>Portfolio information is temporarily unavailable.</p>'}
  </section>`;
}
