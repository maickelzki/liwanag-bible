// Builds the verse list for the Android home screen widget from the bundled KJV,
// so every word comes from the same checked KJV text the app reads.
// Run: node tools/make-widget-verses.mjs  (writes android/app/src/main/res/raw/verses.json)
import fs from 'fs';
const kjv = JSON.parse(fs.readFileSync(new URL('../www/data/kjv.json', import.meta.url)));
const REFS = `NUM 6:24-26; DEU 31:6; DEU 31:8; DEU 33:27; JOS 1:9; EXO 14:14; 1CH 16:11; 2CH 7:14;
PSA 4:8; PSA 9:9; PSA 16:8; PSA 16:11; PSA 18:2; PSA 19:14; PSA 23:1; PSA 23:4; PSA 27:1; PSA 27:14; PSA 28:7;
PSA 29:11; PSA 30:5; PSA 31:24; PSA 32:8; PSA 34:8; PSA 34:18; PSA 37:4; PSA 37:5; PSA 46:1; PSA 46:10; PSA 55:22;
PSA 56:3; PSA 73:26; PSA 91:1-2; PSA 91:11; PSA 118:24; PSA 119:105; PSA 121:1-2; PSA 121:7-8; PSA 139:14;
PSA 145:18; PSA 147:3; PRO 3:5-6; PRO 16:3; PRO 17:22; PRO 18:10; ISA 26:3; ISA 40:29; ISA 40:31; ISA 41:10;
ISA 43:2; ISA 54:10; ISA 58:11; JER 29:11; JER 33:3; LAM 3:22-23; NAM 1:7; ZEP 3:17; MAT 6:33; MAT 6:34; MAT 7:7;
MAT 11:28-30; MAT 19:26; MAT 28:20; MRK 9:23; MRK 10:27; MRK 11:24; LUK 1:37; JHN 3:16; JHN 8:12; JHN 10:10;
JHN 14:1; JHN 14:6; JHN 14:27; JHN 16:33; ROM 5:8; ROM 8:28; ROM 8:31; ROM 8:38-39; ROM 12:2; ROM 12:12; ROM 15:13;
1CO 10:13; 1CO 13:13; 1CO 15:58; 2CO 5:7; 2CO 5:17; 2CO 12:9; GAL 2:20; GAL 6:9; EPH 2:8-9; EPH 3:20; EPH 4:32;
EPH 6:10; PHP 1:6; PHP 4:6-7; PHP 4:8; PHP 4:13; PHP 4:19; COL 3:23; 1TH 5:16-18; 2TH 3:3; 2TI 1:7; HEB 4:16;
HEB 11:1; HEB 13:5; HEB 13:8; JAS 1:5; 1PE 5:7; 1JN 1:9; 1JN 4:18; 1JN 4:19; REV 21:4`;
const MAX = 330; // longer passages don't fit a home screen widget
const out = [], problems = [];
for (const ref of REFS.split(/;\s*/).map(s => s.trim()).filter(Boolean)) {
  const m = ref.match(/^([1-3]?[A-Z]{2,3}) (\d+):(\d+)(?:-(\d+))?$/);
  if (!m) { problems.push('bad ref ' + ref); continue; }
  const [, b, c, v1, v2] = m;
  const book = kjv.books.find(x => x.id === b);
  const ch = book && book.ch[+c - 1];
  if (!ch) { problems.push('missing ' + ref); continue; }
  const nums = ch.n || ch.v.map((_, i) => i + 1);
  const parts = [];
  for (let v = +v1; v <= +(v2 || v1); v++) {
    const i = nums.indexOf(v);
    if (i < 0) { problems.push('missing verse ' + ref); break; }
    parts.push(ch.v[i]);
  }
  const text = parts.join(' ');
  if (text.length > MAX) { problems.push(`too long (${text.length}) ${ref}`); continue; }
  out.push({ t: text, r: `${b === "PSA" ? "Psalm" : book.name} ${c}:${v1}${v2 ? '-' + v2 : ''}`, b, c: +c, v: +v1 });
}
if (problems.length) console.log('Left out:\n  ' + problems.join('\n  '));
if (out.length < 80) { console.error('Too few verses: ' + out.length); process.exit(1); }
const dir = new URL('../android/app/src/main/res/raw/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(new URL('verses.json', dir), JSON.stringify(out));
console.log(`Wrote ${out.length} verses.`);
