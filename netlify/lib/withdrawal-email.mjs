import { cryptoDestinations } from './crypto-destinations.mjs';
import { money } from './investor-dashboard-view.mjs';
import { transferEmail } from './transfer-email.mjs';

export const withdrawalSubject = 'Your Gridacre withdrawal was sent';

export function withdrawalReceiptUrl(site, id) {
  const url = new URL('/dashboard/earnings', site);
  url.search = new URLSearchParams({ view:'withdraw', request:id }).toString();
  return url;
}

export function withdrawalEmail(receipt, site) {
  const network = cryptoDestinations.find(item => item.id === receipt.asset)?.network;
  if (!network) throw new Error('Unknown withdrawal network');
  return transferEmail({
    site, subject:withdrawalSubject, heading:'Your withdrawal was sent',
    amountLabel:'Withdrawal amount', amount:money(BigInt(receipt.usd_cents)), network,
    details:withdrawalReceiptUrl(site, receipt.request_id),
    action:'View withdrawal details', supportSubject:'Help with my withdrawal'
  });
}
