// Converts a translation in the Free Use Bible API "complete.json" format
// (https://bible.helloao.org) into the app's compact format.
// The same code builds the bundled KJV and converts translations downloaded in the app.
//
// Compact format:
// { id, name, short, lang, dir, license, licenseUrl, website, books: [
//   { id, name, short, ch: [ { v: [verse text...], n?: [verse numbers if not 1..N],
//       p?: [verse numbers that start a paragraph], j?: {verse: [[start,end],...]} (words of Jesus),
//       h?: {verse: heading shown before it}, s?: subtitle (e.g. psalm title) } ] } ] }

const NO_SPACE_BEFORE = /^[,.;:?!)\]’”'"»]/;

export function verseText(content) {
  let out = '';
  const jesus = [];
  let heading = null;
  for (const part of content) {
    let s = '';
    let isJesus = false;
    if (typeof part === 'string') s = part;
    else if (part && typeof part.text === 'string') { s = part.text; isJesus = !!part.wordsOfJesus; }
    else if (part && part.lineBreak) s = ' ';
    else if (part && typeof part.heading === 'string') { if (!out.trim()) heading = part.heading; continue; }
    else continue; // footnote reference
    if (!s) continue;
    if (out && !/\s$/.test(out) && !/^\s/.test(s) && !NO_SPACE_BEFORE.test(s)) out += ' ';
    if (isJesus) {
      const lead = s.match(/^\s*/)[0].length;
      const start = out.length + lead;
      out += s;
      const end = out.replace(/\s+$/, '').length;
      if (end > start) jesus.push([start, end]);
    } else out += s;
  }
  // collapse whitespace while keeping the Jesus ranges aligned
  return normalize(out, jesus, heading);
}

function normalize(text, ranges, heading) {
  const map = []; // old index -> new index
  let res = '';
  let prevSpace = true;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const sp = /\s/.test(c);
    map[i] = res.length;
    if (sp) { if (!prevSpace) res += ' '; prevSpace = true; }
    else { res += c; prevSpace = false; }
  }
  map[text.length] = res.length;
  let trimmedEnd = res.replace(/\s+$/, '').length;
  res = res.slice(0, trimmedEnd);
  let paragraph = false;
  let shift = 0;
  const m = res.match(/^¶\s*/);
  if (m) { paragraph = true; shift = m[0].length; res = res.slice(shift); }
  const j = ranges
    .map(([s, e]) => [Math.max(0, map[s] - shift), Math.min(res.length, map[e] - shift)])
    .filter(([s, e]) => e > s);
  return { text: res, jesus: j, paragraph, heading };
}

function joinContent(arr) {
  return arr.map(x => (typeof x === 'string' ? x : x && x.text ? x.text : '')).join(' ').replace(/\s+/g, ' ').trim();
}

export function convertComplete(src) {
  const t = src.translation;
  const out = {
    id: t.id, name: t.name, short: t.shortName || t.id, lang: t.language, dir: t.textDirection || 'ltr',
    license: t.license || null, licenseUrl: t.licenseUrl || '', website: t.website || '',
    englishName: t.englishName || t.name, languageName: t.languageName || '', books: []
  };
  for (const b of src.books) {
    const book = { id: b.id, name: b.commonName || b.name, short: b.shortName || '', ch: [] };
    for (const c of b.chapters) {
      const chap = { v: [] };
      const nums = [];
      let pendingPara = false, pendingHead = null;
      for (const it of c.chapter.content) {
        if (it.type === 'line_break') { if (it.paragraph) pendingPara = true; continue; }
        if (it.type === 'heading') { pendingHead = joinContent(it.content); continue; }
        if (it.type === 'hebrew_subtitle') { chap.s = (chap.s ? chap.s + ' ' : '') + joinContent(it.content); continue; }
        if (it.type !== 'verse') continue;
        const r = verseText(it.content);
        const n = it.number;
        // some sources split one verse number over several items: merge them
        if (nums.length && nums[nums.length - 1] === n) {
          const k = chap.v.length - 1;
          const add = (chap.v[k] ? ' ' : '') + r.text;
          if (r.jesus.length) {
            (chap.j ||= {})[n] ||= [];
            const off = chap.v[k].length + (chap.v[k] ? 1 : 0);
            for (const [s, e] of r.jesus) chap.j[n].push([s + off, e + off]);
          }
          chap.v[k] += add;
          continue;
        }
        nums.push(n);
        chap.v.push(r.text);
        if (r.paragraph || pendingPara) (chap.p ||= []).push(n);
        const head = pendingHead || r.heading;
        if (head) (chap.h ||= {})[n] = head;
        if (r.jesus.length) (chap.j ||= {})[n] = r.jesus;
        pendingPara = false; pendingHead = null;
      }
      if (nums.some((x, i) => x !== i + 1)) chap.n = nums;
      book.ch.push(chap);
    }
    out.books.push(book);
  }
  return out;
}

export function countVerses(tr) {
  let books = 0, chapters = 0, verses = 0;
  for (const b of tr.books) { books++; for (const c of b.ch) { chapters++; verses += c.v.length; } }
  return { books, chapters, verses };
}
