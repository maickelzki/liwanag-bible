// Voice narrator. In the phone app it uses the phone's own text-to-speech engine
// (works offline once the phone has the voice). In a browser it uses the Web Speech API.

const cap = window.Capacitor;
const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
let native = null;
if (isNative) {
  try { native = cap.registerPlugin ? cap.registerPlugin('TextToSpeech') : cap.Plugins.TextToSpeech; } catch { native = cap.Plugins && cap.Plugins.TextToSpeech; }
}
const web = !isNative && 'speechSynthesis' in window ? window.speechSynthesis : null;

export const available = !!(native || web);
export const platform = cap && cap.getPlatform ? cap.getPlatform() : 'web';
let setup = null, light = null;
if (isNative && platform === 'android') {
  try { setup = cap.registerPlugin('VoiceSetup'); } catch {}
  try { light = cap.registerPlugin('LightVoices'); } catch {}
}
const wait = ms => new Promise(r => setTimeout(r, ms));

// ISO 639-3 (used by the Bible catalog) -> BCP-47 for voices
const MAP = {
  eng: 'en-US', tgl: 'fil-PH', fil: 'fil-PH', ceb: 'fil-PH', ilo: 'fil-PH', hil: 'fil-PH', spa: 'es-ES', por: 'pt-BR', fra: 'fr-FR',
  deu: 'de-DE', ita: 'it-IT', nld: 'nl-NL', cmn: 'zh-CN', zho: 'zh-CN', yue: 'zh-HK', kor: 'ko-KR', jpn: 'ja-JP', vie: 'vi-VN',
  ind: 'id-ID', msa: 'ms-MY', zsm: 'ms-MY', tha: 'th-TH', hin: 'hi-IN', ben: 'bn-IN', tam: 'ta-IN', tel: 'te-IN', urd: 'ur-PK',
  arb: 'ar-SA', ara: 'ar-SA', heb: 'he-IL', hbo: 'he-IL', grc: 'el-GR', ell: 'el-GR', rus: 'ru-RU', ukr: 'uk-UA', pol: 'pl-PL',
  ces: 'cs-CZ', slk: 'sk-SK', ron: 'ro-RO', hun: 'hu-HU', tur: 'tr-TR', swe: 'sv-SE', nor: 'nb-NO', nob: 'nb-NO', dan: 'da-DK',
  fin: 'fi-FI', swh: 'sw-KE', swa: 'sw-KE', afr: 'af-ZA', amh: 'am-ET', pes: 'fa-IR', fas: 'fa-IR', mya: 'my-MM', khm: 'km-KH',
};
export function bcp47(iso3) { return MAP[iso3] || (iso3 && iso3.length === 2 ? iso3 : 'en-US'); }

let voicesCache = null;
export function resetVoices() { voicesCache = null; }
// Every voice the phone (or browser) has: { id, name, lang, idx, quality?, network?, installed? }.
// id is the voice's own name, which stays the same; idx is its place in the speech plugin's list.
export async function voices() {
  if (voicesCache) return voicesCache;
  if (native) {
    try {
      const r = await native.getSupportedVoices();
      voicesCache = (r.voices || []).map((v, i) => ({ id: v.voiceURI || String(i), name: v.name, lang: v.lang, idx: i, network: v.localService === false }));
    } catch { voicesCache = []; }
    if (setup && voicesCache.length) {
      try {
        const d = await setup.voices();
        const by = new Map((d.voices || []).map(v => [v.name, v]));
        for (const v of voicesCache) { const x = by.get(v.id); if (x) { v.quality = x.quality; v.network = !!x.network; v.installed = x.installed !== false; } }
      } catch {}
    }
  } else if (web) {
    let list = web.getVoices();
    if (!list.length) await new Promise(r => { const t = setTimeout(r, 1200); web.onvoiceschanged = () => { clearTimeout(t); r(); }; });
    list = web.getVoices();
    voicesCache = list.map((v, i) => ({ id: v.voiceURI, name: v.name, lang: v.lang, idx: i, network: v.localService === false }));
  } else voicesCache = [];
  for (const v of await lightVoices()) if (v.installed) voicesCache.push({ id: LIGHT + v.id, name: v.name, lang: 'en-US', idx: -1, light: true, gender: v.gender, installed: true });
  return voicesCache;
}

