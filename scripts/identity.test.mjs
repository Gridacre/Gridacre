import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { investorIdentity, adminIdentity } from '../netlify/lib/investor-identity.mjs';

const origin = 'https://gridacre.example';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8S8AAAAASUVORK5CYII=', 'base64');

test('identity requests keep documents private and require an explicit admin decision', async () => {
  let row, stored;
  const userId = randomUUID();
  const storage = {
    async upload(path, data) { stored = { path, data }; return { data: {} }; },
    async download(path) { assert.equal(path, stored.path); return { data: new Blob([stored.data]) }; }
  };
  const service = {
    storage: { from(bucket) { assert.equal(bucket, 'gridacre-investor-ids'); return storage; } },
    from(table) {
      assert.equal(table, 'gridacre_identity_reviews');
      let decision;
      const filters = {};
      const query = {
        select() { return query; },
        eq(key,value) { filters[key] = value; return query; },
        order() { return query; },
        limit() { return query; },
        update(value) { decision = value; return query; },
        async insert(value) { row = { ...value, status: 'pending' }; return { data: null }; },
        async maybeSingle() {
          if (!row || Object.keys(filters).some(key => row[key] !== filters[key])) return { data: null };
          if (decision) Object.assign(row, decision);
          return { data: row };
        }
      };
      return query;
    }
  };
  const upload = data => {
    const form = new FormData();
    form.set('document', new Blob([data], { type: 'image/png' }), 'synthetic.png');
    return investorIdentity(new Request(origin + '/dashboard/identity', { method: 'POST', body: form }), service, userId);
  };
  assert.equal((await upload('not an image')).status, 400);
  assert.equal(stored, undefined);
  assert.equal((await upload(png)).location, '/dashboard/identity');
  assert.match(stored.path, new RegExp('^' + userId + '/'));
  assert.equal((await upload(png)).status, 409);

  const submitted = await investorIdentity(new Request(origin + '/dashboard/identity'), service, userId);
  assert.match(submitted.html, /Under review/);
  assert.ok(!submitted.html.includes(stored.path));

  const photo = await adminIdentity(new Request(origin + '/admin/identity?document=' + row.id), service);
  assert.equal(photo.headers.get('content-disposition'), 'attachment; filename="identity.png"');
  assert.equal(photo.headers.get('cache-control'), 'private, no-store');

  const decide = (status, note = '') => adminIdentity(new Request(origin + '/admin/identity', {
    method: 'POST', body: new URLSearchParams({ id: row.id, status, note })
  }), service);
  assert.equal((await decide('resubmit')).status, 400);
  assert.equal((await decide('approved')).status, 303);
  assert.equal((await decide('resubmit', 'Photo unclear')).status, 409);
  assert.match((await investorIdentity(new Request(origin + '/dashboard/identity'), service, userId)).html, /Verified/);
});

test('a missing identity migration shows setup instructions only to the admin', async () => {
  const result = { error: { code: 'PGRST205', message: 'Table not found in schema cache' } };
  const query = {
    select() { return query; }, eq() { return query; }, order() { return query; }, limit() { return query; },
    range() { return Promise.resolve(result); }, maybeSingle() { return Promise.resolve(result); }
  };
  const service = { from: () => query };
  const admin = await adminIdentity(new Request(origin + '/admin/identity'), service);
  assert.equal(admin.status, 503);
  assert.match(await admin.text(), /supabase\/investor-identity\.sql/);
  const investor = await investorIdentity(new Request(origin + '/dashboard/identity'), service, randomUUID());
  assert.equal(investor.status, 503);
  assert.match(investor.html, /id="dashboard-menu"/);
  assert.match(investor.html, /data-dashboard-overlay="notifications"/);
  assert.doesNotMatch(investor.html, />Back to dashboard<\/a>/);
  assert.doesNotMatch(investor.html, /PGRST205|investor-identity\.sql/);
});
