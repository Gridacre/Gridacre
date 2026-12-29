import { cryptoDestinations } from './crypto-destinations.mjs';
import { escape, money } from './investor-dashboard-view.mjs';

export const withdrawalSubject = 'Your Gridacre withdrawal was sent';

export function withdrawalReceiptUrl(site, id) {
  const url = new URL('/dashboard/earnings', site);
  url.search = new URLSearchParams({ view:'withdraw', request:id }).toString();
  return url;
}

export function withdrawalEmail(receipt, site) {
  const amount = money(BigInt(receipt.usd_cents));
  const network = cryptoDestinations.find(item => item.id === receipt.asset)?.network;
  if (!network) throw new Error('Unknown withdrawal network');
  const details = withdrawalReceiptUrl(site, receipt.request_id);
  const mark = new URL('/assets/gridacre-mark.png', site);
  const text = `Your withdrawal was sent\n\nWithdrawal amount: ${amount}\nNetwork: ${network}\n\nView withdrawal details: ${details.href}\n\nNeed help? Contact Gridacre support.`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${withdrawalSubject}</title></head>
<body style="margin:0;background:#f7f8f4;color:#142b24;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f8f4"><tr><td align="center" style="padding:16px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px">
<tr><td bgcolor="#14332b" style="border-radius:22px;padding:28px 24px;color:#f5f8f3">
<p style="margin:0 0 28px;font-size:21px;font-weight:700"><img src="${escape(mark.href)}" width="26" height="26" alt="" style="vertical-align:middle;margin-right:6px">Gridacre</p>
<span aria-hidden="true" style="display:inline-block;border-radius:50%;background:#a8df61;color:#14332b;width:35px;height:35px;text-align:center;line-height:35px;font-size:22px;font-weight:700">&#10003;</span>
<h1 style="margin:12px 0 0;font-size:30px;line-height:1.15;font-weight:700">Your withdrawal was sent</h1>
</td></tr>
<tr><td style="padding:24px 0 18px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#e6f3db" style="border-radius:18px;color:#142b24">
<tr><td style="padding:18px 20px 10px;font-size:15px"><strong>Withdrawal amount</strong><br><strong style="font-size:38px;line-height:1.3">${escape(amount)}</strong></td></tr>
<tr><td style="padding:10px 20px 17px;border-top:1px solid #c1d5bb;font-size:15px">Network<span style="display:inline-block;width:14px"></span><strong>${escape(network)}</strong></td></tr></table>
</td></tr>
<tr><td align="center" style="padding:6px 0 18px"><a href="${escape(details.href)}" style="display:inline-block;background:#a8df61;color:#142b24;border-radius:999px;padding:14px 26px;font-weight:700;text-decoration:none">View withdrawal details</a></td></tr>
<tr><td align="center" style="padding-bottom:10px;font-size:14px">Need help? Contact Gridacre support.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject:withdrawalSubject, html, text };
}
