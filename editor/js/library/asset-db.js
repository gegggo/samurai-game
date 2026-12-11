// Dauerhafte Ablage in IndexedDB. Binärdaten liegen als Blob, nie als Base64.
const DB_NAME = 'samurai-werkstatt';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB ist nicht verfügbar.')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('assets')) {
        const s = db.createObjectStore('assets', { keyPath: 'id' });
        s.createIndex('created', 'created');
      }
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB konnte nicht geöffnet werden.'));
  });
}

async function request(store, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const os = tx.objectStore(store);
    let req;
    try { req = fn(os); } catch (err) { reject(err); return; }
    tx.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
    tx.onerror = () => reject(tx.error || req.error);
    tx.onabort = () => reject(tx.error || new Error('Datenbank abgebrochen.'));
  });
}

export async function persist() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch (e) { /* Safari kann fragen: kein Fehler */ }
  return false;
}

export async function saveAsset({ name, category = 'Eigene', blob, type = '', meta = {} }) {
  if (!blob) throw new Error('Keine Datei zum Speichern.');
  const id = (crypto && crypto.randomUUID) ? crypto.randomUUID() : `a${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const record = {
    id,
    name: String(name || 'Asset').slice(0, 80),
    category: String(category || 'Eigene'),
    type: type || blob.type || '',
    size: blob.size,
    created: Date.now(),
    blob,
    meta
  };
  await request('assets', 'readwrite', os => os.put(record));
  return record;
}

export async function listAssets() {
  const list = await request('assets', 'readonly', os => os.getAll());
  return (list || []).sort((a, b) => b.created - a.created);
}

export async function getAsset(id) {
  return request('assets', 'readonly', os => os.get(id));
}

export async function deleteAsset(id) {
  return request('assets', 'readwrite', os => os.delete(id));
}

export async function saveProject({ id = 'autosave', buffer, thumb = '', meta = {} }) {
  const record = { id, created: Date.now(), buffer, thumb, meta };
  await request('projects', 'readwrite', os => os.put(record));
  return record;
}

export async function getProject(id = 'autosave') {
  return request('projects', 'readonly', os => os.get(id));
}

export async function deleteProject(id = 'autosave') {
  return request('projects', 'readwrite', os => os.delete(id));
}
