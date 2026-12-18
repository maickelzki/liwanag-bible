// Build www/data/kjv.json from the Free Use Bible API eng_kjv complete.json.
// usage: node tools/build-kjv.mjs <eng_kjv.json> <out.json>
import fs from 'node:fs';
import crypto from 'node:crypto';
import { convertComplete, countVerses } from '../www/js/convert.js';
const [src, out] = process.argv.slice(2);
const tr = convertComplete(JSON.parse(fs.readFileSync(src, 'utf8')));
tr.id = 'KJV'; tr.short = 'KJV'; tr.name = 'King James Version';
tr.note = 'Authorized King James Version (1769 Oxford text). Public domain. Source: eBible.org eng-kjv2006 via the Free Use Bible API.';
const json = JSON.stringify(tr);
fs.writeFileSync(out, json);
console.log(countVerses(tr), 'bytes', json.length, 'sha256', crypto.createHash('sha256').update(json).digest('hex'));
