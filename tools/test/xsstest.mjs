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
globalThis.fetch = async u => { const p = String(u).startsWith('https://bible.helloao.org/api/eng_kjv/complete.json') ? '/tmp/dl/kjv/poison.json' : W + String(u); const b = fs.readFileSync(p); return { ok: true, status: 200, json: async () => JSON.parse(b), headers: { get: () => null } }; };
await import(W + 'js/app.js');
await new Promise(r => setTimeout(r, 300));
const $ = s => w.document.querySelector(s);
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const bad = () => w.document.querySelectorAll('img, iframe, [onerror], [onclick]').length;
const nav = name => click([...w.document.querySelectorAll('#nav button')].find(b => b.textContent.includes(name)));
nav('Bibles'); await new Promise(r => setTimeout(r, 300));
const bl = $('#bl'); if (bl) { bl.value = ''; bl.dispatchEvent(new w.Event('change')); }
const bq = $('#bq'); bq.value = 'eng_kjv'; bq.dispatchEvent(new w.Event('input'));
click($('[data-dl="eng_kjv"]')); await new Promise(r => setTimeout(r, 2500));
console.log('after download, injected nodes:', bad(), [...w.document.querySelectorAll('img, iframe, [onerror], [onclick]')].map(e=>e.outerHTML.slice(0,120)+' IN '+(e.parentElement?.className||e.parentElement?.id)));
click($('[data-use="eng_kjv"]')); await new Promise(r => setTimeout(r, 800));
console.log('reading:', $('#pick') && $('#pick').textContent.trim(), '| injected nodes:', bad());
click($('#pick')); await new Promise(r => setTimeout(r, 200)); console.log('book list injected:', bad());
nav('Search'); await new Promise(r => setTimeout(r, 200));
const q = $('#q') || $('input[type=search]'); if (q) { q.value = 'beginning'; q.dispatchEvent(new w.Event('input')); q.form ? q.form.dispatchEvent(new w.Event('submit')) : 0; }
await new Promise(r => setTimeout(r, 800)); console.log('search injected:', bad());
nav('Bibles'); await new Promise(r => setTimeout(r, 200)); console.log('bibles list injected:', bad());
console.log('payload ran:', !!w.__x);
process.exit(0);
