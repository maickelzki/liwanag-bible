// Saved data: settings, bookmarks and highlights in localStorage (small),
// downloaded Bibles in IndexedDB (large). Everything stays on the device.

const KEY = 'liwanag.v1';

const DEFAULTS = {
  lang: null,            // app language; null = guess from phone
  theme: 'auto',         // auto | light | sepia | dark
  size: 24,              // letter size in px
  font: 'serif',         // serif | sans
  spacing: 1.7,          // line height
  redLetters: true,
  verseNumbers: true,
  rate: 1,               // narrator speed
  voices: {},            // chosen voice per language, e.g. { en: 'en-us-x-iol-local' }; none = phone's default
  autoNext: true,
  followWords: true,     // light up each word while listening
  compare: '',           // second Bible shown under each verse ('' = none)
  picStyle: 'paper',     // look of verse pictures
  commentary: 'jamieson-fausset-brown', // which commentary to show first
  updateChecked: 0,      // last time the app looked for a new version in the store
  keepAwake: false,
  tr: 'KJV',             // current translation id
  pos: { b: 'GEN', c: 1 },
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw && JSON.parse(raw);
    if (d && typeof d === 'object' && !Array.isArray(d)) return d;
  } catch {}
  return {};
}

// Checks saved settings, so damaged storage falls back to safe defaults instead of breaking the app.
function cleanSettings(x) {
  const o = { ...DEFAULTS };
  if (!x || typeof x !== 'object') return o;
  const num = (v, lo, hi, d) => (typeof v === 'number' && v >= lo && v <= hi) ? v : d;
  const bool = (v, d) => typeof v === 'boolean' ? v : d;
  if (x.lang === null || (typeof x.lang === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(x.lang))) o.lang = x.lang;
  if (['auto', 'light', 'sepia', 'dark'].includes(x.theme)) o.theme = x.theme;
  if (['serif', 'sans'].includes(x.font)) o.font = x.font;
  o.size = num(x.size, 16, 48, DEFAULTS.size);
  o.spacing = num(x.spacing, 1.3, 2.4, DEFAULTS.spacing);
  o.rate = num(x.rate, 0.5, 1.5, DEFAULTS.rate);
  for (const k of ['redLetters', 'verseNumbers', 'autoNext', 'keepAwake', 'followWords']) o[k] = bool(x[k], DEFAULTS[k]);
  if (['jamieson-fausset-brown', 'matthew-henry'].includes(x.commentary)) o.commentary = x.commentary;
  o.updateChecked = num(x.updateChecked, 0, 1e13, 0);
  if (typeof x.compare === 'string' && (x.compare === '' || /^[\w.-]{1,40}$/.test(x.compare))) o.compare = x.compare;
  if (['paper', 'maroon', 'night'].includes(x.picStyle)) o.picStyle = x.picStyle;
  o.voices = {};
  if (x.voices && typeof x.voices === 'object' && !Array.isArray(x.voices))
    for (const [k, v] of Object.entries(x.voices)) if (/^[a-z]{2,3}$/.test(k) && typeof v === 'string' && v.length <= 200) o.voices[k] = v;
  if (typeof x.tr === 'string' && /^[\w.-]{1,40}$/.test(x.tr)) o.tr = x.tr;
  if (x.pos && typeof x.pos.b === 'string' && /^[A-Z0-9]{2,4}$/.test(x.pos.b) && Number.isInteger(x.pos.c) && x.pos.c > 0 && x.pos.c < 200) o.pos = { b: x.pos.b, c: x.pos.c };
  return o;
}
const data = load();
data.settings = cleanSettings(data.settings);
const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
data.bookmarks = list(data.bookmarks);   // {id, tr, b, c, v, at}
data.highlights = list(data.highlights); // {id, tr, b, c, sv, so, ev, eo, color, at}
data.installed = list(data.installed);   // [{id, name, short, lang, license, size}]
data.notes = list(data.notes);           // {id, b, c, v, text, at} — the person's own notes on verses
data.plan = data.plan && typeof data.plan === 'object' ? data.plan : null; // { id, start: 'YYYY-MM-DD', done: [day numbers] }

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('save failed', e); }
  }, 150);
}
export function saveNow() { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} }
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

