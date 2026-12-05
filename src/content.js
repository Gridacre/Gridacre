export const groups = {
  'Brand and navigation': {
    brand: 'Gridacre',
    navInvestments: 'Investments', navResources: 'Resources', navWealth: 'Wealth',
    navAbout: 'About Us', navLogin: 'Log In', navAccount: 'Investor access'
  },
  Hero: {
    heroLead: 'Invest in', heroAccent: 'Energy', heroLine: 'Infrastructure',
    heroSubtitle: 'Diversify with direct access to private markets',
    howButton: 'How It Works', startButton: 'Get Started'
  },
  'Public website figures': {
    value1: '$510M', value2: '12.16%', value3: '654 MW',
    targetIrrLow: '7', targetIrrHigh: '14'
  },
  'Legacy homepage metric labels': {
    metric1: 'Total Invested', metric2: 'Realized Return (IRR)', metric3: 'Total MW'
  },
  Performance: {
    whyTitle: 'Why Choose Gridacre',
    why1: 'High-Yield Returns', why1Text: 'Invest in top-tier solar projects worldwide. Earn double digit returns.',
    why2: 'Diversify with Real Assets', why2Text: 'Tap into global markets uncorrelated with stocks, across multiple currencies and economies.',
    why3: 'Inflation Protection', why3Text: 'Cash flows secured by long-term contracts, typically indexed to inflation.',
    why4: 'Monthly Cash Dividends', why4Text: 'Enjoy steady, revenue-based payouts.',
    why5: 'Impact', why5Text: 'Invest in the energy transition.',
    performanceButton: 'Learn About Performance'
  },
  'Market trends': {
    trendsEyebrow: 'Two Powerful Trends', trendsTitle: 'Converging Market Trends',
    trendsText: 'Two powerful trends are converging: the urgent need for energy infrastructure and the rise of direct access to private markets. Together, they’re unlocking a rare opportunity for today’s investors.',
    trend1Tags: 'Stable · Inflation-Hedged Yield', trend1: 'Energy Infrastructure',
    trend1Text: 'Solar assets deliver contracted, inflation-linked cash flows that keep portfolios steady—even when public markets swing.',
    trend1Button: 'Explore Energy Infrastructure',
    trend2Tags: 'Higher Returns · Diversification', trend2: 'Private Markets',
    trend2Text: 'Private equity, credit, and infrastructure have outperformed public markets for decades. Tech-enabled access now puts these returns within reach.',
    trend2Button: 'Explore Private Markets'
  },
  'How it works': {
    stepsEyebrow: 'How It Works', stepsTitle: 'Streamlined access to renewable energy investments',
    step1: 'Create your Gridacre account', step1Text: 'Begin your investment journey by answering a series of questions to help us find the best solar energy investments for you.',
    step2: 'Build your energy portfolio', step2Text: 'Purchase equity in renewable energy projects for as little as $100 and build a diverse portfolio.',
    step3: 'Earn monthly dividends', step3Text: 'Earn monthly dividends from operating renewable energy projects.'
  },
  'Investor types': {
    audienceEyebrow: 'Investing for Everyone', audienceTitle: 'Open to all investor types',
    audienceText: 'Whether you are an individual looking to start with $100 or an institution seeking significant allocations, Gridacre provides a pathway to renewable energy ownership.',
    audience1: 'Individual Investors', audience1Text: 'Start investing with as little as $100. No minimum net worth requirements.',
    audience2: 'Non-Accredited Investors', audience2Text: 'Everyone can participate. No SEC accreditation needed to own real renewable energy assets.',
    audience3: 'Small Businesses', audience3Text: 'Diversify your business investments with stable, income-producing clean energy assets.',
    audience4: 'IRA & 401(k) Accounts', audience4Text: 'Invest through tax-advantaged retirement accounts with our Gridacre IRA program.',
    audience5: 'Wealth Managers', audience5Text: 'Access institutional-quality renewable energy investments for your clients.',
    audience6: 'Institutions', audience6Text: 'Large-scale allocations available for institutional investors seeking ESG-aligned assets.'
  },
  'Open portfolios': {
    portfolioEyebrow: 'Investment Offerings', portfolioTitle: 'Open Portfolios',
    portfolioBrowse: 'Explore All Investment Offerings', viewPortfolio: 'View Portfolio',
    buildPortfolio: 'Build Portfolio', estimatedRate: 'Est. IRR', realizedRate: 'Realized IRR',
    indexTitle: 'Gridacre Index', indexRate: '7–14%', brazilTitle: 'Community Solar in Brazil', brazilRate: '13.9%',
    africaTitle: 'Solarize Africa', africaRate: '10.4%', latamTitle: 'LATAM Energy', latamRate: '10–12%',
    usTitle: 'U.S. Energy Infrastructure', usRate: '7.3%'
  },
  'Solarize Africa': {
    africaSubtitle: 'Rooftop solar and battery storage for schools, retirement communities and businesses across South Africa.',
    africaVideo: 'Watch Video', detailsTitle: 'Details', metricsTitle: 'Portfolio Metrics',
    scheduleTitle: 'Schedule', structureTitle: 'Structure', allocationsTitle: 'Investment Allocations',
    overviewTitle: 'Overview',
    africaOverview: 'Solarize Africa offers investors the opportunity to participate in Africa’s transition to clean energy while pursuing consistent cash dividends and long-term, risk-adjusted returns.',
    africaOperations: 'The company invests in solar and battery projects in select African markets. Operating projects generate revenue from electricity sales, while loans earn interest from project developers.',
    africaDistributions: 'After project and company expenses, remaining cash flow is distributed to investors monthly. See the Offering Circular for the investment terms and risks.',
    historyTitle: 'Historical Performance', africaInvested: '$18.1M', africaRaise: '$150M',
    mapTitle: 'Map', assetsTitle: 'Assets', riskTitle: 'Risk Management',
    riskLink: 'For a complete list of risks, please see the Offering Circular',
    galleryEyebrow: 'Our Projects', galleryTitle: 'Photo Gallery', timelineEyebrow: 'Growth Tracker',
    timelineTitle: 'Portfolio Timeline', documentsTitle: 'Investment Documents', memosTitle: 'Project IC Memos'
  },
  'Retirement and contact': {
    iraTitle: 'Retirement Investing Now Available',
    iraText: 'Diversify your IRA by owning premium, dividend-producing clean energy projects backed by long-term contracts.',
    iraButton: 'Learn About IRA Investing',
    contactEmail: 'support@gridacre.xyz',
    contactEyebrow: 'Get in Touch', contactTitle: 'Questions about Gridacre?',
    contactText: 'We would love to hear from you', contactButton: 'Contact Us',
    footerNote: 'Renewable energy investing'
  }
};

export const defaults = Object.assign({}, ...Object.values(groups), { logo: '' });
