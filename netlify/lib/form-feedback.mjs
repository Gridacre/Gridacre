export const formFeedbackHead = '<link rel="stylesheet" href="/support/form-feedback.css?v=action-motion"><script src="/support/form-feedback.js?v=action-motion" defer></script>';
export const formConfirmed = { 'x-gridacre-form-confirmed': '1' };

export function wantsFormFeedback(request) {
  return request.method === 'POST' && request.headers.get('x-gridacre-form-feedback') === '1';
}
