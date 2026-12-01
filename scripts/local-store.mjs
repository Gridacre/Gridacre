export function createLocalStore(db) {
  const get = db.prepare('SELECT payload, revision FROM site_content WHERE id = 1');
  const insert = db.prepare('INSERT INTO site_content (payload, id) VALUES (?, 1) ON CONFLICT(id) DO NOTHING');
  const update = db.prepare('UPDATE site_content SET payload = ?, revision = revision + 1 WHERE id = 1 AND revision = ?');
  return {
    read: () => get.get(),
    save: (payload, revision) => Boolean((revision === 0 ? insert.run(payload) : update.run(payload, revision)).changes)
  };
}
