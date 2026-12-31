import { escape } from './investor-dashboard-view.mjs';

import { formFeedbackHead } from './form-feedback.mjs';
export const adminWorkspaceHead = formFeedbackHead + '<link rel="stylesheet" href="/support/admin-workspace.css?v=in-place-tabs"><script src="/support/admin-workspace.js?v=route-motion" defer></script>';

export function adminIcon(symbol) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><use href="/assets/site-icons.svg#${symbol}"/></svg>`;
}

export function adminCard({ href, icon, title, detail, value, status, tone = 'neutral' }) {
  return `<a class="admin-record" href="${escape(href)}" data-admin-open>
    <div class="admin-record-top"><span class="admin-record-icon">${adminIcon(icon)}</span>${status ? `<span class="admin-tag admin-tag-${tone}">${escape(status)}</span>` : ''}</div>
    <strong>${escape(title)}</strong>
    ${detail ? `<span class="admin-record-detail">${escape(detail)}</span>` : ''}
    <span class="admin-record-end"><span>${escape(value)}</span>${adminIcon('arrow-right')}</span></a>`;
}

export function adminModal({ title, back, content, icon = 'layers' }) {
  return `<dialog open class="admin-dialog" data-admin-dialog aria-labelledby="admin-dialog-title">
    <header class="admin-dialog-header"><h2 id="admin-dialog-title" tabindex="-1" autofocus><span class="admin-record-icon">${adminIcon(icon)}</span>${escape(title)}</h2>
      <a class="admin-dialog-close" href="${escape(back)}" data-admin-close aria-label="Close details">${adminIcon('close')}</a>
    </header><div class="admin-dialog-content">${content}</div></dialog>`;
}

export function instantPayoutControl(paused, action) {
  return `<form class="admin-payout-toggle" action="${escape(action)}" method="post">
<input type="hidden" name="action" value="instant-payout"><span>Instant wallet payouts</span><button type="submit" name="setting" value="${paused ? 'resume' : 'pause'}" role="switch" aria-label="Instant wallet payouts" aria-checked="${!paused}"><span></span></button></form>`;
}
