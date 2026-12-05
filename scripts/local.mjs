import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';
import { createLocalStore } from './local-store.mjs';
import { createLocalBucket } from './local-bucket.mjs';

await mkdir(new URL('../.local/', import.meta.url), { recursive: true });
const bucket = await createLocalBucket(new URL('../.local/media/', import.meta.url));
const db = new DatabaseSync(new URL('../.local/content.sqlite', import.meta.url));
db.exec(await readFile(new URL('../drizzle/0000_content.sql', import.meta.url), 'utf8'));

const contentStore = createLocalStore(db);

const hostFlag = process.argv.indexOf('--host');
const listenHost = hostFlag >= 0 ? process.argv[hostFlag + 1] : '127.0.0.1';
const portFlag = process.argv.indexOf('--port');
const port = Number(portFlag >= 0 ? process.argv[portFlag + 1] : process.env.PORT || 3000);
createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const origin = incoming.headers.origin;
    const host = incoming.headers['x-forwarded-host'] || incoming.headers.host;
    const protocol = incoming.headers['x-forwarded-proto'] || 'http';
    const requestUrl = new URL(incoming.url, protocol + '://' + host);
    const options = { method, headers: incoming.headers };
    if (method !== 'GET' && method !== 'HEAD') {
      options.body = Readable.toWeb(incoming);
      options.duplex = 'half';
      if (origin && new URL(origin).host === host) requestUrl.protocol = new URL(origin).protocol;
    }
    const response = await worker.fetch(new Request(requestUrl, options), { editorAuthorized: true, contentStore, BUCKET: bucket });
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error(error);
    outgoing.writeHead(500).end('Local preview error.');
  }
}).listen(port, listenHost, () => console.log('Preview listening on port ' + port));
