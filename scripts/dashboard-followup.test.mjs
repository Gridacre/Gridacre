import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminCalculator, calculatorRate } from '../netlify/lib/calculator-settings.mjs';
import { renderHandoffDashboard } from '../netlify/lib/handoff-view.mjs';
import { renderAccountActivity } from '../netlify/lib/investor-dashboard-view.mjs';
import { investorLightPage } from '../netlify/lib/investor-light-view.mjs';

test('the dashboard summary places accrued dividends in their own tile for the correct accounts', () => {
  const snapshot = {
    as_of:'2026-12-01', portfolios:[], activity:[], earnings_summary:{accrued:'128445'}
  };
  const dashboard = renderHandoffDashboard(snapshot,{features:{ira:true}});
  const accountData = JSON.parse(dashboard.match(/id="gridacre-account-data"[^>]*>([^<]+)<\/script>/)[1]);
  assert.match(dashboard,/<dl class="summary-grid">[\s\S]+?<dt>Accrued dividends /);
  assert.equal((dashboard.match(/id="metric-accrued"/g)||[]).length,1);
  assert.equal(accountData.performance.accrued,'128445');
  assert.equal(accountData.performance.dividends,'0');
  assert.equal(accountData.individualPortfolio.performance.accrued,'128445');
  assert.equal(accountData.iraPortfolio.performance.accrued,null);
});

test('the published calculator assumption is separate from portfolio earnings and supports resetting the yield to zero', async () => {
  let row = { payload: '{"heroLead":"Existing homepage","theme":{}}', revision:1 };
  const store = {
    async read() { return row; },
    async save(payload, revision) {
      assert.equal(revision,row.revision);
      row = { payload, revision:revision + 1 };
      return true;
    }
  };
  assert.equal(((await calculatorRate(store))*100).toFixed(2),'0.85');
  for (const value of ['0.55','0']) {
    const request = new Request('https://gridacre.example/admin/calculator-settings',{method:'POST',body:new URLSearchParams({monthlyYield:value})});
    assert.equal((await adminCalculator(request,store)).status,303);
    assert.deepEqual(JSON.parse(row.payload),{heroLead:'Existing homepage',theme:{},calculatorMonthlyYield:value});
    const rate = await calculatorRate(store);
    const calculator = investorLightPage({ portfolios:[],activity:[],calculatorMonthlyRate:rate },{screen:'calculator'});
    assert.ok(calculator.includes(`data-monthly-rate="${Number(value)/100}"`));
  }
});

test('the expanded account activity uses five rows and continues numbering on the next page', () => {
  const snapshot = {
    portfolios:[{id:'solar-usa',name:'U.S. Energy Infrastructure'}],
    activity:Array.from({length:8},(_,i)=>({portfolio_id:'solar-usa',executed_on:`2026-11-0${i+1}`,kind:'dividend',usd_cents:100}))
  };
  const first = renderAccountActivity(snapshot,{expanded:true});
  const second = renderAccountActivity(snapshot,{expanded:true,page:2});
  assert.equal((first.match(/data-entry-number=/g)||[]).length,5);
  assert.match(first,/Page 1 of 2/);
  assert.match(first,/page=2#activity/);
  assert.match(second,/<ol class="activity-list" start="6"/);
  assert.deepEqual([...second.matchAll(/data-entry-number="(\d+)"/g)].map(match=>match[1]),['6','7','8']);
});
