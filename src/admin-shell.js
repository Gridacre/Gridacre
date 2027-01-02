const adminNavigation = [
  ['social','/admin/social','Social media manager','<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>'],
  ['investors', '/admin/investors?view=accounts', 'Investors', '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3c2 0 3 2 3 4v2"/>'],
  ['deposits', '/admin/investors', 'Deposits', '<path d="m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 5-9 5-9-5"/>'],
  ['identity', '/admin/identity', 'Identity reviews', '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M5 16c1-3 5-3 6 0m3-6h4m-4 4h4"/>'],
  ['earnings', '/admin/earnings', 'Earnings', '<path d="M3 19h18M5 15l5-5 4 3 5-7m-5 0h5v5"/>'],
  ['offerings', '/admin/offerings', 'Offerings', '<path d="M4 8h16v12H4zM8 8V5h8v3M4 12h16m-10 0v3h4v-3"/>'],
  ['solar', '/admin/solar-projects', 'Solar projects', '<path d="M7 4h10l4 11H3L7 4Zm-2 7h14M10 4l-1 11m5-11 1 11m-3 0v5m-4 0h8"/>'],
  ['applications', '/admin/project-applications', 'Project applications', '<path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7M9 17h5"/>'],
  ['visual', '/admin/visual', 'Website editor', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m8 14 2.5-2.5 2 2L16 10"/>'],
  ['support', '/admin/support', 'Support inbox', '<path d="M5 5h14v11H9l-4 4zM8 9h8m-8 3h5"/>']
];

export function renderAdminNavigation(active) {
  const links = adminNavigation.map(([id, path, label, icon]) => `<a href="${path}"${id === active ? ' aria-current="page"' : ''}>
<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${icon}</svg><span>${label}</span></a>`).join('');
  const signOut = '<form action="/admin/logout" method="post"><button class="text-link">Sign out</button></form>';
  return `<aside class="crm-rail"><a class="crm-wordmark" href="/admin/investors?view=accounts" aria-label="Gridacre admin">
<img src="/assets/gridacre-wordmark-light.webp" alt="" width="120" height="38"></a>
<div class="admin-nav-desktop"><nav aria-label="Admin navigation">${links}</nav>${signOut}</div>
<details class="admin-nav-mobile"><summary aria-label="Admin menu"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 6h14M5 12h14M5 18h14"/></svg></summary>
<div class="admin-nav-panel"><nav aria-label="Admin navigation">${links}</nav>${signOut}</div></details></aside>`;
}
