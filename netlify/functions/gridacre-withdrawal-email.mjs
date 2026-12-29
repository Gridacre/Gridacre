import nodemailer from 'nodemailer';
import { createSessionClient } from '../lib/session.mjs';
import { withdrawalEmail } from '../lib/withdrawal-email.mjs';

export const config = { schedule: '*/5 * * * *' };

export default async function sendWithdrawalReceipts() {
  const env = process.env;
  const host = env.GRIDACRE_SMTP_HOST?.trim();
  const from = env.GRIDACRE_SMTP_FROM?.trim();
  const user = env.GRIDACRE_SMTP_USER?.trim();
  const pass = env.GRIDACRE_SMTP_PASSWORD;
  const port = Number(env.GRIDACRE_SMTP_PORT || 465);
  const site = env.GRIDACRE_SITE_URL;
  if (!host || !from || !user || !pass || !site || env.GRIDACRE_MANUAL_EARNINGS_ENABLED !== 'true') {
    return new Response(null, { status:204 });
  }
  const origin = new URL(site);
  if (origin.protocol !== 'https:' || ![465, 587].includes(port) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) {
    console.error('Gridacre withdrawal email configuration is invalid.');
    return new Response(null, { status:500 });
  }
  const client = createSessionClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
  const { data, error } = await client.rpc('gridacre_claim_withdrawal_receipts').abortSignal(AbortSignal.timeout(4000));
  if (error) {
    console.error('Gridacre withdrawal email queue unavailable:',error.code);
    return new Response(null, { status:500 });
  }
  const transport = nodemailer.createTransport({
    host, port, secure:port === 465, requireTLS:port === 587, auth:{ user, pass },
    connectionTimeout:4000, greetingTimeout:4000, socketTimeout:6000
  });
  const results = await Promise.allSettled((data ?? []).map(async receipt => {
    let delivered = false;
    try {
      const { data:account, error:lookupError } = await client.auth.admin.getUserById(receipt.user_id);
      if (lookupError || !account?.user?.email_confirmed_at || !account.user.email) throw new Error('Verified email unavailable');
      const sent = await transport.sendMail({
        from:{ name:'Gridacre', address:from }, to:account.user.email,
        messageId:`<withdrawal.${receipt.request_id}@${origin.hostname}>`, ...withdrawalEmail(receipt,origin)
      });
      delivered = sent.accepted.length === 1;
    } catch (error) {
      console.error('Gridacre withdrawal email could not be delivered:',error.code || error.name);
    }
    const { error:finishError } = await client.rpc('gridacre_finish_withdrawal_receipt', {
      p_id:receipt.request_id, p_delivered:delivered
    }).abortSignal(AbortSignal.timeout(4000));
    if (finishError) throw finishError;
  }));
  if (results.some(result => result.status === 'rejected')) {
    console.error('Gridacre withdrawal email status could not be saved.');
    return new Response(null, { status:500 });
  }
  return new Response(null, { status:204 });
}
