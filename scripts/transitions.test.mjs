import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const script = await readFile(new URL('../src/transitions.js', import.meta.url), 'utf8');

function openPage(path = '/dashboard-phone.html', reducedMotion = false, dashboard = false) {
  const classes = new Set();
  const documentEvents = new Map();
  const windowEvents = new Map();
  const navigationEvents = new Map();
  const timers = new Map();
  let nextId = 0;
  let timesShown = 0;

  runInNewContext(script, {
    URL,
    location:new URL(path,'https://preview.test'),
    document: {
      body: { matches: () => dashboard },
      addEventListener: (name, listener) => documentEvents.set(name, listener),
      querySelector: () => ({ classList: {
        add(name) { timesShown += 1; classes.add(name); },
        remove: name => classes.delete(name)
      } })
    },
    addEventListener: (name, listener) => windowEvents.set(name, listener),
    window: { navigation: { addEventListener: (name, listener) => navigationEvents.set(name, listener) } },
    matchMedia: () => ({ matches:reducedMotion }),
    setTimeout(callback, delay) {
      timers.set(++nextId, { callback, delay });
      return nextId;
    },
    clearTimeout: id => timers.delete(id)
  });

  return {
    windowEvents, navigationEvents,
    get visible() { return classes.has('visible'); },
    get timesShown() { return timesShown; },
    click(href, options = {}) {
      const link = { href, target:options.linkTarget, hasAttribute: name => name === 'download' && options.download };
      const event = {
        button:0, defaultPrevented:false, ...options, target:{ closest:() => link },
        preventDefault() { this.defaultPrevented = true; }
      };
      documentEvents.get('click')?.(event);
      return event;
    },
    advance(delay) {
      for (const [id, timer] of timers) {
        if (timer.delay !== delay) continue;
        timers.delete(id);
        timer.callback();
      }
    }
  };
}

test('a slow link shows one pulse while navigation is pending and the destination stays clear', () => {
  const origin = openPage();
  const click = origin.click('/dashboard-wallet.html');
  assert.equal(click.defaultPrevented, false);
  assert.equal(origin.visible, false);
  origin.advance(100);
  assert.equal(origin.visible, true);
  assert.equal(origin.timesShown, 1);

  origin.windowEvents.get('pagehide')();
  assert.equal(origin.visible, false);
  const destination = openPage('/dashboard-wallet.html');
  destination.windowEvents.get('pageshow')();
  destination.advance(100);
  assert.equal(destination.timesShown, 0);
});

test('a fast navigation cancels the pulse and returning with Back does not replay it', () => {
  const origin = openPage();
  origin.click('/dashboard-wallet.html');
  origin.windowEvents.get('pagehide')();
  origin.advance(100);
  origin.windowEvents.get('pageshow')({ persisted:true });
  assert.equal(origin.timesShown, 0);
});

test('cancellation and timeouts release the loader', () => {
  const origin = openPage();
  const cancelled = origin.click('/dashboard-wallet.html');
  cancelled.preventDefault();
  origin.advance(100);
  assert.equal(origin.timesShown, 0);
  origin.click('/dashboard-wallet.html');
  origin.advance(100);
  origin.navigationEvents.get('navigateerror')();
  assert.equal(origin.visible, false);

  origin.click('/dashboard-wallet.html');
  origin.advance(100);
  origin.advance(8000);
  assert.equal(origin.visible, false);
});

test('anchors, downloads, external and modified links, and reduced motion skip the pulse', () => {
  const page = openPage();
  for (const [href, options] of [
    ['#activity', {}], ['/sample-account-activity.csv', {}], ['/dashboard-wallet.html', { download:true }],
    ['https://elsewhere.test/', {}], ['/dashboard-wallet.html', { ctrlKey:true }], ['/dashboard-wallet.html', { linkTarget:'phone' }]
  ]) page.click(href, options);
  page.advance(100);
  assert.equal(page.timesShown, 0);
  const reduced = openPage('/dashboard-phone.html', true);
  reduced.click('/dashboard-wallet.html');
  reduced.advance(100);
  assert.equal(reduced.timesShown, 0);
});

test('dashboard navigation shows once for a slow route and skips same-document portfolio tabs', () => {
  const page = openPage('/dashboard/build', true, true);
  const navigate = page.navigationEvents.get('navigate');
  const tab = page.click('/dashboard/build?view=private');
  tab.preventDefault();
  navigate({ destination:{ sameDocument:true, url:'https://preview.test/dashboard/build?view=private' } });
  page.advance(65);
  assert.equal(page.timesShown, 0);

  const click = page.click('/dashboard/earnings');
  click.preventDefault();
  navigate({ destination:{ sameDocument:false, url:'https://preview.test/dashboard/earnings' } });
  page.advance(65);
  assert.equal(page.visible, true);
  assert.equal(page.timesShown, 1);
  page.windowEvents.get('pagehide')();
  assert.equal(page.visible, false);
});
