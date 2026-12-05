const adminNavigation = [
  ['investors', '/admin/investors?view=accounts', 'Investors', '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3c2 0 3 2 3 4v2"/>'],
  ['deposits', '/admin/investors', 'Deposits', '<path d="m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 5-9 5-9-5"/>'],
  ['earnings', '/admin/earnings', 'Earnings', '<path d="M3 19h18M5 15l5-5 4 3 5-7m-5 0h5v5"/>'],
  ['offerings', '/admin/offerings', 'Offerings', '<path d="M4 8h16v12H4zM8 8V5h8v3M4 12h16m-10 0v3h4v-3"/>'],
  ['visual', '/admin/visual', 'Visual website editor', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m8 14 2.5-2.5 2 2L16 10"/>'],
  ['editor', '/admin', 'Advanced site editor', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/>']
];

export function renderAdminNavigation(active) {
  return `<aside class="crm-rail"><a class="crm-wordmark" href="/admin/investors?view=accounts" aria-label="Gridacre admin">
<img src="/assets/gridacre-wordmark-dark.webp" alt="" width="120" height="38"></a><nav aria-label="Admin navigation">
${adminNavigation.map(([id, path, label, icon]) => `<a href="${path}"${id === active ? ' aria-current="page"' : ''}>
<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${icon}</svg><span>${label}</span></a>`).join('')}
</nav><form action="/admin/logout" method="post"><button class="text-link">Sign out</button></form></aside>`;
}
