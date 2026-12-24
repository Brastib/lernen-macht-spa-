// Lokale Datenbank (IndexedDB). Alles bleibt auf dem Gerät.
// Aufbau ist schon für spätere Schritte gedacht:
//   subjects  = Schulfächer (Schritt 2)
//   books     = Bücher / Mappen in einem Fach (Schritt 2+3)
//   pages     = Seiten-Infos (klein, schnell zu laden)
//   images    = Bild der Seite (Blob, groß)
//   thumbs    = kleines Vorschaubild (Blob)
//   ink       = Pencil-Notizen pro Seite (Schritt 4, noch leer)

const DB_NAME = 'lernapp';
const DB_VERSION = 6;   // 2: Hausaufgaben, Lernkarten · 3: Code-Projekte · 4: Erinnerungen · 5: Spielstand (meta) · 6: Prüfungen, Noten
export const INBOX_BOOK = 'inbox';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('subjects')) db.createObjectStore('subjects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('books')) {
        const b = db.createObjectStore('books', { keyPath: 'id' });
        b.createIndex('subjectId', 'subjectId');
      }
      if (!db.objectStoreNames.contains('pages')) {
        const p = db.createObjectStore('pages', { keyPath: 'id' });
        p.createIndex('bookId', 'bookId');
      }
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
      if (!db.objectStoreNames.contains('thumbs')) db.createObjectStore('thumbs');
      if (!db.objectStoreNames.contains('ink')) db.createObjectStore('ink');
      // Version 2
      if (!db.objectStoreNames.contains('homework')) db.createObjectStore('homework', { keyPath: 'id' }).createIndex('subjectId', 'subjectId');
      if (!db.objectStoreNames.contains('decks')) db.createObjectStore('decks', { keyPath: 'id' }).createIndex('subjectId', 'subjectId');
      if (!db.objectStoreNames.contains('cards')) db.createObjectStore('cards', { keyPath: 'id' }).createIndex('deckId', 'deckId');
      // Version 3
      if (!db.objectStoreNames.contains('code')) db.createObjectStore('code', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('reminders')) db.createObjectStore('reminders', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('exams')) db.createObjectStore('exams', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('grades')) db.createObjectStore('grades', { keyPath: 'id' });
    };
    req.onblocked = () => console.warn('Datenbank: alte Version noch in einem anderen Tab offen');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Abgebrochen'));
  });
}

function reqP(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export async function addPage({ bookId = INBOX_BOOK, image, thumb, width, height }) {
  const db = await openDB();
  const existing = await listPages(bookId);
  const page = {
    id: newId(),
    bookId,
    index: existing.length,
    created: Date.now(),
    width, height,
    size: image.size,
    type: image.type,
    kind: 'scan',
  };
  const tx = db.transaction(['pages', 'images', 'thumbs'], 'readwrite');
  tx.objectStore('pages').put(page);
  tx.objectStore('images').put(image, page.id);
  tx.objectStore('thumbs').put(thumb, page.id);
  await done(tx);
  return page;
}

export async function listPages(bookId = INBOX_BOOK) {
  const db = await openDB();
  const tx = db.transaction('pages');
  const pages = await reqP(tx.objectStore('pages').index('bookId').getAll(bookId));
  return pages.sort((a, b) => a.index - b.index || a.created - b.created);
}

export async function getThumb(id) {
  const db = await openDB();
  return reqP(db.transaction('thumbs').objectStore('thumbs').get(id));
}

export async function getImage(id) {
  const db = await openDB();
  return reqP(db.transaction('images').objectStore('images').get(id));
}


export async function deletePage(id) {
  const db = await openDB();
  const tx = db.transaction(['pages', 'images', 'thumbs', 'ink'], 'readwrite');
  for (const s of ['pages', 'images', 'thumbs', 'ink']) tx.objectStore(s).delete(id);
  tx.objectStore('images').delete(id + ':orig');
  await done(tx);
}

// Bild einer Seite ersetzen (z. B. gesäubert). keepOrig: altes Bild als Original aufheben (nur einmal).
export async function replaceImage(id, image, thumb, { keepOrig = false, cleaned } = {}) {
  const db = await openDB();
  const old = keepOrig ? await getImage(id) : null;
  const hasOrig = keepOrig ? !!(await reqP(db.transaction('images').objectStore('images').get(id + ':orig'))) : false;
  const tx = db.transaction(['pages', 'images', 'thumbs'], 'readwrite');
  if (old && !hasOrig) tx.objectStore('images').put(old, id + ':orig');
  tx.objectStore('images').put(image, id);
  tx.objectStore('thumbs').put(thumb, id);
  const ps = tx.objectStore('pages'), r = ps.get(id);
  r.onsuccess = () => { const p = r.result; if (p) { p.size = image.size; p.type = image.type; if (cleaned != null) { if (cleaned) p.cleaned = Date.now(); else delete p.cleaned; } ps.put(p); } };
  await done(tx);
}
export async function getOrig(id) {
  const db = await openDB();
  return reqP(db.transaction('images').objectStore('images').get(id + ':orig'));
}
export async function dropOrig(id) {
  const db = await openDB();
  const tx = db.transaction('images', 'readwrite');
  tx.objectStore('images').delete(id + ':orig');
  await done(tx);
}

// Bittet den Browser, die Daten nicht automatisch zu löschen.
export async function askPersistent() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* egal */ }
  return false;
}

