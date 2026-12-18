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
out('title:', $('#pick').textContent.trim(), '| verses:', $$('#chapter .v').length, '| tr:', $('#trpick').textContent.trim());
out('v16:', $('#chapter .v[data-i="15"]').textContent.trim().slice(0, 90));
out('jesus spans in John 3:', $$('#chapter .jw').length);
// go to Genesis 1 via picker
click($('#pick')); click($('[data-tab="ot"]')); click($('[data-book="GEN"]')); click($('[data-ch="1"]'));
out('after pick:', $('#pick').textContent.trim(), $$('#chapter .v').length, 'verses');
// select verse 1 and 2, color yellow
click($('#chapter .v[data-i="0"]')); click($('#chapter .v[data-i="2"]'));
out('sheet:', $('#sheet .ttl span').textContent);
click($('#sheet [data-color="yellow"]'));
out('marks:', $$('#chapter mark.hl.yellow').length, '| v2 marked?', !!$('#chapter .v[data-i="1"] mark'));
// partial selection: words in verse 4 ("And God saw the light")
const tx = $('#chapter .v[data-i="3"] .tx');
const txt = tx.textContent; const s0 = txt.indexOf('saw'), s1 = txt.indexOf('light') + 5;
const r = w.document.createRange(); const tn = tx.firstChild; r.setStart(tn, s0); r.setEnd(tn, s1);
const sel = w.getSelection(); sel.removeAllRanges(); sel.addRange(r);
w.document.dispatchEvent(new w.Event('selectionchange'));
await new Promise(r => setTimeout(r, 400));
out('selbar:', !!$('#selbar'));
click($('#selbar [data-scolor="green"]'));
out('green mark text:', JSON.stringify($('#chapter .v[data-i="3"] mark.green')?.textContent));
// erase part of yellow on verse 1 via selection
const tx1 = $('#chapter .v[data-i="0"] .tx'); const r2 = w.document.createRange();
const m = tx1.querySelector('mark').firstChild; r2.setStart(m, 0); r2.setEnd(m, 16);
sel.removeAllRanges(); sel.addRange(r2); w.document.dispatchEvent(new w.Event('selectionchange')); await new Promise(r => setTimeout(r, 400));
click($('#selbar [data-scolor=""]'));
out('v1 after erase:', $('#chapter .v[data-i="0"] .tx').innerHTML.slice(0, 120));
// bookmark verse 3
click($('#chapter .v[data-i="2"]')); click($('#sheet [data-act="bm"]'));
out('bookmarked v3:', $('#chapter .v[data-i="2"]').classList.contains('bm'));
// narrator
click($('#fab')); await new Promise(r => setTimeout(r, 150));
out('player:', $('#player .lbl')?.textContent, '| spoken first:', spoken[0]?.slice(0, 60), '| count', spoken.length);
click($('#player [data-p="stop"]'));
// saved
click($('[data-nav="saved"]')); out('saved bm items:', $$('.item').length, $('.item .ref span')?.textContent);
click($('[data-stab="hl"]')); out('saved hl items:', $$('.item').length, $$('.item .txt').map(e => e.textContent.slice(0, 40)));
// search
click($('[data-nav="search"]')); $('#q').value = 'only begotten son'; $('#sform').dispatchEvent(new w.Event('submit', { cancelable: true }));
out('search:', $('.section-h').textContent, '|', $$('.item .ref span').map(e => e.textContent).join('; '));
// settings
click($('[data-nav="settings"]'));
const ls = $('#s_lang'); ls.value = 'fil'; ls.dispatchEvent(new w.Event('change', { bubbles: true }));
out('nav fil:', $$('#nav span').map(e => e.textContent).join(','));
const sz = $('#s_size'); sz.value = '32'; sz.dispatchEvent(new w.Event('input', { bubbles: true }));
out('size var:', w.document.documentElement.style.getPropertyValue('--read-size'));
click($('[data-theme-btn="dark"]')); out('theme:', w.document.documentElement.dataset.theme);
// bibles
click($('[data-nav="bibles"]')); await new Promise(r => setTimeout(r, 200));
out('catalog rows:', $$('#catalog .item').length, '| first:', $('#catalog .item .nm')?.textContent);
const bl = $('#bl'); bl.value = 'tgl'; bl.dispatchEvent(new w.Event('change'));
out('tagalog:', $$('#catalog .item .nm').map(e => e.textContent).join(' | '));
out('storage bytes:', w.localStorage.getItem('liwanag.v1')?.length);
bl.value = ''; bl.dispatchEvent(new w.Event('change')); const bq = $('#bq'); bq.value = 'eng_kjv'; bq.dispatchEvent(new w.Event('input'));
out('found eng_kjv:', !!$('[data-dl="eng_kjv"]'));
click($('[data-dl="eng_kjv"]'));
await new Promise(r => setTimeout(r, 6000));
out('installed:', $$('.list')[0].querySelectorAll('.item').length, $$('.list')[0].textContent.replace(/\s+/g, ' ').slice(0, 200));
click($('[data-use="eng_kjv"]')); await new Promise(r => setTimeout(r, 800));
out('reading:', $('#trpick').textContent.trim(), $('#pick').textContent.trim(), $$('#chapter .v').length);
process.exit(0);
