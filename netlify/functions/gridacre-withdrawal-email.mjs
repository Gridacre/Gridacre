import { sendReceiptEmails } from '../lib/send-receipt-emails.mjs';
import { withdrawalEmail } from '../lib/withdrawal-email.mjs';

export const config = { schedule: '*/5 * * * *' };

export default function sendWithdrawalReceipts() {
  return sendReceiptEmails({
    kind:'withdrawal', enabled:process.env.GRIDACRE_MANUAL_EARNINGS_ENABLED === 'true',
    claim:'gridacre_claim_withdrawal_receipts', finish:'gridacre_finish_withdrawal_receipt',
    idKey:'request_id', render:withdrawalEmail
  });
}
