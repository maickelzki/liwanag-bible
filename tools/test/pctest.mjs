// Windows app (Tauri) checks: web links open in the browser, version, update check. node pctest.mjs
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
const log = []; let supported = false; let listeners = {};
const calls = [];
w.__TAURI__ = { core: { invoke: async (cmd, args) => { calls.push(cmd + ' ' + JSON.stringify(args || {})); if (cmd === 'plugin:app|version') return '1.0.14'; return null; } } };
w.speechSynthesis = { getVoices: () => [{ voiceURI: 'Microsoft Zira', name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true }], speak() {}, cancel() {} };
w.SpeechSynthesisUtterance = function (t) { this.text = t; };
for (const k of ['window', 'document', 'navigator', 'localStorage', 'matchMedia', 'getComputedStyle', 'requestAnimationFrame', 'HTMLElement', 'Node', 'MutationObserver', 'MessageEvent', 'innerHeight', 'location', 'TextDecoder'])
  try { Object.defineProperty(globalThis, k, { value: w[k] ?? globalThis[k], configurable: true, writable: true }); } catch {}
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerHeight = 800;
globalThis.fetch = async u => { const b = fs.readFileSync(W + String(u)); return { ok: true, status: 200, json: async () => JSON.parse(b), headers: { get: () => null } }; };
await import(W + 'js/app.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(500);
const $ = s => w.document.querySelector(s);
const $$ = s => [...w.document.querySelectorAll(s)];
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
const out = (...a) => console.log(...a);
out('opens at:', $('#pick').textContent.trim(), '| verses:', $$('#chapter .v').length);
click($$('#nav button').find(b => /Settings/.test(b.textContent))); await sleep(400);
out('version shown:', $('#appver')?.textContent);
out('Windows voice listed:', $$('.vpick').map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
out('phone-only parts hidden: voices download', !$('#lvlist'), '| widget timer', !$('#s_wevery'), '| reminders', !$('#plremind'));
w.document.body.insertAdjacentHTML('beforeend', '<a id="src" href="https://ebible.org/kjv/" target="_blank">source</a>'); const link = $('#src');
calls.length = 0; const ev = new w.MouseEvent('click', { bubbles: true, cancelable: true }); link.dispatchEvent(ev); await sleep(50);
out('web link:', link.getAttribute('href'), '| kept in app:', ev.defaultPrevented, '| opened with:', calls.join(' | '));
calls.length = 0; click($('#checkupd')); await sleep(1800);
out('update check toast:', $('.toast')?.textContent, '| opened:', calls.filter(c => c.startsWith('plugin:opener')).join(' | '));
out('manifest link:', !!w.document.querySelector('link[rel="manifest"]'));
process.exit(0);
