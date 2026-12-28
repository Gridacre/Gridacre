export default `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#0f100e">
  <title>Investor Dashboard | Gridacre</title>
  <link rel="icon" href="/assets/gridacre-mark.png">
  <link rel="stylesheet" href="/dashboard-design/dashboard.css?v=impact-layout">
  <script type="module" src="/dashboard-design/dashboard.js?v=unslop-polish"></script>
  <link rel="stylesheet" href="/support/chat.css">
  <script type="module" src="/support/chat.js"></script>
</head>
<body>
  <a class="skip" href="#main">Skip to dashboard</a>
  <div class="shell dashboard-brand-bar"><a href="/" aria-label="Gridacre homepage"><img src="/assets/gridacre-wordmark-light.webp" alt="" width="112" height="30"></a></div>
  <header class="welcome">
    <div class="shell welcome-inner" data-dashboard-reveal>
      <div class="identity">
        <button type="button" class="avatar" data-modal="account" aria-label="Account details"><svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/></svg><span></span></button>
        <div><h1>{{greeting}}</h1><p>Investor account</p></div>
      </div>
      <div class="actions">
        <button type="button" class="button primary" data-action="Invest"><span class="icon" aria-hidden="true">trending_up</span> Invest</button>
        <button type="button" class="button light" data-modal="cash"><span class="icon" aria-hidden="true">account_balance_wallet</span> Wallet</button>
        <button type="button" class="icon-button settings" data-modal="settings" aria-label="Account settings"><span class="icon" aria-hidden="true">tune</span></button>
      </div>
    </div>
  </header>

  <main id="main">
    <section class="hero" aria-label="Portfolio overview">
      <div class="shell overview-grid">
        <section class="chart-panel" aria-labelledby="value-title" data-dashboard-reveal>
          <h2 class="sr-only" id="value-title">Market value history</h2>
          <div class="ranges" role="group" aria-label="Performance period">
            <button type="button" data-range="1D" aria-pressed="false">1D</button>
            <button type="button" data-range="7D" aria-pressed="true">7D</button>
            <button type="button" data-range="1M" aria-pressed="false">1M</button>
            <button type="button" data-range="1Y" aria-pressed="false">1Y</button>
            <button type="button" data-range="All" aria-pressed="false">All</button>
          </div>
          <div class="plot">
            <canvas id="performance" tabindex="0" aria-label="Portfolio value over time. Use the left and right arrow keys to explore values."></canvas>
            <p class="chart-empty" id="chart-empty" hidden></p>
            <div id="chart-tip" class="chart-tip" hidden></div>
            <span id="chart-announcement" class="sr-only" aria-live="polite"></span>
          </div>
        </section>

        <section class="summary" aria-label="Portfolio summary" data-dashboard-reveal>
          <label class="account-select">
            <img src="/dashboard-design/gridacre-mark-light.png" width="20" height="20" alt="">
            <select id="account-filter" aria-label="Account"><option value="all">All accounts</option><option value="individual">Individual</option><option value="ira">Traditional IRA</option></select>
            <span class="icon" aria-hidden="true">keyboard_arrow_down</span>
          </label>
          <p id="account-message" class="account-message" role="status" hidden></p>
          <dl class="summary-totals">
            <div><dt>Market value <span class="info" title="Total value of your holdings">i</span></dt><dd><strong id="market-value">—</strong><span class="gain" id="gain" hidden></span></dd></div>
            <div><dt>Total dividends <span class="info" title="Dividends paid and reinvested">i</span></dt><dd><strong id="metric-dividends">—</strong><span class="gain" id="dividend-gain" hidden></span></dd></div>
            <div><dt>Internal rate of return <span class="info" title="Estimated annualized internal rate of return">i</span></dt><dd><strong id="metric-irr">—</strong></dd></div>
          </dl>
          <dl class="summary-grid">
            <div><dt>Market value <span class="info" title="Current market value">i</span></dt><dd id="summary-value">—</dd></div>
            <div><dt>Adjusted principal <span class="info" title="Adjusted cost basis">i</span></dt><dd id="metric-principal">—</dd></div>
            <div><dt>Dividends reinvested <span class="info" title="Dividends reinvested">i</span></dt><dd id="metric-reinvested">—</dd></div>
            <div><dt>Dividends paid <span class="info" title="Cash distributions">i</span></dt><dd id="metric-paid">—</dd></div>
          </dl>
        </section>
      </div>
    </section>

    <div class="paper">
      <div class="shell">
        <section class="portfolio-grid" aria-labelledby="portfolio-title">
          <div class="allocation light-panel" data-dashboard-reveal>
            <div class="section-label"><span class="section-icon"><svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M11 3.1a9 9 0 1 0 9.9 9.9H11Z"/><path d="M14 3.2A9 9 0 0 1 20.8 10H14Z"/></svg></span><div><h2 id="portfolio-title">Portfolio Breakdown</h2></div></div>
            <div class="gauge">
              <canvas id="allocation" role="img" aria-label="Capital allocation by holding. Values are in the holdings list."></canvas>
              <div class="gauge-readout"><span>Market value</span><strong id="gauge-value">—</strong><span class="gain" id="gauge-gain" hidden></span></div>
            </div>
            <div class="allocation-actions">
              <button type="button" class="button light" data-export><span class="icon" aria-hidden="true">download</span> Download account activity</button>
              <button type="button" class="icon-button" data-modal="settings" aria-label="Portfolio settings"><span class="icon" aria-hidden="true">tune</span></button>
            </div>
          </div>
          <div class="portfolio-detail" data-dashboard-reveal>
            <ul id="holding-list" class="holdings" aria-label="Portfolio holdings"></ul>
            <div class="cash-grid">
              <button type="button" data-modal="cash"><span>Cash Balance <span class="info">i</span></span><strong id="cash-value">—</strong><span class="cash-icon icon" aria-hidden="true">account_balance_wallet</span></button>
              <button type="button" data-modal="cash-ira"><span>Traditional IRA Cash Balance</span><strong id="ira-cash-value">—</strong><span class="cash-icon icon" aria-hidden="true">account_balance_wallet</span></button>
            </div>
          </div>
        </section>

        <section class="impact" id="impact" aria-labelledby="impact-title">
          <div class="impact-details">
            <div class="impact-head">
              <div class="section-label"><span class="section-icon"><svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c0 9-2 14-10 14a5 5 0 0 1-5-5c0-7 7-9 15-9ZM4 20l11-11"/></svg></span><div><h2 id="impact-title">My Impact</h2></div></div>
              <div class="impact-selector" role="group" aria-label="Impact period">
                <button type="button" data-impact="actual" aria-pressed="false">Actual</button>
                <button type="button" data-impact="lifetime" aria-pressed="true">Lifetime</button>
              </div>
            </div>
            <p class="impact-note" id="impact-note">Personal impact figures are unavailable.</p>
            <dl class="impact-metrics" id="impact-metrics" data-dashboard-reveal></dl>
            <div class="methodology"><div><small>Source for environmental equivalencies</small><a href="https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator">United States Environmental Protection Agency</a></div><span class="info" title="Environmental equivalency methodology">i</span></div>
          </div>
          <div class="world" role="group" aria-label="Portfolio projects map" data-dashboard-reveal>
            <div class="map-tabs" role="group" aria-label="Filter projects">
              <button type="button" data-project="latam" aria-pressed="false">LATAM Energy</button>
              <button type="button" data-project="brazil" aria-pressed="false">Community Solar in Brazil</button>
              <button type="button" data-project="us" aria-pressed="true">U.S. Energy Infrastructure</button>
              <button type="button" data-project="africa" aria-pressed="false">Solarize Africa</button>
            </div>
            <div class="map-space">
              <div class="globe-stage">
                <img class="globe-fallback" src="/dashboard-design/globe.webp" alt="" width="720" height="720" loading="lazy" decoding="async">
                <canvas class="globe-canvas" width="512" height="512" role="button" tabindex="0" aria-label="Project globe" aria-description="Tap or press Space to pause or resume rotation. Drag or use the arrow keys to turn the globe."></canvas>
                <div class="globe-markers"></div>
              </div>
            </div>
            <ul class="project-cards" id="project-cards" aria-label="Projects. Use the left and right arrow keys to scroll." tabindex="0"></ul>
          </div>
        </section>

        <section id="activity" class="activity" aria-labelledby="activity-title">
          <div class="section-label"><span class="section-icon"><svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg></span><div><h2 id="activity-title">What’s next</h2></div></div>
          <p class="activity-intro">Upcoming scheduled investments.</p>
          <ol class="timeline" id="timeline" data-dashboard-reveal></ol>
        </section>
      </div>
    </div>
  </main>

  <dialog id="dialog" aria-labelledby="dialog-title">
    <div class="dialog-head">
      <h2 id="dialog-title"></h2>
      <button type="button" class="icon-button" id="dialog-close" aria-label="Close dialog"><span class="icon" aria-hidden="true">close</span></button>
      <img class="wallet-brand" src="/assets/gridacre-wordmark-dark.webp" alt="Gridacre">
    </div>
    <div id="dialog-content"></div>
  </dialog>
  <div id="toast" class="toast" role="status" hidden></div>
  <script type="application/json" id="gridacre-account-data">{{accountData}}</script>
</body>
</html>

`;
