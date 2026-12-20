// Writes every KJV verse, one per line, for tools/voice/PhonemizerCheck.java.
import fs from 'fs';
const kjv = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = [];
const walk = o => { if (typeof o === 'string') out.push(o.replace(/\s+/g, ' ')); else if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!['id', 'name', 'short', 'lang', 'dir', 'n', 'title'].includes(k)) walk(v); };
walk(kjv.books);
fs.writeFileSync(process.argv[3], out.join('\n') + '\n');
console.log(out.length + ' verses');
