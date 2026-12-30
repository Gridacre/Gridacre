import { cryptoDestinations } from './crypto-destinations.mjs';
import { money } from './investor-dashboard-view.mjs';
import { transferEmail } from './transfer-email.mjs';

export function depositReceiptPath(asset) {
  return '/dashboard/deposits?' + new URLSearchParams({ asset, receipt:'1' }) + '#crypto-history-title';
}

export function depositEmail(receipt, site) {
  const network = cryptoDestinations.find(item => item.id === receipt.asset)?.network;
  if (!network) throw new Error('Unknown deposit network');
  return transferEmail({
    site, subject:'Your Gridacre deposit was credited', heading:'Your deposit was credited',
    amountLabel:'Amount added to your wallet', amount:money(BigInt(receipt.usd_cents)), network,
    details:new URL(depositReceiptPath(receipt.asset), site),
    action:'View deposit activity', supportSubject:'Help with my deposit'
  });
}
