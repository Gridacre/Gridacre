const dayMs = 86400000;
const purchase = 'investment';
const valuationScale = 10_000_000_000n;

function dayNumber(date) {
  return Date.parse(date + 'T00:00:00Z') / dayMs;
}

export function annualizedReturn(cashFlows) {
  const byDay = new Map();
  for (const { date, cents } of cashFlows) {
    const day = dayNumber(date);
    byDay.set(day, (byDay.get(day) ?? 0) + cents);
  }
  const entries = [...byDay].filter(([, amount]) => amount).sort((a, b) => a[0] - b[0]);
  if (entries.length < 2 || entries[0][1] >= 0 || !entries.some(([, amount]) => amount > 0)) return null;

  const firstDay = entries[0][0];
  const scale = Math.max(...entries.map(([, amount]) => Math.abs(amount)));
  const parts = entries.map(([day, amount]) => [(day - firstDay) / 365, amount / scale]);
  const npv = rate => parts.reduce((net, [years, amount]) => net + amount * Math.exp(-rate * years), 0);
  const bracket = [];
  // Search log(1 + rate) for sign changes. Multiple observed roots have no single reported IRR.
  let previous = -13.8;
  let previousValue = npv(previous);
  for (let i = 1; i <= 240; i++) {
    const rate = -13.8 + 27.6 * i / 240;
    const value = npv(rate);
    if (value === 0) bracket.push([rate, rate]);
    else if (previousValue !== 0 && Math.sign(value) !== Math.sign(previousValue)) bracket.push([previous, rate]);
    if (bracket.length > 1) return null;
    previous = rate;
    previousValue = value;
  }
  if (bracket.length !== 1) return null;
  let [low, high] = bracket[0];
  const leftSign = Math.sign(npv(low));
  for (let i = 0; i < 64; i++) {
    const midpoint = (low + high) / 2;
    const value = npv(midpoint);
    if (value === 0) return Math.expm1(midpoint);
    if (Math.sign(value) === leftSign) low = midpoint;
    else high = midpoint;
  }
  return Math.expm1((low + high) / 2);
}

export function measureAccount(snapshot) {
  const portfolios = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, { ...portfolio, shares: 0n, dividends: 0n, flows: [] }]));
  let invested = 0n;
  let cashDividends = 0n;
  let reinvested = 0n;
  let saleProceeds = 0n;
  for (const event of snapshot.activity) {
    const holding = portfolios.get(event.portfolio_id);
    if (!holding) throw new Error('Activity has no portfolio record');
    const cents = BigInt(event.usd_cents);
    const shares = BigInt(event.shares_micros);
    switch (event.kind) {
      case purchase:
        holding.shares += shares;
        invested += cents;
        holding.flows.push({ date: event.executed_on, cents: -Number(cents) });
        break;
      case 'sale':
        holding.shares -= shares;
        saleProceeds += cents;
        holding.flows.push({ date: event.executed_on, cents: Number(cents) });
        break;
      case 'dividend':
        cashDividends += cents;
        holding.dividends += cents;
        holding.flows.push({ date: event.executed_on, cents: Number(cents) });
        break;
      case 'reinvestment':
        holding.shares += shares;
        reinvested += cents;
        holding.dividends += cents;
        break;
      default: throw new Error('Unrecognized account activity');
    }
  }

  const payouts = (snapshot.cash_activity ?? []).filter(event => event.kind === 'earnings_payout');
  const earningsPaid = payouts.reduce((total, event) => total + BigInt(event.usd_cents), 0n);
  const flows = [...portfolios.values()].flatMap(holding => holding.flows);
  for (const event of payouts) {
    flows.push({ date: event.executed_on, cents: Number(event.usd_cents) });
  }
  const holdings = [...portfolios.values()].filter(holding => holding.shares !== 0n).map(({ flows: positionFlows, ...holding }) => {
    const value = holding.usd_micros == null || holding.shares < 0n
      ? null
      : (holding.shares * BigInt(holding.usd_micros) + valuationScale / 2n) / valuationScale;
    const irr = value === null ? null
      : annualizedReturn([...positionFlows, { date: snapshot.as_of, cents: Number(value) }]);
    return { ...holding, value, irr };
  }).sort((a, b) => a.value === b.value ? a.name.localeCompare(b.name)
    : (b.value ?? -1n) > (a.value ?? -1n) ? 1 : -1);
  if (holdings.some(holding => holding.shares < 0n)) throw new Error('An account position has a negative share balance');
  const value = holdings.some(holding => holding.value === null)
    ? null
    : holdings.reduce((total, holding) => total + holding.value, 0n);
  const gain = value === null ? null : value + cashDividends + earningsPaid + saleProceeds - invested;
  const irr = value === null || !flows.length || snapshot.manual_earnings && snapshot.cash_activity_unavailable ? null
    : annualizedReturn([...flows, { date: snapshot.as_of, cents: Number(value) }]);
  return { holdings, value, irr, gain, invested, cashDividends, reinvested, earningsPaid, dividends: cashDividends + reinvested };
}
