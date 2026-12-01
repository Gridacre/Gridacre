import { createReadStream } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

export async function createLocalBucket(directory) {
  const root = fileURLToPath(directory);
  await mkdir(root, { recursive: true });

  function locations(key) {
    const id = /^files\/([\da-f-]{36})$/.exec(key)?.[1];
    if (!id) throw new Error('Invalid local media key');
    return { directory: join(root, id), payload: join(root, id, 'file'), metadata: join(root, id, 'meta.json') };
  }

  async function head(key) {
    try {
      return JSON.parse(await readFile(locations(key).metadata, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }

  return {
    head,
    async put(key, blob, options) {
      const path = locations(key);
      const pending = path.directory + '.uploading';
      const info = { key, size: blob.size, httpMetadata: options.httpMetadata, customMetadata: options.customMetadata };
      await mkdir(pending);
      try {
        await writeFile(join(pending, 'file'), new Uint8Array(await blob.arrayBuffer()));
        await writeFile(join(pending, 'meta.json'), JSON.stringify(info));
        await rename(pending, path.directory);
        return info;
      } catch (error) {
        await rm(pending, { recursive: true, force: true });
        throw error;
      }
    },
    async get(key, options) {
      const info = await head(key);
      if (!info) return null;
      const range = options?.range;
      const streamOptions = range ? { start: range.offset, end: range.offset + range.length - 1 } : undefined;
      return { ...info, body: Readable.toWeb(createReadStream(locations(key).payload, streamOptions)) };
    },
    async list({ limit = 100, cursor }) {
      const keys = (await readdir(root)).filter(name => /^[\da-f-]{36}$/.test(name)).sort();
      const after = cursor ? keys.findIndex(key => key > cursor) : 0;
      if (after < 0) return { objects: [], truncated: false };
      const selected = keys.slice(after, after + limit);
      const objects = (await Promise.all(selected.map(name => head('files/' + name)))).filter(Boolean);
      return { objects, truncated: after + limit < keys.length, cursor: selected.at(-1) };
    }
  };
}
