import { renderAdminNavigation } from '../../src/admin-shell.js';
import { adminWorkspaceHead } from './admin-workspace.mjs';
import { escape, pageLoader, pageLoaderHead } from './investor-dashboard-view.mjs';

export const adminCalculatorPath = '/admin/calculator-settings';
export const defaultMonthlyRate = 1.1064 ** (1 / 12) - 1;
const validYield = value => /^(?:0|[1-9]|[1-9]\d|100)(?:\.\d{1,2})?$/.test(value) && Number(value) <= 100;

export async function calculatorRate(store) {
  const row = store && await store.read();
  const yieldPercent = row ? JSON.parse(row.payload).calculatorMonthlyYield : null;
  return typeof yieldPercent === 'string' && validYield(yieldPercent) ? Number(yieldPercent) / 100 : defaultMonthlyRate;
}

export async function adminCalculator(request, store) {
  let notice;
  let status = 200;
  const url = new URL(request.url);
  if (request.method === 'POST') {
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return new Response(null, { status: 415 });
    const input = await request.text();
    const yieldPercent = input.length <= 256 ? new URLSearchParams(input).get('monthlyYield')?.trim() : null;
    if (yieldPercent && validYield(yieldPercent)) {
      const row = await store.read();
      const current = row ? JSON.parse(row.payload) : {};
      if (await store.save(JSON.stringify({ ...current, calculatorMonthlyYield: yieldPercent }), row?.revision ?? 0)) {
        return new Response(null, { status:303, headers:{ location:adminCalculatorPath + '?saved=1', 'cache-control':'no-store' } });
      }
      status = 409;
      notice = 'The settings changed in another window. Review them and save again.';
    } else {
      status = 400;
      notice = 'Enter a monthly yield from 0 to 100 with up to two decimal places.';
    }
  } else if (!['GET','HEAD'].includes(request.method)) return new Response(null, { status:405, headers:{ allow:'GET, HEAD, POST' } });
  const assumption = await calculatorRate(store);
  const monthly = (assumption * 100).toFixed(2);
  const annual = ((1 + assumption) ** 12 - 1) * 100;
  return new Response(request.method === 'HEAD' ? null : `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>Returns Calculator settings | Gridacre</title>
    <meta name="robots" content="noindex"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">
    ${pageLoaderHead}${adminWorkspaceHead}</head><body class="editor theme-editor crm-shell admin-workspace">
    ${pageLoader}${renderAdminNavigation('earnings')}<div class="crm-workspace"><main class="operations cash-operations">
    <a href="/admin/earnings">Back to Earnings</a><h1>Returns Calculator settings</h1>
    <p>Set the monthly dividend yield used for illustrations. Portfolio accrual rates are set separately in Earnings.</p>
    ${notice ? `<p role="alert">${escape(notice)}</p>` : url.searchParams.has('saved') ? '<p role="status">Calculator yield saved.</p>' : ''}
    <form class="operations-form" method="post" action="${adminCalculatorPath}">
      <label>Monthly dividend yield (%)<input name="monthlyYield" type="number" step=".01" min="0" max="100" required value="${monthly}"></label>
      <p>${annual.toFixed(2)}% annual equivalent with monthly compounding.</p>
      <button class="cta green" type="submit">Save calculator yield</button>
    </form><a href="/dashboard/calculator">Open Returns Calculator</a></main></div></body></html>`, { status, headers:{
      'content-type':'text/html; charset=utf-8', 'cache-control':'private, no-store',
      'content-security-policy':"default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    }});
}
