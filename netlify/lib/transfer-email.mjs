import { escape } from './investor-dashboard-view.mjs';

const supportAddress = 'support@gridacre.xyz';
const darkStyles = {
  '.email-surface': 'background-color:#141414;color:#f1f4ef',
  '.email-ink': 'color:#f1f4ef',
  '.email-muted': 'color:#b5c3ba',
  '.email-line': 'border-color:#48524a',
  '.email-action': 'background-color:#b2d1c2;color:#13241c',
  '.email-support': 'color:#add1b7',
  '.mark-light': 'display:none',
  '.mark-dark': 'display:block;max-height:36px;overflow:visible'
};

function darkRules(prefix = '') {
  return Object.entries(darkStyles).map(([selector, declarations]) =>
    prefix + selector + '{' + declarations.split(';').join(' !important;') + ' !important;}'
  ).join('\n');
}

export function transferEmail({ site, subject, heading, amountLabel, amount, network, details, action, supportSubject }) {
  const supportUrl = 'mailto:' + supportAddress + '?subject=' + encodeURIComponent(supportSubject);
  const lightMark = new URL('/branding/gridacre-wordmark-dark.png', site);
  const darkMark = new URL('/branding/gridacre-wordmark-light.png', site);
  const text = `${heading}\n\n${amountLabel}: ${amount}\nNetwork: ${network}\n\n${action}: ${details.href}\n\nContact support: ${supportAddress}\n${supportUrl}`;
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(subject)}</title>
<style>
:root { color-scheme:light dark; supported-color-schemes:light dark }
@media only screen and (max-width:360px) {
  .email-content { padding-left:23px !important; padding-right:23px !important }
  .email-title { font-size:20px !important }
}
@media (prefers-color-scheme: dark) {
${darkRules()}
}
${darkRules('[data-ogsc] ')}
</style>
</head>
<body class="email-surface" style="margin:0;padding:0;background-color:#ffffff;color:#181a18;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%">
<table class="email-surface" role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="background-color:#ffffff"><tr><td align="center">
<!--[if mso]><table role="presentation" width="420" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:420px;font-family:Arial,sans-serif;text-align:left">
<tr><td class="email-content" style="padding:24px 32px 32px">
  <div style="margin:0 0 19px;font-size:18px;font-weight:bold;color:#012e23">
    <img class="mark-light email-ink" src="${escape(lightMark.href)}" width="114" height="36" alt="Gridacre" style="display:block;border:0">
    <img class="mark-dark email-ink" src="${escape(darkMark.href)}" width="114" height="36" alt="Gridacre" style="display:none;max-height:0;overflow:hidden;border:0;mso-hide:all">
  </div>
  <h1 class="email-title email-ink" style="margin:0 0 19px;color:#181a18;font-size:22px;line-height:28px;font-weight:bold;letter-spacing:-.5px">${escape(heading)}</h1>
  <p class="email-muted" style="margin:0 0 6px;color:#506158;font-size:14px;line-height:19px">${escape(amountLabel)}</p>
  <p class="email-ink" style="margin:0 0 21px;color:#181a18;font-size:26px;line-height:33px;letter-spacing:-.4px;font-weight:bold;overflow-wrap:anywhere">${escape(amount)}</p>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%">
  <tr>
    <td class="email-line email-muted" style="border-top:1px solid #dae4de;border-bottom:1px solid #dae4de;padding:11px 10px 11px 0;color:#506158;font-size:14px;line-height:19px">Network</td>
    <td class="email-line email-ink" align="right" style="border-top:1px solid #dae4de;border-bottom:1px solid #dae4de;padding:11px 0;color:#181a18;font-size:14px;line-height:19px;font-weight:bold">${escape(network)}</td>
  </tr>
  </table>
  <table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:23px"><tr>
    <td class="email-action" bgcolor="#cee5d6" style="background-color:#cee5d6;border-radius:6px;mso-padding-alt:12px 16px">
      <a class="email-action" href="${escape(details.href)}" style="display:block;padding:12px 16px;border-radius:6px;background-color:#cee5d6;color:#012e23;font-size:14px;line-height:20px;font-weight:bold;text-decoration:none;mso-padding-alt:0">${escape(action)}</a>
    </td>
  </tr></table>
  <p style="margin:19px 0 0;font-size:14px;line-height:20px">
    <a class="email-support" href="${escape(supportUrl)}" style="color:#012e23;font-weight:bold;text-decoration:underline">Contact support</a>
  </p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
  return { subject, html, text };
}
