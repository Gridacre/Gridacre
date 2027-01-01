import {renderAdminNavigation} from '../../src/admin-shell.js';
import {adminWorkspaceHead,adminCard,adminModal,adminIcon} from './admin-workspace.mjs';
import {escape as esc,pageLoaderHead,pageLoader} from './investor-dashboard-view.mjs';
import {applicationTypes,bucket} from './public-forms.mjs';

export const applicationsPath='/admin/project-applications';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const headers={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex'};
const pageSize=12;
const day=value=>value.slice(0,10);
const label=key=>key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,s=>s.toUpperCase());
const types={pending:'Pending',approved:'Approved',rejected:'Rejected',handled:'Handled'};
const names={businessName:'Company',businessDescription:'Experience',contactName:'Contact',commercialOperationDt:'Commercial operation date',systemSizeDC:'Capacity (MW DC)',systemSizeAC:'Capacity (MW AC)',bessPowerMW:'Battery power (MW)',bessEnergyMWh:'Battery energy (MWh)',evChargerPowerKW:'Charger power (kW)',epcContractor:'EPC contractor',omProvider:'O&M provider',requestedAmountCurrency:'Currency'};
const describe=(key,val)=>'<div><dt>'+esc(names[key]||label(key))+'</dt><dd>'+esc(val)+'</dd></div>';
const title=row=>row.details.projectName||row.details.businessName||row.email||applicationTypes[row.kind];
const notice=(text,status)=>new Response(text,{status,headers});
const redirect=location=>new Response(null,{status:303,headers:{...headers,location}});
const activate=active=>active?' aria-current="page"':'';
const mailStatus=row=>row.sent_at?'Sent':row.attempts>=8?'Delivery failed':row.attempts?'Retry scheduled':'Queued';

function detail(row,back,mail,files) {
  const project=row.kind==='project';
  const fields=Object.entries(row.details).filter(([k])=>k!=='documents')
    .map(([k,v])=>describe(k,['technology','projectStatus','mountingType','revenueStructure'].includes(k)?String(v).replaceAll('_',' '):v)).join('');
  const attachments=(row.details.documents||[]).map(doc=>{
    const file=files.find(f=>f.id===doc.id);
    return file?`<a data-no-page-loader download href="${applicationsPath}?record=${row.id}&amp;download=${file.id}">${adminIcon('download')}<span>${esc(doc.type)}<small>${esc(file.filename)}</small></span></a>`:'<p>File unavailable</p>';
  }).join('');
  const buttons=project?'<button type="submit" name="decision" value="rejected">Reject</button><button type="submit" name="decision" value="approved">Approve</button>':'<button type="submit" name="decision" value="handled">Mark handled</button>';
  const form=`<form class="application-actions" method="post" action="${applicationsPath}">
    <input type="hidden" name="record" value="${row.id}">${buttons}</form>`;
  const content=`<section class="application-details">
  <div class="application-intro"><small>${types[row.status]} · ${day(row.created_at)}</small><h3>${esc(title(row))}</h3><small>Ref. ${row.id.slice(0,8).toUpperCase()}</small></div>
  <dl>${row.email?describe('email',row.email):''}${fields}</dl>
  ${attachments?'<h3>Documents</h3><div class="application-files">'+attachments+'</div>':''}
  <h3>Notifications</h3><dl>${mail.map(m=>describe(m.audience,mailStatus(m))).join('')}</dl>
  ${row.status==='pending'?(project?'<p>Approval records your decision here. Publish separately in Solar projects.</p>':'')+form:'<p>'+types[row.status]+' on '+day(row.reviewed_at)+' by '+esc(row.reviewed_by)+'</p>'}</section>`;
  return adminModal({title:applicationTypes[row.kind],icon:'document',back,content});
}

