// IndexedDB persistence. Local-first: everything lives on the phone.
//
// Version history
//   v1  original planner-journal (entries, tasks, habits, habitLogs, goals, moods, kv)
//   v2  earlier preview branches added pantry/mealPlans/etc. — harmless if present
//   v3  Life Bloom: adds every collection below. Upgrades never delete stores,
//       so data from any earlier version survives.

const DB_NAME = "lifeos";
const DB_VERSION = 3;

export const STORES = [
  // v1 (kept, same shape)
  "entries", "tasks", "habits", "habitLogs", "goals", "moods",
  // v3
  "days",        // one record per local date (id = "YYYY-MM-DD"): mode, mood, energy, water, sleep, steps…
  "planBlocks",  // preset + actual timeline blocks
  "pantry",      // what's in the kitchen
  "mealLogs",    // eaten / skipped meals with hunger + fullness
  "workouts",    // logged movement sessions
  "hobbies",     // hobbies the user is growing
  "hobbyLogs",   // practice sessions
  "healthLogs",  // supplements and other health ticks
  "recoveries",  // recovery pathways started / completed
  "xp",          // Bloom progression events
  "reviews",     // saved weekly / monthly reflections
  "favorites",   // saved recipes / meals / workouts (id = "<kind>:<refId>")
  "groceries",   // shopping list items
  "kv",          // preferences
];

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
      }
    };
  });
  return dbPromise;
}

function wrap(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function os(store, mode = "readonly") {
  const db = await openDB();
  return db.transaction(store, mode).objectStore(store);
}

export async function getAll(store) {
  return (await wrap((await os(store)).getAll())) || [];
}

export async function put(store, item) {
  if (!item.id) item.id = crypto.randomUUID();
  await wrap((await os(store, "readwrite")).put(item));
  return item;
}

export async function bulkPut(store, items) {
  const db = await openDB();
  const tx = db.transaction(store, "readwrite");
  const s = tx.objectStore(store);
  for (const item of items) {
    if (!item.id) item.id = crypto.randomUUID();
    s.put(item);
  }
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  return items;
}

export async function remove(store, id) {
  await wrap((await os(store, "readwrite")).delete(id));
  return true;
}

export async function clearAll() {
  const db = await openDB();
  await Promise.all(
    STORES.filter((n) => db.objectStoreNames.contains(n))
      .map((n) => wrap(db.transaction(n, "readwrite").objectStore(n).clear()))
  );
}

export async function kvGet(key, fallback = null) {
  const row = await wrap((await os("kv")).get(key));
  return row ? row.value : fallback;
}

export async function kvSet(key, value) {
  await wrap((await os("kv", "readwrite")).put({ id: key, value }));
  return true;
}

export async function exportAll() {
  const out = {};
  for (const name of STORES) out[name] = await getAll(name);
  return out;
}
