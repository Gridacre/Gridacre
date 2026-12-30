const origin = 'https://gridacre.xyz';
const editor = { '@type': 'Organization', name: 'Gridacre', url: origin };
const support = 'mailto:support@gridacre.xyz';
const homepage = origin + '/';
const shareImage = origin + '/branding/gridacre-wordmark-dark.png';
const homepageTitle = 'Gridacre - Invest in Energy Infrastructure';
const homepageDescription = 'Explore Gridacre’s renewable energy infrastructure portfolios, how investing works, and what to review before choosing an offering.';
const homepageMeta = new Map([
  ['robots', 'index,follow'],
  ['description', homepageDescription],
  ['og:title', homepageTitle],
  ['og:description', homepageDescription],
  ['twitter:title', homepageTitle],
  ['twitter:description', homepageDescription],
  ['og:url', homepage],
  ['og:image', shareImage],
  ['twitter:image', shareImage]
]);

export function canIndexPublicPages(context, siteUrl) {
  if (context !== 'production' || !URL.canParse(siteUrl)) return false;
  return [origin, 'https://www.gridacre.xyz'].includes(new URL(siteUrl).origin);
}

export const publicGuides = [
  {
    path: '/articles/community-solar-investing-vs-subscribing/',
    title: 'Community Solar Investing vs. Subscribing',
    description: 'Compare community solar subscriptions with investing in a solar project, including bill credits, investment risk, and questions to ask.',
    intro: 'A community solar subscription typically offers credits on your electricity bill. Investing in a project or portfolio gives you a financial interest under its offering terms. The two arrangements have different eligibility rules, costs, and risks.',
    sections: [
      ['What a community solar subscription does', 'A subscription usually assigns you a share of a solar project’s electricity production. You may receive a credit on your utility bill and pay the subscription provider separately. Compare the two amounts using an actual bill example. Check service-area eligibility, minimum term, cancellation fees, and what happens if you move.'],
      ['What investing in a project means', 'An investment may be an equity interest, a loan, or another security. The offering documents tell you what you hold and when money can be distributed. Project revenue does not necessarily become investor income. Operating costs, debt, fees, and reserves may take priority, and you may have limited options to sell.'],
      ['Which terms to compare', 'For a subscription, ask the provider to calculate your net bill savings and explain missed-generation months. For an investment, ask who receives payments first, how fees are calculated, when distributions may be made, and whether there is an exit mechanism. A utility bill credit and an investment distribution are different benefits.']
    ],
    sources: [['U.S. Department of Energy · Community Solar Basics', 'https://www.energy.gov/cmei/systems/community-solar-basics'],
      ['Investor.gov · Private placements', 'https://www.investor.gov/introduction-investing/investing-basics/glossary/private-placement']]
  },
  {
    path: '/articles/solar-investment-due-diligence/',
    title: 'A Due Diligence Checklist for Solar Investments',
    description: 'Use this practical checklist to review the operator, revenue contracts, fees, distributions, and exit terms before investing in a solar project.',
    intro: 'Start with the offering document. Write down what you would own, how money can reach you, and how you could exit. Trace each of those answers to a specific document or section.',
    sections: [
      ['Identify the issuer and the asset', 'Find the legal entity that issues the investment. Check whether you would hold debt or equity, and whether it is tied to one project or a portfolio. Write down which projects are already operating and which face construction or interconnection risk.'],
      ['Check the revenue and costs', 'Look for the buyer of the electricity, the contract term, and what changes at renewal. Ask for a breakdown of operating costs, debt payments, reserves, and fees. Separate measured generation from forecasts and ask what happens if output or revenue falls short.'],
      ['Read the distribution and exit terms', 'Check who gets paid first, whether distributions are discretionary, and whether any quoted return is historical or projected. Look for transfer restrictions, withdrawal limits, and fees. If there is no assured buyer, plan for the possibility that you will need to hold the investment for longer than expected.'],
      ['Keep the answers together', 'Record the version and date of the offering documents. If a material term is missing or an answer differs from the document, ask the operator for written clarification before deciding.']
    ],
    sources: [['Investor.gov · What is risk?', 'https://www.investor.gov/introduction-investing/investing-basics/what-risk'],
      ['U.S. Department of Energy · Community Solar', 'https://www.energy.gov/cmei/systems/community-solar']]
  }
];

const fallbacks = new Map([
  ['index.html', ['Invest in Energy Infrastructure', [['Investments','/investments/'],['How it works','/how-it-works/'],['Frequently Asked Questions','/faq/']]]],
  ['investments/index.html', ['Investments', [['Community Solar in Brazil','/investment/5/'],['U.S. Energy Infrastructure','/investment/7/'],['Solarize Africa','/investment/9/'],['LATAM Energy','/investment/48/']]]],
  ['how-it-works/index.html', ['Renewable Energy Investing for Everyone', [['Investments','/investments/'],['Frequently Asked Questions','/faq/']]]],
  ['investment/5/index.html', ['Community Solar in Brazil', [['Investments','/investments/'],['How it works','/how-it-works/']]]],
  ['investment/7/index.html', ['U.S. Energy Infrastructure', [['Investments','/investments/'],['How it works','/how-it-works/']]]],
  ['investment/9/index.html', ['Solarize Africa', [['Investments','/investments/'],['How it works','/how-it-works/']]]],
  ['investment/48/index.html', ['LATAM Energy', [['Investments','/investments/'],['How it works','/how-it-works/']]]]
]);

