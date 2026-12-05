const dayMs = 86400000;
const scale = 10_000_000_000n;
const utc = date => Date.parse(date + 'T00:00:00Z');
const dateAt = time => new Date(time).toISOString().slice(0, 10);

export function accountTimeline(snapshot) {
  const activity = snapshot.activity.map(event => ({ ...event, time: utc(event.executed_on) }))
    .sort((left, right) => left.time - right.time);
  const end = utc(snapshot.as_of);
  const positions = new Map(snapshot.portfolios.map(portfolio => [portfolio.id, { shares: 0n, price: null }]));
  const history = snapshot.share_prices;
  const prices = (history ?? snapshot.portfolios.filter(portfolio => portfolio.priced_on && portfolio.usd_micros != null)
    .map(portfolio => ({ portfolio_id: portfolio.id, priced_on: portfolio.priced_on, usd_micros: portfolio.usd_micros })))
    .map(price => ({ ...price, time: utc(price.priced_on) })).sort((left, right) => left.time - right.time);
  let nextActivity = 0;
  let nextPrice = 0;
  const values = [];
  let dividends = 0n;
  for (let time = end - 365 * dayMs; time <= end; time += dayMs) {
    const entries = [];
    while (nextActivity < activity.length && activity[nextActivity].time <= time) {
      const event = activity[nextActivity++];
      const held = positions.get(event.portfolio_id);
      if (event.kind === 'dividend') dividends += BigInt(event.usd_cents);
      const shares = BigInt(event.shares_micros);
      held.shares += event.kind === 'sale' ? -shares : shares;
      if (event.time === time) entries.push(event);
    }
    while (nextPrice < prices.length && prices[nextPrice].time <= time) {
      const price = prices[nextPrice++];
      positions.get(price.portfolio_id).price = BigInt(price.usd_micros);
    }
    let value = 0n;
    for (const position of positions.values()) {
      if (position.shares === 0n) continue;
      if (position.price === null || position.shares < 0n) {
        value = null;
        break;
      }
      value += (position.shares * position.price + scale / 2n) / scale;
    }
    values.push({ date: dateAt(time), value, dividends, entries });
  }
  return values;
}