// ---------- downloadable English voices (Android) ----------
// Free public-domain voices the app downloads once (about 64 MB each) and reads with on the phone.
// Their ids in the voice list start with "light:". Words don't light up with them.
export const LIGHT = 'light:';
export const lightAvailable = !!light;
export const isLight = id => typeof id === 'string' && id.startsWith(LIGHT);
export async function lightVoices() {
  if (!light) return [];
  try { return (await light.catalog()).voices || []; } catch { return []; }
}
let progressCb = null;
if (light && light.addListener) { try { light.addListener('progress', p => { if (progressCb && p) progressCb(p.id, p.done, p.total); }); } catch {} }
export function onLightProgress(cb) { progressCb = cb; }
// Resolves when the voice is ready; rejects with 'space', 'network', 'check', 'cancelled' or 'busy'.
export async function lightDownload(id) {
  try { await light.download({ id }); } catch (e) { throw new Error(e && e.code ? e.code : 'network'); }
  voicesCache = null;
}
export async function lightCancel(id) { try { await light.cancel({ id }); } catch {} }
export async function lightRemove(id) { try { await light.remove({ id }); } catch {} voicesCache = null; }
export function voicesFor(all, langTag) {
  const base = langTag.split('-')[0].toLowerCase();
  const alt = base === 'fil' ? ['fil', 'tl'] : [base];
  return all.filter(v => alt.includes(String(v.lang).toLowerCase().replace('_', '-').split('-')[0]));
}

