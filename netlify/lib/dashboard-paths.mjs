export const dashboardHome = '/dashboard';

const homeBookmarks = [
  '/dashboard/index.html',
  '/dashboard-preview',
  '/dashboard-phone',
  '/dashboard-dark',
  '/dashboard-dark-desktop',
  '/dashboard-live-design'
];

export const dashboardRedirects = new Map(homeBookmarks.flatMap(path =>
  path.endsWith('.html') ? [[path, dashboardHome]] :
    [[path, dashboardHome], [path + '.html', dashboardHome]]
));

for (const [bookmark, route] of [
  ['portfolio', 'portfolio'], ['calculator', 'calculator'], ['earnings', 'earnings'],
  ['dividends', 'dividends'], ['activity', 'activity'], ['recurring', 'recurring'],
  ['identity', 'identity'], ['wallet', 'wallet'], ['build', 'build'],
  ['assets', 'assets'], ['historical', 'historical'], ['impact', 'impact'], ['deposits', 'deposits']
]) {
  dashboardRedirects.set(`/dashboard-${bookmark}.html`, `${dashboardHome}/${route}`);
}
dashboardRedirects.set('/dashboard/sessions', '/investor/sessions');
dashboardRedirects.set('/dashboard-sessions.html', '/investor/sessions');