export const settings = new Proxy(data.settings, {
  set(o, k, v) { o[k] = v; save(); return true; },
});

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- bookmarks ----------
export function bookmarks() { return data.bookmarks; }
export function isBookmarked(tr, b, c, v) { return data.bookmarks.some(x => x.b === b && x.c === c && x.v === v); }
export function toggleBookmark(tr, b, c, verses) {
  const all = verses.every(v => isBookmarked(tr, b, c, v));
  if (all) data.bookmarks = data.bookmarks.filter(x => !(x.b === b && x.c === c && verses.includes(x.v)));
  else for (const v of verses) if (!isBookmarked(tr, b, c, v)) data.bookmarks.push({ id: uid(), tr, b, c, v, at: Date.now() });
  save();
  return !all;
}
export function removeBookmark(id) { data.bookmarks = data.bookmarks.filter(x => x.id !== id); save(); }

// ---------- highlights ----------
// A highlight covers from (sv, so) to (ev, eo): verse number and character offset in that verse.
// eo is exclusive. A whole-verse highlight uses so = 0 and eo = verse length.
export function highlightsFor(tr, b, c) { return data.highlights.filter(h => h.tr === tr && h.b === b && h.c === c); }
export function allHighlights() { return data.highlights; }

// Paint a range. Existing highlights in the range are cut so the new color wins; color null erases.
export function paint(tr, b, c, sv, so, ev, eo, color) {
  const cmp = (v1, o1, v2, o2) => (v1 - v2) || (o1 - o2);
  const out = [];
  for (const h of data.highlights) {
    if (h.tr !== tr || h.b !== b || h.c !== c) { out.push(h); continue; }
    const overlaps = cmp(h.sv, h.so, ev, eo) < 0 && cmp(sv, so, h.ev, h.eo) < 0;
    if (!overlaps) { out.push(h); continue; }
    if (cmp(h.sv, h.so, sv, so) < 0) out.push({ ...h, id: uid(), ev: sv, eo: so });
    if (cmp(ev, eo, h.ev, h.eo) < 0) out.push({ ...h, id: uid(), sv: ev, so: eo });
  }
  if (color) out.push({ id: uid(), tr, b, c, sv, so, ev, eo, color, at: Date.now() });
  data.highlights = out.filter(h => h.tr !== tr || h.b !== b || h.c !== c || cmp(h.sv, h.so, h.ev, h.eo) < 0);
  save();
}
export function removeHighlight(id) { data.highlights = data.highlights.filter(x => x.id !== id); save(); }

// ---------- installed Bibles ----------
export function installedList() { return data.installed; }
export function addInstalled(meta) { data.installed = data.installed.filter(x => x.id !== meta.id).concat(meta); save(); }
export function removeInstalled(id) { data.installed = data.installed.filter(x => x.id !== id); save(); }

// ---------- backup ----------
// ---------- notes ----------
export const NOTE_MAX = 5000;
export function notes() { return data.notes; }
export function notesFor(b, c) { return data.notes.filter(x => x.b === b && x.c === c); }
export function getNote(b, c, v) { return data.notes.find(x => x.b === b && x.c === c && x.v === v) || null; }
export function setNote(b, c, v, text) {
  text = String(text || '').trim().slice(0, NOTE_MAX);
  const cur = getNote(b, c, v);
  if (!text) { if (cur) data.notes = data.notes.filter(x => x !== cur); }
  else if (cur) { cur.text = text; cur.at = Date.now(); }
  else data.notes.push({ id: uid(), b, c, v, text, at: Date.now() });
  saveNow();
}

// ---------- reading plan ----------
export function plan() { return data.plan; }
export function setPlan(p) { data.plan = p; saveNow(); }

