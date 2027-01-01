import {escape as e,empty,validate,status,slugify,reading,date,inline,renderBlock,allowedLink,videoURL,reader} from './article-model.js';
const $=s=>document.querySelector(s), app=$('#editor'), panel=$('#panel'), bar=$('#barActions');
const paths={
 add:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',back:'m10 5-7 7 7 7M3 12h18',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',list:'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',off:'M3 3l18 18M9 5q7-2 13 7l-3 4M6 7l-4 5q7 10 15 6M10 10q-2 4 4 4',
 edit:'m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6',
 clock:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 7v5l3 2',more:'M5 12h.1M12 12h.1M19 12h.1',
 image:'M3 4h18v16H3zM3 17l6-7 5 6 3-3 4 4M16 8h.1',video:'M2 5h13v14H2zM15 10l7-4v12l-7-4',
 table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',link:'M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l3-3M16 13l3-3a4 4 0 0 0-6-6l-3 3',
 desktop:'M2 4h20v13H2zM12 17v4M8 21h8',phone:'M6 2h12v20H6zM11 19h2',settings:'M3 7h6m4 0h8M3 17h10m4 0h4M9 5h4v4H9zM13 15h4v4h-4z',
 remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',send:'M3 10l18-7-7 18-3-8zM11 13 21 3',
 copy:'M9 9h12v12H9zM15 6V3H3v12h3',ul:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1'
};
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}" ${name==='more'?'style="stroke-width:3.7"':''}/></svg>`;
const button=(cmd,text,ic='',style='',label='')=>`<button type="button" data-cmd="${cmd}" class="${style}" ${label?'title="'+e(label)+'" aria-label="'+e(label)+'"':''}>${ic?icon(ic):''}${text}</button>`;
const tool=(cmd,ic,label)=>button(cmd,'',ic,'square',label);
const close=tool('close','close','Close');
let rows=[],enabled=false,filter='All',view='grid',query='',row,d,dirty=false,locked=false,notify,section='Story';
const media=id=>window.articlePreview?.url(id)||'/admin/articles?image='+encodeURIComponent(id);
async function api(input,file){
  if(window.articlePreview)return window.articlePreview.request(input,file);
  const response=await fetch('/admin/articles?'+(file?'upload':'data'),input||file?{method:'POST',headers:{'Content-Type':file?file.type:'application/json'},body:file||JSON.stringify(input)}:{});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||'Could not open Article manager. Check your sign-in and Supabase setup.');
  return data;
}
function toast(text){
  clearTimeout(notify);
  const el=panel.open?panel.querySelector('.notice'):$('#toast');
  el.textContent=text;notify=setTimeout(()=>el.textContent='',4300);
}
function dialog(title,body,style=''){
  panel.className=style;
  panel.innerHTML=`<header><h2>${e(title)}</h2>${close}</header>${body}<div role="alert" class="notice"></div>`;
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
}
function card(r){
  const a=r.draft,s=status(r),pic=a.thumbnail||a.cover;
  return `<article class="card"><button class="open" data-cmd="open:${r.id}">
    <div class="photo">${pic?`<img src="${e(media(pic))}" alt="">`:icon('image')}<span class="badge ${s}">${s}</span></div>
    <div class="info"><small><span>${e(a.category||'Uncategorized')}</span><i></i>${reading(a)} min read</small><h2>${e(a.title||'Untitled article')}</h2>
    <footer>${icon('clock')}${s==='Draft'?'Edited ':s==='Scheduled'?'Scheduled for ':''}${date(s==='Draft'?r.updated_at:r.publish_at)}</footer></div></button>
    ${tool('options:'+r.id,'more','Options for '+(a.title||'Untitled article'))}</article>`;
}
function results(){
  const show=rows.filter(r=>(filter==='All'||status(r)===filter)&&[r.draft.title,r.draft.tags,r.draft.category,r.draft.author].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
  $('#results').className=view;
  $('#results').innerHTML=show.map(card).join('')||`<section class="empty">${icon('edit')}<h2>${rows.length?'No matching articles':'Write your first article'}</h2>${rows.length?button('reset','Clear filters'):button('new','New article','add','primary')}</section>`;
}
function library(){
  row=d=null;dirty=false;bar.innerHTML='';
  app.innerHTML=`<section class="heading"><h1>Articles</h1>
    <button class="visibility" role="switch" aria-checked="${enabled}" aria-label="Show Articles on the website" data-cmd="visibility">${icon(enabled?'eye':'off')}${enabled?'Visible on website':'Hidden from website'}<span></span></button>
    ${button('new','New article','add','primary')}</section>
    <div class="tools"><nav class="tabs">${['All','Draft','Scheduled','Published'].map(s=>button('filter:'+s,(s==='Draft'?'Drafts':s)+' <b>'+rows.filter(r=>s==='All'||status(r)===s).length+'</b>','',filter===s?'on':'')).join('')}</nav>
    <label class="search">${icon('search')}<input type="search" aria-label="Search articles" placeholder="Search articles" value="${e(query)}"></label>
    <div class="modes">${['grid','list'].map(s=>button('view:'+s,'',s,view===s?'on':'',s+' view')).join('')}</div></div><div id="results"></div>`;

  $('.search input').oninput=ev=>{query=ev.target.value;results()};
  results();
}
async function start(){
  try{({enabled,rows}=await api());library();
    if(window.articlePreview&&location.hash==='#write')openRow(rows[0]);
  }catch(err){app.innerHTML='<p>'+e(err.message)+'</p>'+button('retry','Retry')}
}
function openRow(r){
  panel.close();
  row=r||{id:crypto.randomUUID(),version:0,draft:empty()};
  d=structuredClone(row.draft);dirty=false;section='Story';
  compose();window.scrollTo(0,0);
}
function field(key,title,type='text',hint=''){
  return `<label>${title}${type==='textarea'?`<textarea data-key="${key}" rows="3">${e(d[key])}</textarea>`:`<input data-key="${key}" type="${type}" value="${e(d[key])}" placeholder="${e(hint)}">`}</label>`;
}
function upload(key,label){
  return `<div class="upload">${d[key]?`<img src="${e(media(d[key]))}" alt="">`:''}${button('image:'+key,label,'image')}${d[key]?tool('clear:'+key,'close','Remove image'):''}</div>`;
}
function settings(){
  const fields=section==='Story'?field('category','Category','text','e.g. Solar energy')+field('tags','Tags, separated by commas')+field('minutes','Reading time in minutes','number','Automatic · '+reading(d))+field('alt','Cover image description')+upload('thumbnail','Thumbnail'):
    section==='Author'?field('author','Author name','text','Gridacre')+upload('portrait','Author photo')+field('bio','Author biography','textarea'):
    section==='Search'?field('slug','Article URL · /articles/','text',slugify(d.title))+field('seo','SEO title','text',d.title)+field('description','Meta description','textarea')+upload('social','Social sharing image'):
    rows.filter(r=>r.id!==row.id).map(r=>`<label class="check"><input type="checkbox" data-related="${r.id}" ${d.related.includes(r.id)?'checked':''}>${e(r.draft.title||'Untitled article')}</label>`).join('')||'<p>Create another article to link it here.</p>';
  dialog('Article settings',`<nav class="tabs">${['Story','Author','Search','Related'].map(k=>button('section:'+k,k,'',section===k?'on':'')).join('')}</nav><section class="fields">${fields}</section>${button('close','Done','','primary')}`);
}
function renderEditorBlock(b,i){
  const field= b.runs?`<div contenteditable="true" data-body role="textbox" aria-multiline="true" aria-label="Text block ${i+1}" class="text ${b.type}" data-placeholder="Start writing…">${inline(b.runs)}</div>`:
    b.type==='image'?`<img src="${e(media(b.src))}" alt=""><input placeholder="Image description" aria-label="Image description" data-part="alt" value="${e(b.alt)}"><input placeholder="Caption" aria-label="Caption" data-part="caption" value="${e(b.caption)}">`:
    b.type==='table'?`<div class="scroll"><table>${b.rows.map((r,y)=>'<tr>'+r.map((cell,x)=>`<td><input aria-label="Row ${y+1} column ${x+1}" data-cell="${y}:${x}" value="${e(cell)}"></td>`).join('')+'</tr>').join('')}</table></div>${button('tableRow','Row','add')}${button('tableColumn','Column','add')}`:
    renderBlock(b,media);
  return `<section class="block" data-index="${i}"><div class="content">${field}</div><div class="block-tools">${tool('up','up','Move up')}${tool('down','down','Move down')}${tool('remove','remove','Remove block')}</div></section>`;
}
let active=0;
function blocks(focus){
  $('#blocks').innerHTML=d.blocks.map(renderEditorBlock).join('');
  if(focus!=null){
    active=focus;
    const node=$('[data-index="'+focus+'"]');
    node?.querySelector('[data-body],input')?.focus();
    node?.scrollIntoView({block:'nearest'});
  }
}
function compose(){
  active=0;
  app.innerHTML=`<div class="editbar">${button('back','Articles','back')}<span id="saveStatus">${status(row)}</span>
    ${button('settings','Settings','settings','settings','Article settings')}${button('preview','Preview','eye','preview','Preview article')}
    ${button('save','Save draft','','secondary')}${button('publishMenu',row.release?'Update':'Publish','send','primary')}</div>
    <div class="paper"><div id="cover"></div>
    <textarea rows="1" aria-label="Article title" class="title" data-key="title" placeholder="Article title" maxlength="240">${e(d.title)}</textarea>
    <textarea rows="1" aria-label="Subtitle" class="subtitle" data-key="subtitle" placeholder="Add a subtitle">${e(d.subtitle)}</textarea>
    <div class="toolbar">${[['p','¶','Paragraph'],['h2','H2','Heading'],['h3','H3','Subheading'],['bold','<b>B</b>','Bold'],['italic','<em>I</em>','Italic'],['blockquote','“','Quote'],['ol','1.','Numbered list']].map(([k,t,l])=>button('format:'+k,t,'','square',l)).join('')}${tool('format:ul','ul','Bulleted list')}${tool('link','link','Add link')}${tool('image:block','image','Insert image')}${tool('video','video','Insert video')}${tool('table','table','Insert table')}</div>
    <div id="blocks"></div>${button('add','Paragraph','add','addParagraph')}</div>`;
  cover();
  blocks();
  app.querySelectorAll('textarea').forEach(fit);
  $('.toolbar').onmousedown=ev=>ev.preventDefault();
}
function cover(){
  $('#cover').innerHTML=d.cover?`<img src="${e(media(d.cover))}" alt="">${button('image:cover','Replace','image')}${tool('clear:cover','close','Remove cover')}`:button('image:cover','Add cover image','image');
}
function fit(el){el.style.height='auto';el.style.height=el.scrollHeight+2+'px'}
function changed(){dirty=true;$('#saveStatus').textContent='Unsaved'}
function runs(el){
  const out=[];
  function visit(n,style){
    if(n.nodeType===3){out.push({...style,text:n.nodeValue});return}
    const tag=n.tagName;
    if(tag==='BR'||(['DIV','P'].includes(tag)&&out.length))out.push({text:'\n'});
    const next={...style};
    if(tag==='STRONG'||tag==='B')next.bold=true;
    if(tag==='EM'||tag==='I')next.italic=true;
    if(tag==='A'&&allowedLink(n.getAttribute('href')))next.link=n.getAttribute('href');
    n.childNodes.forEach(c=>visit(c,next));
  }
  el.childNodes.forEach(n=>visit(n,{}));return out;
}
function add(b){
  const i=Math.min(active+1,d.blocks.length);
  d.blocks.splice(i,0,b);blocks(i);changed();
}
function preview(){
  dialog('Preview',`<div class="devices">${tool('desktop','desktop','Desktop')+tool('phone','phone','Mobile')}</div><iframe title="Article preview"></iframe>`,'reader');
  const linked=d.related.map(id=>rows.find(r=>r.id===id)?.draft).filter(Boolean);
  const frame=panel.querySelector('iframe');
  frame.srcdoc=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/support/article-reader.css"><body class="preview">${reader(d,row.publish_at||new Date(),media,linked,true)}</body>`;
}
function chooser(key){
  const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    const target=d;
    try{
      if(file.size>4194304)throw Error('Choose an image under 4 MB.');
      const check=await createImageBitmap(file);check.close();
      toast('Uploading image…');
      const result=await api(null,file);
      if(target!==d)return;
      if(key==='block')add({type:'image',src:result.id,alt:'',caption:''});
      else{d[key]=result.id;changed();if(key==='cover')cover();else settings()}
      toast('Image added');
    }catch(err){toast(err.message)}
  };
  input.click();
}
function options(r){
  row=r;
  dialog(r.draft.title||'Untitled article',`<div class="options">${button('open:'+r.id,'Edit article','edit')}${button('duplicate','Duplicate as draft','copy')}${r.release?button('unpublish',status(r)==='Scheduled'?'Cancel schedule':'Unpublish','off'):''}${button('delete','Delete article','remove','danger')}</div>`);
}
function publishMenu(){
  const scheduled=status(row)==='Scheduled';
  const stamp=new Date(row.publish_at||Date.now());
  const local=new Date(stamp-stamp.getTimezoneOffset()*60000).toISOString().slice(0,16);
  dialog('Publication',`<div class="fields">${field('slug','Article URL · /articles/','text',slugify(d.title))}
    <label>Publication date and time<input id="when" type="datetime-local" value="${local}"></label>
    <small>${Intl.DateTimeFormat().resolvedOptions().timeZone} · Choose a future time to schedule.</small>
    <p>${enabled?'Articles are visible on the website.':'Articles are hidden. Publishing here will not turn on public access.'}${status(row)==='Published'?' Scheduling replaces the live copy and hides it until then.':''}</p>
    ${button('release',scheduled?'Schedule':'Publish','send','primary')}${scheduled?button('now','Publish now'):''}</div>`);
  $('#when').oninput=()=>panel.querySelector('[data-cmd=release]').textContent=new Date($('#when').value)>new Date()?'Schedule':'Publish';
}
async function save(action,when){
  const draft=structuredClone(d);
  if(['publish','schedule'].includes(action)){
    draft.slug=slugify(draft.slug||draft.title);
    validate(draft,true);
  }else if(action==='save')validate(draft);
  const saved=await api({action,id:row.id,version:row.version,draft,when});
  rows=rows.filter(r=>r.id!==row.id);
  if(action!=='delete')rows.unshift(saved);
  panel.close();
  if(action==='save'){
    row=saved;dirty=false;$('#saveStatus').textContent='Draft saved';toast('Draft saved');return;
  }
  filter='All';query='';library();
  toast({publish:enabled?'Article published':'Published · website hidden',schedule:'Article scheduled',delete:'Article deleted',unpublish:'Moved to drafts'}[action]);
}
let range;
async function command(cmd,target){
  const [k,arg]=cmd.split(':');
  const i=Number(target.closest('[data-index]')?.dataset.index??active);
  switch(k){
  case 'retry':return start();
  case 'new':return openRow();
  case 'open':return openRow(rows.find(r=>r.id===arg));
  case 'filter':filter=arg;return library();
  case 'view':view=arg;return library();
  case 'reset':query='';filter='All';return library();
  case 'options':return options(rows.find(r=>r.id===arg));
  case 'visibility':return dialog(enabled?'Hide Articles?':'Show Articles on the website?',`<p>${enabled?'Readers will lose access to all article links. Your work stays saved.':'Published articles will be available immediately. Scheduled posts appear at their chosen time. Drafts stay private.'}</p>${window.articlePreview?'<p>This private preview changes only this browser.</p>':''}${button('toggle',enabled?'Hide Articles':'Enable Articles','','primary')}`);
  case 'toggle':enabled=(await api({action:'visibility',enabled:!enabled})).enabled;panel.close();return library();
  case 'duplicate':{const a=structuredClone(row.draft);a.slug='';a.title+=' (copy)';openRow();d=a;compose();return changed()}
  case 'back':if(!dirty)return library();return dialog('Discard unsaved edits?',button('discard','Discard changes','','danger')+button('close','Keep writing'));
  case 'discard':panel.close();return library();
  case 'close':return panel.close();
  case 'delete':return dialog('Delete article permanently?',`<p>${e(row.draft.title)} will be removed from the library and website.</p>${button('confirmDelete','Delete permanently','','danger')}`);
  case 'confirmDelete':return save('delete');
  case 'unpublish':return save('unpublish');
  case 'settings':return settings();
  case 'section':section=arg;return settings();
  case 'save':return save('save');
  case 'publishMenu':return publishMenu();
  case 'release':{const time=new Date($('#when').value);if(!Number.isFinite(+time))throw Error('Choose a valid date.');return save(time>Date.now()?'schedule':'publish',time.toISOString())}
  case 'now':return save('publish');
  case 'preview':return preview();
  case 'phone':case 'desktop':panel.querySelector('iframe').style.width=k==='phone'?'375px':'100%';return;
  case 'image':return chooser(arg);
  case 'clear':d[arg]='';changed();return arg==='cover'?cover():settings();
  case 'add':return add({type:'p',runs:[]});
  case 'format':{
    const item=d.blocks[i],node=$('[data-index="'+i+'"] [data-body]');
    if(!node){toast('Select a text block first.');return}
    if(['bold','italic'].includes(arg)){node.focus();document.execCommand(arg);return}
    item.type=arg;node.className='text '+arg;node.focus();return changed();
  }
  case 'link':case 'video':{
    const link=k==='link';
    const sel=getSelection();
    if(link){
      if(!sel.rangeCount||sel.isCollapsed||!sel.anchorNode.parentElement.closest('[data-body]'))throw Error('Select the text you want to link first.');
      range=sel.getRangeAt(0).cloneRange();
    }
    dialog(link?'Add link':'Embed video',`<label>${link?'Destination URL':'YouTube or Vimeo URL'}<input id="url" placeholder="https://" type="url"></label>${button(link?'applyLink':'applyVideo','Insert','','primary')}`);return;
  }
  case 'applyLink':{
    const url=$('#url').value;if(!allowedLink(url))throw Error('Enter a valid link.');
    panel.close();const sel=getSelection();sel.removeAllRanges();sel.addRange(range);document.execCommand('createLink',false,url);return;
  }
  case 'applyVideo':{
    const url=$('#url').value;if(!videoURL(url))throw Error('Use a YouTube or Vimeo URL.');
    panel.close();return add({type:'video',url});
  }
  case 'table':return add({type:'table',rows:[['Heading','Heading'],['',''],['','']]});
  case 'tableRow':case 'tableColumn':{
    const cells=d.blocks[i].rows;
    k==='tableRow'?cells.push(cells[0].map(()=>'')):cells.forEach(r=>r.push(''));blocks(i);return changed();
  }
  case 'up':case 'down':case 'remove':{
    const j=k==='remove'?i:i+(k==='up'?-1:1);
    if(j<0||j>=d.blocks.length)return;
    const [b]=d.blocks.splice(i,1);if(k!=='remove')d.blocks.splice(j,0,b);
    if(!d.blocks.length)d.blocks=empty().blocks;
    blocks(Math.min(j,d.blocks.length-1));return changed();
  }
  }
}
document.addEventListener('click',async ev=>{
  if(ev.target.closest('[data-body] a'))ev.preventDefault();
  const target=ev.target.closest('[data-cmd]');if(!target||locked)return;
  locked=true;
  const cmd=target.dataset.cmd;
  const busy=['save','release','now','confirmDelete','toggle','unpublish'].includes(cmd);
  if(busy){target.setAttribute('aria-busy','true');app.inert=true}
  try{await command(cmd,target)}catch(err){toast(err.message)}finally{locked=false;app.inert=false;target.removeAttribute('aria-busy')}
});
document.addEventListener('focusin',ev=>{const b=ev.target.closest('[data-index]');if(b)active=Number(b.dataset.index)});
document.addEventListener('input',ev=>{
  const t=ev.target;
  if(!d)return;
  if(t.dataset.key){
    d[t.dataset.key]=t.value;if(t.matches('.paper textarea'))fit(t);
  }else if(t.dataset.related){
    d.related=t.checked?[...d.related,t.dataset.related]:d.related.filter(id=>id!==t.dataset.related);
  }else if(t.closest('[data-index]')){
    const b=d.blocks[Number(t.closest('[data-index]').dataset.index)];
    if(t.matches('[data-body]'))b.runs=runs(t);
    if(t.dataset.part)b[t.dataset.part]=t.value;
    if(t.dataset.cell){const [y,x]=t.dataset.cell.split(':');b.rows[y][x]=t.value}
  }else return;
  changed();
});
document.addEventListener('paste',ev=>{if(ev.target.closest('[data-body]')){ev.preventDefault();document.execCommand('insertText',false,ev.clipboardData.getData('text/plain'))}});
app.ondrop=ev=>ev.preventDefault();
app.onkeydown=ev=>{
  if(ev.key==='Enter'&&ev.target.matches('[data-body]')&&!ev.shiftKey&&!['ul','ol'].includes(d.blocks[active].type)){
    ev.preventDefault();add({type:'p',runs:[]});
  }
};
window.onbeforeunload=ev=>{if(dirty){ev.preventDefault();ev.returnValue=''}};
start();
