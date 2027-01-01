import nodemailer from 'nodemailer';
import {createSessionClient} from '../lib/session.mjs';
import {applicationTypes,bucket} from '../lib/public-forms.mjs';

export const config={schedule:'*/5 * * * *'};

function email(row,origin) {
  const team=row.audience==='team';
  const ref=row.application_id.slice(0,8).toUpperCase();
  const subject=team?'New Gridacre submission · '+applicationTypes[row.kind]:'Gridacre received your project proposal';
  const message=team?'Sign in to Gridacre Admin to review this submission.':
    'Thank you for sharing your project. Our team will review your proposal and contact you about next steps.';
  const url=origin+(team?'/admin/project-applications?record='+row.application_id:'');
  const action=team?'Review in Admin':'Visit Gridacre';
  // Only the reference leaves the private inbox. Never include form text or file links.
  return {subject,text:[subject,message,'Reference '+ref,action+' '+url].join('\n\n'),
    html:`<!doctype html><html lang="en"><head><meta name="color-scheme" content="light dark">
    <style>@media(prefers-color-scheme:dark){.body{background:#181918!important;color:#fafafa!important}.logo{background:#fff;border-radius:6px;padding:7px}}</style></head>
    <body class="body" style="margin:0;background:#fff;color:#14382f;font:15px/1.55 Arial,sans-serif">
    <div style="max-width:480px;padding:32px 22px;margin:auto">
    <img class="logo" width="112" alt="Gridacre" src="${origin}/branding/gridacre-wordmark-dark.png">
    <h1 style="font-size:21px;line-height:1.25;margin:26px 0 14px">${subject}</h1>
    <p>${message}</p><p>Reference <strong>${ref}</strong></p>
    <a href="${url}" style="display:inline-block;background:#a9e46d;color:#14382f;border-radius:10px;padding:11px 18px;text-decoration:none;font-weight:bold">${action}</a>
    </div></body></html>`};
}

async function removeAbandonedFiles(client) {
  const cutoff=new Date(Date.now()-25*3600000).toISOString();
  const files=()=>client.from('gridacre_proposal_files');
  const {data,error}=await files().select('id').is('application_id',null).lt('created_at',cutoff).limit(30);
  if (error) throw error;
  if (!data.length) return;
  const ids=data.map(f=>f.id);
  const removed=await client.storage.from(bucket).remove(ids);
  if (removed.error) throw removed.error;
  const deleted=await files().delete().is('application_id',null).in('id',ids);
  if (deleted.error) throw deleted.error;
}

export async function processApplications(client,env,createTransport=nodemailer.createTransport) {
  const host=env.GRIDACRE_SMTP_HOST?.trim(),user=env.GRIDACRE_SMTP_USER?.trim();
  const pass=env.GRIDACRE_SMTP_PASSWORD,port=Number(env.GRIDACRE_SMTP_PORT||465);
  const from=env.GRIDACRE_SMTP_FROM?.trim(),team=env.GRIDACRE_APPLICATION_EMAIL?.trim()||from;
  const site=env.GRIDACRE_SITE_URL;
  await removeAbandonedFiles(client);
  if(!host||!user||!pass||![465,587].includes(port)||!URL.canParse(site)||new URL(site).protocol!=='https:'||
     ![from,team].every(address=>/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address))) {
    throw Error('Missing application mail settings');
  }
  const {data,error}=await client.rpc('gridacre_claim_application_mail');
  if(error) throw error;
  if(!data.length) return;
  const origin=new URL(site);
  const transport=createTransport({host,port,secure:port===465,requireTLS:port===587,auth:{user,pass},
    connectionTimeout:4000,greetingTimeout:4000,socketTimeout:6000});
  const sent=await Promise.allSettled(data.map(async row=>{
    const result=await transport.sendMail({from:{name:'Gridacre',address:from},
      to:{address:row.audience==='team'?team:row.email},messageId:'<application.'+row.id+'@'+origin.hostname+'>',
      ...email(row,origin.origin)});
    if(result.accepted?.length!==1) throw Error('Message not accepted');
    const saved=await client.from('gridacre_application_mail').update({sent_at:new Date().toISOString()})
      .eq('id',row.id).eq('attempts',row.attempts);
    if(saved.error) throw saved.error;
  }));
  if(sent.some(r=>r.status==='rejected')) console.error('Gridacre application email delivery or status update failed.');
}

export default async function scheduled() {
  const env=process.env;
  await processApplications(createSessionClient(env.SUPABASE_URL,env.SUPABASE_SECRET_KEY),env);
  return new Response(null,{status:204});
}
