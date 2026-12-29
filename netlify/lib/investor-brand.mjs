export const wordmark = (light = false, className = 'account-wordmark') =>
  `<img class="${className}" src="/assets/gridacre-wordmark-${light ? 'light' : 'dark'}.webp" width="112" height="36" alt="Gridacre">`;

export const accountEmblem = (className = 'light-account-mark') =>
  `<span class="${className}" aria-hidden="true"><img src="/assets/gridacre-mark.png" width="32" height="32" alt=""></span>`;

export const pairedEmblem = glyph =>
  `<div class="paired-emblem" aria-hidden="true">${accountEmblem()}<span>${glyph}</span></div>`;

export const dashboardEmblem = glyph =>
  `<div class="dashboard-emblem" aria-hidden="true">${accountEmblem()}<span>${glyph}</span></div>`;

export const dashboardHeading = (title, glyph, id = '') =>
  `<div class="dashboard-heading">${dashboardEmblem(glyph)}<h1${id ? ` id="${id}"` : ''}>${title}</h1></div>`;

export const checkIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 12 4 4 8-8"/></svg>';
