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
      widgetStatus: async () => ({ canPin: true, placed: false }),
      pinWidget: async () => { log.push('pinWidget'); return { asked: true }; },
      openTestBuilds: async () => { log.push('openTestBuilds'); return { opened: true }; },
    },
    AppUpdate: { getAppUpdateInfo: async () => { log.push('updcheck'); throw new Error('Install Error(-10): The app is not owned by any user on this device.'); }, performImmediateUpdate: async () => { log.push('performImmediateUpdate'); }, openAppStore: async () => { log.push('openAppStore'); } },
    App: { addListener: (ev, fn) => { listeners[ev] = fn; }, exitApp() {}, getLaunchUrl: async () => ({ url: 'com.liwanagbible.app://read?b=PSA&c=23&v=1' }), getInfo: async () => ({ version: '1.0.8', build: '8' }) },
  };
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => MODE, Plugins: {}, registerPlugin: n => mocks[n] || null };
}
for (const k of ['window', 'document', 'navigator', 'localStorage', 'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Node', 'MutationObserver', 'MessageEvent', 'innerHeight', 'location', 'TextDecoder'])
  try { Object.defineProperty(globalThis, k, { value: w[k] ?? globalThis[k], configurable: true, writable: true }); } catch {}
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerHeight = 800;
let ghPublic = false;
globalThis.fetch = async u => {
  if (String(u).startsWith('https://api.github.com/')) { log.push('gh'); return ghPublic ? { ok: true, status: 200, json: async () => [{ tag_name: 'test-build-9' }, { tag_name: 'test-build-8' }, { tag_name: 'v<script>' }] } : { ok: false, status: 404, json: async () => ({}) }; } const b = fs.readFileSync(W + String(u)); return { ok: true, status: 200, json: async () => JSON.parse(b), headers: { get: () => null } }; };
await import(W + 'js/app.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(600);
const $ = s => w.document.querySelector(s);
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
console.log('start, private list:', log.filter(x => /upd|gh|open/.test(x)).join(' | '), '| bar:', !!$('#updbar'));
click($('[data-nav="settings"]')); await sleep(300);
log.length = 0; click($('#checkupd')); await sleep(2000);
console.log('manual check, private:', log.join(' | '), '| toast:', [...w.document.querySelectorAll('#toast, .toast')].map(x => x.textContent).join(' '));
ghPublic = true; log.length = 0; click($('#checkupd')); await sleep(400);
console.log('manual check, public:', log.join(' | '), '| bar:', $('#updbar') && $('#updbar').textContent.replace(/\s+/g, ' ').trim());
log.length = 0; click($('[data-upd="go"]')); await sleep(50); console.log('tap update:', log.join(' | '));
process.exit(0);
