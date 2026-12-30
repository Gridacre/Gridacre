import { cryptoDestinations } from './crypto-destinations.mjs';
import { escape, money } from './investor-dashboard-view.mjs';

export const withdrawalSubject = 'Your Gridacre withdrawal was sent';
const supportAddress = 'support@gridacre.xyz';
const supportUrl = 'mailto:' + supportAddress + '?subject=' + encodeURIComponent('Help with my withdrawal');

const darkStyles = {
  '.email-bg': 'background-color:#111310',
  '.email-surface': 'background-color:#191b17;border-color:#384036;color:#f3f7ee',
  '.receipt-card': 'background-color:#232820;border-color:#384036',
  '.receipt-line': 'border-color:#384036',
  '.email-ink': 'color:#f3f7ee',
  '.email-muted': 'color:#b7c1b2',
  '.email-check': 'background-color:#2c402e;color:#bee4aa',
  '.email-action': 'background-color:#abdc6d;color:#182719',
  '.email-support': 'color:#bee4aa',
  '.mark-light': 'display:none',
  '.mark-dark': 'display:inline-block;max-height:22px;overflow:visible'
};

function darkRules(prefix = '') {
  return Object.entries(darkStyles).map(([selector, declarations]) =>
    prefix + selector + '{' + declarations.split(';').join(' !important;') + ' !important;}'
  ).join('\n');
}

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
  const lightMark = new URL('/assets/gridacre-mark.png', site);
  const darkMark = new URL('/dashboard-design/gridacre-mark-light.png', site);
  const [dollars, cents] = amount.split('.');
  const currencyEnd = dollars.indexOf('$') + 1;
  const currency = dollars.slice(0,currencyEnd);
  const whole = dollars.slice(currencyEnd);
  const amountFontSize = whole.length >= 10 ? 28 : 38;
  const text = `Your withdrawal was sent\n\nWithdrawal amount: ${amount}\nNetwork: ${network}\n\nView withdrawal details: ${details.href}\n\nContact support: ${supportAddress}\n${supportUrl}`;
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${withdrawalSubject}</title>
<style>
:root { color-scheme:light dark; supported-color-schemes:light dark }
@media (prefers-color-scheme: dark) {
${darkRules()}
}
${darkRules('[data-ogsc] ')}
</style>
</head>
<body class="email-bg" style="margin:0;padding:0;background-color:#edf0e9;color:#18271f;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%">
<table class="email-bg" role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#edf0e9" style="background-color:#edf0e9"><tr>
<td align="center" style="padding:14px 10px">
<!--[if mso]><table role="presentation" width="390" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
<table class="email-surface" role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#fcfdf9" style="width:100%;max-width:390px;background-color:#fcfdf9;color:#18271f;border:1px solid #d8e2d6;border-radius:21px;font-family:Arial,sans-serif">
<tr><td style="padding:20px 17px 6px">
  <table role="presentation" cellspacing="0" cellpadding="0"><tr>
  <td width="22" style="width:22px;padding-right:6px;line-height:0">
    <img class="mark-light" src="${escape(lightMark.href)}" width="22" height="22" alt="" style="display:inline-block;border:0">
    <img class="mark-dark" src="${escape(darkMark.href)}" width="22" height="22" alt="" style="display:none;max-height:0;overflow:hidden;border:0;mso-hide:all">
  </td>
  <td class="email-ink" style="font-size:19px;line-height:25px;letter-spacing:-.6px;font-weight:bold;color:#18271f">Gridacre</td>
  </tr></table>
</td></tr>
<tr><td style="padding:15px 17px 18px">
  <table role="presentation" cellspacing="0" cellpadding="0"><tr>
  <td valign="top" width="28" style="width:28px;padding:1px 9px 0 0">
    <span class="email-check" aria-hidden="true" style="display:inline-block;width:28px;height:28px;border-radius:50%;background-color:#e6f1df;color:#24533b;text-align:center;font-size:16px;font-weight:bold;line-height:28px">&#10003;</span>
  </td>
  <td valign="top"><h1 class="email-ink" style="margin:0;color:#18271f;font-size:25px;line-height:29px;font-weight:bold;letter-spacing:-.7px">Your withdrawal was sent</h1></td>
  </tr></table>
</td></tr>
<tr><td style="padding:0 17px">
  <table class="receipt-card" role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f2f5ee" style="background-color:#f2f5ee;border:1px solid #d8e2d6;border-radius:13px">
  <tr><td colspan="2" style="padding:14px 14px 12px">
    <p class="email-muted" style="margin:0 0 3px;color:#4e6255;font-size:13px;line-height:18px">Withdrawal amount</p>
    <p class="email-ink" style="margin:0;color:#18271f;font-size:${amountFontSize}px;line-height:1.1;letter-spacing:-1px;font-weight:bold;overflow-wrap:anywhere"><span style="font-size:23px;letter-spacing:-.35px">${escape(currency)}</span>${escape(whole)}<span style="font-size:23px;letter-spacing:-.35px">.${escape(cents)}</span></p>
  </td></tr>
  <tr>
    <td class="receipt-line email-muted" style="border-top:1px solid #d8e2d6;padding:11px 5px 11px 14px;color:#4e6255;font-size:13px;line-height:18px">Network</td>
    <td class="receipt-line email-ink" align="right" style="border-top:1px solid #d8e2d6;padding:11px 14px 11px 5px;color:#18271f;font-size:13px;line-height:18px;font-weight:bold">${escape(network)}</td>
  </tr>
  </table>
</td></tr>
<tr><td style="padding:15px 17px 0">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
  <td class="email-action" align="center" bgcolor="#204438" style="background-color:#204438;border-radius:10px;mso-padding-alt:14px 8px">
    <a class="email-action" href="${escape(details.href)}" style="display:block;padding:14px 8px;border-radius:10px;background-color:#204438;color:#ffffff;font-size:14px;line-height:19px;font-weight:bold;text-decoration:none;mso-padding-alt:0">View withdrawal details&nbsp;&nbsp;<span aria-hidden="true">&#8594;</span></a>
  </td>
  </tr></table>
</td></tr>
<tr><td align="center" style="padding:4px 17px 8px">
  <a class="email-support" href="${escape(supportUrl)}" style="display:inline-block;padding:12px 8px;color:#24533b;font-size:14px;line-height:20px;font-weight:bold;text-decoration:underline">Contact support</a>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
  return { subject:withdrawalSubject, html, text };
}