// Split long text so browsers don't stop mid-sentence (Chrome cuts off long utterances).
export function chunks(text, max = 180) {
  if (text.length <= max) return [text];
  const out = [];
  let rest = text;
  while (rest.length > max) {
    let cut = -1;
    for (const re of [/[.;:?!]\s/g, /,\s/g, /\s/g]) {
      let m; re.lastIndex = 0;
      while ((m = re.exec(rest)) && m.index < max) cut = m.index + 1;
      if (cut > 40) break;
    }
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out;
}

// Word-by-word: onWord(start, end) is called with the position of the word being spoken in the
// whole text passed to speak(). Android and browsers report words; iPhone's engine here does not.
let wordCb = null, partBase = 0;
export function onWord(cb) { wordCb = cb; }
if (native && native.addListener) {
  try { native.addListener('onRangeStart', info => { if (wordCb && info) wordCb(partBase + (info.start | 0), partBase + (info.end | 0)); }); } catch {}
}

let token = 0;
export async function stop() {
  token++;
  try { if (light) await light.stop(); } catch {}
  try { if (native) await native.stop(); else if (web) web.cancel(); } catch {}
}

// Speak one piece of text; resolves when finished (or rejects with 'stopped').
export async function speak(text, { lang = 'en-US', rate = 1, voice = '' } = {}) {
  const my = ++token;
  if (isLight(voice)) {
    // A downloaded voice reads the whole text itself. If it was deleted, the phone's voice reads instead.
    const have = (await voices()).some(v => v.id === voice);
    if (have) {
      try { await light.speak({ voice: voice.slice(LIGHT.length), text, rate }); }
      catch (e) { throw new Error(my !== token || (e && e.code) === 'stopped' ? 'stopped' : 'voice'); }
      if (my !== token) throw new Error('stopped');
      return;
    }
    voice = '';
  }
  let cursor = 0;
  for (const part of chunks(text)) {
    if (my !== token) throw new Error('stopped');
    const at = text.indexOf(part, cursor); partBase = at < 0 ? cursor : at; cursor = partBase + part.length;
    const base = partBase;
    if (native) {
      const opts = { text: part, lang, rate, pitch: 1, volume: 1, category: 'playback', queueStrategy: 0 };
      if (voice) { const v = (await voices()).find(x => x.id === voice); if (v) opts.voice = v.idx; }
      await native.speak(opts);
    } else if (web) {
      await new Promise((res, rej) => {
        const u = new SpeechSynthesisUtterance(part);
        u.lang = lang; u.rate = rate;
        if (voice) { const v = web.getVoices().find(x => x.voiceURI === voice); if (v) u.voice = v; }
        u.onboundary = e => {
          if (!wordCb || (e.name && e.name !== 'word')) return;
          const st = e.charIndex | 0; const len = e.charLength || ((part.slice(st).match(/^\S+/) || [''])[0].length);
          wordCb(base + st, base + st + len);
        };
        u.onend = res; u.onerror = e => (e.error === 'interrupted' || e.error === 'canceled' ? rej(new Error('stopped')) : res());
        web.speak(u);
      });
    } else throw new Error('no tts');
  }
  if (my !== token) throw new Error('stopped');
}


// Is there a voice that can read this language? Returns
// { ok: true } or { ok: false, reason: 'noSpeech' | 'noEngine' | 'noLang' }.
export async function check(lang) {
  if (lang.toLowerCase().startsWith('en') && (await voices()).some(v => v.light)) return { ok: true, lang };
  if (!native && !web) return { ok: false, reason: 'noSpeech' };
  if (native) {
    const tags = [lang, lang.split('-')[0]];
    if (lang.startsWith('fil')) tags.push('tl-PH', 'tl');
    // The phone's speech engine starts up in the background; give it a moment.
    for (let tries = 0; tries < 6; tries++) {
      try {
        for (const tag of tags) {
          const r = await native.isLanguageSupported({ lang: tag });
          if (r && r.supported) return { ok: true, lang: tag };
        }
        // The engine answered: it has no voice for this language. Make sure an engine exists.
        if (setup) {
          try { const s = await setup.status(); if (!s.engines || !s.engines.length) return { ok: false, reason: 'noEngine' }; } catch {}
        }
        return { ok: false, reason: 'noLang' };
      } catch { await wait(400); }
    }
    if (setup) {
      try { const s = await setup.status(); if (!s.engines || !s.engines.length) return { ok: false, reason: 'noEngine' }; } catch {}
    }
    return { ok: false, reason: 'noLang' };
  }
  const all = await voices();
  if (!all.length) return { ok: false, reason: 'noSpeech' };
  return voicesFor(all, lang).length ? { ok: true, lang } : { ok: false, reason: 'noLang' };
}

// Opens the place where the user downloads a voice. Returns what opened:
// 'install' | 'ttsSettings' | 'accessibility' | 'store' | 'none'.
export async function getVoice(reason) {
  if (!setup) return 'none';
  try {
    if (reason === 'noEngine') { const r = await setup.openEngineStore(); return r && r.opened ? 'store' : 'none'; }
    const r = await setup.openVoiceInstall();
    return (r && r.opened) || 'none';
  } catch { return 'none'; }
}

// Android only: the phone's speech-engine settings, and the verse widget.
export async function openEngineSettings() { if (!setup) return false; try { return !!(await setup.openEngineSettings()).opened; } catch { return false; } }
export async function widgetStatus() { if (!setup) return null; try { return await setup.widgetStatus(); } catch { return null; } }
export async function pinWidget() { if (!setup) return false; try { return !!(await setup.pinWidget()).asked; } catch { return false; } }
export async function openTestBuilds() { if (!setup) return false; try { return !!(await setup.openTestBuilds()).opened; } catch { return false; } }
export async function setWidgetEvery(minutes) { if (!setup) return false; try { await setup.setWidgetEvery({ minutes }); return true; } catch { return false; } }