export async function storageInfo() {
  try {
    if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate();
  } catch (e) { /* egal */ }
  return null;
}

// ---------- Leere Blätter und Pencil-Striche ----------
// paper: 'grid' (kariert), 'lined' (liniert), 'blank' (weiß)
export async function addBlankPage({ bookId = INBOX_BOOK, paper, thumb }) {
  const db = await openDB();
  const existing = await listPages(bookId);
  const page = {
    id: newId(), bookId, index: existing.length, created: Date.now(),
    kind: 'blank', paper, width: 1000, height: 1414, size: 0,
  };
  const tx = db.transaction(['pages', 'thumbs', 'ink'], 'readwrite');
  tx.objectStore('pages').put(page);
  if (thumb) tx.objectStore('thumbs').put(thumb, page.id);
  tx.objectStore('ink').put([], page.id);
  await done(tx);
  return page;
}

export async function getInk(id) {
  const db = await openDB();
  return (await reqP(db.transaction('ink').objectStore('ink').get(id))) || [];
}

// Speichert Striche + neue Vorschau in einem Schritt.
export async function saveInk(id, strokes, thumb) {
  const db = await openDB();
  const tx = db.transaction(['ink', 'thumbs', 'pages'], 'readwrite');
  tx.objectStore('ink').put(strokes, id);
  if (thumb) tx.objectStore('thumbs').put(thumb, id);
  const ps = tx.objectStore('pages');
  const r = ps.get(id);
  r.onsuccess = () => { const p = r.result; if (p) { p.edited = Date.now(); p.strokes = strokes.length; p.textBoxes = strokes.filter((x) => x.tool === 'text').map((x) => x.text).join('\n'); ps.put(p); } };
  await done(tx);
}

// ---------- Fächer und Bücher (Schritt 2) ----------
async function getAll(store, index, key) {
  const db = await openDB();
  const s = db.transaction(store).objectStore(store);
  return reqP(index ? s.index(index).getAll(key) : s.getAll());
}

export async function listSubjects() {
  return (await getAll('subjects')).sort((a, b) => (a.order ?? a.created) - (b.order ?? b.created));
}
export async function addSubject({ name, color }) {
  const db = await openDB();
  const s = { id: newId(), name, color, created: Date.now(), order: Date.now() };
  const tx = db.transaction('subjects', 'readwrite');
  tx.objectStore('subjects').put(s);
  await done(tx);
  return s;
}
export async function updateSubject(id, patch) {
  const db = await openDB();
  const tx = db.transaction('subjects', 'readwrite');
  const st = tx.objectStore('subjects');
  const r = st.get(id);
  r.onsuccess = () => { if (r.result) st.put({ ...r.result, ...patch }); };
  await done(tx);
}

// kind: 'book' (Buch), 'notebook' (Heft), 'folder' (Mappe)
export async function listBooks(subjectId) {
  return (await getAll('books', 'subjectId', subjectId)).sort((a, b) => a.created - b.created);
}
export async function listAllBooks() { return getAll('books'); }
export async function getBook(id) {
  const db = await openDB();
  return reqP(db.transaction('books').objectStore('books').get(id));
}
export async function addBook({ subjectId, title, kind = 'book', paper = 'lined' }) {
  const db = await openDB();
  const b = { id: newId(), subjectId, title, kind, paper, created: Date.now() };
  const tx = db.transaction('books', 'readwrite');
  tx.objectStore('books').put(b);
  await done(tx);
  return b;
}
export async function updateBook(id, patch) {
  const db = await openDB();
  const tx = db.transaction('books', 'readwrite');
  const st = tx.objectStore('books');
  const r = st.get(id);
  r.onsuccess = () => { if (r.result) st.put({ ...r.result, ...patch }); };
  await done(tx);
}

export async function listAllPages() { return getAll('pages'); }
export async function updatePage(id, patch) {
  const db = await openDB();
  const tx = db.transaction('pages', 'readwrite');
  const st = tx.objectStore('pages');
  const r = st.get(id);
  r.onsuccess = () => { if (r.result) { const v = { ...r.result, ...patch }; for (const k in patch) if (patch[k] == null) delete v[k]; st.put(v); } };
  await done(tx);
}

