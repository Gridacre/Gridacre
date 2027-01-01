import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../src/transitions.js', import.meta.url), 'utf8');

function browser() {
  let now = 5000;
  const values = new Map();
  const sessionStorage = {setItem:(k,v)=>values.set(k,v), getItem:k=>values.get(k),removeItem:k=>values.delete(k)};
  return function open(path, reduce=false) {
    const events = {}, timers = new Map(), classes = new Set();
    const layer = {dataset:{},style:{setProperty(){}},classList:{add:key=>classes.add(key),remove:(...keys)=>keys.forEach(k=>classes.delete(k))},
      querySelector:()=>({}),setAttribute(){}};
    const listen = (name,cb)=>{events[name]=cb;};
    const document = {
      documentElement:{setAttribute(){},removeAttribute(){}},readyState:'loading',
      querySelector:selector=>selector==='.page-loader'?layer:null,querySelectorAll:()=>[layer],addEventListener:listen
    };
    runInNewContext(script,{
      URL,Date:{now:()=>now},location:new URL(path,'https://gridacre.test'),document,sessionStorage,
      window:{navigation:{addEventListener:listen}},matchMedia:()=>({matches:reduce}),addEventListener:listen,
      setTimeout(fn,delay){timers.set(fn,now+delay);return fn;},clearTimeout:fn=>timers.delete(fn),
      requestAnimationFrame:fn=>fn()
    });
    return {
      events,layer,classes,
      click(href,options={}) {
        events.click({button:0,...options,target:{closest:()=>({href,hasAttribute:()=>options.download,closest:()=>options.local})}});
      },
      advance(ms){
        const end=now+ms;
        for (;;) {
          const next=[...timers].sort((a,b)=>a[1]-b[1])[0];
          if (!next || next[1]>end) break;
          now=next[1];timers.delete(next[0]);next[0]();
        }
        now=end;
      }
    };
  };
}
test('one 1200 ms budget spans private navigation, including transit time',()=>{
  const open=browser(),from=open('/');
  from.click('/dashboard/open-portfolios');
  assert.equal(from.layer.dataset.surface,'dark');
  from.advance(750);from.events.pagehide();
  const to=open('/dashboard/open-portfolios/');
  to.events.DOMContentLoaded();
  to.advance(449);assert.ok(to.classes.has('visible')&&!to.classes.has('leaving'));
  to.advance(1);assert.ok(to.classes.has('leaving'));
  to.advance(160);assert.ok(!to.classes.has('visible'));
});
test('slow public navigation uses white and never waits a second minimum',()=>{
  const open=browser(),from=open('/dashboard');
  from.click('/');
  assert.equal(from.layer.dataset.surface,'light');
  from.advance(3400);from.events.pagehide();
  const dest=open('/');
  assert.equal(dest.layer.dataset.surface,'light');
  dest.events.DOMContentLoaded();dest.advance(0);assert.ok(dest.classes.has('leaving'));
});
test('dialogs, anchors, downloads, external links, and modified clicks stay local',()=>{
  const page=browser()('/dashboard');
  for(const [link,opts] of [['#info'],['/a.csv'],['/a',{download:true}],['/b',{local:true}],['/a',{ctrlKey:true}],['https://example.test/']]) page.click(link,opts);
  assert.equal(page.classes.size,0);
});
test('reduced motion clears on readiness, errors and history restores clear immediately',()=>{
  const open=browser(),page=open('/');
  page.click('/dashboard');
  const to=open('/dashboard',true);
  to.events.DOMContentLoaded();to.advance(0);
  assert.equal(to.classes.size,0);
  to.click('/admin');to.events.navigateerror();assert.equal(to.classes.size,0);
  to.click('/dashboard/activity');to.events.pageshow({persisted:true});assert.equal(to.classes.size,0);
  to.click('/dashboard/build');to.advance(30000);assert.equal(to.classes.size,0);
});

test('both backgrounds pulse a single unmodified Gridacre symbol', async () => {
  const css = await readFile(new URL('../src/page-loader.css',import.meta.url),'utf8');
  const {pageLoader} = await import('../netlify/lib/page-loader.mjs');
  const view = browser()('/dashboard');
  view.click('/');
  for (const markup of [pageLoader,view.layer.innerHTML]) {
    assert.match(markup, /<span class="page-loader-mark" aria-hidden="true"><\/span>/);
    assert.equal(markup.match(/page-loader-mark/g).length,1);
  }
  for (const color of ['dark','light']) {
    const file = '/assets/gridacre-wordmark-'+color+'.webp';
    assert.ok(css.includes(file));
    const bytes = await readFile(new URL('../public'+file,import.meta.url));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  assert.match(css,/loader-pulse 1\.2s/);
  assert.doesNotMatch(css,/loader-tile-in|\.page-loader-mark i\b/);
});
