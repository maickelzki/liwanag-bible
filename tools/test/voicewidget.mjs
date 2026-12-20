// Voice narrator checks: node voicetest.mjs nospeech | android | ios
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
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const out = (...a) => console.log(...a);
out('opened from widget at start:', $('#pick').textContent.trim(), '| flashed verse:', !!$('#chapter .v.flash') || 'n/a');
listeners.appUrlOpen({ url: 'com.liwanagbible.app://read?b=JHN&c=3&v=16' }); await sleep(200);
out('widget tap opens:', $('#pick').textContent.trim());
listeners.appUrlOpen({ url: 'com.liwanagbible.app://read?b=<x>&c=999&v=1' }); await sleep(100);
listeners.appUrlOpen({ url: 'https://evil.example/read?b=GEN&c=1&v=1' }); await sleep(100);
out('bad links ignored, still at:', $('#pick').textContent.trim());
click([...w.document.querySelectorAll('#nav button')].find(b => /Settings/.test(b.textContent))); await sleep(400);
out('voice list heading:', $('#vlist-h').textContent);
out('voice rows:', [...w.document.querySelectorAll('.vpick')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
const pick = [...w.document.querySelectorAll('[data-voice]')].find(b => b.dataset.voice === 'en-us-x-tpf-local');
log.length = 0; click(pick); await sleep(300);
out('picked voice checked:', pick.getAttribute('aria-checked'), '| saved:', JSON.stringify(JSON.parse(w.localStorage.getItem('liwanag.v1') || '{}').settings?.voices || null));
out('engine log:', log.join(' | '));
out('engine button:', !!$('#enginev')); click($('#enginev')); await sleep(50);
out('widget button:', !!$('#addwidget')); log.length = 0; click($('#addwidget')); await sleep(100); out('widget log:', log.join(' | '), '| toast:', $('#toast')?.textContent || '');
const ws = $('#s_wevery'); out('widget timer choices:', ws && [...ws.options].map(o => o.textContent).join(', '), '| shows saved:', ws && ws.value);
log.length = 0; ws.value = '5'; ws.dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(50); out('widget timer set:', log.join(' | '));
out('update bar shown:', !!$('#updbar'), '|', $('#updbar') && $('#updbar').textContent.replace(/\s+/g, ' ').trim());
log.length = 0; click($('[data-upd="go"]')); await sleep(50); out('update tap:', log.join(' | '), '| bar gone:', !$('#updbar'));
log.length = 0; listeners.resume && listeners.resume(); await sleep(50); out('checks again on resume within a day:', log.includes('updcheck'));
process.exit(0);