// ---------- Hausaufgaben und Lernkarten (einfache Listen) ----------
// homework: { id, subjectId, text, due: 'JJJJ-MM-TT', done, created }
// decks:    { id, subjectId, title, lang, created }
// cards:    { id, deckId, front, back, box (0-6), due (Zeitpunkt), created, right, wrong }
export const listHomework = (subjectId) => (subjectId ? getAll('homework', 'subjectId', subjectId) : getAll('homework'));
export const listDecks = (subjectId) => (subjectId ? getAll('decks', 'subjectId', subjectId) : getAll('decks'));
export const listCode = () => getAll('code');
export const listReminders = () => getAll('reminders');
export const listMeta = () => getAll('meta');
export const listExams = () => getAll('exams');
export const listGrades = () => getAll('grades');
export async function getMeta(id) { return (await listMeta()).find((m) => m.id === id) || null; }
export const listCards = (deckId) => (deckId ? getAll('cards', 'deckId', deckId) : getAll('cards'));
export async function putItems(store, items) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  for (const it of [].concat(items)) { if (!it.id) it.id = newId(); if (!it.created) it.created = Date.now(); tx.objectStore(store).put(it); }
  await done(tx);
  return items;
}
export async function deleteItems(store, ids) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  for (const id of [].concat(ids)) tx.objectStore(store).delete(id);
  await done(tx);
}
export async function deleteDeck(id) {
  const cards = await listCards(id);
  await deleteItems('cards', cards.map((c) => c.id));
  await deleteItems('decks', id);
}

async function deletePagesOf(bookIds) {
  const db = await openDB();
  const all = await listAllPages();
  const ids = all.filter((p) => bookIds.includes(p.bookId)).map((p) => p.id);
  const tx = db.transaction(['pages', 'images', 'thumbs', 'ink'], 'readwrite');
  for (const id of ids) { for (const s of ['pages', 'images', 'thumbs', 'ink']) tx.objectStore(s).delete(id); tx.objectStore('images').delete(id + ':orig'); }
  await done(tx);
  return ids.length;
}
export async function deleteBook(id) {
  await deletePagesOf([id]);
  const db = await openDB();
  const tx = db.transaction('books', 'readwrite');
  tx.objectStore('books').delete(id);
  await done(tx);
}
export async function deleteSubject(id) {
  const books = await listBooks(id);
  await deletePagesOf(books.map((b) => b.id));
  const db = await openDB();
  const tx = db.transaction(['books', 'subjects'], 'readwrite');
  for (const b of books) tx.objectStore('books').delete(b.id);
  tx.objectStore('subjects').delete(id);
  await done(tx);
  const [hw, decks] = await Promise.all([listHomework(id), listDecks(id)]);
  await deleteItems('homework', hw.map((x) => x.id));
  for (const d of decks) await deleteDeck(d.id);
  const [ex, gr] = await Promise.all([listExams(), listGrades()]);
  await deleteItems('exams', ex.filter((x) => x.subjectId === id).map((x) => x.id));
  await deleteItems('grades', gr.filter((x) => x.subjectId === id).map((x) => x.id));
  const refs = new Set([...hw.map((x) => x.id), ...decks.map((d) => d.id), ...ex.filter((x) => x.subjectId === id).map((x) => x.id)]);
  await deleteItems('reminders', (await listReminders()).filter((r) => refs.has(r.refId) || r.subjectId === id).map((r) => r.id));
}

// Reihenfolge der Seiten eines Buches neu speichern (ids in neuer Reihenfolge)
export async function setOrder(bookId, ids) {
  const db = await openDB();
  const tx = db.transaction('pages', 'readwrite');
  const st = tx.objectStore('pages');
  ids.forEach((id, index) => {
    const r = st.get(id);
    r.onsuccess = () => { if (r.result) st.put({ ...r.result, bookId, index }); };
  });
  await done(tx);
}

// Seiten in ein anderes Buch verschieben (hinten anhängen)
export async function movePages(ids, toBookId) {
  const target = await listPages(toBookId);
  const all = await listAllPages();
  const fromBooks = new Set(all.filter((p) => ids.includes(p.id)).map((p) => p.bookId));
  await setOrder(toBookId, [...target.map((p) => p.id), ...ids.filter((id) => !target.some((p) => p.id === id))]);
  for (const b of fromBooks) {
    if (b === toBookId) continue;
    const rest = (await listPages(b)).filter((p) => !ids.includes(p.id));
    await setOrder(b, rest.map((p) => p.id));
  }
}

// ---------- Sicherung ----------
function blobToB64(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(fr.error);
    fr.readAsDataURL(blob);
  });
}
function b64ToBlob(b64, type) {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}

