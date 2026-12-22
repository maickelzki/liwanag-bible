// Fails the build when www/sw.js (the web version's offline copy) doesn't list exactly the app's files.
import fs from 'fs'; import path from 'path';
const root = 'www';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(root, path.join(d, e.name)).split(path.sep).join('/')]);
const files = walk(root).filter(f => f !== 'sw.js').sort();
const listed = [...fs.readFileSync('www/sw.js', 'utf8').matchAll(/^\s+'([^']+)',?$/gm)].map(m => m[1]).filter(f => f !== './').sort();
const missing = files.filter(f => !listed.includes(f)), extra = listed.filter(f => !files.includes(f));
if (missing.length || extra.length) { console.error('sw.js file list is out of date. Not listed:', missing, 'Listed but gone:', extra); process.exit(1); }
console.log(`sw.js lists all ${files.length} app files`);
