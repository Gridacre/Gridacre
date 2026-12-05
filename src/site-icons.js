export function siteIcon(name, className = '') {
  return `<svg class="site-icon${className ? ' ' + className : ''}" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><use href="/assets/site-icons.svg#${name}"/></svg>`;
}

export function renderSiteIcons(html) {
  return html.replace(/\{\{icon:([a-z-]+)\}\}/g, (_, name) => siteIcon(name));
}

const capturedIcons = {
  ArrowForwardIcon: 'arrow-right', EastIcon: 'arrow-right', 'Arrow right': 'arrow-right',
  ArrowBackIcon: 'arrow-left', 'Arrow up right': 'arrow-up-right', OpenInNewIcon: 'arrow-up-right',
  ChevronLeftIcon: 'chevron-left', ChevronRightIcon: 'chevron-right', ArrowForwardIosIcon: 'chevron-right',
  ArrowDropDownIcon: 'chevron-down', User: 'user', LockOutlinedIcon: 'lock',
  'Play video': 'play', PlayCircleOutlineIcon: 'play', 'Document text': 'document',
  PictureAsPdfIcon: 'document', ArticleOutlinedIcon: 'document', MenuBookIcon: 'document',
  'Trending up': 'trend', TrendingUpIcon: 'trend', ShowChartIcon: 'trend', PaymentsIcon: 'wallet',
  AccessTimeIcon: 'clock', VerifiedOutlinedIcon: 'shield', PolicyIcon: 'shield', CheckIcon: 'check',
  AccountBalanceIcon: 'building', CategoryIcon: 'layers', DownloadIcon: 'download',
  Email: 'mail', Calendar: 'calendar', LocationOnIcon: 'pin', SearchIcon: 'search'
};

export function normalizeCapturedIcons(html) {
  return html.replace(/<svg\b([^>]*)>[\s\S]*?<\/svg>/gi, (markup, attributes) => {
    const label = /\b(?:data-testid|alt)="([^"]+)"/i.exec(attributes)?.[1];
    if (!Object.hasOwn(capturedIcons, label)) return markup;
    const className = /\bclass="([\w -]+)"/i.exec(attributes)?.[1] || '';
    return siteIcon(capturedIcons[label], className);
  });
}
