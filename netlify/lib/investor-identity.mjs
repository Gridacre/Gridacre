import { randomUUID } from 'node:crypto';
import { adminCard, adminModal, adminWorkspaceHead } from './admin-workspace.mjs';
import { renderAdminNavigation } from '../../src/admin-shell.js';
import { escape, investorAccountFrame } from './investor-dashboard-view.mjs';
import { dashboardHeading } from './investor-brand.mjs';
import { icon } from './investor-navigation.mjs';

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
const setupCodes = new Set(['PGRST205', '42P01', '42501']);

function needsIdentitySetup(error) {
  return setupCodes.has(error?.code) ||
    (String(error?.status ?? error?.statusCode) === '404' && /\bbucket not found\b/i.test(error?.message ?? ''));
}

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

function investorPage(review, navigation, notice = '') {
  const upload = !review || review.status === 'resubmit';
  return identityFrame(`<h2>${review ? label[review.status] : 'Upload your ID'}</h2>
    ${notice ? `<p role="alert">${escape(notice)}</p>` : ''}
    ${review?.review_note ? `<p>${escape(review.review_note)}</p>` : ''}
    ${upload ? `<p>Upload a clear photo of your government-issued ID. A Gridacre reviewer will check it.</p>
      <form method="post" action="${identityPath}" enctype="multipart/form-data" data-form-feedback="action">
      <label for="identity-photo">ID photo</label>
      <input id="identity-photo" type="file" name="document" accept="image/jpeg,image/png" aria-describedby="identity-photo-formats" required>
      <p id="identity-photo-formats" class="account-security-hint">JPEG or PNG, up to 3 MB.</p>
      <button class="action primary" type="submit" data-confirm-submit="Submitting your ID"><span>Submit for review</span></button></form>` : ''}`, navigation);
}

function identityFrame(content, navigation) {
  return investorAccountFrame('Identity verification', `<section class="login session-screen account-security">
    ${dashboardHeading('Identity verification', icon('document'))}
    <div class="session-card">${content}</div></section>`, {
      footer: true, dashboardNavigation: { current: identityPath, ...navigation }
    });
}

export async function investorIdentity(request, service, userId, navigation = {}) {
  try {
    return await handleInvestorIdentity(request, service, userId, navigation);
  } catch (error) {
    if (!needsIdentitySetup(error)) throw error;
    const html = identityFrame(`<h2>ID uploads are unavailable</h2>
      <p role="status">Gridacre needs to finish setting up identity verification. You can return to your dashboard in the meantime.</p>`, navigation);
    return { html, status: 503 };
  }
}

async function handleInvestorIdentity(request, service, userId, navigation) {
  const review = await run(service.from(table).select('status,review_note').eq('user_id', userId)
    .order('created_at', { ascending: false }).limit(1).maybeSingle());
  if (request.method !== 'POST') return { html: investorPage(review, navigation), status: 200 };
  if (review && review.status !== 'resubmit') return { html: investorPage(review, navigation), status: 409 };
  const form = await formWithin(request, maxFile + 16 * 1024);
  const file = form?.get('document');
  if (!(file instanceof File) || !file.size || file.size > maxFile) {
    return { html: investorPage(review, navigation, 'Choose a JPEG or PNG up to 3 MB.'), status: 400 };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? 'image/jpeg' : null;
  if (!mime || mime !== file.type) return { html: investorPage(review, navigation, 'Choose a valid JPEG or PNG photo.'), status: 400 };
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
  try {
    return await handleAdminIdentity(request, service);
  } catch (error) {
    if (!needsIdentitySetup(error)) throw error;
    const html = identityAdminPage(`<section><h2>Finish setting up identity reviews</h2>
      <p role="status">The identity review table or private document storage is unavailable to Gridacre.</p>
      <p>Run <code>supabase/investor-identity.sql</code> in the SQL Editor for the Supabase project connected to this Netlify site. Apply <code>supabase/investor-dashboard.sql</code> first if investor accounts are new to that project.</p>
      <p><a href="${adminIdentityPath}">Reload identity reviews</a></p></section>`);
    return adminIdentityResponse(request, html, 503);
  }
}

function identityAdminPage(content) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Identity reviews | Gridacre</title>
    <link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/theme.css">${adminWorkspaceHead}
    <body class="editor theme-editor crm-shell admin-workspace">${renderAdminNavigation('identity')}<div class="crm-workspace"><main class="operations"><h1>Identity reviews</h1>
    ${content}</main></div></body></html>`;
}

function adminIdentityResponse(request, html, status = 200) {
  return new Response(request.method === 'HEAD' ? null : html, { status, headers: {
    ...headers, 'content-type': 'text/html; charset=utf-8',
    'content-security-policy': headers['content-security-policy'] + "; script-src 'self'; connect-src 'self'"
  } });
}

async function handleAdminIdentity(request, service) {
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
  const list = rows.slice(0, 25);
  const reviewUrl = (extra = {}) => adminIdentityPath + '?' + new URLSearchParams({
    status: reviewStatus, page: String(page), ...extra
  });
  const selected = list.find(row => row.id === url.searchParams.get('review'));
  const cards = list.map(row => adminCard({
    href: reviewUrl({ review: row.id }), icon: 'document', title: 'Identity submission',
    detail: 'Submitted ' + row.created_at.slice(0, 10), value: 'Open review',
    status: label[row.status], tone: row.status === 'approved' ? 'good' : 'pending'
  })).join('');
  const modal = selected ? adminModal({ title: 'Identity submission', back: reviewUrl(), content: `
    <section class="operations-card"><h2>${label[selected.status]}</h2>
    <p>${escape(selected.created_at.slice(0,10))} · <a href="/admin/investors?view=accounts&amp;investor=${selected.user_id}">View investor</a></p>
    <p><a href="${adminIdentityPath}?document=${selected.id}">Download ID photo</a></p>
    ${selected.review_note ? `<p>${escape(selected.review_note)}</p>` : ''}</section>
    ${selected.status === 'pending' ? `<form class="operations-form" method="post" action="${adminIdentityPath}">
      <input type="hidden" name="id" value="${selected.id}"><label>Note to investor <textarea name="note" maxlength="500"></textarea></label>
      <div class="operations-actions"><button class="cta green" name="status" value="approved">Approve</button><button class="cta pale" name="status" value="resubmit">Request new upload</button></div></form>` : ''}`
  }) : '';
  const paging = `<nav class="operations-pages" aria-label="Identity review pages">${page ? `<a href="${escape(reviewUrl({ page: String(page - 1) }))}">Previous page</a>` : ''} ${rows.length > 25 ? `<a href="${escape(reviewUrl({ page: String(page + 1) }))}">Next page</a>` : ''}</nav>`;
  return adminIdentityResponse(request, identityAdminPage(`<nav class="theme-editor-nav" aria-label="Identity review status">
    ${Object.entries(label).map(([key,title]) => `<a href="?status=${key}"${reviewStatus === key ? ' aria-current="page"' : ''}>${title}</a>`).join('')}</nav>
    ${cards ? `<div class="admin-grid">${cards}</div>` : '<p>No submissions in this view.</p>'}${paging}${modal}`));
}