// localStorage: Spielstände, Rekorde, Profile, Einstellungen. Nicht mit dabei: was nur zu diesem Gerät gehört.
const NUR_HIER = new Set(['backupCfg', 'zIce', 'ppPeerHost', 'vplanDraft', 'fbFehler']);
// Zugang zum Schulportal-Zwischenserver darf nie in eine Sicherungsdatei (die wird weitergegeben oder landet in der Cloud)
const ohneGeheimes = (meta) => meta.map((m) => (m && m.id === 'vplancfg' ? { ...m, key: '' } : m));
function leseLocal() {
  const o = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!NUR_HIER.has(k)) o[k] = localStorage.getItem(k);
    }
  } catch (e) { throw new Error('Spielstände sind nicht lesbar'); }
  return o;
}
// Gibt zurück, wie viele Einträge geschrieben wurden und wie viele nicht (Speicher voll)
function schreibeLocal(o) {
  let ok = 0, fehlt = 0;
  for (const [k, v] of Object.entries(o || {})) {
    if (NUR_HIER.has(k) || typeof v !== 'string') continue;
    try { localStorage.setItem(k, v); ok++; } catch (e) { fehlt++; }
  }
  return { ok, fehlt };
}

// Alles in ein Objekt (Bilder als Base64). onProgress(fertig, gesamt)
export async function exportAll(onProgress = () => {}) {
  const [subjects, books, pages] = await Promise.all([listSubjects(), listAllBooks(), listAllPages()]);
  const [homework, decks, cards, code, reminders, meta, exams, grades] = await Promise.all([listHomework(), listDecks(), listCards(), listCode(), listReminders(), listMeta(), listExams(), listGrades()]);
  const out = { app: 'lernapp', version: 6, created: new Date().toISOString(), subjects, books, pages, homework, decks, cards, code, reminders, meta: ohneGeheimes(meta), exams, grades, images: {}, thumbs: {}, ink: {}, local: leseLocal() };
  let i = 0;
  for (const p of pages) {
    const [img, th, ink] = await Promise.all([getImage(p.id), getThumb(p.id), getInk(p.id)]);
    if (img) out.images[p.id] = await blobToB64(img);
    if (th) out.thumbs[p.id] = await blobToB64(th);
    if (ink && ink.length) out.ink[p.id] = ink;
    onProgress(++i, pages.length);
  }
  return out;
}

// Sicherung einspielen. Vorhandenes bleibt, gleiche Einträge werden überschrieben.
export async function importAll(data) {
  if (!data || data.app !== 'lernapp' || !Array.isArray(data.pages)) throw new Error('Das ist keine Sicherung dieser App.');
  const LISTEN = ['homework', 'decks', 'cards', 'code', 'reminders', 'meta', 'exams', 'grades', 'subjects', 'books', 'pages'];
  // Erst alles prüfen und Bilder umwandeln, dann schreiben: eine kaputte Datei ändert gar nichts
  const kaputt = () => new Error('Die Sicherung ist beschädigt. Es wurde nichts geändert.');
  for (const st of LISTEN) if (data[st] != null && (!Array.isArray(data[st]) || data[st].some((it) => !it || typeof it.id !== 'string' || !it.id))) throw kaputt();
  const images = [], thumbs = [];
  try {
    for (const p of data.pages) {
      if (data.images && data.images[p.id]) images.push([p.id, b64ToBlob(data.images[p.id], p.type || 'image/jpeg')]);
      if (data.thumbs && data.thumbs[p.id]) thumbs.push([p.id, b64ToBlob(data.thumbs[p.id], 'image/jpeg')]);
    }
  } catch (e) { throw kaputt(); }
  const alt = await getMeta('vplancfg');   // Schlüssel auf diesem Gerät behalten (steht nicht in Sicherungen)
  const db = await openDB();
  const tx = db.transaction(['subjects', 'books', 'pages', 'images', 'thumbs', 'ink', 'homework', 'decks', 'cards', 'code', 'reminders', 'meta', 'exams', 'grades'], 'readwrite');
  const fertig = done(tx);
  try {
    for (const st of LISTEN) for (const it of data[st] || []) {
      // Schulportal-Zugang: ein vorhandener bleibt, eine fremde Datei darf ihn nicht umlenken
      if (st === 'meta' && it.id === 'vplancfg' && alt && alt.key) continue;
      tx.objectStore(st).put(it);
    }
    for (const [id, blob] of images) tx.objectStore('images').put(blob, id);
    for (const [id, blob] of thumbs) tx.objectStore('thumbs').put(blob, id);
    for (const p of data.pages) tx.objectStore('ink').put((data.ink && data.ink[p.id]) || [], p.id);
  } catch (e) {
    fertig.catch(() => {});
    tx.abort();
    throw kaputt();
  }
  await fertig;
  const local = schreibeLocal(data.local);   // ältere Sicherungen haben das noch nicht
  return { subjects: (data.subjects || []).length, books: (data.books || []).length, pages: data.pages.length, cards: (data.cards || []).length, local };
}
