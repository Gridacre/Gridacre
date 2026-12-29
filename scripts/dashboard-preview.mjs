import { sessionsPage } from '../netlify/lib/investor-magic.mjs';
import { recurringPreview, recurringExamples } from '../netlify/lib/recurring-investments.mjs';
import { withdrawalBody, earningsBody } from '../netlify/lib/manual-earnings.mjs';
import reference from '../netlify/lib/investor-catalog-data.mjs';
import { assetIds } from '../netlify/lib/investor-catalog.mjs';
import { walletOrderPreview } from '../netlify/lib/wallet-orders.mjs';
import { cryptoDepositBody } from '../netlify/lib/investor-crypto-view.mjs';
import { investorLightPage, dashboardPaths, desktopNavigation } from '../netlify/lib/investor-light-view.mjs';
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
function sampleAccount(positions, cashBalances) {
  return {
    as_of: date,
    share_prices: positions.flatMap(({ id }) => Array.from({length: 366}, (_, index) => {
      const offset = (index - 335) * (shape.length - 1) / 30;
      const low = Math.max(0, Math.floor(offset));
      const mix = Math.max(0, offset - low);
      const price = index < 335 ? .45 + index * .08 / 335
        : shape[low] + ((shape[low + 1] ?? shape[low]) - shape[low]) * mix;
      return { portfolio_id: id, priced_on: new Date(end - (365 - index) * dayMs).toISOString().slice(0, 10), usd_micros: Math.round(price * 1000000) };
    })),
    cash_balances: cashBalances,
    upcoming_investments: positions.map(({ id, name }, index) => ({
      portfolio:id, name, amount:10000, status:'active', next:'2026-12-' + (10 + index * 3)
    })),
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
}
const sample = sampleAccount(positions, { cash:16698188, ira_cash:0 });
const desktopSample = sampleAccount([
  { id:'sao-fernando-hydro', name:'São Fernando Hydro', value:5228350, principal:5150000, dividend:1565483, irr:.127 },
  { id:'community-solar-brazil', name:'Community Solar in Brazil', value:4917600, principal:4100000, dividend:1451050, irr:.142 },
  { id:'solar-usa', name:'Solar in the USA', value:4102300, principal:3800000, dividend:1154140, irr:.071 },
  { id:'solarize-africa', name:'Solarize Africa', value:2732590, principal:1834554, dividend:938103, irr:.099 }
], { cash:2606634, ira_cash:2606634 });
desktopSample.upcoming_investments = [
  ['community-solar-brazil','Community Solar in Brazil',1700,'monthly'],
  ['solarize-africa','Solarize Africa',null,'dividend'],
  ['sao-fernando-hydro','São Fernando Hydro',null,'dividend'],
  ['sao-fernando-hydro','São Fernando Hydro',2500,'monthly'],
  ['community-solar-brazil','Community Solar in Brazil',null,'dividend'],
  ['solar-usa','Solar in the USA',4200,'monthly'],
  ['solar-usa','Solar in the USA',null,'dividend'],
  ['solarize-africa','Solarize Africa',4100,'monthly']
].map(([portfolio,name,amount,kind], index) => ({
  portfolio, name, amount, kind, status:'active', next:'2026-12-' + (10 + index)
}));


const desktopPaths = dashboardPaths(true, false);
const dashboard = investorDashboardPage(sample, { preview: true, lightLink: desktopPaths.home,
  desktopNav: desktopNavigation(desktopPaths, true, 'dark') });
const phone = investorDashboardPage(sample, { preview: true, lightLink: '/dashboard-phone.html' })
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
`;

const exampleTransfer = {
  wallet:{cash:'16698188',reserved:'0',reconciled:true}, accrued:'17817',eligible:'10500',pending:'0',rows:[],
  requests:[]
};
const exampleFinished = {
  ...exampleTransfer,
  requests:[{id:'example-withdrawal',kind:'withdrawal',status:'sent',asset:'btc',created_at:'2026-11-30',usd_cents:'1000000'}]
};
const depositBody = await cryptoDepositBody({ preview: true });
await mkdir(resolve(output, 'assets'), { recursive: true });
await Promise.all([
  writeFile(resolve(output, 'dashboard-dark.html'), phone),
  writeFile(resolve(output, 'dashboard-sessions.html'), sessionsPage({ managed:true, remembered:true, preview:true })),
  writeFile(resolve(output, 'dashboard-dark.css'), phoneCss),
  writeFile(resolve(output, 'dashboard-dark-desktop.html'), dashboard),
  writeFile(resolve(output,'dashboard-earnings.html'), investorLightPage(sample,{preview:true,screen:'earnings',earningsBody:earningsBody(exampleTransfer, undefined, false, { preview:true })})),
  writeFile(resolve(output,'dashboard-withdraw.html'), investorLightPage(sample,{preview:true,screen:'earnings',earningsBody:withdrawalBody(exampleTransfer,{preview:true})})),
  writeFile(resolve(output,'dashboard-transfer.html'), investorLightPage(sample,{preview:true,screen:'earnings',earningsBody:withdrawalBody(exampleFinished,{preview:true,requestId:'example-withdrawal'})})),
  writeFile(resolve(output, 'dashboard-preview.html'), investorLightPage(desktopSample, { preview: true, phone: false, assetPortfolio:'solar-usa' })),
  ...Object.entries(dashboardPaths(true)).filter(([screen]) => screen !== 'dark').map(([screen, filename]) =>
    writeFile(resolve(output, filename.slice(1)), investorLightPage(sample, { preview: true, screen, asset: 'nhimbe', depositBody, recurringBody:screen==='recurring'?recurringPreview():'' }))),
  writeFile(resolve(output,'dashboard-choose.html'),investorLightPage(sample,{preview:true,screen:'build',orderBody:walletOrderPreview()})),
  ...recurringExamples.map(id=>writeFile(resolve(output,'dashboard-recurring-'+id+'.html'),
    investorLightPage(sample,{preview:true,screen:'recurring',recurringBody:recurringPreview(id)}))),
  ...['private','archive'].map(view => writeFile(resolve(output,'dashboard-build-'+view+'.html'),
    investorLightPage(sample,{preview:true,screen:'build',orderBody:walletOrderPreview(view)}))),
  ...reference.portfolios.map(item=>writeFile(resolve(output,'dashboard-assets-'+item.id+'.html'),
    investorLightPage(sample,{preview:true,screen:'assets',assetPortfolio:item.id}))),
  ...[...assetIds,'lulekani','bosmansdam','brazil','nhimbe','usa'].map(asset =>
    writeFile(resolve(output, 'dashboard-project-' + asset + '.html'), investorLightPage(sample, { preview: true, screen:'project', asset }))),
  writeFile(resolve(output, 'sample-account-activity.csv'), investorActivityCsv(sample)),
  cp(new URL('../src/investor-dashboard.css', import.meta.url), resolve(output, 'dashboard-preview.css')),
  cp(new URL('../public/dashboard-design/', import.meta.url), resolve(output, 'dashboard-design'), { recursive: true }),
  cp(new URL('../src/investor-dashboard.css', import.meta.url), resolve(output, 'investor-dashboard.css')),
  cp(new URL('../public/assets/gridacre-wordmark-light.webp', import.meta.url), resolve(output, 'dashboard-wordmark.webp')),
  cp(new URL('../public/assets/gridacre-wordmark-dark.webp', import.meta.url), resolve(output, 'dashboard-wordmark-dark.webp')),
  ...['body.ttf', 'medium.ttf', 'semibold.ttf', 'heading.ttf','index-brazil.webp','index-us.webp','index-africa.webp','index-latam.webp','lulekani.webp','nhimbe.webp','globe-land.json','gridacre-wordmark-dark.webp','gridacre-wordmark-light.webp','gridacre-mark.png'].map(name =>
    cp(new URL('../public/assets/' + name, import.meta.url), resolve(output, 'assets', name))),
  cp(new URL('crypto-deposit-preview.js', import.meta.url), resolve(output, 'investor-crypto.js')),
  ...['page-loader.css', 'transitions.js', 'money-display.css', 'money-display.js', 'investor-navigation.css', 'investor-navigation.js', 'investor-dashboard.js', 'investor-light-dashboard.css', 'investor-light-dashboard.js', 'globe.js', 'builder.js'].map(name =>
    cp(new URL('../src/' + name, import.meta.url), resolve(output, name)))
]);
