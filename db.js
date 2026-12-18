/* JEE DESK — IndexedDB layer with in-memory cache (render is synchronous from cache). */
const DB = (() => {
  const NAME = 'jeedesk', VER = 1;
  const STORES = ['kv', 'chapters', 'mocks', 'shots', 'sessions', 'states', 'mistakes', 'cards', 'goals', 'events', 'journal', 'airdata', 'focus', 'notes'];
  let db = null;
  const cache = {};
  STORES.forEach(s => cache[s] = new Map());

  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = e => {
        const d = e.target.result;
        STORES.forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' }); });
      };
      r.onsuccess = () => { db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  }
  function tx(store, mode) { return db.transaction(store, mode).objectStore(store); }
  function reqP(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

  async function init() {
    await open();
    for (const s of STORES) {
      if (s === 'shots') continue; // lazy (large)
      const all = await reqP(tx(s, 'readonly').getAll());
      all.forEach(o => cache[s].set(o.id, o));
    }
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const all = s => Array.from(cache[s].values());
  const get = (s, id) => cache[s].get(id);
  async function put(s, o) {
    if (!o.id) o.id = uid();
    if (s !== 'shots') cache[s].set(o.id, o);
    await reqP(tx(s, 'readwrite').put(o));
    return o;
  }
  async function del(s, id) { cache[s].delete(id); await reqP(tx(s, 'readwrite').delete(id)); }
  async function clear(s) { cache[s].clear(); await reqP(tx(s, 'readwrite').clear()); }
  // shots (blobs as ArrayBuffer for iOS reliability)
  const shotsFor = async mockId => (await reqP(tx('shots', 'readonly').getAll())).filter(x => x.ref === mockId);
  const shotsAll = async () => reqP(tx('shots', 'readonly').getAll());
  const shotGet = id => reqP(tx('shots', 'readonly').get(id));
  // settings
  const setting = (k, d) => { const o = cache.kv.get(k); return o ? o.v : d; };
  const setSetting = (k, v) => put('kv', { id: k, v });

  async function exportAll(withShots) {
    const out = { app: 'JEE DESK', version: 1, exported: new Date().toISOString(), data: {} };
    for (const s of STORES) if (s !== 'shots') out.data[s] = all(s);
    if (withShots) {
      out.data.shots = [];
      for (const x of await shotsAll()) out.data.shots.push({ id: x.id, ref: x.ref, kind: x.kind, note: x.note, name: x.name, type: x.type, added: x.added, b64: await bufToB64(x.buf) });
    }
    return out;
  }
  function bufToB64(buf) {
    return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1] || ''); r.readAsDataURL(new Blob([buf])); });
  }
  function b64ToBuf(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  async function importAll(obj, mode) { // mode: 'replace' | 'merge'
    if (!obj || obj.app !== 'JEE DESK' || !obj.data) throw new Error('Not a JEE DESK backup file');
    if (mode === 'replace') for (const s of STORES) await clear(s);
    for (const s of STORES) {
      if (s === 'shots') continue;
      for (const o of (obj.data[s] || [])) await put(s, o);
    }
    for (const x of (obj.data.shots || [])) {
      await put('shots', { id: x.id, ref: x.ref, kind: x.kind, note: x.note, name: x.name, type: x.type, added: x.added, buf: b64ToBuf(x.b64) });
    }
  }
  async function resetAll() { for (const s of STORES) await clear(s); }
  return { init, uid, all, get, put, del, clear, shotsFor, shotsAll, shotGet, setting, setSetting, exportAll, importAll, resetAll };
})();
