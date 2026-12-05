import {
  fileSignature, filePattern, imageTypes, imageLimit, pdfLimit, publicFilename, mediaPrefix
} from '../../dist/server/index.js';

export const bucketName = 'gridacre-media';
const pageSize = 100;
const uploadLifetime = 2 * 60 * 60 * 1000;
const fields = 'id,name,mime,size,ready,created_at';

function result({ data, error }) {
  if (error) throw error;
  return data;
}

function mediaKind(mime) {
  return mime === 'application/pdf' ? 'pdf' : 'image';
}

function describe(row) {
  return {
    key: mediaPrefix + row.id,
    size: row.size,
    httpMetadata: { contentType: row.mime },
    customMetadata: { name: row.name, kind: mediaKind(row.mime) }
  };
}

function item(row) {
  return { url: '/media/' + row.id, name: row.name, type: row.mime, size: row.size, kind: mediaKind(row.mime) };
}

export function createStores(client) {
  const storage = client.storage.from(bucketName);
  const table = () => client.from('gridacre_media');
  const content = () => client.from('gridacre_content');
  const get = async id => result(await table().select(fields).eq('id', id).maybeSingle());
  return {
    careerApplications: {
      async submit(application) {
        result(await client.from('gridacre_career_applications').insert(application));
      },
      async list() {
        return result(await client.from('gridacre_career_applications')
          .select('name,role,received').order('received', { ascending: false }).limit(50));
      }
    },
    contentStore: {
      async read() {
        return result(await content().select('payload,revision').eq('id', 1).maybeSingle());
      },
      async save(payload, revision) {
        const record = { payload, revision: revision + 1 };
        const query = revision === 0
          ? content().upsert({ ...record, id: 1 }, { onConflict: 'id', ignoreDuplicates: true })
          : content().update(record).eq('id', 1).eq('revision', revision);
        return Boolean(result(await query.select('id')).length);
      }
    },
    BUCKET: {
      async head(key) {
        const row = await get(key.slice(mediaPrefix.length));
        return row?.ready ? describe(row) : null;
      },
      async list({ cursor }) {
        let query = table().select(fields).eq('ready', true).order('id').limit(pageSize + 1);
        if (cursor && filePattern.test('/media/' + cursor)) query = query.gt('id', cursor);
        const rows = result(await query);
        const page = rows.slice(0, pageSize);
        return { objects: page.map(describe), truncated: rows.length > pageSize, cursor: page.at(-1)?.id };
      }
    },
    async startUpload({ name, type, size } = {}) {
      if (typeof name !== 'string' || !name.trim() || name.length > 500 ||
          !(type === 'application/pdf' || imageTypes.includes(type)) ||
          !Number.isSafeInteger(size) || size <= 0) {
        return { status: 400, error: 'Choose a PDF, PNG, JPEG, WebP, GIF or AVIF file.' };
      }
      if (size > (type === 'application/pdf' ? pdfLimit : imageLimit)) {
        return { status: 413, error: 'The file is too large.' };
      }
      const id = crypto.randomUUID();
      const { signedUrl } = result(await storage.createSignedUploadUrl(mediaPrefix + id, { upsert: false }));
      result(await table().insert({ id, name: publicFilename(name), mime: type, size }));
      return { id, uploadUrl: signedUrl };
    },
    async finishUpload(id, download = fetch) {
      if (typeof id !== 'string' || !filePattern.test('/media/' + id)) {
        return { status: 400, error: 'Invalid upload.' };
      }
      const row = await get(id);
      if (row?.ready) return { item: item(row) };
      if (!row || Date.now() - Date.parse(row.created_at) > uploadLifetime) {
        return { status: 404, error: 'The upload has expired. Choose the file again.' };
      }

      const key = mediaPrefix + id;
      const info = await storage.info(key);
      if (info.error?.statusCode === '404' || Number(info.error?.status) === 404) {
        return { status: 409, error: 'Storage has not received the file yet.' };
      }
      const { size, contentType } = result(info);
      if (size !== row.size || contentType !== row.mime) {
        return { status: 400, error: 'The uploaded file size or format differs from the selected file.' };
      }
      const { signedUrl } = result(await storage.createSignedUrl(key, 60));
      const response = await download(signedUrl, { headers: { range: 'bytes=0-17' } });
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        return { status: 502, error: 'The uploaded file could not be verified. Try again.' };
      }
      const reader = response.body.getReader();
      const signature = new Uint8Array(18);
      let position = 0;
      try {
        while (position < signature.length) {
          const { value, done } = await reader.read();
          if (done) break;
          const chunk = value.subarray(0, signature.length - position);
          signature.set(chunk, position);
          position += chunk.length;
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      if (!fileSignature(signature.subarray(0, position), row.mime)) {
        return { status: 400, error: 'The file contents do not match the selected format.' };
      }
      result(await table().update({ ready: true }).eq('id', id).eq('ready', false));
      return { item: item(row) };
    },
    async mediaUrl(id) {
      const row = await get(id);
      if (!row?.ready) return null;
      const { signedUrl } = result(await storage.createSignedUrl(mediaPrefix + id, 3600));
      return signedUrl;
    }
  };
}
