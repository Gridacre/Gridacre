
import {renderAdminNavigation} from '../../src/admin-shell.js';
import {pageLoaderHead,pageLoader} from './page-loader.mjs';
import {month} from './social-plan.mjs';

export const socialPath='/admin/social';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'};
const send=(data,status=200)=>Response.json(data,{headers,status});
const fail=(error,status=400)=>send({error},status);
export function socialShell(preview=false){
 const nav=renderAdminNavigation('social').match(/<nav [\s\S]+?<\/nav>/)[0];
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
 <title>Social media manager | Gridacre</title>${preview?'':pageLoaderHead}
 <link rel="stylesheet" href="/support/social/manager.css"></head>
 <body class="admin-workspace" data-mode="${preview?'preview':'live'}">
 ${preview?'':pageLoader}<header><div class="wrap">
 <a href="${preview?'/admin-review/investors.html':'/admin/investors?view=accounts'}"><img src="/assets/gridacre-wordmark-light.webp" alt="Gridacre" width="138"></a><span class="admin">Admin</span>
 ${preview?'<span class="private">Private preview</span>':''}
 <details><summary aria-label="Admin menu"><svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg></summary>
 ${preview?'<nav><a href="/admin-review/investors.html">Investors</a><a href="/article-manager/">Article manager</a><a href="/social-manager/" aria-current="page">Social media manager</a></nav>':nav}</details></div></header>
 <main class="wrap" id="studio">Opening your library…</main><div role="status" id="toast"></div>
 <script type="application/json" id="plan">${JSON.stringify(month).replaceAll('<','\\u003c')}</script>
 <script type="module" src="/support/social/manager.js"></script></body></html>`;
}
const validId=id=>typeof id==='string' && (month.some(post=>post.id===id)||/^(start|post-[0-9a-f-]{36})$/.test(id));
const validText=(v,limit)=>typeof v==='string'&&v.length<=limit;
function valid(id,x){
 if(!x||typeof x!=='object')return false;
 if(id==='start')return /^\d{4}-\d\d-\d\d$/.test(x.date)&&Number.isFinite(Date.parse(x.date));
 if(!validText(x.caption,2200)||!validText(x.title,140)||!['Draft','Ready','Posted'].includes(x.status))return false;
 if(!Array.isArray(x.slides)||!x.slides.length||x.slides.length>6)return false;
 if(id.startsWith('post-')&&(x.slides.length!==1||!['article','press','team'].includes(x.slides[0]?.layout)))return false;
 return x.slides.every(s=>s&&['article','press','team','art','questions','product','timeline','date','schedule','lesson','photo','prompt'].includes(s.layout)
  &&Object.values(s).every(v=>typeof v==='boolean'||typeof v==='number'||validText(v,900)));
}
export async function adminSocial(request,db){
 const params=new URL(request.url).searchParams;
 const table=()=>db.from('gridacre_social');
 if(['HEAD','GET'].includes(request.method)){
  if(params.has('photo')){
   const id=params.get('photo');
   if(!validId(id))return fail('Invalid photo.');
   const {data,error}=await table().select('photo').eq('id',id).maybeSingle();
   if(error||!data?.photo)return fail('Photo unavailable.',404);
   return new Response(Buffer.from(data.photo.split(',')[1],'base64'),{headers:{...headers,'content-type':'image/jpeg'}});
  }
  if(params.has('data')){
   const rows=[];
   for(let i=0;;i+=100){
    const {data,error}=await table().select('id,content,version').order('updated_at',{ascending:false}).order('id').range(i,i+99);
    if(error)return fail('Could not open drafts. Check the Social Manager database setup.',503);
    rows.push(...data);
    if(data.length<100)break;
   }
   return send(rows);
  }
  return new Response(request.method==='HEAD'?null:socialShell(),{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"}});
 }
 if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json'))return fail('Invalid request.');
 const raw=await request.text();
 if(raw.length>1600000)return fail('Please use a smaller photo.');
 let input;
 try{input=JSON.parse(raw)}catch{return fail('Invalid post.')}
 const {id,version,content,photo,remove}=input||{};
 if(!validId(id)||!Number.isSafeInteger(version)||version<0)return fail('Invalid post.');
 let query;
 if(remove===true){
  if(!id.startsWith('post-'))return fail('Original posts are protected.');
  query=table().delete().eq('id',id).eq('version',version);
 }else{
  if(!valid(id,content))return fail('Please check the post and caption.');
  const record={id,content,version:version+1,updated_at:new Date().toISOString()};
  if(photo!==undefined){
   if(photo!==null&&(!validText(photo,1500000)||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(photo)))return fail('Invalid photo.');
   record.photo=photo;
  }
  query=version?table().update(record).eq('id',id).eq('version',version):table().insert(record);
 }
 const {data,error}=await query.select('version').maybeSingle();
 if(error&&error.code!=='23505')return fail('Unable to save. Try again.',503);
 return data?send(data):fail('This post changed elsewhere. Reload before editing again.',409);
}