export function exportBackup() {
  return JSON.stringify({ app: 'liwanag-bible', v: 2, bookmarks: data.bookmarks, highlights: data.highlights, notes: data.notes });
}
export function importBackup(text) {
  const d = JSON.parse(text);
  if (!d || d.app !== 'liwanag-bible' || !Array.isArray(d.bookmarks) || !Array.isArray(d.highlights)) throw new Error('bad');
  // Keep only well-formed entries, so a damaged or edited file can't break the app.
  const ID = /^[\w|.-]{1,40}$/, TR = /^[\w.-]{1,40}$/, BOOK = /^[A-Z0-9]{2,4}$/, VS = /^[0-9a-z]{1,12}$/i;
  const ok = (re, x) => typeof x === 'string' && re.test(x);
  const int = x => Number.isInteger(x) && x >= 0 && x < 1e6;
  const when = x => (Number.isFinite(x) && x > 0 && x <= Date.now() + 864e5) ? x : Date.now();
  const COLORS = ['yellow', 'green', 'blue', 'pink', 'orange'];
  const bms = d.bookmarks.filter(x => x && ok(TR, x.tr) && ok(BOOK, x.b) && int(x.c) && (int(x.v) || ok(VS, x.v)))
    .map(x => ({ id: ok(ID, x.id) ? x.id : `${x.tr}|${x.b}|${x.c}|${x.v}`, tr: x.tr, b: x.b, c: x.c, v: x.v, at: when(x.at) }));
  const hls = d.highlights.filter(x => x && ok(ID, x.id) && ok(TR, x.tr) && ok(BOOK, x.b) && int(x.c) && int(x.sv) && int(x.so) && int(x.ev) && int(x.eo)
      && (x.sv < x.ev || (x.sv === x.ev && x.so < x.eo)) && COLORS.includes(x.color))
    .map(x => ({ id: x.id, tr: x.tr, b: x.b, c: x.c, sv: x.sv, so: x.so, ev: x.ev, eo: x.eo, color: x.color, at: when(x.at) }));
  const nts = (Array.isArray(d.notes) ? d.notes : []).filter(x => x && ok(BOOK, x.b) && int(x.c) && (int(x.v) || ok(VS, x.v)) && typeof x.text === 'string' && x.text.trim() && x.text.length <= NOTE_MAX)
    .map(x => ({ id: ok(ID, x.id) ? x.id : uid(), b: x.b, c: x.c, v: x.v, text: x.text.trim(), at: when(x.at) }));
  if (!bms.length && !hls.length && !nts.length && (d.bookmarks.length || d.highlights.length || (Array.isArray(d.notes) && d.notes.length))) throw new Error('bad');
  const seen = new Set(data.bookmarks.map(x => `${x.tr}|${x.b}|${x.c}|${x.v}`));
  for (const x of bms) if (!seen.has(`${x.tr}|${x.b}|${x.c}|${x.v}`)) data.bookmarks.push(x);
  const ids = new Set(data.highlights.map(x => x.id));
  for (const x of hls) if (!ids.has(x.id)) data.highlights.push(x);
  // a restored note fills an empty verse; a note already on the phone is kept
  for (const x of nts) if (!getNote(x.b, x.c, x.v)) data.notes.push(x);
  saveNow();
}

// ---------- IndexedDB for downloaded texts ----------
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    if (!('indexedDB' in window)) return rej(new Error('no indexedDB'));
    const r = indexedDB.open('liwanag-bibles', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('bibles');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
export async function putBible(id, tr) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('bibles', 'readwrite');
    tx.objectStore('bibles').put(tr, id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
export async function getBible(id) {
  const d = await db();
  return new Promise((res, rej) => {
    const r = d.transaction('bibles').objectStore('bibles').get(id);
    r.onsuccess = () => res(r.result || null); r.onerror = () => rej(r.error);
  });
}
export async function deleteBible(id) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction('bibles', 'readwrite');
    tx.objectStore('bibles').delete(id);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
