// Downloadable English voices: download, pick, read aloud, stop, delete, failures. node lightvoicetest.mjs
import { JSDOM } from 'jsdom';
import fs from 'fs';
import 'fake-indexeddb/auto';
const MODE = 'android';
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
const LV = [{ id: 'kristin', name: 'Kristin', gender: 'w' }, { id: 'ljspeech', name: 'Linda', gender: 'w' }, { id: 'norman', name: 'Norman', gender: 'm' }];
const lvHave = new Set(); let lvFail = null, lvProgress = null;
if (MODE === 'android' || MODE === 'ios') {
  const mocks = {
    TextToSpeech: {
      isLanguageSupported: async ({ lang }) => { log.push('check ' + lang); return { supported }; },
      speak: async o => { log.push('speak ' + o.lang + ' voice=' + o.voice + ' ' + o.text.slice(0, 20)); if (!supported) throw new Error('This language is not supported.'); },
      stop: async () => {}, getSupportedVoices: async () => ({ voices: [
        { voiceURI: 'en-gb-x-gba-network', name: 'English United Kingdom', lang: 'en-GB', localService: false },
        { voiceURI: 'en-us-x-iob-local', name: 'English United States', lang: 'en-US', localService: true },
        { voiceURI: 'en-us-x-tpf-local', name: 'English United States', lang: 'en-US', localService: true },
        { voiceURI: 'es-es-x-eea-local', name: 'Spanish Spain', lang: 'es-ES', localService: true },
        { voiceURI: 'fil-ph-x-fie-local', name: 'Filipino Philippines', lang: 'fil-PH', localService: true } ] }),
    },
    VoiceSetup: {
      status: async () => ({ engines: [{ name: 'com.google.android.tts' }] }),
      openVoiceInstall: async () => { log.push('openVoiceInstall'); return { opened: 'install' }; },
      openEngineStore: async () => { log.push('openEngineStore'); return { opened: true }; },
      voices: async () => ({ voices: [
        { name: 'en-gb-x-gba-network', quality: 400, network: true, installed: true },
        { name: 'en-us-x-iob-local', quality: 300, network: false, installed: false },
        { name: 'en-us-x-tpf-local', quality: 400, network: false, installed: true } ] }),
      openEngineSettings: async () => { log.push('openEngineSettings'); return { opened: true }; },
      widgetStatus: async () => ({ canPin: true, placed: true, every: 60 }),
      setWidgetEvery: async ({ minutes }) => { log.push('every ' + minutes); return { every: minutes }; },
      pinWidget: async () => { log.push('pinWidget'); return { asked: true }; },
    },
    LightVoices: {
      catalog: async () => ({ voices: LV.map(v => ({ ...v, bytes: 63531507, installed: lvHave.has(v.id) })) }),
      download: async ({ id }) => {
        log.push('download ' + id);
        if (lvFail) { const e = new Error('x'); e.code = lvFail; throw e; }
        lvProgress && lvProgress({ id, done: 31765753, total: 63531507 });
        await new Promise(r => setTimeout(r, 30));
        lvHave.add(id);
      },
      cancel: async ({ id }) => { log.push('cancel ' + id); },
      remove: async ({ id }) => { log.push('remove ' + id); lvHave.delete(id); },
      speak: async o => { log.push('light speak ' + o.voice + ' rate=' + o.rate + ' ' + o.text.slice(0, 26)); await new Promise(r => setTimeout(r, 20)); },
      stop: async () => { log.push('light stop'); },
      addListener: (ev, fn) => { if (ev === 'progress') lvProgress = fn; },
    },
    AppUpdate: { getAppUpdateInfo: async () => { log.push('updcheck'); return { updateAvailability: 2, immediateUpdateAllowed: true, currentVersionCode: 6, availableVersionCode: 7 }; }, performImmediateUpdate: async () => { log.push('performImmediateUpdate'); }, openAppStore: async () => { log.push('openAppStore'); } },
    App: { addListener: (ev, fn) => { listeners[ev] = fn; }, exitApp() {}, getLaunchUrl: async () => ({ url: 'com.liwanagbible.app://read?b=PSA&c=23&v=1' }), getInfo: async () => ({ version: '1.0.9' }) },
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
await sleep(500);
supported = true;
const $ = s => w.document.querySelector(s);
const $$ = s => [...w.document.querySelectorAll(s)];
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const out = (...a) => console.log(...a);
const saved = () => JSON.parse(w.localStorage.getItem('liwanag.v1') || '{}').settings?.voices || null;
const goSettings = async () => { click($$('#nav button').find(b => /Settings/.test(b.textContent))); await sleep(400); };
const goRead = async () => { click($$('#nav button').find(b => /Read/.test(b.textContent))); await sleep(300); };
await goSettings();
out('section:', $('#lvlist') ? 'shown' : 'missing');
out('rows:', $$('#lvlist .vrow').map(r => r.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
// a failed download for lack of space
lvFail = 'space'; click($('[data-lvget="norman"]')); await sleep(150);
out('no space:', $('dialog[open]')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 60));
$('dialog[open] button') && click($('dialog[open] button')); await sleep(50);
lvFail = 'network'; click($('[data-lvget="norman"]')); await sleep(150);
out('network failure toast:', $('.toast')?.textContent);
lvFail = null;
// a good download
log.length = 0; click($('[data-lvget="kristin"]')); await sleep(5);
out('while downloading:', $('#lvp-kristin')?.textContent, '| stop button:', !!$('[data-lvcancel="kristin"]'));
await sleep(200);
out('done toast:', $('.toast')?.textContent);
out('saved voice:', JSON.stringify(saved()));
out('list now:', $$('#lvlist .vrow').map(r => r.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
out('first voice in narrator list:', $$('.vpick')[1]?.textContent.replace(/\s+/g, ' ').trim(), '| checked:', $$('.vpick')[1]?.getAttribute('aria-checked'));
// reading aloud uses it
await goRead();
log.length = 0;
click($('.v[data-i="0"]')); await sleep(50); click($('[data-act="listen"]')); await sleep(120);
out('reading log:', log.slice(0, 3).join(' | '));
click($('#player [data-p="stop"]')); await sleep(50);
out('stop reaches the voice:', log.includes('light stop'));
// a phone voice still works when picked
await goSettings();
const phone = $$('[data-voice]').find(b => b.dataset.voice === 'en-us-x-tpf-local');
log.length = 0; click(phone); await sleep(200);
out('phone voice try:', log.filter(x => x.startsWith('speak') || x.startsWith('light speak')).join(' | '));
// pick Kristin again, then delete her
click($$('[data-voice]').find(b => b.dataset.voice === 'light:kristin')); await sleep(150);
log.length = 0; click($('[data-lvdel="kristin"]')); await sleep(50);
out('delete asks:', $('dialog[open]')?.textContent.replace(/\s+/g, ' ').trim());
click($('dialog[open] [value="yes"]')); await sleep(200);
out('delete log:', log.join(' | '), '| saved voice:', JSON.stringify(saved()));
out('Kristin gone from narrator list:', !$$('[data-voice]').some(b => b.dataset.voice === 'light:kristin'));
// the same list on the Bibles screen, next to the translation downloads
click($$('#nav button').find(b => /Bibles/.test(b.textContent))); await sleep(400);
const heads = $$('.section-h').map(x => x.textContent);
out('Bibles screen sections:', heads.join(' | '));
out('Bibles screen voices:', $$('#lvlist .vrow').map(r => r.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
log.length = 0; click($('[data-lvget="norman"]')); await sleep(250);
out('download from Bibles screen:', log.join(' | '), '| toast:', $('.toast')?.textContent, '| row:', $$('#lvlist .vrow')[2]?.textContent.replace(/\s+/g, ' ').trim());
process.exit(0);
