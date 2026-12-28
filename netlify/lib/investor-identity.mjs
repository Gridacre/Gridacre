import { randomUUID } from 'node:crypto';
import { renderAdminNavigation } from '../../src/admin-shell.js';
import { escape, investorAccountFrame } from './investor-dashboard-view.mjs';

export const identityPath = '/dashboard/identity';
export const adminIdentityPath = '/admin/identity';
const bucket = 'gridacre-investor-ids';
const table = 'gridacre_identity_reviews';
const maxFile = 3 * 1024 * 1024;
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const headers = {
  'cache-control': 'private, no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
  'content-security-policy': "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
};
const label = { pending: 'Under review', approved: 'Verified', resubmit: 'New upload requested' };

async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

async function formWithin(request, maximum) {
  if (Number(request.headers.get('content-length')) > maximum || !request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > maximum) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try {
    return await new Response(new Blob(chunks), {
      headers: { 'content-type': request.headers.get('content-type') || '' }
    }).formData();
  } catch {
    return null;
  }
}

function investorPage(review, notice = '') {
  const upload = !review || review.status === 'resubmit';
  return investorAccountFrame('Identity verification', `<section class="login session-screen">
    <h1>Identity verification</h1>
    <div class="session-card"><h2>${review ? label[review.status] : 'Upload your ID'}</h2>
    ${notice ? `<p role="alert">${escape(notice)}</p>` : ''}
    ${review?.review_note ? `<p>${escape(review.review_note)}</p>` : ''}
    ${upload ? `<p>Upload a clear photo of your government-issued ID. A Gridacre reviewer will check it.</p>
      <form method="post" action="${identityPath}" enctype="multipart/form-data">
      <label>ID photo <input type="file" name="document" accept="image/jpeg,image/png" required></label>
      <p>JPEG or PNG, up to 3 MB.</p><button class="action primary">Submit for review</button></form>` : ''}
    </div><p><a href="/dashboard">Back to dashboard</a></p></section>`, { footer: true });
}

export async function investorIdentity(request, service, userId) {
  const review = await run(service.from(table).select('status,review_note').eq('user_id', userId)
    .order('created_at', { ascending: false }).limit(1).maybeSingle());
  if (request.method !== 'POST') return { html: investorPage(review), status: 200 };
  if (review && review.status !== 'resubmit') return { html: investorPage(review), status: 409 };
  const form = await formWithin(request, maxFile + 16 * 1024);
  const file = form?.get('document');
  if (!(file instanceof File) || !file.size || file.size > maxFile) {
    return { html: investorPage(review, 'Choose a JPEG or PNG up to 3 MB.'), status: 400 };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? 'image/jpeg' : null;
  if (!mime || mime !== file.type) return { html: investorPage(review, 'Choose a valid JPEG or PNG photo.'), status: 400 };
  const id = randomUUID();
  const path = userId + '/' + id;
  const storage = service.storage.from(bucket);
  await run(storage.upload(path, bytes, { contentType: mime, upsert: false, cacheControl: '0' }));
  const { error } = await service.from(table).insert({ id, user_id: userId, object_path: path, mime_type: mime });
  if (error) {
    // Resolve uncertain writes before removing a file that might already be referenced.
    const saved = await run(service.from(table).select('id').eq('id', id).maybeSingle());
    if (saved) return { location: identityPath };
    await run(storage.remove([path]));
    if (error.code === '23505') return { location: identityPath };
    throw error;
  }
  return { location: identityPath };
}

export async function adminIdentity(request, service) {
  const url = new URL(request.url);
  const document = url.searchParams.get('document');
  if (document && ['GET','HEAD'].includes(request.method)) {
    const row = uuid.test(document) && await run(service.from(table).select('object_path,mime_type').eq('id', document).maybeSingle());
    if (!row) return new Response(null, { status: 404, headers });
    const photo = request.method === 'HEAD' ? null : await run(service.storage.from(bucket).download(row.object_path));
    const filename = row.mime_type === 'image/png' ? 'identity.png' : 'identity.jpg';
    return new Response(photo, { headers: { ...headers, 'content-type': row.mime_type, 'content-disposition': `attachment; filename="${filename}"` } });
  }
  if (request.method === 'POST') {
    const form = await formWithin(request, 4096);
    const id = form?.get('id');
    const status = form?.get('status');
    const note = String(form?.get('note') || '').trim();
    if (!uuid.test(id || '') || !['approved','resubmit'].includes(status) || note.length > 500 || (status === 'resubmit' && !note)) {
      return new Response('Enter a review decision and include a reason when asking for a new upload.', { status: 400, headers });
    }
    const reviewed = await run(service.from(table).update({ status, review_note: note || null, reviewed_at: new Date().toISOString() })
      .eq('id', id).eq('status', 'pending').select('id').maybeSingle());
    if (!reviewed) return new Response('This document has already been reviewed.', { status: 409, headers });
    return new Response(null, { status: 303, headers: { ...headers, location: adminIdentityPath } });
  }
  if (!['GET','HEAD'].includes(request.method)) return new Response(null, { status: 405, headers });
  const page = Math.min(10000, Math.max(0, Number.parseInt(url.searchParams.get('page'), 10) || 0));
  const reviewStatus = url.searchParams.get('status') === 'approved' ? 'approved' : url.searchParams.get('status') === 'resubmit' ? 'resubmit' : 'pending';
  const rows = await run(service.from(table).select('id,user_id,status,created_at,review_note').eq('status', reviewStatus)
    .order('created_at', { ascending: false }).range(page * 25, page * 25 + 25));
  const body = rows.slice(0,25).map(row => `<section>
      <h2>${label[row.status]}</h2>
      <p>${escape(row.created_at.slice(0,10))} · <a href="/admin/investors?view=accounts&amp;investor=${row.user_id}">View investor</a></p>
      <p><a href="${adminIdentityPath}?document=${row.id}">Download ID photo</a></p>
      ${row.review_note ? `<p>${escape(row.review_note)}</p>` : ''}
      ${row.status === 'pending' ? `<form method="post" action="${adminIdentityPath}">
      <input type="hidden" name="id" value="${row.id}"><label>Note to investor <textarea name="note" maxlength="500"></textarea></label>
      <button name="status" value="approved">Approve</button><button name="status" value="resubmit">Request new upload</button></form>` : ''}
    </section>`).join('') || '<p>No submissions in this view.</p>';
  const paging = `<p>${page ? `<a href="?status=${reviewStatus}&amp;page=${page - 1}">Previous page</a>` : ''} ${rows.length > 25 ? `<a href="?status=${reviewStatus}&amp;page=${page + 1}">Next page</a>` : ''}</p>`;
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Identity reviews | Gridacre</title>
    <link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">
    <body class="editor theme-editor crm-shell">${renderAdminNavigation('identity')}<div class="crm-workspace"><main class="operations"><h1>Identity reviews</h1>
    <p><a href="?status=pending">Under review</a> · <a href="?status=approved">Verified</a> · <a href="?status=resubmit">New upload requested</a></p>${body}${paging}</main></div></body></html>`;
  return new Response(request.method === 'HEAD' ? null : html, { headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
}
