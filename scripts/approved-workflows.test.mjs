import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleOrders } from '../netlify/lib/wallet-orders.mjs';
import { withdrawalBody } from '../netlify/lib/manual-earnings.mjs';
import { withdrawalEmail } from '../netlify/lib/withdrawal-email.mjs';
import { dividendReinvestmentPanel, dividendReinvestmentRequest } from '../netlify/lib/dividend-reinvestment.mjs';
import { investorLightPage } from '../netlify/lib/investor-light-view.mjs';

const id = '7adc0857-7f01-4065-9018-3307ee93e92b';
const portfolio = 'community-solar-brazil';
const orderUrl = 'https://gridacre.example/dashboard/build';
const catalog = {
  wallet:{ cash:'30000', ira:'22000' },
  offerings:[{ id:portfolio, title:'Community Solar in Brazil', minimum:'10000', price:'1000000', terms:'https://gridacre.example/terms', revision:id, can_buy:true }]
};
const client = { rpc:async name => ({data:name === 'gridacre_wallet_order_catalog' ? structuredClone(catalog) : null}) };
const post = (stage, source, extra = {}) => new Request(orderUrl + source, {
  method:'POST', body:new URLSearchParams({ order:id, stage, view:'renewable', 'selected-portfolio':portfolio,
    ['amount:' + portfolio]:'200.00', ['revision:' + portfolio]:id, ...extra })
});

test('dividend switches stay scoped to the authenticated investor and selected wallet', async () => {
  const dividendRequest = account => new Request('https://gridacre.example/dashboard/dividends', {
    method:'POST', body:new URLSearchParams({ mode:'enable', portfolio, account, revision:id, user:'another-user', amount:'100000' })
  });
  const row = {id:portfolio, account:'cash', name:'Community Solar in Brazil', enabled:false, canEnable:true,
    terms:'https://gridacre.example/terms', revision:id, price:'1000000', minimum:'10000'};
  const reader = {rpc:async()=>({data:[row, {...row, account:'ira', enabled:true}]})};
  let calls = 0;
  const service = {rpc:async(name, args)=>{
    calls++;
    assert.equal(name,'gridacre_set_dividend_reinvestment');
    assert.deepEqual(args,{p_user:id,p_portfolio:portfolio,p_funding_account:'ira',p_enabled:true,p_revision:id});
    return {};
  }};
  const rejected = await dividendReinvestmentRequest(dividendRequest('ira'),reader,service,id);
  assert.equal(rejected.status,400);
  assert.equal(calls,0);
  assert.equal(rejected.accounts.length,1);
  const saved = await dividendReinvestmentRequest(dividendRequest('ira'),reader,service,id,{ira:true});
  assert.equal(saved.location,'/dashboard/dividends?view=reinvestment&reinvestment=on');
  assert.equal(calls,1);
  const panel = dividendReinvestmentPanel({accounts:await reader.rpc().then(result=>result.data)});
  assert.match(panel,/Gridacre Wallet" aria-checked="false"/);
  assert.match(panel,/Traditional IRA" aria-checked="true"/);
  assert.match(panel,/<span class="dividend-portfolio-name">Community Solar in Brazil<\/span>/);
  assert.doesNotMatch(panel,/<a\s|Terms|\$100|\/share/);
});

test('dividend settings share the summary styling on a separate screen', () => {
  const snapshot = {activity:[], portfolios:[]};
  const original = investorLightPage(snapshot,{screen:'dividends'});
  const entry = investorLightPage({...snapshot,dividendReinvestmentAvailable:true},{screen:'dividends'});
  assert.equal(entry.replace(/<a class="dividend-settings-entry"[^]*?<\/a>/,''),original);
  const settings = investorLightPage({...snapshot,dividendReinvestment:{accounts:[]}},{screen:'dividends'});
  assert.match(settings,/<main class="dividends-view dividend-settings-main"/);
  assert.doesNotMatch(settings,/<body class="[^\"]*dark-dashboard-subpage|Back to Dividends/);
  assert.doesNotMatch(settings,/class="dividend-tiles"/);
});

test('switching the investment funding source preserves the amount and charges the confirmed account', async () => {
  const switched = await handleOrders(post('funding','?view=renewable',{'funding-choice':'ira'}),client,{},id,true,true);
  assert.match(switched.body,/action="\/dashboard\/build\?funding=ira"/);
  assert.match(switched.body,/value="200.00"/);
  assert.doesNotMatch(switched.body,/href="https:\/\/gridacre.example\/terms"/);
  const review = await handleOrders(post('review','?funding=ira'),client,{},id,true,true);
  assert.match(review.body,/Funding source<\/dt><dd>Traditional IRA/);
  assert.match(review.body,/https:\/\/gridacre.example\/terms/);
  assert.match(review.body,/200 shares/);
  const service = { rpc:async (name,args) => {
    assert.equal(name,'gridacre_buy_portfolios');
    assert.equal(args.p_funding_account,'ira');
    assert.deepEqual(args.p_allocations[portfolio],{cents:'20000',revision:id});
    return {};
  }};
  const completed = await handleOrders(post('confirm','?funding=ira',{agreed:'yes'}),client,service,id,true,true);
  assert.equal(completed.location,'/dashboard/build?funding=ira&receipt=' + id);
  const gated = await handleOrders(post('funding','?view=renewable',{'funding-choice':'ira'}),client,{},id,true,false);
  assert.equal(gated.status,400);
});

test('withdrawal confirmation and receipts describe what the team recorded', () => {
  const request = { id, kind:'withdrawal', usd_cents:'50000', status:'pending', asset:'btc', created_at:'2026-12-29' };
  const body = withdrawalBody({requests:[request],wallet:{cash:'30000',reconciled:true}},{requestId:id});
  assert.match(body,/Your withdrawal is processing/);
  assert.match(body,/class="wallet-whole">500/);
  assert.doesNotMatch(body,/queued for manual review/);
  const email = withdrawalEmail({ request_id:id, usd_cents:'50000', asset:'btc' },'https://gridacre.example');
  assert.equal(email.subject,'Your Gridacre withdrawal was sent');
  assert.match(email.text,/Withdrawal amount: \$500\.00/);
  assert.match(email.html,/Bitcoin Mainnet/);
  assert.match(email.html,new RegExp('view=withdraw&amp;request=' + id));
  assert.doesNotMatch(email.html,/confirmed on the blockchain|review note/);
});
