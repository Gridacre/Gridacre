// Previews and downloads use the same 1080 px coordinate system.
const base='/support/social/';
const images=new Map();
export const source=name=>/^[a-z0-9-]+\.jpg$/.test(name)?base+name:
 /^[a-z0-9-]+$/.test(name)?'/assets/'+name+'.webp':'';
function load(url){
 if(!url)throw Error('Missing artwork.');
 if(!images.has(url)){
  const image=new Image();
  const result=new Promise((resolve,reject)=>{
   image.onload=()=>resolve(image);
   image.onerror=()=>{images.delete(url);reject(Error('Image unavailable. Check your connection and try again.'))};
  });
  image.src=url;
  images.set(url,result);
  if(images.size>10)images.delete(images.keys().next().value);
 }
 return images.get(url);
}
const fonts=Promise.all([400,500].map(weight=>document.fonts.load(weight+' 42px Sequel')));
export const height=kind=>kind==='Story'?1920:1350;
export function original(s){return s.original|| (s.layout==='art'?s.img:null)}
export async function render(s,kind,photo,width=1080){
 const canvas=document.createElement('canvas'),H=height(kind),story=H===1920;
 canvas.width=width;canvas.height=Math.round(width*H/1080);
 const c=canvas.getContext('2d',{alpha:false});c.scale(width/1080,width/1080);
 c.imageSmoothingQuality='high';
 const art=original(s);
 if(art){
  c.drawImage(await load(source(art)),0,0,1080,H);return canvas;
 }
 const light=s.layout==='article'||s.letter||s.light;
 const imgURL=photo||(s.img==='gridacre-mark'?'/assets/gridacre-mark.png':source(s.img==='checklist'?'wealth-boardroom':s.img));
 const [logo,img]=await Promise.all([load(source('gridacre-wordmark-'+(light?'dark':'light'))),load(imgURL),fonts]);
 const ink=light?'#082f27':'#fcfcf7',accent=light?'#497b33':'#b3ee76',muted=light?'#284b3a':'#dadecb';
 const bg=c.createLinearGradient(900,0,480,H);bg.addColorStop(0,'#103e31');bg.addColorStop(1,'#091a15');
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function round(x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function cover(x,y,w,h){
  const iw=img.naturalWidth,ih=!photo&&s.img==='field.jpg'?795:img.naturalHeight;
  const zoom=photo?(s.zoom||100)/100:1;
  const scale=Math.max(w/iw,h/ih)*zoom;
  c.drawImage(img,(iw-w/scale)*(s.x??50)/100,(ih-h/scale)*(s.y??50)/100,w/scale,h/scale,x,y,w,h);
 }
 function font(size,weight=400){
  c.font=weight+' '+size+'px Sequel,Arial,sans-serif';
  if('letterSpacing' in c)c.letterSpacing=(size>60?-size*.014:0)+'px';
 }
 c.textBaseline='alphabetic';
 function wrap(t,w){
  const lines=[];
  for(const para of t.split('\n')){
   let line='';
   for(const word of para.split(/\s+/)){
    const next=line?line+' '+word:word;
    if(c.measureText(next).width<=w){line=next;continue}
    if(line)lines.push(line);line='';
    for(const char of word){
     if(c.measureText(line+char).width>w){lines.push(line);line=''}
     line+=char;
    }
   }
   lines.push(line);
  }
  return lines;
 }
 function write(text,x,y,w,h,size,color=ink,lh=1.18,weight=400,align='left'){
  if(!text)return;
  let lines;
  do {font(size,weight);lines=wrap(text,w);if(lines.length*lh*size<=h)break;size-=1}while(size>10);
  c.fillStyle=color;c.textAlign=align;
  lines.forEach((line,i)=>c.fillText(line,x,y+size*(.86+i*lh)));
  c.textAlign='left';
 }
 function head(y,label){
  c.drawImage(logo,82,y,210,210*logo.height/logo.width);
  if(label)write(label,990,y+16,610,52,33,muted,1.1,400,'right');
 }
 function title(y,maxSize=92){
  let size=maxSize;const parts=[s.first,s.accent].filter(Boolean);
  let rows;
  do{
   font(size);rows=parts.map(t=>wrap(t,900));
   if(rows.flat().length*size*1.065<=maxSize*2.15)break;
   size--;
  }while(size>12);
  rows.forEach((lines,i)=>{
   c.fillStyle=(i||!s.first)?accent:ink;
   for(const line of lines){c.fillText(line,90,y+size*.86);y+=size*1.065}
  });
 }
 rect(0,0,1080,H,light?'#f9f8f1':bg);
 if(s.layout==='article'){
  head(66,s.label);title(219,87);
  cover(0,464,1080,614);
  if(s.img==='checklist'&&!photo){
   rect(0,464,1080,614,'#061c14a0');
   c.save();c.translate(540,776);c.rotate(-.055);
   rect(-343,-251,686,502,'#f8f5ea');
   write('Offering checklist',-274,-195,555,70,48,'#153227',1.15,500);
   ['Ownership structure','Electricity buyer','Exit terms'].forEach((v,i)=>{
    const yy=-80+i*94;
    rect(-275,yy-13,550,2,'#ced6cb');
    c.strokeStyle='#548138';c.lineWidth=4;c.strokeRect(-270,yy+13,29,29);
    c.beginPath();c.moveTo(-266,yy+18);c.lineTo(-255,yy+32);c.lineTo(-233,yy);c.stroke();
    write(v,-209,yy+7,500,66,34);
   });c.restore();
  }
  write(s.body,90,1158,540,142,37,ink,1.31);
  if(s.cta){
   write(s.cta,935,1185,294,62,34,'#174934',1.1,400,'right');
   c.strokeStyle='#174934';c.lineWidth=3;c.beginPath();c.moveTo(956,1216);c.lineTo(981,1191);c.lineTo(959,1191);c.moveTo(981,1191);c.lineTo(981,1213);c.stroke();
   rect(656,1250,334,2,'#46754b');
  }
 }else if(s.layout==='team'){
  cover(0,0,1080,595);head(640,s.label);
  write('“'+s.body+'”',90,760,900,310,61,ink,1.1);
  rect(90,1110,900,2,'#4c665b');
  write(s.first,90,1150,900,62,44,accent,1.16,500);
  write(s.accent,90,1220,900,62,33,muted);
 }else if(s.layout==='press'&&s.letter){
  // A single letterhead with a shared baseline and margins for every release.
  const deep='#0b332a',green='#477c33',soft='#455e55';
  rect(0,0,1080,H,'#fcfdf9');rect(0,0,1080,15,deep);rect(855,0,225,15,'#91d755');
  c.drawImage(logo,84,65,260,260*logo.height/logo.width);
  write(s.label,985,88,520,57,38,deep,1.1,500,'right');
  rect(94,178,892,2,'#b6c8bd');
  write(s.timing,94,217,452,63,28,green,1.12,500);
  write(s.date,985,217,425,63,28,soft,1.12,400,'right');
  title(311,76);
  const paragraphs=[s.body,s.detail,s.closing].filter(Boolean).map(v=>v.trim().replace(/\s+/g,' '));
  let size=37,lines;
  do {
   font(size);lines=paragraphs.map(v=>wrap(v,892));
   if(lines.flat().length*1.34*size+Math.max(0,lines.length-1)*26<=529||size<=16)break;
   size--;
  }while(true);
  let top=527;
  for(const block of lines){
   c.fillStyle='#1e372f';
   for(const line of block){c.fillText(line,94,top+size*.86);top+=size*1.34}
   top+=26;
  }
  rect(94,1094,892,2,'#b6c8bd');
  write(s.signer,94,1144,390,72,32,deep,1.14,500);
  write(s.role,94,1221,390,65,28,soft,1.13);
  write('Media contact',985,1146,472,43,28,green,1.15,500,'right');
  write(s.contact,985,1192,472,46,29,deep,1.14,400,'right');
  write(s.website,985,1240,472,46,28,soft,1.14,400,'right');
 }else if(s.layout==='press'){
  head(64,s.label);cover(0,195,1080,472);
  write(s.date,90,733,896,60,32,accent);
  title(830,81);
  write(s.body,90,1062,900,211,38,muted,1.29);
 }else if(s.layout==='product'){
  const k=s.feature,green='#103b30',soft='#52695f',pale='#edf3ee',line='#cedbd2',lime='#a8e566';
  const labels={browse:'Open Portfolios',breakdown:'Portfolio Performance',reinvest:'Dividends',calculator:'Returns Calculator',activity:'Account Activity',review:'Review investment'};
  const names=['U.S. Energy Infrastructure','Community Solar in Brazil','Solarize Africa','LATAM Energy'];
  const images=await Promise.all(['us','brazil','africa','latam'].map(region=>load(source('index-'+region))));
  const thumb=(i,x,y,r=38)=>{
   c.save();c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.clip();
   const photo=images[i],side=Math.min(photo.width,photo.height);
   c.drawImage(photo,(photo.width-side)/2,(photo.height-side)/2,side,side,x-r,y-r,r*2,r*2);c.restore();
  };
  function price(amount,x,y,size,color,align='left'){
   const parts=[['$',.56],[amount,1],['.00',.55]];
   const widths=parts.map(([v,m])=>{font(size*m,500);return c.measureText(v).width+2});
   const total=widths.reduce((a,b)=>a+b);
   if(align==='center')x-=total/2;
   if(align==='right')x-=total;
   c.fillStyle=color;
   parts.forEach(([v,m],i)=>{font(size*m,500);c.fillText(v,x,y);x+=widths[i]});
  }
  const right=(v,y,size=36,color=soft)=>write(v,938,y,425,65,size,color,1.15,400,'right');
  head(66,labels[k]);title(220,94);write(s.body,90,478,895,167,43,muted,1.25);
  if(k==='browse'){
   names.forEach((name,i)=>{
    const y=684+145*i;
    round(85,y,910,124,33,i?'#ffffff10':pale);
    thumb(i,156,y+62,40);
    write(name,226,y+38,650,58,41,i?ink:green);
    c.strokeStyle=i?accent:green;c.lineWidth=4;c.lineCap='round';c.lineJoin='round';
    c.beginPath();c.moveTo(914,y+47);c.lineTo(929,y+62);c.lineTo(914,y+77);c.stroke();
   });
  }else if(k==='reinvest'){
   round(82,668,916,588,46,green);
   round(134,717,66,66,33,lime);c.drawImage(img,149,732,36,36);
   write('Gridacre Wallet',227,720,650,65,46,'white',1.15,500);
   c.strokeStyle=lime;c.lineWidth=4;c.stroke(new Path2D('M898 760L913 745L928 760'));
   [1,3,2].forEach((n,i)=>{
    const y=822+i*133;
    rect(138,y,806,2,'#ffffff28');
    write(names[n],138,y+43,636,61,38,'#f4f8ef');
    round(824,y+33,114,64,32,i===1?'#587268':lime);
    round(i===1?831:881,y+40,50,50,25,i===1?'white':green);
   });
  }else if(k==='breakdown'){
   round(85,666,910,590,46,pale);
   const cx=310,cy=874;
   c.lineWidth=54;
   for(const [from,to,color] of [[0,.60,green],[.6,1,'#8cc64e']]){
    c.strokeStyle=color;c.beginPath();c.arc(cx,cy,130,Math.PI*(from*2-.49),Math.PI*(to*2-.51));c.stroke();
   }
   c.drawImage(img,cx-42,cy-42,84,84);
   write('Market value',533,781,400,65,40,soft);
   price('1,000',530,925,89,green);
   write('Example holdings',533,955,400,52,31,soft);
   [0,1].forEach(i=>{
    const y=1070+i*83;rect(136,y-13,800,2,line);
    round(149,y+16,25,25,12,i?'#8cc64e':green);write(names[i],198,y+7,537,52,36,green);
    price(i?'400':'600',931,y+45,42,green,'right');
   });
  }else if(k==='calculator'){
   round(85,672,910,578,44,green);
   round(143,732,794,95,50,'#ffffff16');round(540,732,397,95,50,lime);
   write('One time',342,755,380,60,40,'white',1.16,400,'center');
   write('Monthly',739,755,380,60,40,green,1.16,500,'center');
   price('100',540,1002,117,'white','center');
   write('per month for 12 months',540,1031,780,60,37,'#cee3d8',1.16,400,'center');
   rect(146,1111,788,2,'#ffffff38');write('Total contributions',145,1152,520,61,38,'white');price('1,200',932,1197,53,lime,'right');
  }else if(k==='activity'){
   write('Gridacre Wallet',92,698,618,65,47,ink);right('Example',705,33,muted);
   for(const i of [0,1]){
    const y=804+i*224;
    round(85,y,910,204,38,pale);round(136,y+58,88,88,44,lime);
    c.save();c.translate(180,y+102);c.rotate(i?0:Math.PI);c.strokeStyle=green;c.lineWidth=5;c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D('M-17 17L17 -17M-13 -17H17V13'));c.restore();
    write(i?'Deposit':'Investment',255,y+49,420,59,45,green,1.15,500);
    write(i?'April 8':'April 9',255,y+115,365,57,34,soft);
    price(i?'500':'300',930,y+123,59,green,'right');
   }
  }else if(k==='review'){
   round(82,665,916,593,48,'#e1ebe2');
   write('Gridacre Wallet',144,726,530,62,41,green,1.15,500);right('Example',731,32);
   for(const i of [0,1]){
    const y=826+i*131;rect(144,y,790,2,line);thumb(i,175,y+65,34);
    write(names[i],234,y+44,490,54,35,green);
    price(i?'200':'300',931,y+81,41,green,'right');
   }
   round(121,1095,838,125,32,green);
   write('Total investment',167,1136,432,61,39,'white');
   price('500',889,1180,60,lime,'right');
  }
 }else if(s.layout==='schedule'){
  head(66,'Auto-Invest');title(220,96);
  write(s.body,90,478,880,153,43,muted,1.25);
  write('Your schedules',90,688,500,62,43,ink,1.1,500);
  write('Example',988,696,250,55,32,muted,1.1,400,'right');
  const green='#07392b';
  round(90,777,900,482,42,'#e8efec');
  round(144,834,72,72,36,'#a9e566');c.drawImage(img,160,850,40,40);
  round(201,831,78,78,39,'#e8efec');round(206,836,68,68,34,green);
  c.strokeStyle='#f3fff4';c.lineWidth=3.2;c.lineJoin='round';c.lineCap='round';
  c.stroke(new Path2D('M225 869V866Q225 858 233 858H254L248 852M254 858L248 864M255 871V874Q255 882 247 882H226L232 888M226 882L232 876'));
  write('U.S. Energy Infrastructure',303,846,640,58,43,green,1.2,500);
  font(54);c.fillStyle=green;c.fillText('$',144,1041);
  font(96);c.fillText('100',180,1041);
  const x=180+c.measureText('100').width+2;
  font(54);c.fillText('.00',x,1041);
  write('/ month',x+104,997,305,64,40,'#50655a');
  write('Next investment on April 15',145,1080,780,62,37,'#43584e');
  for(const [v,x] of [['Edit schedule',145],['Pause',480],['Cancel',684]]){
   write(v,x,1171,284,53,36,green,1.16,500);rect(x,1210,c.measureText(v).width,1.7,green);
  }
 }else if(s.layout==='date'){
  head(224);title(390,89);
  write(s.body,90,646,890,201,45,muted,1.24);
  const surface='#183c30';
  round(90,911,900,731,48,surface);
  write('April 2027',150,980,500,78,52,ink,1.1,500);
  c.lineWidth=4;c.strokeStyle=muted;c.lineCap='round';c.stroke(new Path2D('M829 989L815 1004L829 1019M902 989L916 1004L902 1019'));
  const pos=i=>197+i*114;
  ['S','M','T','W','T','F','S'].forEach((t,i)=>write(t,pos(i),1092,95,51,32,muted,1.2,400,'center'));
  for(let day=1;day<=30;day++){
   const idx=day+3, x=pos(idx%7), y=1170+Math.floor(idx/7)*93;
   if(day===15)round(x-40,y-18,80,80,40,accent);
   write(String(day),x,y,95,54,37,day===15?'#153326':ink,1.2,day===15?500:400,'center');
  }
 }else if(s.layout==='timeline'){
  head(68);title(214,90);
  write(s.body,90,467,890,180,44,muted,1.24);
  const amounts=s.once?['$300','$0','$0']:['$100','$100','$100'];
  for(let i=0;i<3;i++){
   const x=90+310*i;
   rect(x,701,280,3,light?'#b4c6b2':'#436650');
   write(['April','May','June'][i],x,738,275,50,35,muted);
   write(amounts[i],x,812,277,99,70,amounts[i]==='$0'?muted:accent,1.1,500);
  }
  cover(0,993,1080,357);
 }else if(s.layout==='questions'){
  head(224);title(386,89);
  ['Who buys the electricity?','How is the sale price set?','When does the contract end?'].forEach((text,i)=>{
   rect(90,695+i*142,900,2,'#53816a');write(text,90,742+i*142,900,86,48);
  });
  cover(0,1190,1080,730);
 }else if(s.layout==='photo'||s.layout==='prompt'){
  cover(0,0,1080,H);
  const g=c.createLinearGradient(0,0,0,H);
  if(s.low){
   // Keep the physical wordmark clear above the title.
   if(s.img==="wind-rotor.jpg")g.addColorStop(0,"#051a16aa");g.addColorStop(.58,"#03171100");g.addColorStop(.72,'#031711c9');g.addColorStop(1,'#041610fb');
  }else{
   g.addColorStop(0,'#011b18bc');g.addColorStop(.31,'#05150e05');if(story)g.addColorStop(.47,'#031711ae');g.addColorStop(.7,'#031711bc');g.addColorStop(1,'#041610fc');
  }
  rect(0,0,1080,H,g);if(!s.low||s.img==="wind-rotor.jpg")head(story?230:68);
  title(story?(s.low?1320:875):s.body?897:970,story?98:102);
  if(s.body)write(s.body,90,1150,900,125,40,ink);
 }else{
  head(story?224:68);title(story?390:214,89);
  write(s.body,90,story?646:464,900,story?233:258,story?45:43,muted,1.25);
  if(story)cover(0,929,1080,991);
  else cover(0,764,1080,586);
 }
 return canvas;
}
export const jpeg=canvas=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Unable to export this image.')),'image/jpeg',.95));
export async function exportSlide(s,kind,photo){
 if(original(s)){
  const r=await fetch(source(original(s)));
  if(!r.ok)throw Error('Could not download artwork.');
  return r.blob();
 }
 const c=await render(s,kind,photo);
 const b=await jpeg(c);c.width=1;return b;
}
// ZIP store mode keeps the already compressed JPEGs untouched.
export async function archive(files){
 const parts=[],directory=[],encode=s=>new TextEncoder().encode(s);
 let offset=0,len=0;
 const bytes=(n,...values)=>{
  const a=new Uint8Array(n),v=new DataView(a.buffer);
  for(const [at,val,size] of values)size===4?v.setUint32(at,val,true):v.setUint16(at,val,true);
  return a;
 };
 const table=Uint32Array.from({length:256},(_,k)=>{
  for(let i=0;i<8;i++)k=(k>>>1)^((k&1)?0xedb88320:0);return k;
 });
 for(const [name,file] of files){
  const data=new Uint8Array(await file.arrayBuffer()),n=encode(name);
  let crc=-1;
  for(const b of data)crc=table[(crc^b)&255]^(crc>>>8);
  const local=bytes(30,[0,0x04034b50,4],[4,20],[12,33],[14,~crc,4],[18,data.length,4],[22,data.length,4],[26,n.length]);
  const central=bytes(46,[0,0x02014b50,4],[4,20],[42,offset,4]);
  central.set(local.subarray(4),6);
  parts.push(local,n,data);directory.push(central,n);
  offset+=30+n.length+data.length;len+=46+n.length;
 }
 return new Blob([...parts,...directory,bytes(22,[0,0x06054b50,4],[8,files.length],[10,files.length],[12,len,4],[16,offset,4])],{type:'application/zip'});
}
