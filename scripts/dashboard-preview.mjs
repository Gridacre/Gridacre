import { cryptoDepositBody } from '../netlify/lib/investor-crypto-view.mjs';
import { investorLightPage, dashboardPaths } from '../netlify/lib/investor-light-view.mjs';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { investorActivityCsv, investorDashboardPage } from '../netlify/lib/investor-dashboard-view.mjs';

const output = resolve(process.argv[2] || 'dist/dashboard-preview');
const date = '2026-11-30';
const positions = [
  { id: 'community-solar-brazil', name: 'Community Solar in Brazil', value: 262060, principal: 249170, dividend: 10157, irr: .143 },
  { id: 'solar-usa', name: 'Solar in the USA', value: 76780, principal: 74795, dividend: 8623, irr: .071 },
  { id: 'solarize-africa', name: 'Solarize Africa', value: 31356, principal: 27695, dividend: 1212, irr: .105 }
];
const shape = [.53, .54, .61, .60, .72, .76, .72, .87, .8, .71, .83, .9, .86, .96, 1];
const end = Date.parse(date);
const dayMs = 86400000;
const sample = {
  as_of: date,
  share_prices: positions.flatMap(({ id }) => Array.from({length: 366}, (_, index) => {
    const offset = (index - 335) * (shape.length - 1) / 30;
    const low = Math.max(0, Math.floor(offset));
    const mix = Math.max(0, offset - low);
    const price = index < 335 ? .45 + index * .08 / 335
      : shape[low] + ((shape[low + 1] ?? shape[low]) - shape[low]) * mix;
    return { portfolio_id: id, priced_on: new Date(end - (365 - index) * dayMs).toISOString().slice(0, 10), usd_micros: Math.round(price * 1000000) };
  })),
  cash_balances: { cash: 16698188, ira_cash: 0 },
  portfolios: positions.map(({ id, name, principal }) => ({
    id, name, priced_on: date, usd_micros: 1000000, adjusted_principal_cents: principal
  })),
  activity: positions.flatMap(({ id, value, principal, dividend, irr }) => {
    const payouts = [8, 12, 17, 9, 24, 13, 17].map((part, index, parts) => ({
      executed_on: new Date(Date.UTC(2026, 4 + index, 25)).toISOString().slice(0, 10),
      portfolio_id: id, kind: 'dividend',
      usd_cents: index === parts.length - 1
        ? dividend - parts.slice(0, -1).reduce((sum, percent) => sum + Math.floor(dividend * percent / 100), 0)
        : Math.floor(dividend * part / 100),
      shares_micros: 0
    }));
    const dayMs = 86400000;
    const closingDate = Date.parse(date);
    const cashAtClose = payouts.reduce((sum, payout) =>
      sum + payout.usd_cents * (1 + irr) ** ((closingDate - Date.parse(payout.executed_on)) / dayMs / 365), value);
    const days = Math.round(365 * Math.log(cashAtClose / principal) / Math.log1p(irr));
    const purchasedOn = new Date(closingDate - days * dayMs).toISOString().slice(0, 10);
    return [
      { executed_on: purchasedOn, portfolio_id: id, kind: 'investment', usd_cents: principal, shares_micros: value * 10000 },
      ...payouts
    ];
  }).sort((a, b) => a.executed_on.localeCompare(b.executed_on))
};

const dashboard = investorDashboardPage(sample, { preview: true, lightLink: '/dashboard-phone.html' });
const phone = dashboard
  .replace('<title>My Dashboard | Gridacre</title>', '<title>My Dashboard Phone Preview | Gridacre</title>')
  .replace('<body class="dashboard-page">', '<body class="dashboard-page phone-preview">')
  .replace('/dashboard-preview.css', '/dashboard-dark.css')
  .replace('<a href="/">Theme download</a>', '');
const css = await readFile(new URL('../src/investor-dashboard.css', import.meta.url), 'utf8');
// Exercise the same mobile rules on a constrained region within a desktop viewport.
const phoneCss = css
  .replace(/@media\s*\(max-width:\s*(\d+px)\)/g, '@container phone (max-width: $1)')
  .replace(/([\d.]+)vw\b/g, '$1cqw') + `
html { background:#eef1ed }
body.phone-preview {
  container:phone / inline-size;
  width:min(100%,390px);
  min-height:100dvh;
  margin-inline:auto;
  box-shadow:0 0 0 1px #d2d8d0,0 10px 36px #18302119;
}
.phone-preview .app-dock { width:min(368px,calc(100% - 22px)) }
.phone-preview .dashboard-dialog { width:min(368px,calc(100% - 22px)) }
.phone-preview .investor-menu {
  inset:5px auto auto 50%;
  transform:translateX(-50%);
  width:min(380px,calc(100% - 10px));
  max-height:calc(100dvh - 10px);
}
.phone-preview .investor-menu-group :is(a,button) { padding-block:13px }
.phone-preview .investor-panel { width:min(366px,calc(100% - 24px)) }
`;

const depositBody = await cryptoDepositBody({ preview: true });
await mkdir(resolve(output, 'assets'), { recursive: true });
await Promise.all([
  writeFile(resolve(output, 'dashboard-dark.html'), phone),
  writeFile(resolve(output, 'dashboard-dark.css'), phoneCss),
  writeFile(resolve(output, 'dashboard-dark-desktop.html'), dashboard),
  writeFile(resolve(output, 'dashboard-preview.html'), investorLightPage(sample, { preview: true, phone: false })),
  ...Object.entries(dashboardPaths(true)).filter(([screen]) => screen !== 'dark').map(([screen, filename]) =>
    writeFile(resolve(output, filename.slice(1)), investorLightPage(sample, { preview: true, screen, asset: 'nhimbe', depositBody }))),
  ...['lulekani','bosmansdam','brazil','nhimbe','usa'].map(asset =>
    writeFile(resolve(output, 'dashboard-project-' + asset + '.html'), investorLightPage(sample, { preview: true, screen:'project', asset }))),
  writeFile(resolve(output, 'sample-account-activity.csv'), investorActivityCsv(sample)),
  cp(new URL('../src/investor-dashboard.css', import.meta.url), resolve(output, 'dashboard-preview.css')),
  cp(new URL('../src/investor-dashboard.css', import.meta.url), resolve(output, 'investor-dashboard.css')),
  cp(new URL('../public/assets/gridacre-wordmark-light.webp', import.meta.url), resolve(output, 'dashboard-wordmark.webp')),
  cp(new URL('../public/assets/gridacre-wordmark-dark.webp', import.meta.url), resolve(output, 'dashboard-wordmark-dark.webp')),
  ...['body.ttf', 'medium.ttf', 'semibold.ttf', 'heading.ttf','index-brazil.webp','index-us.webp','index-africa.webp','lulekani.webp','nhimbe.webp','globe-land.json','gridacre-wordmark-dark.webp'].map(name =>
    cp(new URL('../public/assets/' + name, import.meta.url), resolve(output, 'assets', name))),
  cp(new URL('crypto-deposit-preview.js', import.meta.url), resolve(output, 'investor-crypto.js')),
  ...['investor-navigation.css', 'investor-navigation.js', 'investor-dashboard.js', 'investor-light-dashboard.css', 'investor-light-dashboard.js', 'globe.js', 'builder.js'].map(name =>
    cp(new URL('../src/' + name, import.meta.url), resolve(output, name)))
]);
