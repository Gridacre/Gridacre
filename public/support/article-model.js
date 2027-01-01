// The editor and public renderer share this format. Never store or render arbitrary markup.
export const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const e=escape;
export const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const slugify=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,100).replace(/^-|-$/g,'');
export function videoURL(link){
  try{
    const u=new URL(link),host=u.hostname.replace(/^(www|m)\./,'');
    if(host==='vimeo.com' && /^\/\d+$/.test(u.pathname))return 'https://player.vimeo.com/video'+u.pathname;
    const id=host==='youtu.be'?u.pathname.slice(1):host==='youtube.com'?u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]:'';
    if(id && /^[\w-]{11}$/.test(id))return 'https://www.youtube-nocookie.com/embed/'+id;
  }catch{}
  return '';
}
export const allowedLink=value=>typeof value==='string'&&/^(https?:\/\/|mailto:|\/(?![\\/]))[^\s\\]+$/i.test(value);
export const empty=()=>({title:'',subtitle:'',cover:'',alt:'',thumbnail:'',author:'',portrait:'',bio:'',category:'',tags:'',slug:'',minutes:'',seo:'',description:'',social:'',related:[],blocks:[{type:'p',runs:[]}]});
export const status=r=>!r.release?'Draft':Date.parse(r.publish_at)>Date.now()?'Scheduled':'Published';
export const date=value=>new Date(value).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
export const reading=d=>Number(d.minutes)||Math.max(1,Math.ceil(d.blocks.map(b=>b.runs?.map(r=>r.text).join('')||b.rows?.flat().join(' ')||'').join(' ').trim().split(/\s+/).length/220));
export function validate(d,publish=false){
  const check=(ok,text='Invalid article data.')=>{if(!ok)throw Error(text)};
  const text=(s,n=2000)=>typeof s==='string'&&s.length<=n&&!s.includes('\0');
  check(d && Object.keys(d).every(k=>Object.hasOwn(empty(),k)));
  for(const key of Object.keys(empty()))if(!['blocks','related'].includes(key))check(text(d[key]),'Check the '+key+' field.');
  check(d.title.length<=240&&d.slug.length<=100&&(!d.slug||slugify(d.slug)===d.slug),'Use letters, numbers and hyphens in the URL.');
  check(!d.minutes||/^[1-9]\d{0,2}$/.test(d.minutes),'Enter a whole reading time in minutes.');
  check(Array.isArray(d.related)&&d.related.every(id=>uuid.test(id)));
  const image=src=>check(uuid.test(src),'Choose an uploaded image.');
  for(const k of ['cover','portrait','social','thumbnail'])if(d[k])image(d[k]);
  check(Array.isArray(d.blocks)&&d.blocks.length<=1000);
  let content=false;
  for(const b of d.blocks){
    if(b.type==='image'){image(b.src);check(text(b.alt)&&text(b.caption));content=true}
    else if(b.type==='video'){check(videoURL(b.url),'Use a YouTube or Vimeo video link.');content=true}
    else if(b.type==='table'){check(Array.isArray(b.rows)&&b.rows.length&&b.rows.every(row=>Array.isArray(row)&&row.length&&row.every(x=>text(x))));content=true}
    else{
      check(['p','h2','h3','blockquote','ul','ol'].includes(b.type)&&Array.isArray(b.runs));
      for(const r of b.runs){check(text(r.text,100000)&&(!r.link||allowedLink(r.link)),'Check your text or links.');if(r.text.trim())content=true}
    }
  }
  if(publish)check(d.title.trim()&&d.slug&&content,'Add a title, a URL and article content before publishing.');
  return d;
}
export function images(d){return [d.cover,d.thumbnail,d.portrait,d.social,...d.blocks.filter(b=>b.type==='image').map(b=>b.src)].filter(Boolean)}
export function inline(runs){
  return runs.map(r=>{
    let t=e(r.text).replace(/\n/g,'<br>');
    if(r.bold)t='<strong>'+t+'</strong>';
    if(r.italic)t='<em>'+t+'</em>';
    if(allowedLink(r.link))t=`<a href="${e(r.link)}">${t}</a>`;
    return t;
  }).join('');
}
export function renderBlock(b,media){
  if(b.type==='image')return `<figure><img loading="lazy" src="${e(media(b.src))}" alt="${e(b.alt)}"><figcaption>${e(b.caption)}</figcaption></figure>`;
  if(b.type==='video')return `<iframe loading="lazy" title="Article video" src="${e(videoURL(b.url))}" allowfullscreen></iframe>`;
  if(b.type==='table')return '<div class="scroll"><table>'+b.rows.map((row,i)=>'<tr>'+row.map(x=>i?'<td>'+e(x)+'</td>':'<th>'+e(x)+'</th>').join('')+'</tr>').join('')+'</table></div>';
  if(['ul','ol'].includes(b.type)){
    const lines=[[]];
    for(const r of b.runs)r.text.split('\n').forEach((text,i)=>{if(i)lines.push([]);lines.at(-1).push({...r,text})});
    return `<${b.type}>${lines.map(line=>'<li>'+inline(line)+'</li>').join('')}</${b.type}>`;
  }
  return ['p','h2','h3','blockquote'].includes(b.type)?`<${b.type}>${inline(b.runs)}</${b.type}>`:'';
}
export function reader(d,when,media,related=[],preview=false){
  const image=(src,alt='')=>src?`<img src="${e(media(src))}" alt="${e(alt)}">`:'';
  const header=`<header><a href="/"><img src="/assets/gridacre-wordmark-dark.webp" alt="Gridacre"></a><a href="/articles/">Articles</a></header>`;
  const cards=related.map(r=>`<a class="story" href="/articles/${e(r.slug)}/">${image(r.thumbnail||r.cover,r.alt)}<small>${e(r.category)} · ${reading(r)} min read</small><h3>${e(r.title)}</h3></a>`).join('');
  return header+(d?`<main><article><small>${e(d.category||'Gridacre')} · ${e(date(when))} · ${reading(d)} min read</small>
  <h1>${e(d.title||'Untitled article')}</h1><p class="dek">${e(d.subtitle)}</p>
  <div class="author">${image(d.portrait)}${e(d.author||'Gridacre')}</div>
  <div class="hero">${image(d.cover,d.alt)}</div>
  ${d.blocks.map(b=>renderBlock(b,media)).join('')}
  ${d.tags?'<div class="tags">'+d.tags.split(',').filter(x=>x.trim()).map(x=>'<span>'+e(x.trim())+'</span>').join('')+'</div>':''}
  ${d.bio?`<div class="author">${image(d.portrait)}<div><b>${e(d.author||'Gridacre')}</b><p>${e(d.bio)}</p></div></div>`:''}</article>
  ${cards?'<h2>Related articles</h2><div class="stories">'+cards+'</div>':''}</main>`:
  `<main><h1>Articles</h1><div class="stories">${cards||'<p>No articles published yet.</p>'}</div></main>`)
  .replace(/<a /g,preview?'<a tabindex="-1" ':'<a ');
}