function escape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

const linkList = links => links.map(([label, href]) =>
  `<li><a href="${escape(href)}">${escape(label)}</a></li>`).join('');

function indexHomepage(html) {
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, head => head
    .replace(/<meta (name|property)="([^"]+)" content="[^"]*"(?: data-rh="true")?/g,
      (tag, attribute, key) => homepageMeta.has(key)
        ? `<meta ${key.startsWith('twitter:') ? 'name' : attribute}="${key}" content="${escape(homepageMeta.get(key))}" data-rh="true"`
        : tag)
    .replace(/(<link rel="canonical" href=")[^"]*"/, '$1' + homepage + '" data-rh="true"')
    .replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g,
      (script, open, json, close) => {
        const schema = JSON.parse(json);
        if (schema['@type'] !== 'Organization' || schema.name !== 'Gridacre') return script;
        schema['@id'] = homepage + '#organization';
        schema.url = homepage;
        schema.logo = shareImage;
        schema.description = 'Gridacre offers renewable energy infrastructure portfolios.';
        return open + JSON.stringify(schema).replaceAll('<', '\\u003c') + close;
      }));
}

// The captured front end sets page metadata again when React renders.
export function updateHomepageMetadataInBundle(source) {
  const resolver = 'var u=function(e){var t,n,o=e;"/investment"===o';
  if (!source.includes(resolver)) throw new Error('Cannot find the public page metadata resolver');
  const metadata = {
    canonical: homepage,
    title: homepageTitle,
    description: homepageDescription,
    image: shareImage,
    robots: homepageMeta.get('robots')
  };
  return source.replace(resolver, () =>
    'var u=function(e){if(e==="/"&&location.pathname==="/")return ' + JSON.stringify(metadata) +
    ';var t,n,o=e;"/investment"===o');
}

export function preservePublicPageDiscovery(path, html, { indexPublicPages = false } = {}) {
  if (path === 'index.html' && indexPublicPages) html = indexHomepage(html);
  const fallback = fallbacks.get(path);
  if (fallback) {
    const [heading, links] = fallback;
    html = html.replace('<noscript>You need to enable JavaScript to run this app.</noscript>',
      `<noscript><main><h1>${escape(heading)}</h1><ul>${linkList(links)}</ul></main></noscript>`);
  }
  if (path === 'faq/index.html') {
    html = html.replaceAll(/<a href="\/cdn-cgi\/l\/email-protection"[^>]*>\[email(?:&#160;|&nbsp;| )protected\]<\/a>/g,
      `<a href="${support}">support@gridacre.xyz</a>`);
    html = html.replace("var observer = new MutationObserver(function () {\n          if (root.childElementCount > 0) {",
      "var observer = new MutationObserver(function () {\n          if (root.querySelector('h1')) {");
  }
  return html;
}

export function renderGuide(guide, { preview = false } = {}) {
  const canonical = origin + guide.path;
  const recommendations = publicGuides.filter(item => item.path !== guide.path)
    .map(item => [item.title,item.path]);
  const schema = JSON.stringify({
    '@context':'https://schema.org', '@type':'Article', headline:guide.title, description:guide.description,
    mainEntityOfPage:canonical, author:editor, publisher:editor
  }).replaceAll('<','\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(guide.title)} | Gridacre</title>
<meta name="description" content="${escape(guide.description)}">
<meta name="robots" content="${preview ? 'noindex,nofollow' : 'index,follow'}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escape(guide.title)} | Gridacre">
<meta property="og:description" content="${escape(guide.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="article">
<script type="application/ld+json">${schema}</script>
<link rel="stylesheet" href="/seo-guide.css">
</head>
<body>
<header class="guide-shell"><a href="/" aria-label="Gridacre home"><img src="/assets/gridacre-wordmark-dark.webp" alt="Gridacre" width="112" height="36"></a></header>
<main class="guide-shell"><article>
<h1>${escape(guide.title)}</h1><p class="guide-intro">${escape(guide.intro)}</p>
${guide.sections.map(([heading, body]) => `<h2>${escape(heading)}</h2><p>${escape(body)}</p>`).join('\n')}
<h2>Sources</h2><ul>${linkList(guide.sources)}</ul>
<h2>Further reading</h2><ul>${linkList(recommendations)}</ul>
<p><a class="guide-cta" href="${support}">Ask Gridacre a question</a></p>
</article></main>
</body>
</html>`;
}

export const sitemapXml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  ['/', ...publicGuides.map(guide => guide.path)]
    .map(path => `  <url><loc>${origin + path}</loc></url>`).join('\n') + '\n</urlset>\n';

export const robotsTxt = 'User-agent: *\nDisallow:\n\nSitemap: ' + origin + '/sitemap.xml\n';
