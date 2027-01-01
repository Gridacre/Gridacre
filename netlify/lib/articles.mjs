import {randomUUID} from 'node:crypto';
import {renderAdminNavigation} from '../../src/admin-shell.js';
import {pageLoaderHead,pageLoader} from './page-loader.mjs';
import {validate,escape as e,uuid,images,reader} from '../../public/support/article-model.js';
export const manager='/admin/articles';
const bucket='gridacre-articles';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','x-robots-tag':'noindex'};
const json=(obj,status=200)=>Response.json(obj,{status,headers});
const error=(message,status=400)=>json({error:message},status);
const missing=()=>error('Article unavailable.',404);
const checked=({data,error})=>{if(error)throw error;return data};
const visible=async db=>checked(await db.from('gridacre_publication').select('enabled').eq('singleton',true).single()).enabled;
const imageType=bytes=>bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':
  bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'image/png':
  bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'image/webp':'';
async function media(db,id){
  if(!uuid.test(id))return missing();
  const {data}=await db.storage.from(bucket).download(id);
  return data?new Response(data,{headers:{...headers,'content-type':data.type,'content-security-policy':"default-src 'none'; sandbox"}}):missing();
}
async function list(db,isAdmin){
  const rows=[];
  for(let i=0;;i+=100){
    let q=db.from('gridacre_articles').select(isAdmin?'*':'id,release,publish_at').order(isAdmin?'updated_at':'publish_at',{ascending:false}).order('id');
    if(!isAdmin)q=q.lte('publish_at',new Date().toISOString());
    const batch=checked(await q.range(i,i+99));
    rows.push(...batch);
    if(batch.length<100)return rows;
  }
}
export function shell(test=false){
  const nav=renderAdminNavigation('articles').match(/<nav [\s\S]*?<\/nav>/)[0];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex">
  <title>Article manager | Gridacre</title>${test?'':pageLoaderHead}
  <link rel="stylesheet" href="/support/article-manager.css"></head><body class="admin-workspace">
  ${test?'':pageLoader}<header class="bar"><div class="frame">
  <a class="brand" href="${test?'./':'/admin/investors?view=accounts'}"><img src="/assets/gridacre-wordmark-light.webp" alt="Gridacre"></a>
  <span class="crumb">Admin</span><div id="barActions"></div>
  ${test?'<span class="test">Private preview</span>':`<details class="menu"><summary aria-label="Admin menu"><svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg></summary>${nav}</details>`}</div></header>
  <main id="editor" class="frame" aria-live="polite">Opening articles…</main><dialog id="panel"></dialog><div id="toast" role="status"></div>
  <script type="module" src="${test?'./preview.js':'/support/article-manager.js'}"></script></body></html>`;
}
export async function adminArticles(request,db){
  const params=new URL(request.url).searchParams;
  const articles=()=>db.from('gridacre_articles');
  if(['GET','HEAD'].includes(request.method)){
    if(params.has('image'))return media(db,params.get('image'));
    if(!params.has('data'))return new Response(request.method==='HEAD'?null:shell(),{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"}});
    const [enabled,rows]=await Promise.all([visible(db),list(db,true)]);
    return json({enabled,rows});
  }
  if(request.method!=='POST')return error('Unsupported method',405);
  if(params.has('upload')){
    const bytes=Buffer.from(await request.arrayBuffer());
    const contentType=imageType(bytes);
    if(!contentType||bytes.length>4194304)return error('Use a JPEG, PNG or WebP image up to 4 MB.');
    const id=randomUUID();
    checked(await db.storage.from(bucket).upload(id,bytes,{contentType}));
    return json({id});
  }
  if(!request.headers.get('content-type')?.startsWith('application/json'))return error('Invalid content type.');
  const raw=await request.text();
  if(raw.length>500000)return error('Article is too large.');
  let input;
  try{input=JSON.parse(raw)}catch{return error('Invalid request.')}
  const {action,id,version,draft,when,enabled}=input||{};
  if(action==='visibility'&&typeof enabled==='boolean'){
    return json(checked(await db.from('gridacre_publication').update({enabled}).eq('singleton',true).select('enabled').single()));
  }
  if(!uuid.test(id)||!Number.isSafeInteger(version)||version<0)return error('Invalid article ID or revision.');
  if(!['delete','unpublish','save','publish','schedule'].includes(action))return error('Unknown action.');
  const next={updated_at:new Date().toISOString(),version:version+1};
  const release=['publish','schedule'].includes(action);
  if(release||action==='save'){
    try{next.draft=validate(draft,release)}catch(err){return error(err.message)}
  }
  if(release){
    const time=when?Date.parse(when):Date.now();
    if(!Number.isFinite(time)||(action==='schedule'?time<=Date.now():time>Date.now()))return error('Check the publication date and time.');
    Object.assign(next,{slug:draft.slug,release:draft,publish_at:new Date(time).toISOString()});
  }else if(action==='unpublish')Object.assign(next,{slug:null,release:null,publish_at:null});
  if(!version&&!next.draft)return missing();
  const q=version?(action==='delete'?articles().delete():articles().update(next)).eq('id',id).eq('version',version):articles().insert({id,...next});
  const {data,error:err}=await q.select(action==='delete'?'id':'*').maybeSingle();
  if(err?.code==='23505')return error('That URL or article already exists. Check your URL and refresh the library.',409);
  if(err)throw err;
  return data?json(data):error('A newer version exists. Reload before saving.',409);
}
export async function publicArticles(request,db,production){
  const {pathname,origin}=new URL(request.url);
  const path=pathname.replace(/\/$/,'');
  if(!['GET','HEAD'].includes(request.method))return missing();
  const sitemap=path==='/sitemap.xml';
  let enabled=false;
  try{enabled=await visible(db)}catch{if(!sitemap)return missing()}
  if(path==='/api/articles-enabled')return json({enabled});
  if(!enabled&&!sitemap)return missing();
  const rows=enabled?await list(db,false):[];
  const url=r=>origin+'/articles/'+r.release.slug+'/';
  if(sitemap){
    if(!production)return missing();
    const urls=[origin+'/',...rows.map(url)];
    return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(s=>'<url><loc>'+e(s)+'</loc></url>').join('')+'</urlset>',{headers:{'content-type':'application/xml','cache-control':'no-store'}});
  }
  if(path.startsWith('/articles/media/')){
    const key=path.slice(16);
    return rows.some(r=>images(r.release).includes(key))?media(db,key):missing();
  }
  const row=rows.find(r=>path==='/articles/'+r.release.slug);
  if(!row&&path!=='/articles')return missing();
  const d=row?.release;
  const image=id=>origin+'/articles/media/'+id;
  const title=d?.seo||((d?.title||'Articles')+' | Gridacre');
  const description=d?.description||d?.subtitle||d?.title||'Articles from Gridacre';
  const img=d?.social||d?.cover||d?.thumbnail;
  const canonical=row?url(row):origin+'/articles/';
  const related=(d?d.related.map(id=>rows.find(r=>r.id===id&&r.id!==row.id)).filter(Boolean):rows).map(r=>r.release);
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${e(title)}</title><meta name="description" content="${e(description)}"><link rel="canonical" href="${e(canonical)}">
  <meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${e(canonical)}"><meta property="og:type" content="${row?'article':'website'}">
  ${img?'<meta property="og:image" content="'+image(img)+'">':''}
  ${pageLoaderHead}<link rel="stylesheet" href="/support/article-reader.css"></head><body>${pageLoader}${reader(d,row?.publish_at,image,related)}</body></html>`;
  return new Response(request.method==='HEAD'?null:html,{headers:{...headers,'content-type':'text/html; charset=utf-8','x-robots-tag':production?'index, follow':'noindex','content-security-policy':"default-src 'self'; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}});
}