export async function adminApplications(request,client,owner) {
  const params=new URL(request.url).searchParams;
  const records=()=>client.from('gridacre_applications');
  if (request.method==='POST') {
    const body=await request.formData();
    const id=body.get('record'),status=body.get('decision');
    if (!uuid.test(id)||!['approved','rejected','handled'].includes(status)) return notice('Invalid decision.',400);
    const project=status!=='handled';
    const query=records().update({status,reviewed_by:owner,reviewed_at:new Date().toISOString()}).eq('id',id).eq('status','pending');
    const {data,error}=await (project?query.eq('kind','project'):query.neq('kind','project')).select('id').maybeSingle();
    if (error) return notice('Could not save this decision. Please retry.',503);
    if (!data) return notice('This request is no longer pending. Refresh the inbox.',409);
    return redirect(applicationsPath+'?view='+status+(project?'':'&messages=1')+'&saved=1');
  }
  if (!['GET','HEAD'].includes(request.method)) return notice('Method not allowed.',405);
  const id=params.get('record'),download=params.get('download');
  if ((id&&!uuid.test(id))||(download&&(!id||!uuid.test(download)))) return notice('Invalid request.',400);
  let record=null,mail=[],files=[];
  if (id) {
    const results=await Promise.all([
      records().select('id,kind,created_at,email,details,status,reviewed_at,reviewed_by').eq('id',id).maybeSingle(),
      client.from('gridacre_application_mail').select('sent_at,attempts,audience').eq('application_id',id),
      client.from('gridacre_proposal_files').select('id,filename').eq('application_id',id)
    ]);
    if (results.some(r=>r.error)) return notice('Unable to load the submission.',503);
    [record,mail,files]=results.map(r=>r.data);
    if(!record) return notice('Record unavailable.',404);
    if(download) {
      const file=files.find(f=>f.id===download);
      if(!file) return notice('File unavailable.',404);
      const signed=await client.storage.from(bucket).createSignedUrl(download,60,{download:file.filename.replace(/[^a-zA-Z0-9_.-]/g,"_")});
      return signed.data?.signedUrl?redirect(signed.data.signedUrl):notice('Could not open this file.',503);
    }
  }
  const messages=record?record.kind!=='project':params.has('messages');
  const views=messages?['pending','handled']:['pending','approved','rejected'];
  const view=record?.status||(views.includes(params.get('view'))?params.get('view'):'pending');
  const page=Math.min(10000,Math.max(1,parseInt(params.get('page'),10)||1));
  const link=(v,p=1)=>applicationsPath+'?view='+v+(messages?'&messages=1':'')+'&page='+p;
  const back=link(view,page);
  const base=records().select('id,kind,email,status,created_at,project:details->>projectName,company:details->>businessName').eq('status',view);
  const {data,error}=await (messages?base.neq('kind','project'):base.eq('kind','project')).order('created_at',{ascending:false}).order('id').range((page-1)*pageSize,page*pageSize);
  const rows=data||[];
  const cards=rows.slice(0,pageSize).map(r=>adminCard({href:back+'&record='+r.id,icon:messages?'layers':'document',
    title:r.project||applicationTypes[r.kind],detail:r.company||r.email||'Website visitor',status:types[view],value:day(r.created_at)})).join('');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Project applications | Gridacre</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">
  ${adminWorkspaceHead}${pageLoaderHead}<link rel="stylesheet" href="/support/applications.css"></head>
  <body class="editor theme-editor crm-shell admin-workspace">${pageLoader}${renderAdminNavigation('applications')}
  <div class="crm-workspace"><main class="operations applications">
  <h1>Project applications</h1><nav class="application-tabs" aria-label="Inbox"><a href="${applicationsPath}"${activate(!messages)}>Projects</a><a href="${applicationsPath}?messages=1"${activate(messages)}>Other enquiries</a></nav>
  <nav class="application-tabs" aria-label="Status">${views.map(v=>'<a href="'+esc(link(v))+'"'+activate(view===v)+'>'+types[v]+'</a>').join('')}</nav>
  ${params.has('saved')?'<p role="status">Decision saved.</p>':''}
  ${error?'<p role="alert">Unable to load applications. Check the project applications setup.</p>':cards?'<div class="admin-grid">'+cards+'</div>':'<p class="admin-section-note">No '+view+(messages?' enquiries':' projects')+' in this view.</p>'}
  <nav class="application-tabs" aria-label="Pages">${page>1?'<a href="'+esc(link(view,page-1))+'">Previous</a>':''}${rows.length>pageSize?'<a href="'+esc(link(view,page+1))+'">Next</a>':''}</nav>
  ${record?detail(record,back,mail,files):''}</main></div></body></html>`;
  return new Response(request.method==='HEAD'?null:html,{status:error?503:200,headers:{...headers,'content-type':'text/html; charset=utf-8',
    'content-security-policy':"default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; connect-src 'self'"}});
}
