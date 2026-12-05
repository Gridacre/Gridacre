(() => {
  const wordmark = '/branding/gridacre-wordmark-dark.png';
  const brandOrigin = location.origin;
  const logoImages = new Map([
    ['energealogosquare.jpg', wordmark],
    ['energea-color-hi-res.png', wordmark],
    ['energea-full-color-logo.png', wordmark],
    ['energea-full-color-logo-small.webp', wordmark],
    ['footer_logo.webp', '/branding/gridacre-wordmark-light.png'],
    ['energea-global-favicon.webp', '/favicons/gridacre-192.png'],
    ['energea-global-favicon.png', '/favicons/gridacre-192.png'],
  ]);
  const brandedMedia = new Map([
    ['about-us/about-us-banner', 'about-banner.webp'],
    ['home_graphic_update_81.22_device_mock-up_', 'private-markets-devices.webp'],
    ['homepage/step1', 'create-account-preview.webp'],
    ['homepage/step2', 'investment-dashboard-preview.webp'],
    ['homepage/step3', 'dividend-preview.webp'],
    ['mobile/App_Mockup_-_1', 'mobile-app-overview.webp'],
    ['mobile/App_Mockup_-_2', 'mobile-app-dashboard.webp'],
    ['mobile/App_Mockup_-_3', 'mobile-app-icon.webp'],
  ]);
  const imageMetadata = 'meta[property="og:image"], meta[property="twitter:image"], meta[name="twitter:image"]';
  const candidate = `svg, img, link, a[href], video, source, iframe, embed, object[data], [style*="background-image"], ${imageMetadata}`;
  const pending = new Set();
  let frameScheduled = false;

  function logoAsset(value) {
    const filename = value?.split(/[?#]/, 1)[0].split('/').at(-1).toLowerCase();
    return logoImages.get(filename);
  }

  function cloudinaryAsset(value) {
    const match = value?.match(/^(?:https?:)?\/\/res\.cloudinary\.com\/energea\/(?:image|video|raw)\/upload\/([^?#]+)/i);
    if (!match) return '';
    let id = match[1].replace(/^(?:(?:v\d+|[a-z]{1,4}_[^/]+)\/)+/i, '');
    try { id = decodeURIComponent(id); } catch {}
    return id.replace(/\.(?:avif|webp|jpe?g|png|gif|pdf|docx?|mp4|webm|mov|svg)$/i, '');
  }

  // Asset IDs identified in the public preview audit. Keep original issuer media off the preview.
  const archivedAssets = new Set([
    "corporate-raise/ai-monitoring-portrait-20261116-v7",
    "energea/annual-reports/2021-report",
    "energea/annual-reports/2022_annual_report_final",
    "energea/annual-reports/2023_annual_report_final4",
    "energea/annual-reports/2024_annual_report_v3_compressed",
    "energea/annual-reports/2024_q4_-_investor_webinar_wlg81p",
    "energea/annual-reports/2024_q4_webinar_recording_1__1080p_720p",
    "energea/annual-reports/2025_annual_report_final",
    "energea/articles/micros-3-update/micros_iii_-_ic_memo_signed",
    "energea/documents/ad2svqbyjy0drubzdcsl",
    "energea/documents/agh5j97hfr00rbnfvuds",
    "energea/documents/aj5boapqbve8sxeaexcm",
    "energea/documents/az7tch0xqdusj3hsh8eo",
    "energea/documents/bcq7g24wpczxceny6ppe",
    "energea/documents/bfho69ltgfgqpytdfpfm",
    "energea/documents/dojdvoiu3io1cpy2w3qv",
    "energea/documents/ecjzzzc97zp03dnugcyt",
    "energea/documents/ecyn6dcfclc4u7d0chup",
    "energea/documents/emccu5w58t4ulsmqdlzf",
    "energea/documents/enxvlf0jrzyhybxpwq7e",
    "energea/documents/gambtnioco4gnivfyajx",
    "energea/documents/gavxadmxxjtiqzdzxqdi",
    "energea/documents/gldfqujozdwzrzzsgbvn",
    "energea/documents/gtvtotx4aqlzoea9cc0u",
    "energea/documents/gzzgtxyasciawvyybkqc",
    "energea/documents/hlnip4mpjwbvfbdspq8n",
    "energea/documents/hyamjed6v7pc5x5xyzkm",
    "energea/documents/ipmzjepdxzrwy9qpdlfn",
    "energea/documents/j0gfbqupkxp5whnjcndi",
    "energea/documents/jhipuixkdcv6yaci5qzm",
    "energea/documents/kbiqqjfcjyckduklijgp",
    "energea/documents/khglpnltlqymgmcxawee",
    "energea/documents/kxtnheytuxyaldq1ulx0",
    "energea/documents/ltqssb98lk3vmknae5wd",
    "energea/documents/m1xgylyyxwjc2rc8s2qc",
    "energea/documents/m3eyr90fdkys1jtzemuz",
    "energea/documents/n7q6t3ew4ns3oaerhofq",
    "energea/documents/oh2j4leoshfv9rbixcaa",
    "energea/documents/osb253brupwormtndlag",
    "energea/documents/q8dgzm6wakxbwatqslyv",
    "energea/documents/qcms2my04bsynsfvq3qe",
    "energea/documents/rhby3py2vbnud7ydx2q4",
    "energea/documents/ry7i2bohiynpyidq3cjn",
    "energea/documents/szkls7kny83s8v31kgas",
    "energea/documents/t3hx6ohlbuvriyr919bv",
    "energea/documents/toowaqbfkc2kxlidaghu",
    "energea/documents/u0g2wq5dh8am07gfzcel",
    "energea/documents/v6zp4bnizmtrzbedzk2b",
    "energea/documents/v7vvwoihpcuasa30t5fq",
    "energea/documents/vcznztpbup4jvamtrtkp",
    "energea/documents/w24fsl9fn9pgog6s25wo",
    "energea/documents/w7dawgck3arp6gcwbmyu",
    "energea/documents/wubwxmya9mxr86lxj0xw",
    "energea/documents/xldsywqzgvjegnbey5tk",
    "energea/documents/xsjrzd7zgdsgvm5ozzr5",
    "energea/documents/z5u8gjbiwzuciv0yup4c",
    "energea/documents/zk4uz2grp5qmkinckybg",
    "energea/global-videos/l4ztljjgd0fb0tljlvuq",
    "energea/hbcu/1. our partnership/about_energea",
    "energea/hbcu/6. press release archive/energea_boiler_plate",
    "energea/investor-resources-videos/odn3fdbjcedzvfvmyyrh",
    "energea/legal/beneficiary_agreement_7-23-2020",
    "energea/legal/energea_-_terms_of_use_-_08_26_2025",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_10_august_24_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_11_august_31_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_12_september_07_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_13_september_14_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_14_september_21_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_15_september_28_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_16_october_05_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_17_october_12_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_18_october_19_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_19_october_26_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_1_june_22_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_20_november_02_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_21_november_16_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_2_june_29_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_3_july_06_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_4_july_13_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_5_july_20_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_6_july_27_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_8_august_10_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_9_august_17_2026",
    "energea/press-kits/energea/bios/chris_sattler_bio",
    "energea/press-kits/energea/bios/gray_reinhard_bio",
    "energea/press-kits/energea/bios/mike_silvestrini_bio",
    "energea/press-kits/energea/bios/tyler_hurlburt_bio",
    "energea/project-docs/adbsaedebqiwcannmh5b",
    "energea/project-docs/adlqkfgfq0q6i0qbs08m",
    "energea/project-docs/afzwhcpfqiokgkbvvml2",
    "energea/project-docs/aspqtob6wrf9b8ie6vmo",
    "energea/project-docs/blp0vr6xkboikfbns04t",
    "energea/project-docs/davrsdrg1xvc5tcbhond",
    "energea/project-docs/e1daf7zbcggn16983ga0",
    "energea/project-docs/eedbprvi8b5rpkm4goap",
    "energea/project-docs/esfimobs3ppgbk81lgx0",
    "energea/project-docs/f0scsxceg0ugubjovsvz",
    "energea/project-docs/f24u7x5ls1cqel9wgltu",
    "energea/project-docs/flvppuxyixqdzqp28lqt",
    "energea/project-docs/fqlu5eu6wgo7osy1ml9l",
    "energea/project-docs/fwtq65z3dudae4inm1mz",
    "energea/project-docs/g7flo0svrhtczmlupgs7",
    "energea/project-docs/g8jvcycbbvnscefmwvqg",
    "energea/project-docs/gmvrfemqp7xf67bwtvyi",
    "energea/project-docs/haip8uccuei6pbmlozuq",
    "energea/project-docs/hujl8sen6trlt5z7iknl",
    "energea/project-docs/hxewi8xtuwve0lhwrqly",
    "energea/project-docs/hygjwnyl630aghqayeww",
    "energea/project-docs/irbtn0z3n3tmwmfhzs5o",
    "energea/project-docs/itgtbp41qjiduzovf5ig",
    "energea/project-docs/iy7okwxqddaotmzeg0nx",
    "energea/project-docs/jgcoulhvjswwmwg9j0w0",
    "energea/project-docs/jwbbobiezup2vka5crjw",
    "energea/project-docs/jxypxh9ivx6ekeoha22k",
    "energea/project-docs/jyacsloblwbnsxugol6e",
    "energea/project-docs/k74x4e2uf3lrdgbimmxq",
    "energea/project-docs/kawasucloganqc87pzpi",
    "energea/project-docs/kdiba81qblctu0qjdoox",
    "energea/project-docs/klwcbyy4t0hhd8lgmgkw",
    "energea/project-docs/kuijvbhowcnmgilji37m",
    "energea/project-docs/kyed17bfopr4pzbaiihy",
    "energea/project-docs/kzuw3phgd6cuvnum5htd",
    "energea/project-docs/lb4eijdygta6wqovnmvv",
    "energea/project-docs/lc9mtue5uyzoo6vg3xuk",
    "energea/project-docs/lu0v7i6fs6lm7j0rcpwf",
    "energea/project-docs/m6ilvepsqtg1k61dvuor",
    "energea/project-docs/ms1atqp8yfv9bobvnrfl",
    "energea/project-docs/myrhbj0ppvhgnxc2qgnx",
    "energea/project-docs/n6xcdjzsxqokoxsrhyux",
    "energea/project-docs/njlo77z4l4wkputnopba",
    "energea/project-docs/nq40pkukpdpw6cwty8ao",
    "energea/project-docs/nugilrbqtfvconavq8sd",
    "energea/project-docs/ovigzfaqzoz5g02poyie",
    "energea/project-docs/ownmwcalns5xsmgiuotk",
    "energea/project-docs/oxwxb0gehfuwnoma1ws3",
    "energea/project-docs/pjuuzowsyxrp2qdvo9w7",
    "energea/project-docs/q5ym5dt8x9xz5ofu0rrl",
    "energea/project-docs/qjezg98kckqkceasedms",
    "energea/project-docs/qpsl9a0fnyqfzyuuuvwm",
    "energea/project-docs/rwsrkshweojtp6or8aep",
    "energea/project-docs/teeummjwvuit0zbh9gpb",
    "energea/project-docs/tvssflfpts7aqtbknmi2",
    "energea/project-docs/un4ahkyaiq9ybwbsleqg",
    "energea/project-docs/uvserhiayzdgjv4wl9kn",
    "energea/project-docs/v0np7vncha4yqhptp5df",
    "energea/project-docs/vdf6e7uhqzv0davixa77",
    "energea/project-docs/vrtrema4ucxp6catjoar",
    "energea/project-docs/wazyt4vmlv8mgyjnieui",
    "energea/project-docs/wcanraurvdcpzpj9uzjp",
    "energea/project-docs/wkao630uztwuwh5sfyjx",
    "energea/project-docs/xj9xjzjzss5ibhnmtpwd",
    "energea/project-docs/xli5048ajm5di60hk8cs",
    "energea/project-docs/xogvlt13wxr2t0fjmhsd",
    "energea/project-docs/xupm2e9q5t9oug2zpdud",
    "energea/project-docs/z3cc3tk6bxrzfzj40uqx",
    "energea/raise/energea_global_llc_-_second_a_r_operating_agreement_july_2024_signed",
    "energea/raise/energea_global_llc_and_subsidiaries_-_06-30-25_-_ytd_unaudited",
    "energea/raise/energea_global_llc_and_subsidiaries_-_12-31-2023_v2",
    "energea/raise/energea_global_llc_profits_interest_-_final",
    "energea/raise/energea_global_llc_scalar_evaluation",
    "energea/raise/energea_global_q3_cap_table",
    "energea/raise/reg_d_offering_-_ppm_v21",
    "energea/raise/reg_d_offering_investment_agreement",
    "energea/updates/global-solar-diversification/global-solar-diversification-landscape",
    "energea/wealth/2026_q1-decks_energea_wealth",
    "energea_portfolio_2_lp_-_2026_-_1-sa_v1_jlvpcr",
    "energea_portfolio_2_lp_-_2026_v2_qdbrad",
    "energea_portfolio_3_africa_lp_-_2026_-_1-sa_v1_ljrcdq",
    "energea_portfolio_3_africa_lp_-_2026_-_pqa_v2_hn8f5l",
    "energea_portfolio_4_usa_lp_-_2026_-_1-sa_v2_u5kia0",
    "energea_portfolio_4_usa_lp_-_2026_-_pqa_v2_qkevuv",
    "energea_portfolio_5_latam_lp_-_2026_-_1-sa_v1_n3j7ga",
    "energea_portfolio_5_latam_lp_-_2026_-_pqa_v2_cos32r",
    "port_2_retail_deyfoz",
    "port_3_retail_v2hqfk",
    "port_4_retail_joscye",
    "port_5_retail_y9vwne",
  ]);
  const legacyPictures = new Set([
    "corporate-rase/4a255952-c3db-467e-8366-d285210d461e",
    "energea/about-us/about-us-banner",
    "energea/annual-reports/2025_annual_report_2025_page_01_cropped",
    "energea/articles/connecting-communities-energea-community-solar-brazil/energea_connect_2",
    "energea/articles/ira-investing-energy-infrastructure/ira-investing-energy-infrastructure-og",
    "energea/articles/not-all-infrastructure-investments-are-created-equal/infrastructure-investments-not-created-equal",
    "energea/articles/retirement-investing-autopilot-index-funds-private-markets/1200x627",
    "energea/articles/south-africa-backup-power-math/open-graph-img-1200x630",
    "energea/energea-debt-financing-hecate-partnership/hecate_global_renewables",
    "energea/footer/item",
    "energea/footer_logo",
    "energea/homepage/step1",
    "energea/ira/ira_open_graph_img",
    "energea/logos/energea_logo_full_color",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_10_august_24_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_11_august_31_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_12_september_07_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_13_september_14_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_14_september_21_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_15_september_28_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_16_october_05_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_17_october_12_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_18_october_19_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_19_october_26_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_1_june_22_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_20_november_02_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_21_november_16_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_2_june_29_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_3_july_06_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_4_july_13_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_5_july_20_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_6_july_27_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_8_august_10_2026",
    "energea/market-intelligence/energea_-_market_intelligence_report_-_issue_9_august_17_2026",
  ]);
  const legacyDestinations = new Set([
    "apps.apple.com/us/app/energea-investment-app/id6746222264",
    "energea.com.br",
    "facebook.com/energea.global",
    "instagram.com/energea.global",
    "linkedin.com/company/energea",
    "my.demio.com/ref/rqlwofyd90yaqym6",
    "youtube.com/channel/ucq_ji0hq0u3yjljan8tv6qw",
    "play.google.com/store/apps/details",
    "shop.energea.com",
    "trustpilot.com/review/energea.com",
    "twitter.com/energeaglobal",
    "x.com/energeaglobal",
    "youtube.com/@energeaglobal",
  ]);
  const isReport = id => /^energea\/(annual-reports|market-intelligence)\//i.test(id);

  function brandedMediaAsset(value) {
    const id = cloudinaryAsset(value);
    const file = brandedMedia.get(id.replace(/^energea\//, ''));
    if (file) return `/branding/media/${file}`;
    if (isReport(id)) return '/branding/media/report-cover.webp';
    if (legacyPictures.has(id.toLowerCase()) || archivedAssets.has(id.toLowerCase())) return wordmark;
    return logoAsset(value);
  }

  function unavailable(value) {
    if (!value) return false;
    const id = cloudinaryAsset(value);
    if (archivedAssets.has(id.toLowerCase()) || isReport(id)
      || /^energea\/(?:documents|project-docs|legal|raise|press-kits)\//i.test(id)) return true;
    try {
      const url = new URL(value, document.baseURI);
      const destination = (url.hostname.replace(/^www\./, '') + url.pathname).toLowerCase().replace(/\/$/, '');
      return legacyDestinations.has(destination)
        || /(?:^|\.)energea\.com\.br$/i.test(url.hostname);
    } catch { return false; }
  }

  function disable(node, attribute) {
    node.dataset.gridacreUnavailable = '';
    node.removeAttribute(attribute);
  }

  function updateLogo(svg) {
    const label = svg.getAttribute('alt') ?? '';
    const text = svg.querySelector('.logo-text');
    if (!svg.hasAttribute('data-gridacre-logo') && !text && !svg.querySelector('.logo-leaf') && !/^(?:Energea|Gridacre) (?:Favicon )?Logo$/i.test(label)) return;
    const mark = /favicon|icon mark/i.test(label) || !text;
    const channels = text ? getComputedStyle(text).fill.match(/\d+(?:\.\d+)?/g) : null;
    const light = channels?.length >= 3 && channels.slice(0, 3).every(channel => Number(channel) > 170);
    svg.dataset.gridacreLogo = `${mark ? 'mark' : 'wordmark'}-${light ? 'light' : 'dark'}`;
    const name = mark ? 'Gridacre mark' : 'Gridacre';
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', name);
    svg.setAttribute('alt', mark ? 'Gridacre Favicon Logo' : 'Gridacre Logo');
    svg.setAttribute('title', name);
    const title = svg.querySelector('title');
    if (title && title.textContent !== name) title.textContent = name;
  }

  function updateNode(node) {
    const background = node.style.backgroundImage;
    if (background.includes('res.cloudinary.com/energea/')) {
      const next = background.replace(/url\(["']?([^"')]+)["']?\)/g, (url, value) => {
        const asset = brandedMediaAsset(value);
        return asset ? `url("${asset}")` : url;
      });
      if (next !== background) node.style.backgroundImage = next;
    }
    if (node.matches('svg')) {
      updateLogo(node);
    } else if (node.matches('img')) {
      const current = node.getAttribute('src');
      const asset = brandedMediaAsset(current);
      if (asset) {
        node.removeAttribute('srcset');
        node.setAttribute('src', asset);
      }
      if (asset || current?.includes('/assets/logos/')) {
        if (/energea/i.test(node.alt)) node.alt = node.alt.replace(/energea/gi, 'Gridacre');
      }
    } else if (node.matches(imageMetadata)) {
      const asset = brandedMediaAsset(node.content);
      if (asset) node.content = `${brandOrigin}${asset}`;
    } else if (node.matches('link[rel="icon"][href*="favicon.svg"], link[rel="mask-icon"][href*="safari-pinned-tab"]')) {
      node.remove();
    } else if (node.matches('a[href]')) {
      const href = node.getAttribute('href');
      if (href.includes('/assets/logos/Vector/') || unavailable(href)) {
        if (node.querySelector('img') && isReport(cloudinaryAsset(href))) {
          node.dataset.gridacreArchiveCover = '';
          node.setAttribute('aria-disabled', 'true');
          node.removeAttribute('href');
        } else {
          disable(node, 'href');
        }
      } else {
        if ('gridacreUnavailable' in node.dataset) delete node.dataset.gridacreUnavailable;
        if ('gridacreArchiveCover' in node.dataset) {
          delete node.dataset.gridacreArchiveCover;
          node.removeAttribute('aria-disabled');
        }
      }
    } else if (node.matches('video, source, iframe, embed, object')) {
      const attribute = node.matches('object') ? 'data' : 'src';
      if (!unavailable(node.getAttribute(attribute))) return;
      disable(node, attribute);
      const video = node.closest('video');
      if (video) {
        disable(video, 'poster');
        video.load();
      }
    }
  }

  function flush() {
    frameScheduled = false;
    for (const node of pending) if (node.isConnected) updateNode(node);
    pending.clear();
  }

  function queue(node, descendants = false) {
    if (!(node instanceof Element)) return;
    if (node.matches(candidate)) pending.add(node);
    if (descendants) node.querySelectorAll(candidate).forEach(match => pending.add(match));
    if (pending.size && !frameScheduled) {
      frameScheduled = true;
      requestAnimationFrame(flush);
    }
  }

  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') queue(record.target);
      else record.addedNodes.forEach(node => queue(node, true));
    }
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'fill', 'src', 'srcset', 'content', 'href', 'data', 'style'],
  });
  const openWindow = window.open.bind(window);
  window.open = (url, ...args) => unavailable(url?.toString()) ? null : openWindow(url, ...args);
  queue(document.documentElement, true);
})();
