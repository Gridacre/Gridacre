import { createSessionClient } from '../lib/session.mjs';

export const config = { schedule: '*/15 * * * *' };

export default async function recurring() {
  if (process.env.GRIDACRE_RECURRING_ENABLED !== 'true' ||
      process.env.GRIDACRE_WALLET_ORDERS_ENABLED !== 'true' ||
      process.env.GRIDACRE_MANUAL_EARNINGS_ENABLED !== 'true') return new Response(null,{status:204});

  const client = createSessionClient(process.env.SUPABASE_URL,process.env.SUPABASE_SECRET_KEY);
  const { data, error } = await client.rpc('gridacre_monthly_due').abortSignal(AbortSignal.timeout(4000));
  if (error) {
    console.error('Monthly schedule lookup failed:',error.code);
    return new Response(null,{status:500});
  }

  let failed = 0;
  for (let offset=0; offset<data.length; offset+=12) {
    const results = await Promise.allSettled(data.slice(offset,offset+12).map(id =>
      client.rpc('gridacre_run_monthly_plan',{p_id:id}).abortSignal(AbortSignal.timeout(4000))));
    failed += results.filter(result=>result.status==='rejected' || result.value.error).length;
  }
  if (failed) console.error('Monthly investment runs left for retry:',failed);
  return new Response(null,{status:failed?500:204});
}
