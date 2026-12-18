// Verifies the bundled KJV (www/data/kjv.json) against independent extractions of the source files.
// usage: node tools/verify-kjv.mjs www/data/kjv.json flat_source1.json [flat_source2.json ...]
import fs from 'node:fs';
const [app, ...refs] = process.argv.slice(2);
const tr = JSON.parse(fs.readFileSync(app, 'utf8'));
const norm = s => s.replace(/^¶\s*/, '').replace(/\s+/g, ' ').trim();
const mine = {};
for (const b of tr.books) b.ch.forEach((c, ci) => c.v.forEach((t, vi) => { mine[`${b.id} ${ci + 1} ${c.n ? c.n[vi] : vi + 1}`] = t; }));
console.log('app verses', Object.keys(mine).length);
for (const r of refs) {
  const ref = JSON.parse(fs.readFileSync(r, 'utf8'));
  const keys = Object.keys(ref).filter(k => k.split(' ')[0] in Object.fromEntries(tr.books.map(b => [b.id, 1])));
  let same = 0, diff = [], missing = 0;
  for (const k of keys) { if (!(k in mine)) { missing++; continue; } norm(ref[k]) === norm(mine[k]) ? same++ : diff.push(k); }
  const extra = Object.keys(mine).filter(k => !(k in ref)).length;
  console.log(r.split('/').pop(), { compared: keys.length, identical: same, different: diff.length, missingInApp: missing, extraInApp: extra });
  diff.slice(0, 5).forEach(k => console.log(' ', k, '\n   app:', mine[k], '\n   ref:', ref[k]));
}
// words of Jesus ranges must fall inside verse text and on word boundaries
let bad = 0, total = 0;
for (const b of tr.books) for (const c of b.ch) for (const [v, rs] of Object.entries(c.j || {})) {
  const i = c.n ? c.n.indexOf(+v) : v - 1; const t = c.v[i];
  for (const [s, e] of rs) { total++; if (s < 0 || e > t.length || /\w/.test(t[s - 1] || '') && /\w/.test(t[s]) || /\w/.test(t[e] || '') && /\w/.test(t[e - 1])) bad++; }
}
console.log('words-of-Jesus ranges', total, 'bad', bad);
// fail the build if anything is off
const count = Object.keys(mine).length;
const crypto = await import('node:crypto');
const sha = crypto.createHash('sha256').update(fs.readFileSync(app)).digest('hex');
const expected = fs.existsSync(new URL('./kjv.sha256', import.meta.url)) ? fs.readFileSync(new URL('./kjv.sha256', import.meta.url), 'utf8').trim() : null;
console.log('sha256', sha, expected ? (sha === expected ? '(matches the checked file)' : '(DOES NOT MATCH the checked file)') : '');
if (count !== 31102 || bad || (expected && sha !== expected)) { console.error('KJV check failed'); process.exit(1); }
