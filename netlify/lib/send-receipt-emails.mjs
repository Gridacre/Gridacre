import nodemailer from 'nodemailer';
import { createSessionClient } from './session.mjs';

export async function sendReceiptEmails({ kind, enabled, claim, finish, idKey, render }, env = process.env) {
  const host = env.GRIDACRE_SMTP_HOST?.trim();
  const from = env.GRIDACRE_SMTP_FROM?.trim();
  const user = env.GRIDACRE_SMTP_USER?.trim();
  const pass = env.GRIDACRE_SMTP_PASSWORD;
  const port = Number(env.GRIDACRE_SMTP_PORT || 465);
  const site = env.GRIDACRE_SITE_URL;
  if (!enabled || !host || !from || !user || !pass || !site) {
    return new Response(null, { status:204 });
  }
  if (!URL.canParse(site) || ![465, 587].includes(port) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) {
    console.error('Gridacre receipt email configuration is invalid.');
    return new Response(null, { status:500 });
  }
  const origin = new URL(site);
  if (origin.protocol !== 'https:') {
    console.error('Gridacre receipt email requires an HTTPS site URL.');
    return new Response(null, { status:500 });
  }
  const client = createSessionClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY);
  const { data, error } = await client.rpc(claim).abortSignal(AbortSignal.timeout(4000));
  if (error) {
    console.error('Gridacre ' + kind + ' email queue unavailable:',error.code);
    return new Response(null, { status:500 });
  }
  if (!data?.length) return new Response(null, { status:204 });

  const transport = nodemailer.createTransport({
    host, port, secure:port === 465, requireTLS:port === 587, auth:{ user, pass },
    connectionTimeout:4000, greetingTimeout:4000, socketTimeout:6000
  });
  const results = await Promise.allSettled(data.map(async receipt => {
    const id = receipt[idKey];
    let delivered = false;
    try {
      const { data:account, error:lookupError } = await client.auth.admin.getUserById(receipt.user_id);
      if (lookupError || !account?.user?.email_confirmed_at || !account.user.email) throw new Error('Verified email unavailable');
      const sent = await transport.sendMail({
        from:{ name:'Gridacre', address:from }, to:account.user.email,
        messageId:`<${kind}.${id}@${origin.hostname}>`, ...render(receipt,origin)
      });
      delivered = sent.accepted.length === 1;
    } catch (error) {
      console.error('Gridacre ' + kind + ' email could not be delivered:',error.code || error.name);
    }
    const { error:finishError } = await client.rpc(finish, {
      p_id:id, p_delivered:delivered
    }).abortSignal(AbortSignal.timeout(4000));
    if (finishError) throw finishError;
  }));
  if (results.some(result => result.status === 'rejected')) {
    console.error('Gridacre ' + kind + ' email status could not be saved.');
    return new Response(null, { status:500 });
  }
  return new Response(null, { status:204 });
}
