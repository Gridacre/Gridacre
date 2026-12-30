import { depositEmail } from '../lib/deposit-email.mjs';
import { sendReceiptEmails } from '../lib/send-receipt-emails.mjs';

export const config = { schedule: '*/5 * * * *' };

export default function sendDepositReceipts() {
  return sendReceiptEmails({
    kind:'deposit', enabled:process.env.GRIDACRE_CRYPTO_DEPOSITS_ENABLED === 'true',
    claim:'gridacre_claim_deposit_receipts', finish:'gridacre_finish_deposit_receipt',
    idKey:'deposit_id', render:depositEmail
  });
}
