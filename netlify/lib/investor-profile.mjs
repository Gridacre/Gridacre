// This bucket is private. Only the server selects an object key, from the verified session.
const bucket = 'gridacre-private-profiles';
const path = id => id + '/profile.json';
export function firstName(...values) {
  const value = values.find(v => typeof v === 'string' && v.trim() && !v.includes('@'));
  return value?.trim().split(/\s+/)[0].slice(0,50) || '';
}
export async function readProfile(storage, id) {
  try {
    const {data} = await storage.from(bucket).download(path(id));
    if (data && data.size <= 105000) {
      const profile = JSON.parse(await data.text());
      return {name:firstName(profile.name), photo:validPhoto(profile.photo) ? profile.photo : ''};
    }
  } catch { /* An unavailable profile must never block the dashboard. */ }
  return {};
}
function validPhoto(value) {
  return typeof value === 'string' && value.length <= 100000 &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value);
}
export async function saveProfile(request, storage, id) {
  if (Number(request.headers.get('content-length')) > 160000) return false;
  const fields = await request.formData();
  const photo = fields.get('photo');
  const name = firstName(fields.get('name'));
  if ((!name && !photo) || (photo !== '' && !validPhoto(photo))) return false;
  const {data} = await storage.getBucket(bucket);
  if (!data) {
    const created = await storage.createBucket(bucket, {public:false, fileSizeLimit:105000, allowedMimeTypes:['application/json']});
    if (created.error && !(await storage.getBucket(bucket)).data) return false;
  }
  const verified = data || (await storage.getBucket(bucket)).data;
  if (verified?.public !== false) return false;
  const {error} = await storage.from(bucket).upload(path(id), JSON.stringify({name, photo}),
    {contentType:'application/json', upsert:true, cacheControl:'0'});
  return !error;
}
