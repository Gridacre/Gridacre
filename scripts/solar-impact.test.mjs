import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measureSolarImpact } from '../netlify/lib/solar-model.mjs';

const portfolio = 'solarize-africa';
const asset = { portfolio_id:portfolio, monthly:[['2026-06-01',300]], stakes:[], forecast_mwh:200, emissions_factor:.4 };
const rule = { portfolio, on:'2026-01-01', shares:'100000000', defaultStake:50 };
const event = (kind, on, shares, funding_account = 'cash') =>
  ({ kind, executed_on:on, shares_micros:String(shares * 1e6), portfolio_id:portfolio, funding_account });
const snapshot = { as_of:'2026-07-01', activity:[
  event('investment','2026-06-01',10), event('investment','2026-06-16',10,'ira'),
  event('sale','2026-06-16',5), event('dividend','2026-06-21',0)
] };

test('impact attributes a month by share-days and project ownership, keeping IRA and individual figures separate', () => {
  const catalog = {projects:[asset],rules:[rule]};
  const all = measureSolarImpact(snapshot,catalog);
  const individual = measureSolarImpact(snapshot,catalog,'individual');
  const ira = measureSolarImpact(snapshot,catalog,'ira');
  assert.equal(all.actual.energy,18.75);
  assert.equal(all.actual.carbon,7.5);
  assert.equal(all.actual.through,'2026-06-30');
  assert.equal(individual.actual.energy,11.25);
  assert.equal(ira.actual.energy,7.5);
  assert.equal(all.lifetime.energy,15);
  assert.equal(all.actual.gaps,0);
});

test('impact records coverage gaps and uses effective dates rather than filling missing readings or ownership', () => {
  const catalog = {projects:[
    {...asset,monthly:[['2026-04-01',300],['2026-06-01',300]],
      stakes:[{on:'2026-06-16',percent:80}]},
    {...asset,monthly:[],emissions_factor:null,forecast_mwh:null}
  ],rules:[{...rule,on:'2026-06-16',defaultStake:null}]};
  const result = measureSolarImpact({ ...snapshot, activity:[event('investment','2026-04-01',10)] },catalog);
  assert.equal(result.actual.energy,12);
  assert.equal(result.actual.projects,1);
  assert.equal(result.actual.gaps,2);
  assert.equal(measureSolarImpact(snapshot,{projects:[asset],rules:[]}).actual.energy,null);
  assert.equal(measureSolarImpact(snapshot,{projects:[{...asset,emissions_factor:null}],rules:[rule]}).actual.carbon,null);
});
