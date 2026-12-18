// Voice narrator checks: node voicetest.mjs nospeech | android | ios
import { JSDOM } from 'jsdom';
import fs from 'fs';
import 'fake-indexeddb/auto';
const MODE = process.argv[2];
const W = '/home/user/bible-app/www/';
const html = fs.readFileSync(W + 'index.html', 'utf8').replace(/<script type="module".*?<\/script>/, '');
const dom = new JSDOM(html, { url: 'https://example.test/', pretendToBeVisual: true });
const w = dom.window;
w.matchMedia = q => ({ matches: false, addEventListener() {} });
w.HTMLElement.prototype.scrollIntoView = function () {};
w.scrollTo = () => {}; w.indexedDB = globalThis.indexedDB;
w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
const log = []; let supported = false; let listeners = {};
if (MODE === 'android' || MODE === 'ios') {
  const mocks = {
    TextToSpeech: {
      isLanguageSupported: async ({ lang }) => { log.push('check ' + lang); return { supported }; },
      speak: async o => { log.push('speak ' + o.lang + ' ' + o.text.slice(0, 30)); if (!supported) throw new Error('This language is not supported.'); },
      stop: async () => {}, getSupportedVoices: async () => ({ voices: supported ? [{ name: 'en-us-x', lang: 'en-US' }] : [] }),
    },
    VoiceSetup: {
      status: async () => ({ engines: [{ name: 'com.google.android.tts' }] }),
      openVoiceInstall: async () => { log.push('openVoiceInstall'); return { opened: 'install' }; },
      openEngineStore: async () => { log.push('openEngineStore'); return { opened: true }; },
    },
    App: { addListener: (ev, fn) => { listeners[ev] = fn; }, exitApp() {} },
  };
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => MODE, Plugins: {}, registerPlugin: n => mocks[n] || null };
}
for (const k of ['window', 'document', 'navigator', 'localStorage', 'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Node', 'MutationObserver', 'MessageEvent', 'innerHeight', 'location', 'TextDecoder'])
  try { Object.defineProperty(globalThis, k, { value: w[k] ?? globalThis[k], configurable: true, writable: true }); } catch {}
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerHeight = 800;
globalThis.fetch = async u => { const b = fs.readFileSync(W + String(u)); return { ok: true, status: 200, json: async () => JSON.parse(b), headers: { get: () => null } }; };
await import(W + 'js/app.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(300);
const $ = s => w.document.querySelector(s);
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const out = (...a) => console.log(MODE + ':', ...a);
out('listen button shown:', !!$('#fab'));
click($('#fab')); await sleep(MODE === 'nospeech' ? 1500 : 300);
const d = $('#voicehelp');
out('help dialog:', !!d, '|', d ? d.textContent.replace(/\s+/g, ' ').trim().slice(0, 220) : '');
out('get voice button:', !!(d && d.querySelector('[value="get"]')));
if (MODE === 'android') {
  click(d.querySelector('[value="get"]')); await sleep(50);
  out('log:', log.join(' | '));
  // person downloads the voice and comes back to the app
  supported = true; listeners.resume && listeners.resume(); log.length = 0;
  click($('#fab')); await sleep(300);
  out('after voice installed:', log.slice(0, 3).join(' | '), '| player:', !!$('#player'), '| speaks:', log.filter(x=>x.startsWith('speak')).length, '| pos:', $('#pick').textContent.trim());
  // Settings shows the status and the Get more voices button
  $('#player') && click($('#player [data-p="stop"]'));
  click([...w.document.querySelectorAll('#nav button')].find(b => /Settings/.test(b.textContent))); await sleep(300);
  out('settings status:', $('#vstat')?.textContent, '| get more voices:', !!$('#getv'));
  log.length = 0; click($('#getv')); await sleep(100); out('get more voices opens:', log.join(' | '));
}
if (MODE === 'nospeech') {
  click(d.querySelector('button')); await sleep(20);
  click([...w.document.querySelectorAll('#nav button')].find(b => /Settings/.test(b.textContent))); await sleep(1600);
  out('settings status:', $('#vstat')?.textContent.slice(0, 60));
}
// The pop-up from "Get more voices" must always close: X, Back, and a tap outside.
{
  const open = async () => { $('#voicehelp')?.remove(); click([...w.document.querySelectorAll('#nav button')].find(b => /Settings/.test(b.textContent))); await sleep(200); click($('#getv')); await sleep(300); return $('dialog[open]'); };
  let dl = await open();
  if (dl) { click(dl.querySelector('.dx')); await sleep(20); out('closes with X:', !$('dialog[open]')); }
  else out('no pop-up from Get more voices (opened phone screen instead)');
  dl = await open();
  if (dl) {
    if (listeners.backButton) listeners.backButton(); else w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await sleep(20); out('closes with Back:', !$('dialog[open]'));
  }
  dl = await open();
  if (dl) { dl.dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: 5, clientY: 5 })); await sleep(20); out('closes with tap outside:', !$('dialog[open]')); }
}
process.exit(0);
