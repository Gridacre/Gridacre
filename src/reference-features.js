const featureNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const featureMonth = new Intl.DateTimeFormat('en-US', { month:'short', year:'numeric', timeZone:'UTC' });

function featureLink(href, label, variant = 'green', icon = 'arrow-right') {
  return '<a class="cta ' + variant + '" href="' + escapeReference(href) + '">' + escapeReference(label) +
    ' <i>{{icon:' + icon + '}}</i></a>';
}

function featureLabel(text, icon) {
  return '<p class="feature-label"><i>{{icon:' + icon + '}}</i>' + escapeReference(text) + '</p>';
}

const allocationLabels = ['Cash/Other', 'Private Equity', 'Real Estate', 'Infrastructure', 'Fixed Income', 'Equities'];
const allocationColors = ['#a4a8a3', '#df4152', '#f5c333', '#a5e96f', '#236a58', '#0a3a30'];

function wealthAllocation(title, weights) {
  let offset = 0;
  const entries = weights.map((weight, index) => {
    const start = offset;
    offset += weight;
    const color = allocationColors[index];
    return { weight, start, color, label: allocationLabels[index] };
  });
  return '<article class="wealth-allocation"><h3>' + title + '</h3><div class="wealth-chart">' +
    '<svg viewBox="0 0 120 120" role="img" aria-label="' + title + ' allocation">' + entries.map(({weight, start, color}, index) =>
      '<circle cx="60" cy="60" r="49" pathLength="100" fill="none" stroke="' + color + '" stroke-width="13" stroke-linecap="round" stroke-dasharray="' +
      (weight - 2.8) + ' 100" stroke-dashoffset="-' + (start + 1.4) + '" transform="rotate(-90 60 60)" data-allocation-segment="' + index + '"/>'
    ).join('') + '</svg><ul>' + entries.map(({label, weight, color}, index) =>
      '<li tabindex="0" data-allocation-legend="' + index + '"><i style="--swatch:' + color + '"></i>' + label + ' (' + weight + '%)</li>'
    ).join('') + '</ul></div></article>';
}

function featureContact(brand) {
  return '<section class="feature-contact feature-photo"><div class="feature-wrap reveal">' + featureLabel('Get in Touch', 'chat') +
    '<h2>Questions about ' + escapeReference(brand) + '?<br>We would love to hear from you</h2><button type="button" class="cta green" data-modal="contact">Contact Us <i>{{icon:arrow-right}}</i></button></div>' +
    '<img class="feature-contact-art" src="/assets/gridacre-app-preview.webp" loading="lazy" alt=""></section>';
}

