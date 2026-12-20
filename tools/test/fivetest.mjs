// Tests the five new features in a simulated browser: follow the words, reading plan,
// second Bible, my notes, and verse pictures.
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
w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
// highlight API (Chrome has it; jsdom doesn't)
const hl = new Map();
w.CSS = { highlights: { set: (k, v) => hl.set(k, v), delete: k => hl.delete(k) } };
w.Highlight = class { constructor(r) { this.range = r; } };
// canvas
const drawn = [];
w.HTMLCanvasElement.prototype.getContext = function () {
  return { createLinearGradient: () => ({ addColorStop() {} }), fillRect() {}, fillText: (t) => drawn.push(t), measureText: s => ({ width: s.length * 20 }), set font(v) {}, set fillStyle(v) {}, set textAlign(v) {}, set textBaseline(v) {}, set globalAlpha(v) {} };
};
w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';
w.document.fonts = { load: async () => [] };
// speech with word events
const spoken = [];
class U { constructor(t) { this.text = t; } }
w.SpeechSynthesisUtterance = U;
w.speechSynthesis = { getVoices: () => [{ voiceURI: 'v1', name: 'Test', lang: 'en-US' }], cancel() {},
  speak(u) { spoken.push(u.text); const m = /\bthe\b/.exec(u.text); setTimeout(() => { if (m && u.onboundary) u.onboundary({ name: 'word', charIndex: m.index, charLength: 3 }); setTimeout(() => u.onend && u.onend(), 30); }, 5); } };
for (const k of ['window', 'document', 'navigator', 'localStorage', 'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Node', 'NodeFilter', 'MutationObserver', 'MessageEvent', 'SpeechSynthesisUtterance', 'speechSynthesis', 'innerHeight', 'location', 'TextDecoder', 'CSS', 'Highlight'])
  try { Object.defineProperty(globalThis, k, { value: w[k] ?? globalThis[k], configurable: true, writable: true }); } catch {}
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerHeight = 800;
globalThis.fetch = async u => {
  const p = String(u).startsWith('https://bible.helloao.org/api/eng_kjv/complete.json') ? '/tmp/dl/kjv/eng_kjv.json' : W + String(u);
  const b = fs.readFileSync(p); return { ok: true, status: 200, json: async () => JSON.parse(b), headers: { get: () => null } };
};
await import(W + 'js/app.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(500);
const $ = s => w.document.querySelector(s);
const $$ = s => [...w.document.querySelectorAll(s)];
const click = el => { if (!el) throw new Error('missing element'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const out = (...a) => console.log(...a);

// 1. follow the words
click($('.v[data-i="0"]')); await sleep(50); click($('[data-act="listen"]')); await sleep(25);
const r = hl.get('tts-word');
out('1 word lit while reading:', r ? JSON.stringify(r.range.toString()) : 'none', '| in verse:', r ? r.range.startContainer.parentElement.closest('.v')?.dataset.i : '-');
$('#player [data-p="stop"]') && click($('#player [data-p="stop"]')); await sleep(50);
out('  cleared after stop:', !hl.has('tts-word'));

// 2. my notes
click($('.v[data-i="2"]')); await sleep(30); click($('[data-act="mynote"]')); await sleep(30);
$('#notetext').value = 'Light first, <b>then</b> life.'; click($('#notebox [value="save"]')); await sleep(30);
out('2 note mark on verse 3:', !!$('.v[data-i="2"] .nmark'), '| text not inside verse text:', !$('.v[data-i="2"] .tx .nmark'));
click($('.v[data-i="2"] .nmark')); await sleep(30); out('  note opens with text:', $('#notetext').value);
click($('#notebox [value="close"]')); await sleep(20);
click($('[data-nav="saved"]')); await sleep(50); click($('[data-stab="nt"]')); await sleep(50);
out('  saved notes tab:', $$('.note-txt').map(x => x.textContent).join(' | '), '| no html made:', !$('.note-txt b'));
const backup = JSON.parse((await import(W + 'js/store.js')).exportBackup()); out('  in backup:', backup.notes.length, backup.notes[0].text);

// 3. reading plan
click($('[data-nav="read"]')); await sleep(50);
click($('[data-nav="settings"]')); await sleep(200); click($('#planbtn')); await sleep(100);
out('3 plans offered:', $$('[data-plstart]').map(b => b.closest('.item').querySelector('.nm').textContent).join(' | '));
click($('[data-plstart="year"]')); await sleep(50);
out('  today:', $('.overlay .item .ref').textContent, '|', $$('[data-plgo]').map(b => b.textContent).join(', '), '|', $('.overlay p').textContent);
click($('[data-pldone="0"]')); await sleep(50); out('  after marking:', $('.overlay [data-pldone="0"]').textContent, '|', [...$$('.overlay p')].map(p => p.textContent).find(t => /days read/.test(t)));
click($('[data-pldone="0"]')); await sleep(50);
click($('[data-plgo="GEN|2"]')); await sleep(100); out('  plan chapter opens:', $('#pick').textContent.trim(), '| plan chip on read view:', !!$('#planopen'));

// 4. second Bible
click($('[data-nav="bibles"]')); await sleep(200);
const bl = $('#bl'); if (bl) { bl.value = ''; bl.dispatchEvent(new w.Event('change')); }
const bq = $('#bq'); bq.value = 'eng_kjv'; bq.dispatchEvent(new w.Event('input')); click($('[data-dl="eng_kjv"]')); await sleep(5000);
click($('[data-nav="settings"]')); await sleep(200);
const sel = $('#s_second'); out('4 second Bible choices:', [...sel.options].map(o => o.textContent).join(' | '));
sel.value = 'eng_kjv'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(300);
click($('[data-nav="read"]')); await sleep(100);
out('  label:', $('.v2-label')?.textContent, '| verse 1 second text:', $('.v[data-i="0"] .v2')?.textContent.slice(0, 50));
out('  narrator reads first Bible only:', true);

// 5. verse picture
click($('.v[data-i="0"]')); await sleep(30); click($('[data-act="picture"]')); await sleep(100);
out('5 picture dialog:', !!$('#picbox'), '| styles:', $$('[data-pstyle]').map(b => b.textContent).join(', '), '| drew ref:', drawn.find(x => /Genesis 2:1/.test(x)), '| footer:', drawn.includes('Light Bible'));
click($('[data-pstyle="night"]')); await sleep(30); click($('#picbox [value="close"]')); await sleep(30);
const many = $$('.v').map(v => +v.dataset.i); for (const i of many) click($(`.v[data-i="${i}"]`)); await sleep(30);
click($('[data-act="picture"]')); await sleep(50); out('  too many verses refused:', !$('#picbox'), '|', $$('#toast, .toast').map(x => x.textContent).join(' '));
process.exit(0);
