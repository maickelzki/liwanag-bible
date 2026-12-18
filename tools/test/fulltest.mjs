import { JSDOM } from 'jsdom';
import fs from 'fs';
import 'fake-indexeddb/auto';
const W = '/home/user/bible-app/www/';
const html = fs.readFileSync(W + 'index.html', 'utf8').replace(/<script type="module".*?<\/script>/, '');
const dom = new JSDOM(html, { url: 'https://example.test/', pretendToBeVisual: true });
const w = dom.window;
w.matchMedia = q => ({ matches: false, addEventListener() {} });
w.HTMLElement.prototype.scrollIntoView = function () {};
w.scrollTo = () => {}; w.indexedDB = globalThis.indexedDB;
w.HTMLDialogElement && (w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); });
w.HTMLDialogElement && (w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); });
const spoken = [];
class U { constructor(t) { this.text = t; } }
w.SpeechSynthesisUtterance = U;
w.speechSynthesis = { getVoices: () => [{ voiceURI: 'v1', name: 'Test', lang: 'en-US' }], speak(u) { spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 1); }, cancel() {} };
for (const k of ['window', 'document', 'navigator', 'localStorage', 'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Node', 'MutationObserver', 'MessageEvent', 'SpeechSynthesisUtterance', 'speechSynthesis', 'innerHeight', 'indexedDB', 'location', 'TextDecoder'])
  try { if (k === 'indexedDB') continue; Object.defineProperty(globalThis, k, { value: w[k] ?? globalThis[k], configurable: true, writable: true }); } catch (e) { console.log('skip', k); }
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerHeight = 800;
globalThis.fetch = async u => { const p = String(u).startsWith('https://bible.helloao.org/api/eng_kjv/complete.json') ? '/tmp/dl/kjv/eng_kjv.json' : W + String(u); const b = fs.readFileSync(p); return { ok: true, status: 200, json: async () => JSON.parse(b), headers: { get: () => null } }; };
await import(W + 'js/app.js');
await new Promise(r => setTimeout(r, 300));
const $ = s => w.document.querySelector(s);
const $$ = s => [...w.document.querySelectorAll(s)];
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const out = (...a) => console.log(...a);

const kjv = JSON.parse(fs.readFileSync(W + 'data/kjv.json'));
let chapters = 0, verses = 0, bad = 0;
for (const bk of kjv.books) for (let c = 1; c <= bk.ch.length; c++) {
  // jump straight to each chapter through the book picker
  click($('#pick')); const tab = $('[data-tab="' + (['MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV'].includes(bk.id) ? 'nt' : 'ot') + '"]'); if (tab) click(tab);
  click($('[data-book="' + bk.id + '"]')); if (bk.ch.length > 1) click($('[data-ch="' + c + '"]'));
  chapters++;
  const shown = $$('#chapter .v .tx').map(e => e.textContent);
  const src = bk.ch[c - 1].v;
  if (shown.length !== src.length) { bad++; console.log('count', bk.id, c, $('#pick').textContent.trim(), !!$('#layer .overlay'), $('#ovbody')?.innerHTML.slice(0,150)); continue; }
  src.forEach((t, i) => { verses++; if (shown[i] !== t) { bad++; if (bad < 5) console.log('diff', bk.id, c, i + 1); } });
}
console.log({ chapters, verses, bad });
process.exit(0);