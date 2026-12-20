// Commentaries: well-known public-domain works, shown word for word and credited by name.
// Text comes chapter by chapter from the Free Use Bible API (bible.helloao.org) and is kept
// on the phone after the first time, so a chapter opened once also works offline.
// Only the book abbreviations in cross references are written out in full (e.g. "Joh 3:16" ->
// "John 3:16"); the commentators' own words are never changed.

import { getBible, putBible } from './store.js';

export const SOURCES = [
  { id: 'jamieson-fausset-brown', short: 'JFB', name: 'Jamieson, Fausset & Brown', year: '1871',
    full: 'Jamieson, Fausset & Brown, Commentary Critical and Explanatory on the Whole Bible (1871)' },
  { id: 'matthew-henry', short: 'Henry', name: 'Matthew Henry', year: '1706',
    full: 'Matthew Henry, Commentary on the Whole Bible (1706–1721)' },
];
const API = 'https://bible.helloao.org/api/c';
const MAX = 2e6; // one chapter of commentary is far smaller than this

// Book abbreviations used in the source's cross references
const ABBR = {
  Gen: 'Genesis', Exo: 'Exodus', Lev: 'Leviticus', Num: 'Numbers', Deu: 'Deuteronomy', Jos: 'Joshua', Jdg: 'Judges', Rut: 'Ruth',
  Sa1: '1 Samuel', Sa2: '2 Samuel', Kg1: '1 Kings', Kg2: '2 Kings', Ch1: '1 Chronicles', Ch2: '2 Chronicles', Ezr: 'Ezra', Neh: 'Nehemiah',
  Est: 'Esther', Job: 'Job', Psa: 'Psalm', Pro: 'Proverbs', Ecc: 'Ecclesiastes', Sol: 'Song of Solomon', Isa: 'Isaiah', Jer: 'Jeremiah',
  Lam: 'Lamentations', Eze: 'Ezekiel', Dan: 'Daniel', Hos: 'Hosea', Joe: 'Joel', Amo: 'Amos', Oba: 'Obadiah', Jon: 'Jonah', Mic: 'Micah',
  Nah: 'Nahum', Hab: 'Habakkuk', Zep: 'Zephaniah', Hag: 'Haggai', Zac: 'Zechariah', Mal: 'Malachi', Mat: 'Matthew', Mar: 'Mark',
  Luk: 'Luke', Joh: 'John', Act: 'Acts', Rom: 'Romans', Co1: '1 Corinthians', Co2: '2 Corinthians', Gal: 'Galatians', Eph: 'Ephesians',
  Phi: 'Philippians', Col: 'Colossians', Th1: '1 Thessalonians', Th2: '2 Thessalonians', Ti1: '1 Timothy', Ti2: '2 Timothy', Tit: 'Titus',
  Plm: 'Philemon', Heb: 'Hebrews', Jam: 'James', Pe1: '1 Peter', Pe2: '2 Peter', Jo1: '1 John', Jo2: '2 John', Jo3: '3 John', Jde: 'Jude',
  Rev: 'Revelation',
};
const ABBR_RE = new RegExp(`\\b(${Object.keys(ABBR).join('|')}) (?=\\d+:\\d)`, 'g');

export function tidy(s) {
  return String(s)
    .replace(/\r/g, '')
    .replace(/\n?\s*Next: [^\n]*Chapter \d+\s*$/g, '')  // "Next: Genesis Chapter 2" page links from the source
    .replace(ABBR_RE, (m, a) => ABBR[a] + ' ')
    .split(/\n\s*\n|\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

// One chapter: { intro: [paragraphs], entries: [{ from, to, paras }] } or null when the source has nothing.
function parse(raw, versesInChapter, introIsVerseNotes) {
  const ch = raw && raw.chapter;
  if (!ch || !Array.isArray(ch.content)) return null;
  const items = ch.content.filter(x => x && x.type === 'verse' && Number.isInteger(x.number) && Array.isArray(x.content))
    .map(x => ({ n: x.number, text: x.content.filter(y => typeof y === 'string').join('\n') }))
    .sort((a, b) => a.n - b.n);
  const entries = items.map((x, i) => ({
    from: x.n,
    // Matthew Henry writes on passages (a note runs to the next one); JFB writes on single verses.
    to: introIsVerseNotes ? x.n : Math.max(x.n, (items[i + 1] ? items[i + 1].n : (versesInChapter || x.n) + 1) - 1),
    paras: tidy(x.text),
  })).filter(e => e.paras.length);
  let intro = typeof ch.introduction === 'string' ? tidy(ch.introduction) : [];
  // Jamieson-Fausset-Brown keeps its notes on the first verse(s) in the chapter's "introduction",
  // sometimes under a line like "Genesis 1:1". Show them as the notes on those verses.
  const refLine = /^(?:[1-3] )?[A-Za-z][A-Za-z ]* \d+:1$/;
  if (intro.length && (introIsVerseNotes || refLine.test(intro[0]))) {
    const first = entries.length ? entries[0].from : (versesInChapter || 1) + 1;
    const paras = refLine.test(intro[0]) ? intro.slice(1) : intro;
    if (first > 1 && paras.length) { entries.unshift({ from: 1, to: first - 1, paras }); intro = []; }
  }
  if (!entries.length && !intro.length) return null;
  return { intro, entries };
}

export async function chapter(source, book, ch, versesInChapter) {
  if (!SOURCES.some(s => s.id === source) || !/^[1-3]?[A-Z]{2,3}$/.test(book) || !Number.isInteger(ch)) return null;
  const key = `c:${source}:${book}:${ch}`;
  try { const cached = await getBible(key); if (cached) return cached.none ? null : cached; } catch {}
  const r = await fetch(`${API}/${source}/${book}/${ch}.json`);
  if (r.status === 404) { try { await putBible(key, { none: true }); } catch {} return null; }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (+r.headers.get('content-length') > MAX) throw new Error('too big');
  const data = parse(await r.json(), versesInChapter, source === 'jamieson-fausset-brown');
  try { await putBible(key, data || { none: true }); } catch {}
  return data;
}