function renderWealth(brand) {
  const [infrastructureCopy, shareCopy] = referenceFeatures.wealthCopy.map(text => escapeReference(text.replaceAll('Gridacre', brand)));
  const shareClasses = [
    ['Class B','Broker-Dealer (Upfront + Trail)','$25,000','3.00%','0.30%'],
    ['Class C','Advisors - Trail Comp Only','$25,000','–','0.60%'],
    ['Class D','Advisors - Low Trail (Higher Minimum)','$25,000','1.50%','–'],
    ['Class I','Institutional / RIA (Fee-Based)','$100,000','–','–']
  ];
  const questions = [
    ['Can I access these portfolios as a financial advisor?', 'Share classes B, C, D, and I are structured for different advisory and distribution arrangements. Contact us to discuss which share class fits your practice.'],
    ['How do the different share classes work?', 'Share classes vary by investor type, minimum investment, and fee structure. See the table above for the structures in the reference offering.'],
    ['Is there a minimum investment for the advisory offerings?', 'The investment minimum depends on the share class. Review the table and applicable offering documents before investing.'],
    ['Where can I find materials to review these investments?', 'Sign in to access investment documents and resources available to your account.']
  ];
  return '<section class="feature-hero wealth-hero feature-photo"><div class="feature-wrap reveal"><h1>Professional-Grade<br>Infrastructure Investments</h1>' +
    '<p>Built for advisors, broker-dealers, funds, and wealth platforms.</p><div class="feature-actions">' +
    featureLink('/get-started?advisor=t','Create Advisor Account') + '<button class="cta pale" type="button" data-modal="contact">Book a Meeting <i>{{icon:arrow-right}}</i></button></div></div></section>' +
    '<section class="feature-wrap feature-section reveal">' + featureLabel('Infrastructure','bolt') + '<h2>Infrastructure’s Role in the Modern Portfolio</h2><p>' + infrastructureCopy +
    '</p><div class="wealth-comparison"><div>' + wealthAllocation('Australian Super Fund',[10,10,10,20,15,35]) +
    wealthAllocation('Canadian Pension Fund',[5,10,10,25,20,30]) + wealthAllocation('US Public Pension Fund',[5,10,10,5,25,45]) +
    '</div><p>' + 'Infrastructure represents 20–25% of the illustrative allocations for Australian and Canadian pension funds and 5% for the U.S. fund.' + '</p></div></section>' +
    '<section class="feature-band"><div class="feature-wrap feature-section reveal">' + featureLabel('Share Classes','layers') +
    '<h2>Flexible Share Classes for Every Investor</h2><p>' + shareCopy + '</p><div class="wealth-table" tabindex="0" role="region" aria-label="Share class comparison">' +
    '<table><thead><tr>' + ['Share Class','Target Channel','Investment Minimum','Front-End Load','Trail Fee Rate'].map(label => '<th scope="col">' + label + '</th>').join('') +
    '</tr></thead><tbody>' + shareClasses.map(([name,...values]) => '<tr><th scope="row">' + name + '</th>' +
    values.map(value => '<td>' + value + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div><small>Share class terms shown are from the reference offering. Consult the applicable offering documents for current terms.</small></div></section>' +
    '<section class="feature-wrap feature-section reveal">' + featureLabel('Data Room','lock') +
    '<h2>Investment Documents &amp; Resources</h2><div class="wealth-data-room"><i>{{icon:lock}}</i><p>Sign in to view investment documents available to your account.</p>' +
    featureLink('/dashboard','Log In','pale') + '</div></section>' +
    '<section class="feature-band"><div class="feature-wrap feature-section reveal">' + featureLabel('Important Details','info') +
    '<h2>Frequently Asked Questions</h2>' + questions.map(([q,a]) => '<details class="reference-accordion wealth-faq"><summary>' + q + '</summary><div>' + a + '</div></details>').join('') +
    '</div></section><section class="feature-wrap feature-section reveal">' + featureLabel('Investments','layers') + '<h2>Open Portfolios</h2><div class="wealth-offerings">' +
    currentOfferings.slice(1).map(([href,title,rate,label,,photo]) => '<article><img src="/assets/index-' + photo +
      '.webp" alt="" loading="lazy"><h3>' + escapeReference(title) + '</h3><div><strong>' + rate + '</strong><small>' + label +
      '</small></div>' + featureLink(href,'View Portfolio') + '</article>').join('') + '</div></section>' + featureContact(brand);
}

function marketMetadata(report) {
  return '<ul class="market-meta">' + report.meta.map(item => '<li>' + escapeReference(item) + '</li>').join('') + '</ul>';
}

function renderMarket(brand) {
  const [latest,...previous] = referenceFeatures.reports;
  const intro = 'Each report reviews the most important recent signals affecting solar energy and distributed infrastructure, cites the underlying sources, and explains what the developments may mean for Gridacre investors.';
  return '<section class="market-hero"><div class="feature-wrap reveal">' + featureLabel('Energy Market Intelligence','trend') +
    '<h1>Market Intelligence Reports</h1><p>Weekly analysis from ' + escapeReference(brand) +
    ' Portfolio Management connecting renewable energy markets, infrastructure capital, power policy, and industry data to the long-term distributed energy thesis.</p></div></section>' +
    '<section class="feature-wrap market-content"><p class="market-intro">' + escapeReference(intro.replaceAll('Gridacre', brand)) + '</p><article class="market-feature reveal">' +
    '<a class="market-document" href="' + latest.path + '" aria-label="Read the latest market intelligence report"><span><img src="/assets/gridacre-wordmark-light.webp" alt="' +
    escapeReference(brand) + '">Market Intelligence Report</span><img src="/assets/market-report-21.webp" alt="First page of Market Intelligence Report, Issue 21"></a>' +
    '<div class="market-story">' + featureLabel('Latest Report','document') + marketMetadata(latest) + '<h2>' + escapeReference(latest.title) + '</h2><p>' +
    escapeReference(latest.details.at(-1).replaceAll('Gridacre', brand)) + '</p><div class="feature-actions">' +
    featureLink(latest.path,'Read Latest Report','feature-dark') + featureLink(latest.pdf,'Download PDF','feature-outline','download') +
    '</div></div></article><section class="feature-section market-archive"><h2>Previous Reports</h2><div class="market-issues">' +
    previous.map(report => '<article class="reveal">' + marketMetadata(report) + '<h3>' + escapeReference(report.title) + '</h3><p>' +
      escapeReference(report.details.at(-1).replaceAll('Gridacre', brand)) + '</p>' + featureLink(report.path,'Read Report','feature-outline') + '</article>').join('') +
    '</div></section></section>';
}

function impactLine(values, { label, labels = [], floor = 0, ceiling = Math.max(...values), secondary } = {}) {
  const width = 410, height = 138, left = 36, right = 380, top = 7, bottom = 112;
  const coords = (series, min, max) => series.map((v,i) =>
    (left + i / Math.max(1,series.length - 1) * (right - left)).toFixed(2) + ',' +
    (bottom - (v - min) / (max - min || 1) * (bottom - top)).toFixed(2)).join(' ');
  const points = coords(values,floor,ceiling);
  const ticks = [0,1,2,3].map(i => {
    const y = bottom - (bottom-top)*i/3;
    return '<path class="feature-chart-grid" d="M' + left + ' ' + y + 'H' + right + '"/><text x="30" y="' + (y+4) + '" text-anchor="end">' +
      featureNumber.format(floor+(ceiling-floor)*i/3) + '</text>' + (secondary ? '<text x="386" y="' + (y+4) + '">' + (i+1).toFixed(1) + '</text>' : '');
  }).join('');
  return '<svg class="feature-chart" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' +
    escapeReference(label) + '">' + ticks + '<polygon class="feature-chart-area" points="' + left + ',' + bottom + ' ' + points + ' ' + right + ',' + bottom +
    '"/><polyline class="feature-chart-primary" points="' + points + '"/>' +
    (secondary ? '<polyline class="feature-chart-secondary" points="' + coords(secondary,1,4) + '"/>' : '') +
    labels.map(([index,text]) => '<text x="' + (left + index / Math.max(1,values.length-1) * (right-left)) + '" y="132" text-anchor="middle">' +
      escapeReference(text) + '</text>').join('') + '</svg>';
}

function impactExplorer() {
  const projects = referenceImpactProjects;
  const initial = Math.max(0, projects.findIndex(project => project.name === 'Redenção'));
  const location = projects[initial];
  return '<section class="impact-explorer" data-impact-explorer><h3>Explore project generation</h3><p>Select a project marker or row to see measured generation.</p>' +
    '<div class="impact-globe"><canvas data-project-globe data-lime-pins data-center-longitude="' + location.longitude + '" data-center-latitude="' +
    location.latitude + '" aria-label="Globe of projects with measured generation"></canvas><div class="globe-controls">' +
    '<button type="button" data-zoom="1" aria-label="Zoom in">{{icon:plus}}</button><button type="button" data-zoom="-1" aria-label="Zoom out">{{icon:minus}}</button></div></div>' +
    projects.map((project,i) => {
      const annual = project.monthly.reduce((sum, [, amount]) => sum + amount, 0);
      const series = project.monthly.map(([,amount]) => amount);
      const labels = project.monthly.flatMap(([date], index) => index % 3 === 0 ?
        [[index,featureMonth.format(new Date(date + 'T00:00:00Z'))]] : []);
      return '<article class="impact-project" data-impact-project="' + i + '"' + (i === initial ? '' : ' hidden') + '>' +
        '<header><div><p>Selected Project</p><h4>' + escapeReference(project.name) + '</h4><span>' + escapeReference(project.country) +
        '</span></div><img loading="lazy" src="' + escapeReference(portfolioMedia(project.photo) || '/assets/impact-landscape.webp') +
        '" data-project-fallback="/assets/impact-landscape.webp" alt=""></header>' +
        '<dl><div><dt>System Size</dt><dd>' + escapeReference(projectSize(project.size)) + '</dd></div><div><dt>Lifetime</dt><dd>' +
        featureNumber.format(project.generated) + ' MWh</dd></div><div><dt>Displayed Months</dt><dd>' + featureNumber.format(annual) +
        ' MWh</dd></div></dl>' + impactLine(series,{ label:'Monthly measured generation for ' + project.name + ' in MWh',labels }) + '</article>';
    }).join('') + '<div class="impact-project-list" aria-label="Projects">' + projects.map((project,i) => '<button type="button" data-impact-select="' + i +
    '" data-longitude="' + project.longitude + '" data-latitude="' + project.latitude + '" aria-pressed="' + (i === initial) + '"><i>{{icon:pin}}</i><span><strong>' +
    escapeReference(project.name) + '</strong><small>' + escapeReference(project.country) + '</small></span>{{icon:chevron-right}}</button>').join('') + '</div></section>';
}

function renderImpact(brand) {
  const co2 = referenceFeatures.co2;
  const [year, month, current] = co2.at(-1);
  const co2Labels = co2.flatMap(([y,m],i) => m === 1 && (y - 2007) % 4 === 0 ? [[i,y]] : []);
  const average = values => values.reduce((sum, n) => sum + n, 0) / values.length;
  const annualGrowth = co2.map(([, , value], index) => index >= 23 ?
    average(co2.slice(index-11,index+1).map(row => row[2])) - average(co2.slice(index-23,index-11).map(row => row[2])) : null);
  const firstGrowth = annualGrowth.find(value => value != null);
  const { total, annual, reporting, operating, updatedThrough } = referenceImpactData;
  const kpis = [
    ['Measured generation (since inception)',featureNumber.format(Math.round(total/1000)) + ' GWh','Measured platform production'],
    ['Measured generation (TTM)',featureNumber.format(Math.round(annual/1000)) + ' GWh','Trailing 12 months'],
    ['Projects',String(operating),'Operating projects'],
    ['Markets',String(referenceImpactMarkets),'Countries with measured generation']
  ];
  return '<section class="feature-hero impact-hero feature-photo"><div class="feature-wrap impact-hero-grid"><div class="reveal"><h1>Climate Impact,<br>Measured in<br>Megawatt-Hours</h1>' +
    '<p>Rising temperatures are the headline. CO₂ is a primary driver. Fossil-fired electricity is one of the clearest places capital can create change. ' +
    escapeReference(brand) + ' puts investor dollars directly into solar assets that produce measurable clean electricity.</p></div>' +
    '<aside class="impact-glass reveal"><div><p class="feature-label">Atmospheric CO₂ (monthly mean)</p><strong>' + current.toFixed(1) +
    ' <small>ppm</small></strong><p>Monthly mean · Latest: ' + featureMonth.format(new Date(Date.UTC(year, month - 1, 1))) +
    '</p><a href="#measured-production">Jump to measured production</a></div><div><p class="feature-label">Atmospheric CO₂</p>' +
    impactLine(co2.map(row => row[2]), {label:'Mauna Loa monthly CO₂ in ppm and change in annual mean', labels:co2Labels,floor:365,ceiling:440,
      secondary:annualGrowth.map(value => value ?? firstGrowth)}) +
    '<p class="impact-chart-legend"><span>CO₂ (ppm)</span><span>Annual change (ppm/yr)</span></p></div></aside></div></section>' +
    '<section class="impact-band" id="measured-production"><div class="feature-wrap feature-section impact-grid"><div class="reveal">' +
    featureLabel('Impact','leaf') + '<h2>What ' + escapeReference(brand) + ' investors have helped generate</h2>' +
    '<p>Investor capital finances operating solar assets whose clean electricity generation is measured and reported from project monitoring systems.</p>' +
    '<div class="impact-kpis">' + kpis.map(([label,value,description]) => '<article><p>' + label + '</p><strong>' + value + '</strong><small>' + description + '</small></article>').join('') +
    '</div><div class="impact-production"><h3>Monthly measured production (MWh)</h3>' + referenceImpactChart +
    '<p>Reporting coverage: ' + reporting + ' of ' + operating + ' operating projects through ' + updatedThrough + '.</p></div></div><div class="reveal">' + impactExplorer() +
    '</div></div></section><section class="feature-band"><div class="feature-wrap feature-section reveal">' + featureLabel('My Impact','leaf') +
    '<h2>See the clean electricity tied to your investments</h2><p>Sign in to see measured generation attributed to your holdings and a separate lifetime projection.</p>' +
    featureLink('/dashboard','Log In to View My Impact') + '</div></section><section class="feature-wrap feature-section reveal">' + featureLabel('Methodology & Sources','document') +
    '<h2>How impact is calculated</h2><p>Measured generation comes from operating projects’ reported meter readings. Monthly charts show complete calendar months. The atmospheric CO₂ chart uses NOAA’s monthly Mauna Loa measurements.</p>' +
    '<a class="impact-source" href="https://gml.noaa.gov/ccgg/trends/">NOAA Global Monitoring Laboratory {{icon:arrow-up-right}}</a></section>' + featureContact(brand);
}
