import {render,original,source,height,archive,exportSlide} from './creative.js';
const app=document.querySelector('#studio'),preview=document.body.dataset.mode==='preview';
const plan=JSON.parse(document.querySelector('#plan').textContent);
const templates=[
 ['team','Team quote',{first:'Team member',accent:'Role at Gridacre',label:'Team perspective',body:'A reading from a single meter can tell us where to look next.',img:'helmet.jpg'},'Add a team portrait and an approved quote before posting.'],
 ['press','Press release',{
   letter:true,img:'gridacre-mark',label:'Press release',timing:'For immediate release',date:'[Release date]',
   first:'Gridacre introduces',accent:'monthly investing',
   body:'Gridacre investors can now schedule a monthly investment in a portfolio of their choice from the investor dashboard.',
   detail:'With Auto-Invest, investors choose a portfolio, set an amount and select a day of the month. They can review, edit or pause a schedule from the same screen.',
   closing:'To set up a schedule, sign in to Gridacre and select Auto-Invest from the dashboard menu.',
   signer:'Gridacre',role:'Investor Relations',contact:'info@gridacre.xyz',website:'gridacre.xyz'
  },'Sample announcement. Confirm the date, wording, signatory and contact details before publishing.'],
 ['article','News article',{...plan[0].slides[0]},'Edit the social artwork and link. Website articles are managed separately in Article manager.']
].map(([layout,title,slide,note])=>({id:layout,format:title,title,kind:'Feed',slides:[{layout,...slide}],caption:layout==='article'?plan[0].caption:'',links:layout==='article'?plan[0].links:[],note}));
const paths={
 single:'M4 3h16v18H4z',play:'M6 3L21 12L6 21Z',
 add:'M5 12h14M12 5v14',copy:'M9 9h12v12H9zM15 6V3H3v12h3',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',back:'M21 12H3m7-7-7 7 7 7',calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',template:'M4 4h16v16H4zM4 10h16M11 10v10',edit:'m4 16 12-12a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4',photo:'M3 4h18v16H3zM3 17l6-7 5 6 3-3 4 4M16 8h.1',check:'m4 12 5 5L20 6',stack:'M3 7h14v14H3zM7 3h14v14',search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6'
};
const e=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const icon=i=>i?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[i]}"/></svg>`:'';
const btn=(a,t,i='',cls='',label='')=>`<button type="button" data-do="${e(a)}" class="${cls}" ${label?'aria-label="'+e(label)+'" title="'+e(label)+'"':''}>${icon(i)}${e(t)}</button>`;
let timer;
function toast(msg){
 const box=document.querySelector('#toast');box.textContent=msg;box.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>box.classList.remove('on'),3250);
}
let db;
async function store(input){
 if(!preview){
  const res=await fetch('/admin/social'+(input?'':'?data'),input?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)}:{cache:'no-store'});
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Sign in to Admin again to continue.');
  const data=await res.json();if(!res.ok)throw Error(data.error);return data;
 }
 if(!db)db=await new Promise((ok,no)=>{
  const req=indexedDB.open('gridacre-social-preview',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('drafts',{keyPath:'id'});
  req.onsuccess=()=>ok(req.result);req.onerror=()=>no(Error('Allow browser storage to save drafts.'));
 });
 return new Promise((ok,no)=>{
  const tx=db.transaction('drafts',input?'readwrite':'readonly'),table=tx.objectStore('drafts');
  const read=input?table.get(input.id):table.getAll();
  let value;
  tx.oncomplete=()=>ok(value);tx.onabort=()=>no(Error('Unable to save in this browser.'));
  read.onsuccess=()=>{
   if(!input){value=read.result.sort((a,b)=>b.time-a.time);return}
   if((read.result?.version||0)!==input.version){no(Error('This post changed elsewhere. Reload and try again.'));return}
   value={...read.result,...input,version:input.version+1,time:Date.now()};
   if(input.photo===undefined)value.photo=read.result?.photo;
   if(input.remove)table.delete(input.id);else table.put(value);
  };
 });
}
const params=new URLSearchParams(location.search);
let columns=params.get('columns')==='2'?2:1;
let playing=false;
const view=params.get('view');
let posts=[],start,tab=view==='press'?'Templates':'Library',filter=['videos','intro','charging','overlay'].includes(view)?'Video':'Feed',query=params.get('view')==='team'?'Team spotlight':'',current,slide=0,dirty=false,busy=false,scroll=0,photo,drawToken=0;
const now=new Date(),defaultDate=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
const displayDate=day=>{
 const d=new Date(start.content.date+'T12:00:00');d.setDate(d.getDate()+day-1);
 return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
};
async function init(){
 try{
 const rows=await store();
 start=rows.find(x=>x.id==='start')||{id:'start',version:0,content:{date:defaultDate}};
 const byId=new Map(rows.map(x=>[x.id,x]));
 const extra=rows.filter(x=>x.id.startsWith('post-')).map(x=>({id:x.id,kind:'Feed',format:x.content.format}));
 posts=[...extra,...plan].map(p=>{
  const row=byId.get(p.id);
  // Keep earlier drafts available while presenting the new monthly plan.
  if(row && p.day && !row.content.edition && [2,4,6,9,13,14,16,17,18,19,20,21,22,23,25,26,29,30].includes(p.day)){
   return {...p,status:row.content.status||'Draft',version:row.version,prior:row.content};
  }
  return {...p,status:'Draft',...row?.content,id:p.id,version:row?.version||0,local:row?.photo};
 });
 if(!start.version)try{start.version=(await store(start)).version}catch{const latest=(await store()).find(r=>r.id==='start');if(latest)start=latest}
 home();
 if(view==='overlay')launchOverlay();
 if(view==='charging')openPost(posts.find(post=>post.clip==='charging'));
 if(view==='press')openPost(templates.find(p=>p.id==='press'));
 }catch(err){app.innerHTML=`<p>${e(err.message)}</p>${btn('retry','Try again')}`}
}
const photoFor=p=>p.hasPhoto?(preview?p.local:'/admin/social?photo='+encodeURIComponent(p.id)+'&v='+p.version):null;
const badge=p=>p.status==='Posted'||p.status==='Ready'?`<b class="flag">${p.status}</b>`:'';
let observer;
function thumbs(items){
 observer?.disconnect();
 observer=new IntersectionObserver(entries=>entries.forEach(async entry=>{
  if(!entry.isIntersecting)return;
  const el=entry.target;observer.unobserve(el);
  const p=items[+el.dataset.art],s=p.slides[0],art=original(s);
  if(art){const img=new Image();img.src=source(art);img.alt='';el.prepend(img);return}
  try{const c=await render(s,p.kind,photoFor(p),tab==='Calendar'?136:540);el.prepend(c)}
  catch{el.insertAdjacentText('afterbegin','Preview unavailable')}
 }),{rootMargin:'450px'});
 app.querySelectorAll('[data-art]').forEach(el=>observer.observe(el));
}
function card(p,i){
 const tmp=templates.includes(p),n=p.slides.length;
 const label=tmp?'Template':p.day?`Day ${p.day} · ${displayDate(p.day)}`:'Custom post';
 return `<article class="tile">
 <button class="opener" data-do="open:${p.id}" aria-label="${e((tmp?'Use ':'Open ')+p.title)}">
 <span class="art ${p.kind}" data-art="${i}">${p.clip?`<span class="count">${icon('play')} 0:${p.seconds}</span>`:n>1?`<span class="count">${icon('stack')} ${n}</span>`:''}</span>
 <span class="meta">${tmp?'Reusable template':label+' · '+e(p.format)} ${badge(p)}</span>
 <strong>${e(p.title)}</strong></button>
 <div class="actions">${tmp?btn('open:'+p.id,'Use template','add','secondary'):btn('open:'+p.id,p.clip?'View video':'Edit post',p.clip?'play':'edit','secondary',p.clip?'View video':'Edit post')+btn('copy:'+p.id,'','copy','square','Copy caption')+btn('get:'+p.id,'','download','square',p.clip?'Download MP4':n>1?'Download slides as ZIP':'Download image')}</div></article>`;
}
function list(){
 const items=tab==='Templates'?templates:tab==='Calendar'?posts.filter(p=>p.day):
 posts.filter(p=>(filter==='Saved'?!p.day:p.day&&(filter==='Video'?!!p.clip:filter===p.kind))&&[p.title,p.caption,p.format,p.status].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const grid=app.querySelector('#grid');
 if(tab==='Calendar'){
 grid.innerHTML=items.map((p,i)=>`<button data-do="open:${p.id}" class="row">
 <span class="date">${displayDate(p.day)}<small>Day ${p.day}</small></span><span data-art="${i}" class="mini"></span>
 <span class="desc"><small>${p.kind} · ${e(p.format)}</small>${e(p.title)}</span><span class="rowstate">${e(p.status)}</span>${icon('right')}</button>`).join('');
 }else grid.innerHTML=items.map(card).join('')||`<div class="empty">${query?'No matching posts.':"Create a post from one of your three templates."}${btn(query?'clear':'tab:Templates',query?'Clear search':'Browse templates')}</div>`;
 thumbs(items);
}
function layoutButton(){
 return btn('layout','',columns===1?'grid':'single','layout',columns===1?'Show two columns':'Show one column');
}
async function launchOverlay(){try{const m=await import('./studio.js');await m.openStudio()}catch(err){console.error(err);toast('Could not load the video editor. Reload and try again.')}}
function introPanel(){
 return `<section class="intro" aria-label="Reusable logo intro">
  <video playsinline muted controls preload="metadata" poster="/support/social/intro-poster.jpg" aria-label="Gridacre logo over footage" src="/support/social/gridacre-demo.mp4"></video>
  <div><h2>Gridacre logo intro</h2>
  <p>3 seconds · 1080 × 1920</p>
  <div class="sample-modes" role="group" aria-label="Preview background"><button type="button" aria-pressed="true" data-do="sample:demo">Footage</button><button type="button" aria-pressed="false" data-do="sample:intro">Black</button><button type="button" aria-pressed="false" data-do="sample:alpha">Alpha</button><button type="button" aria-pressed="false" data-do="sample:blue">Blue</button></div>
  <p>Try the transparent WebM first. If CapCut shows black or won’t import it, add the blue MP4 as an overlay. Use Chroma Key to select the blue.</p>
  <button class="launch-logo" data-do="overlay">Add logo to my video ↗</button>
  <div class="intro-links"><a data-do="intro:alpha" href="/support/social/gridacre-alpha.webm" download="gridacre-alpha.webm">${icon('download')}Alpha WebM</a>
  <a data-do="intro:blue" href="/support/social/gridacre-blue.mp4" download="gridacre-blue.mp4">${icon('download')}Blue MP4</a>
  <a data-do="intro:mov" href="/support/social/gridacre-overlay.mov" download="gridacre-overlay.mov">${icon('download')}ProRes MOV</a>
  <a data-do="intro:mp4" href="/support/social/gridacre-intro.mp4" download="gridacre-intro.mp4">${icon('download')}Black MP4</a></div>
  </div></section>`;
}
function home(){
 current=null;dirty=false;drawToken++;
 const tabs=['Library','Calendar','Templates'];
 app.innerHTML=`<div class="heading"><div><h1>Social media manager</h1><p>Instagram <span>·</span> 30 days <span>·</span> ${plan.filter(p=>p.kind==='Feed').length} feed posts <span>·</span> ${plan.filter(p=>p.kind==='Story').length} Stories</p></div>${btn('tab:Templates','New post','add','primary','New post')}</div>
 <div class="tabs">${tabs.map((v,i)=>btn('tab:'+v,v,['grid','calendar','template'][i],v===tab?'selected':'')).join('')}${tab==='Calendar'?'':layoutButton()}</div>
 <div class="tools">${tab==='Library'?`<div class="filter">${['Feed','Story','Video','Saved'].map((v,i)=>btn('filter:'+v,['Feed posts','Stories','Videos','My posts'][i],null,filter===v?'selected':'')).join('')}</div>
 <label class="search">${icon('search')}<input type="search" aria-label="Search posts" placeholder="Search posts" value="${e(query)}"></label>`:
 tab==='Calendar'?`<label class="start">Start date <input type="date" id="start" value="${start.content.date}" min="2000-01-01" max="2099-12-01"></label><p>${posts.filter(x=>x.day&&x.status==='Posted').length} of ${plan.length} marked posted</p>`:
 '<p>Choose a design to create a new post. Your originals stay here.</p>'}</div>
 ${tab==='Library'&&filter==='Video'?introPanel():''}
 <div id="grid" data-columns="${columns}" class="${tab==='Calendar'?'agenda':'gallery'}"></div>
 <footer>${preview?'Private preview · Changes stay in this browser.':'Admin only · Saved to your Gridacre workspace.'} Upload to Instagram manually.</footer>`;
 list();
}
const field=(key,label,v,max=80,rows=0)=>`<label>${label}${rows?`<textarea data-key="${key}" rows="${rows}" maxlength="${max}">${e(v)}</textarea>`:`<input data-key="${key}" maxlength="${max}" value="${e(v)}">`}</label>`;
function controls(){
 const s=current.slides[slide],layout=s.layout;
 const fields=layout==='team'?[['first','Name',45],['accent','Position',65],['body','Quote',175,3],['label','Section label',32]]:
 layout==='press'&&s.letter?[
  ['label','Document label',30],['timing','Release instructions',45],['date','Date and location',50],
  ['first','Headline',55],['accent','Headline in green',50],['body','Opening paragraph',190,4],
  ['detail','Details',260,5],['closing','Closing paragraph',165,4],['signer','Issued by',55],
  ['role','Title or department',65],['contact','Media contact',58],['website','Website',44]
 ]:
 layout==='press'?[['label','Label',30],['date','Release date',35],['first','Headline',45],['accent','Highlight',45],['body','Summary',175,3]]:
 layout==='article'?[['label','Section label',30],['first','Headline',40],['accent','Highlight',40],['body','Summary',85,3],['cta','Call to action',22]]:
 Object.keys(s).filter(k=>['first','accent','body'].includes(k)).map(k=>[k,{first:'Headline',accent:'Highlight',body:'Text'}[k],k==='body'?200:45,k==='body'?4:0]);
 const image=!s.letter&&['team','press','article'].includes(layout);
 return fields.length?`<section class="fields"><div class="line"><h2>${current.slides.length>1?'Frame '+(slide+1):'Artwork'}</h2>${btn('peek','Preview','photo','peek link')}</div>
 ${fields.map(([k,l,m,r])=>field('art.'+k,l,s[k],m,r)).join('')}
 ${image?`<div class="line"><label class="upload">${icon('photo')} ${photo?'Change photo':'Upload photo'}<input type="file" accept="image/jpeg,image/png,image/webp" id="upload"></label>${photo?btn('removePhoto','Remove') : ''}</div>
 ${photo?['x','y','zoom'].map((k,i)=>`<label>${['Horizontal position','Vertical position','Zoom'][i]}<input type="range" data-key="art.${k}" value="${Number(s[k])||(s[k]===0?0:i===2?100:50)}" min="${i===2?100:0}" max="${i===2?250:100}"></label>`).join(''):''}`:''}</section>`:'';
}
function openPost(p){
 scroll=window.scrollY;observer?.disconnect();
 current=structuredClone(p);playing=false;slide=0;dirty=false;photo=photoFor(p);
 if(templates.includes(p)){
  current.id='post-'+crypto.randomUUID();current.version=0;current.status='Draft';
 }
 editor();window.scrollTo(0,0);
}
function editor(){
 const p=current,n=p.slides.length;
 app.innerHTML=`<div class="editing">${btn('back',tab,'back','return')}<div class="push"></div><small id="state">${p.version?'Saved':p.day?'Original':'New draft'}</small>${btn('save','Save post','check','primary')}</div>
 <div class="workspace">
 <section class="visual">
 <div class="info">${e(p.kind==='Story'?'Instagram Story':'Instagram feed')} <span>1080 × ${height(p.kind)} px</span></div>
 <div id="preview" class="${p.kind}"></div>
 <div class="line paging"></div>
 <div class="line downloads">${p.clip?btn('movie','Download MP4','download','primary')+btn('image','Cover JPG','photo','secondary'):btn('image','Download image','download','primary')}${n>1?btn('zip','All '+n+' · ZIP','stack','secondary'):''}</div></section>
 <div class="settings"><h1>${e(p.format)}</h1>
 <p>${p.day?'Day '+p.day+' · '+displayDate(p.day)+' · ':''}${preview?'Drafts stay in this browser.':'Manual Instagram upload.'}</p>
 ${p.note?`<p class="hint">${e(p.note)}</p>`:''}
 ${p.prior?`<details class="prior"><summary>Earlier saved text</summary><p>${e(p.prior.caption)}</p>${p.prior.slides.map(sl=>`<p>${e([sl.first,sl.accent,sl.body].filter(Boolean).join(' '))}</p>`).join('')}</details>`:''}
 <section class="fields">${field('title','Post name',p.title,140)}
 <label>Status<select data-key="status">${['Draft','Ready','Posted'].map(x=>`<option ${x===p.status?'selected':''}>${x}</option>`).join('')}</select></label></section>
 <div id="artfields"></div>
 <section class="fields"><div class="line"><h2>Caption</h2>${btn('caption','Copy caption','copy','link')}</div>
 ${p.slides[0].letter?btn('toCaption','Use letter as caption','copy','secondary'):''}
 <textarea aria-label="Caption" data-key="caption" maxlength="2200" rows="8" placeholder="Write a caption…">${e(p.caption)}</textarea>
 <small id="chars">${p.caption.length} / 2,200</small>
 ${(p.links?.length?p.links:!p.day?['']:[]).map((v,i)=>`<div class="linkrow">${field('link.'+i,'Link'+(p.links?.length>1?' '+(i+1):''),v,420)}${btn('url:'+i,'','copy','square','Copy link')}</div>`).join('')}</section>
 <div class="line">${p.day?btn('reset','Restore original'):p.version?btn('delete','Delete post','','danger'):''}${btn('save','Save post','check','primary')}</div></div></div>`;
 const panel=app.querySelector('#preview');let start;
 panel.ontouchstart=evt=>start=evt.touches[0];
 panel.ontouchend=evt=>{const end=evt.changedTouches[0];if(start&&Math.abs(end.clientX-start.clientX)>Math.max(50,Math.abs(end.clientY-start.clientY)))changeSlide(end.clientX<start.clientX?1:-1)};
 changeSlide(0);
}
function changeSlide(by){
 const n=current.slides.length;slide=(slide+by+n)%n;
 app.querySelector('.paging').innerHTML=n>1?btn('prev','','left','square','Previous slide')+`<span>${slide+1} / ${n}</span>`+btn('next','','right','square','Next slide'):'';
 app.querySelector('#artfields').innerHTML=controls();draw();
}
async function draw(){
 const token=++drawToken,el=app.querySelector('#preview');
 try{
 const canvas=await render(current.slides[slide],current.kind,photo,810);
 canvas.setAttribute('aria-label',current.title+' preview');canvas.setAttribute('role','img');
 if(drawToken!==token)return;
 playing=false;
 el.replaceChildren(canvas);
 if(current.clip){
  el.insertAdjacentHTML('beforeend',btn('play','Play video · '+current.seconds+'s','play','watch'));
 }
 }catch(err){if(token===drawToken)el.textContent=err.message}
}


function play(){
 const panel=app.querySelector('#preview');
 const video=document.createElement('video');
 video.controls=true;video.playsInline=true;video.muted=true;
 video.setAttribute('aria-label',current.title);
 video.src='/support/social/'+current.clip+'.mp4';
 video.onerror=()=>{toast('Video unavailable. Try the MP4 download.');draw()};
 playing=true;++drawToken;
 panel.replaceChildren(video);
 panel.insertAdjacentHTML('beforeend',btn('cover','Show cover','photo','watch closeMovie'));
 video.play().catch(()=>{if(video.isConnected)toast('Use the player controls to play this video.')});
}
function changed(){
 dirty=true;app.querySelector('#state').textContent='Unsaved';
}
app.oninput=({target:t})=>{
 if(t.type==='search'){query=t.value;list();return}
 const key=t.dataset.key;if(!key)return;
 const [group,k]=key.split('.');
 if(group==='art'){
  const s=current.slides[slide];delete s.original;s[k]=t.type==='range'?+t.value:t.value;draw();
 }else if(group==='link'){current.links[k]=t.value}
 else current[key]=t.value;
 if(group==='caption')app.querySelector('#chars').textContent=t.value.length+' / 2,200';
 changed();
};
async function photoData(file){
 if(!['image/webp','image/jpeg','image/png'].includes(file.type)||file.size>20000000)throw Error('Choose a JPEG, PNG or WebP under 20 MB.');
 const img=new Image(),url=URL.createObjectURL(file);
 try{
  img.src=url;await img.decode();
  const el=document.createElement('canvas');
  const ratio=Math.min(1,1800/Math.max(img.width,img.height));
  el.width=Math.max(1,Math.round(img.width*ratio));el.height=Math.max(1,Math.round(img.height*ratio));
  el.getContext('2d').drawImage(img,0,0,el.width,el.height);
  for(let q=.93;q>.42;q-=.08){
   const jpg=el.toDataURL('image/jpeg',q);if(jpg.startsWith('data:image/jpeg')&&jpg.length<=1500000)return jpg;
  }
  throw Error('Choose a smaller photo.');
 }finally{URL.revokeObjectURL(url)}
}
function setPhoto(value){
 photo=value;current.hasPhoto=!!value;current.newPhoto=value;
 const s=current.slides[slide];delete s.original;delete s.x;delete s.y;delete s.zoom;
 changed();changeSlide(0);
}
async function task(action){
 if(busy)return;busy=true;app.inert=true;
 try{await action()}catch(err){toast(err.message)}finally{app.inert=false;busy=false}
}
app.onchange=({target:t})=>{
 if(t.id==='upload'&&t.files.length)task(async()=>setPhoto(await photoData(t.files[0])));
 if(t.id==='start')task(async()=>{
  if(!t.value||!t.validity.valid){t.value=start.content.date;return}
  const next={...start,content:{date:t.value}};
  try{next.version=(await store(next)).version;start=next;home();toast('Calendar updated.')}catch(err){t.value=start.content.date;throw err}
 });
};
async function save(){
 const {id,version,caption,title,status,format,slides,links,hasPhoto,newPhoto,note}=current;
 if(!title.trim())throw Error('Enter a post name.');
 const content={caption,title,status,format,slides,links,hasPhoto,note,edition:3,prior:current.prior};
 const result=await store({id,version,content,photo:newPhoto});
 current.version=result.version;
 if(preview)current.local=result.photo;
 delete current.newPhoto;
 const idx=posts.findIndex(p=>p.id===id);
 if(idx<0){posts.unshift(structuredClone(current));tab='Library';filter='Saved';query='';scroll=0}
 else posts[idx]=structuredClone(current);
 dirty=false;
 if(!version&&!current.day)editor();
 app.querySelector('#state').textContent='Saved';toast(preview?'Saved in this browser.':'Post saved.');
}
function leave(){
 if(dirty&&!confirm('Discard your unsaved edits?'))return;
 home();window.scrollTo(0,scroll);
}
function download(file,name){
 const a=document.createElement('a'),url=URL.createObjectURL(file);
 a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function get(p,all){
 const prefix='gridacre-'+(p.day?'day-'+String(p.day).padStart(2,'0')+'-':'')+(p.title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'post');
 const make=i=>exportSlide(p.slides[i],p.kind,p===current?photo:photoFor(p));
 if(all&&p.slides.length>1){
  toast('Preparing slides…');
  const files=[];
  for(let i=0;i<p.slides.length;i++)files.push([prefix+'-0'+(i+1)+'.jpg',await make(i)]);
  download(await archive(files),prefix+'.zip');toast('ZIP ready.');
 }else{
  const index=p===current?slide:0;
  download(await make(index),prefix+(p.slides.length>1?'-0'+(index+1):'')+'.jpg');
 }
}
async function copy(value,label){
 if(!value?.trim())throw Error('Add a '+label+' first.');
 try{await navigator.clipboard.writeText(value)}
 catch{
  const area=document.createElement('textarea');area.value=value;area.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(area);
  area.select();area.setSelectionRange(0,value.length);
  const done=document.execCommand('copy');area.remove();if(!done){prompt('Copy '+label,value);return}
 }
 toast(label==='link'?'Link copied.':'Caption copied.');
}
async function movie(p){
 const res=await fetch('/support/social/'+p.clip+'.mp4');
 if(!res.ok||!res.headers.get('content-type')?.startsWith('video/mp4'))throw Error('Unable to download this video. Try again.');
 download(await res.blob(),'gridacre-'+p.clip+'.mp4');
}
app.onclick=event=>{
 const action=event.target.closest('[data-do]')?.dataset.do;
 if(!action||busy)return;
 const [a,key]=action.split(':'),p=posts.find(p=>p.id===key)||templates.find(p=>p.id===key);
 if(a==='toCaption'){
  if(current.caption.trim()&&!confirm('Replace the caption with your current letter?'))return;
  const s=current.slides[0],join=(...a)=>a.filter(Boolean).join(' ');
  const caption=[join(s.first,s.accent),s.date,s.body,s.detail,s.closing,[s.signer,s.role,s.contact,s.website].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
  const area=app.querySelector('[data-key="caption"]');area.value=caption;area.dispatchEvent(new Event('input',{bubbles:true}));return;
 }
 if(a==='overlay')return launchOverlay();
 if(a==='sample'){
  const video=app.querySelector('.intro video');
  for(const button of app.querySelectorAll('.sample-modes button'))button.setAttribute('aria-pressed',String(button.dataset.do===action));
  video.removeAttribute('poster');
  video.classList.toggle('alpha',key==='alpha');
  video.src='/support/social/gridacre-'+(key==='alpha'?'alpha.webm':key+'.mp4');
  video.setAttribute('aria-label','Gridacre logo · '+({demo:'footage',intro:'black',alpha:'transparent',blue:'blue screen'})[key]);
  video.play().catch(e=>{if(e.name!=='AbortError')toast(key==='alpha'?'This browser may not support VP9. Try Blue MP4.':'Tap play to preview the logo.')});
  return;
 }
 if(a==='intro'){
  event.preventDefault();
  const file=event.target.closest('a[download]').download;
  return task(async()=>{
   const res=await fetch('/support/social/'+file);
   if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('Could not download the logo intro.');
   download(await res.blob(),file);
  });
 }
 if(a==='layout'){
  columns=columns===1?2:1;
  app.querySelector('#grid').dataset.columns=columns;
  app.querySelector('.layout').outerHTML=layoutButton();
  app.querySelector('.layout').focus({preventScroll:true});
  return;
 }
 if(a==='tab'){tab=key;query='';home();return}
 if(a==='filter'||a==='clear'){filter=key||filter;query='';home();return}
 if(a==='retry')return init();
 if(a==='open')return openPost(p);
 if(a==='prev'||a==='next')return changeSlide(a==='next'?1:-1);
 if(a==='back')return leave();
 if(a==='removePhoto')return setPhoto(null);
 if(a==='reset'&&confirm('Restore the original artwork and caption? Save to keep this change.')){
  current={...structuredClone(plan.find(p=>p.id===current.id)),prior:current.prior,status:current.status,version:current.version,newPhoto:null};slide=0;photo=null;editor();changed();return
 }
 if(a==='copy'||a==='caption'||a==='url'){
  copy(a==='url'?current.links[+key]:(p||current).caption,a==='url'?'link':'caption').catch(err=>toast(err.message));return
 }
 if(a==='peek'){const editor=app.querySelector('#preview');editor.scrollIntoView({block:'center',behavior:'smooth'});return}
 if(a==='play')return play();
 if(a==='cover')return draw();
 if(a==='movie'||(a==='get'&&p.clip))return task(()=>movie(p||current));
 if(a==='get'||a==='zip'||a==='image')return task(()=>get(p||current,a!=='image'));
 if(a==='save')return task(save);
 if(a==='delete'&&confirm('Delete this saved copy? The template will stay available.'))task(async()=>{
  await store({id:current.id,version:current.version,remove:true});posts=posts.filter(x=>x.id!==current.id);dirty=false;leave();toast('Post deleted.')
 });
};
document.addEventListener('keydown',ev=>{
 if(!current||busy||ev.target.matches('input,textarea,select'))return;
 if(playing&&ev.key==='Escape'){draw();return}
 if(ev.key==='Escape')leave();
 if(current.slides.length>1&&['ArrowLeft','ArrowRight'].includes(ev.key))changeSlide(ev.key==='ArrowLeft'?-1:1);
});
document.addEventListener('click',ev=>{if(!ev.target.closest('details'))document.querySelector('details').open=false});
window.onbeforeunload=ev=>{if(dirty){ev.preventDefault();ev.returnValue=''}};
init();
