import { randomUUID } from 'node:crypto';
import { accountEmblem, dashboardHeading, checkIcon, pairedEmblem } from './investor-brand.mjs';
import { amountString, balanceMarkup, escape, money } from './investor-dashboard-view.mjs';
import { icon } from './investor-navigation.mjs';

export const iraTransferPath = '/dashboard/ira-transfer';
const validKey = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function iraTransferBody(wallet, { amount = '', notice = '', entry = null } = {}) {
  const available = wallet.cash == null ? null : BigInt(wallet.cash);
  const ira = wallet.ira == null ? null : BigInt(wallet.ira);
  const canTransfer = available > 0n && ira != null;
  return `<main class="transfer-page ira-transfer" id="main">
    ${dashboardHeading(entry ? 'Transfer completed' : 'Move funds to your IRA', icon('repeat'))}
    ${notice ? `<p class="cash-message" role="alert">${escape(notice)}</p>` : ''}
    <section class="transaction-card">
      ${entry ? `<div class="ira-transfer-receipt">${pairedEmblem(checkIcon)}<p><strong>${money(BigInt(entry.amount))}</strong> moved from Gridacre Wallet to Traditional IRA.</p></div>` : ''}
      <dl class="ira-transfer-balances">
        <div><dt>From <strong>Gridacre Wallet</strong></dt><dd>${balanceMarkup(available)}</dd></div>
        <div><dt>To <strong>Traditional IRA</strong></dt><dd>${balanceMarkup(ira)}</dd></div>
      </dl>
      ${entry ? `<a class="light-cta" href="/dashboard/build?funding=ira">Invest IRA balance</a>
        <a class="ira-transfer-back" href="/dashboard/wallet?account=ira">Back to IRA wallet</a>` : canTransfer ? `
      <form method="post" action="${iraTransferPath}" data-form-feedback="action">
        <input type="hidden" name="key" value="${randomUUID()}">
        <label class="transaction-amount reference-field">Amount (USD)<span><b aria-hidden="true">$</b><input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" max="${amountString(available, 2)}" placeholder="0.00" value="${escape(amount)}" required></span></label>
        <button class="light-cta" type="submit" data-confirm-submit="Transferring to your IRA"><span>Transfer to IRA</span></button>
      </form>` : `<p>${available == null || ira == null ? 'Your balances are being reconciled.' : 'There is no available cash to transfer.'}</p>`}
    </section>
    ${entry ? '' : `<a class="ira-transfer-back" href="/dashboard/wallet?account=ira">${accountEmblem()} Back to IRA wallet</a>`}
  </main>`;
}

export async function handleIraTransfer(request, client, service, userId) {
  const url = new URL(request.url);
  if (request.method === 'POST') {
    const type = request.headers.get('content-type')?.split(';')[0];
    if (type !== 'application/x-www-form-urlencoded') return { status:415, notice:'Use the IRA transfer form.' };
    const body = await request.text();
    if (body.length > 1024) return { status:413, notice:'Transfer request is too large.' };
    const form = new URLSearchParams(body);
    const key = form.get('key');
    const amount = form.get('amount')?.trim() ?? '';
    const match = /^(0|[1-9]\d{0,10})(?:\.(\d{1,2}))?$/.exec(amount);
    const cents = match ? BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2,'0')) : 0n;
    if (!validKey.test(key || '') || cents < 1n || cents > 1000000000000n) {
      return { status:400, notice:'Enter a valid USD amount.' };
    }
    const result = await service.rpc('gridacre_move_cash_to_ira', { p_user:userId, p_key:key, p_cents:String(cents) });
    if (result.error?.code === '22023') return { status:400, amount, notice:result.error.message };
    if (result.error) throw result.error;
    return { location:iraTransferPath + '?transfer=' + key };
  }
  const key = url.searchParams.get('transfer');
  if (key && validKey.test(key)) {
    const { data, error } = await client.rpc('gridacre_ira_transfer_receipt', { p_key:key });
    if (error) throw error;
    if (data) return { status:200, entry:data };
  }
  return { status:200 };
}
