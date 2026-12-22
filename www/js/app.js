import { t, setLang, lang, guessLang, LANGS } from './i18n.js';
import * as S from './store.js';
import * as TTS from './tts.js';
import { convertComplete, countVerses } from './convert.js';
import * as CM from './commentary.js';
import * as PLAN from './plan.js';
import * as PIC from './picture.js';

const VERSION = '1.0.0';
const API = 'https://bible.helloao.org/api';
const COLORS = ['yellow', 'green', 'blue', 'pink', 'orange'];
const NT = new Set(['MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV']);
const cap = window.Capacitor;
const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
const plugin = name => { try { return cap && (cap.Plugins[name] || (cap.registerPlugin && cap.registerPlugin(name))); } catch { return null; } };
// The Windows app (Tauri) runs this same code in a desktop window.
const tauri = window.__TAURI__ && window.__TAURI__.core ? window.__TAURI__.core : null;
const TEST_BUILDS_PAGE = 'https://github.com/maickelzki/liwanag-bible/releases';
async function openInBrowser(url) {
  if (!/^https:\/\//.test(url)) return false;
  if (tauri) { try { await tauri.invoke('plugin:opener|open_url', { url }); return true; } catch { return false; } }
  return !!window.open(url, '_blank', 'noopener');
}
// In the Windows app, web links open in the person's own browser.
if (tauri) document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="https://"]');
  if (a) { e.preventDefault(); openInBrowser(a.href); }
});
// On the web, keep the app on the device so it opens without internet (not inside the Windows or phone app).
if (!isNative && !tauri && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/claude|claudeusercontent|anthropic/i.test(location.hostname)) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

const set = S.settings;
const $ = (sel, el = document) => el.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- icons ----------
const P = {
  book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20v3H6.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', notes: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h6"/>',
  library: '<path d="M4 3v18M9 3v18M14 4l5 16M3 21h18"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  play: '<path d="M7 4v16l13-8z" fill="currentColor"/>', pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/>',
  prev: '<path d="M18 5v14L8 12zM6 5v14"/>', next: '<path d="M6 5v14l10-7zM18 5v14"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
  speaker: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  text: '<path d="M4 7V5h10v2M9 5v14M7 19h4M14 12v-1h7v1M17.5 11v8M16 19h3"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', upload: '<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6 9 17l-5-5"/>', erase: '<path d="M18 6 6 18M6 6l12 12"/>',
};
const icon = (n, label = '') => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>${label ? `<span>${esc(label)}</span>` : ''}`;

// ---------- state ----------
const st = {
  view: 'read', tr: null, catalog: null,
  sel: new Set(),           // selected verse indexes in the current chapter
  speak: null,              // {b, c, i, playing}
  searchQ: '', searchScope: 'all', searchRes: null, searchShown: 40,
  savedTab: 'bm', bibleQ: '', bibleLang: '', bibleShown: 30, downloading: {},
  flash: null,
};
const translations = new Map(); // id -> translation object (loaded)

// ---------- helpers ----------
function toast(msg, ms = 2200) {
  document.querySelectorAll('.toast').forEach(e => e.remove());
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}
function applyTheme() {
  let th = set.theme;
  if (th === 'auto') th = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', th);
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = bg;
  const bars = isNative && plugin('SystemBars');
  if (bars && bars.setStyle) try { Promise.resolve(bars.setStyle({ style: th === 'dark' ? 'DARK' : 'LIGHT' })).catch(() => {}); } catch {}
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => set.theme === 'auto' && applyTheme());
function applyReading() {
  const r = document.documentElement.style;
  r.setProperty('--read-size', set.size + 'px');
  r.setProperty('--read-lh', set.spacing);
  r.setProperty('--read-font', set.font === 'sans' ? 'var(--ui)' : 'var(--serif)');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  ta.remove(); return ok;
}
async function shareText(text) {
  const sh = isNative && plugin('Share');
  try {
    if (sh) { await sh.share({ text }); return; }
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) { if (e && (e.name === 'AbortError' || /cancel/i.test(e.message || ''))) return; }
  if (await copyText(text)) toast(t('copied'));
}
// Every pop-up gets a close (X) button, closes on a tap outside it, and closes with the phone's Back button.
function openDialog(d) {
  const x = document.createElement('button');
  x.className = 'dx'; x.type = 'button'; x.value = 'close'; x.setAttribute('aria-label', t('close'));
  x.innerHTML = icon('x');
  d.prepend(x);
  d.addEventListener('click', e => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(d);
  });
  d.showModal();
}
function closeDialog(d) {
  // Ask the pop-up to cancel, so it tidies up the same way as Escape.
  const Ev = (d.ownerDocument.defaultView || window).Event;
  if (d.dispatchEvent(new Ev('cancel', { cancelable: true }))) { if (d.open) d.close(); d.remove(); }
}
function alertBox(msg) {
  const d = document.createElement('dialog');
  d.innerHTML = `<p style="font-size:18px;margin:0">${esc(msg)}</p><div class="btns"><button class="btn small primary" value="ok">${esc(t('ok'))}</button></div>`;
  document.body.appendChild(d);
  d.addEventListener('click', e => { if (e.target.closest('button')) { d.close(); d.remove(); } });
  d.addEventListener('cancel', () => d.remove());
  openDialog(d);
}
function confirmBox(msg, okLabel) {
  return new Promise(res => {
    const d = document.createElement('dialog');
    d.innerHTML = `<p style="font-size:18px;margin:0">${esc(msg)}</p><div class="btns"><button class="btn small" value="no">${esc(t('cancel'))}</button><button class="btn small primary" value="yes">${esc(okLabel || t('ok'))}</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { d.close(); d.remove(); res(b.value === 'yes'); } });
    d.addEventListener('cancel', () => { d.remove(); res(false); });
    openDialog(d);
  });
}

// ---------- Bibles ----------
const BUILTIN = { id: 'KJV', name: 'King James Version', short: 'KJV', lang: 'eng', builtIn: true };
function installed() { return [BUILTIN, ...S.installedList()]; }
async function loadTranslation(id) {
  if (translations.has(id)) return translations.get(id);
  let tr = null;
  if (id === 'KJV') {
    const r = await fetch('data/kjv.json');
    if (!r.ok) throw new Error('kjv ' + r.status);
    tr = await r.json();
  } else {
    tr = await S.getBible(id);
  }
  if (!tr) throw new Error('missing ' + id);
  translations.set(id, tr);
  return tr;
}
async function useTranslation(id) {
  try { st.tr = await loadTranslation(id); }
  catch { st.tr = await loadTranslation('KJV'); id = 'KJV'; }
  set.tr = id;
  prepareSearch(st.tr);
  // keep the position if the book exists here
  if (!bookOf(set.pos.b)) set.pos = { b: st.tr.books[0].id, c: 1 };
  else if (set.pos.c > bookOf(set.pos.b).ch.length) set.pos = { b: set.pos.b, c: 1 };
}
const bookOf = id => st.tr && st.tr.books.find(b => b.id === id);
const chapterOf = (b, c) => { const bk = bookOf(b); return bk && bk.ch[c - 1]; };
const verseNum = (ch, i) => (ch.n ? ch.n[i] : i + 1);
const verseIdx = (ch, n) => (ch.n ? ch.n.indexOf(n) : n - 1);
function refLabel(b, c, nums) {
  const bk = bookOf(b); const name = bk ? bk.name : b;
  if (!nums || !nums.length) return `${name} ${c}`;
  const sorted = [...nums].sort((a, b) => a - b);
  const parts = []; let s = sorted[0], p = s;
  for (const n of sorted.slice(1).concat([null])) {
    if (n === p + 1) { p = n; continue; }
    parts.push(s === p ? `${s}` : `${s}-${p}`); s = p = n;
  }
  return `${name} ${c}:${parts.join(', ')}`;
}
function nextPos(b, c, dir) {
  const books = st.tr.books; let bi = books.findIndex(x => x.id === b);
  c += dir;
  if (c < 1) { bi--; if (bi < 0) return null; return { b: books[bi].id, c: books[bi].ch.length }; }
  if (c > books[bi].ch.length) { bi++; if (bi >= books.length) return null; return { b: books[bi].id, c: 1 }; }
  return { b, c };
}

// ---------- navigation ----------
const NAV = [['read', 'book'], ['search', 'search'], ['saved', 'bookmark'], ['bibles', 'library'], ['settings', 'settings']];
function renderNav() {
  $('#nav').innerHTML = NAV.map(([v, ic]) =>
    `<button data-nav="${v}" ${st.view === v ? 'aria-current="page"' : ''}>${icon(ic)}<span>${esc(t(v))}</span></button>`).join('');
}
function go(view, opts = {}) {
  closeLayer();
  st.view = view;
  if (view !== 'read') st.sel.clear();
  render();
  if (!opts.keepScroll) window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nav]');
  if (n) go(n.dataset.nav);
});

function render() {
  renderNav();
  const v = st.view;
  if (v === 'read') renderRead();
  else if (v === 'search') renderSearch();
  else if (v === 'saved') renderSaved();
  else if (v === 'bibles') renderBibles();
  else renderSettings();
  renderPlayer();
}

// ---------- reader ----------
function renderRead() {
  const { b, c } = set.pos;
  const bk = bookOf(b), ch = chapterOf(b, c);
  $('#top').innerHTML = `
    <button class="pill ref-btn" id="pick" aria-label="${esc(t('books'))}"><span class="t">${esc(bk.name)} ${c}</span>${icon('down')}</button>
    <button class="pill" id="trpick" aria-label="${esc(t('bibles'))}"><span class="t">${esc(st.tr.short || st.tr.id)}</span></button>
    <button class="icon-btn" id="aa" aria-label="${esc(t('textSize'))}">${icon('text')}</button>`;
  const hl = S.highlightsFor(st.tr.id, b, c);
  const marked = new Set(S.bookmarks().filter(x => x.b === b && x.c === c).map(x => String(x.v)));
  let h = `<article class="chapter ${set.redLetters ? 'red' : ''} ${set.verseNumbers ? '' : 'no-nums'}" dir="${esc(st.tr.dir || 'ltr')}" lang="${esc(langTag(st.tr.lang))}" id="chapter">`;
  h += `<h2 class="ch-title"><span class="bk">${esc(bk.name)}</span><span class="no">${c}</span></h2>`;
  const pt = planToday();
  h += `<p class="cm-row"><button class="pill cm-open" id="cmopen">${icon('notes', t('commentary'))}</button>${pt && !pt.done ? ` <button class="pill cm-open" id="planopen">${icon('calendar', t('planToday'))}</button>` : ''}</p>`;
  const tr2 = st.tr2 && st.tr2 !== st.tr ? st.tr2 : null;
  const ch2 = tr2 ? (tr2.books.find(x => x.id === b) || { ch: [] }).ch[c - 1] : null;
  if (tr2) h += `<p class="v2-label">${esc(st.tr.short || st.tr.id)} · <span class="v2-name">${esc(tr2.short || tr2.id)}</span>${ch2 ? '' : ' · ' + esc(t('secondMissing'))}</p>`;
  const noted = new Set(S.notesFor(b, c).map(x => String(x.v)));
  if (ch.s) h += `<p class="ch-sub">${esc(ch.s)}</p>`;
  const paras = new Set(ch.p || []);
  ch.v.forEach((text, i) => {
    const n = verseNum(ch, i);
    if (ch.h && ch.h[n]) h += `<h3 class="ch-head">${esc(ch.h[n])}</h3>`;
    const cls = ['v'];
    if (paras.has(n) && i > 0) cls.push('para');
    if (st.sel.has(i)) cls.push('sel');
    if (marked.has(String(n))) cls.push('bm');
    if (st.speak && st.speak.b === b && st.speak.c === c && st.speak.i === i) cls.push('speaking');
    const pm = paras.has(n) && i > 0 && st.tr.id === 'KJV' ? '<span class="pm" aria-hidden="true">¶</span>' : '';
    const nm = noted.has(String(n)) ? `<span class="nmark" data-note="${i}" role="button" tabindex="0" aria-label="${esc(t('myNote'))}">${icon('pen')}</span>` : '';
    const j2 = ch2 ? verseIdx(ch2, n) : -1;
    const second = j2 >= 0 ? `<span class="v2" lang="${esc(langTag(tr2.lang))}" dir="${esc(tr2.dir || 'ltr')}">${esc(ch2.v[j2])}</span>` : '';
    h += `<span class="${cls.join(' ')}" data-i="${i}"><span class="n">${esc(n)}</span>${pm}${nm}<span class="tx">${verseHtml(text, i, ch.j && ch.j[n], hl)}</span>${second} </span>`;
  });
  h += `</article>`;
  const prev = nextPos(b, c, -1), next = nextPos(b, c, 1);
  h += `<div class="ch-nav">
    <button class="btn" id="prevch" ${prev ? '' : 'disabled'} aria-label="${esc(t('prev'))}">${icon('left')}<span>${prev ? esc(shortRef(prev)) : ''}</span></button>
    <button class="btn" id="nextch" ${next ? '' : 'disabled'} aria-label="${esc(t('next'))}"><span>${next ? esc(shortRef(next)) : ''}</span>${icon('right')}</button></div>`;
  if (!S.highlightsFor(st.tr.id, b, c).length && !S.bookmarks().length) h += `<p class="hint">${esc(t('tapHint'))}</p>`;
  h += `<p class="lic">${esc(st.tr.name)}${st.tr.license && st.tr.license.publicDomain ? ' · Public domain' : ''}</p>`;
  $('#view').innerHTML = h;
  if (st.flash != null) {
    const el = $(`.v[data-i="${st.flash}"]`);
    if (el) { el.classList.add('flash'); requestAnimationFrame(() => el.scrollIntoView({ block: 'center' })); }
    st.flash = null;
  }
  renderSheet(); renderPlayer();
}
function shortRef(p) { const bk = bookOf(p.b); return `${bk.short || bk.name} ${p.c}`; }
function langTag(iso3) { return TTS.bcp47(iso3).split('-')[0]; }

// verse text with highlights and words of Jesus as spans
function verseHtml(text, i, jesus, hls) {
  const len = text.length;
  const marks = [];
  for (const h of hls) {
    if (i < h.sv || i > h.ev) continue;
    const s = i === h.sv ? h.so : 0, e = i === h.ev ? h.eo : len;
    if (e > s) marks.push([Math.max(0, s), Math.min(len, e), h.color]);
  }
  const cuts = new Set([0, len]);
  for (const [s, e] of marks) { cuts.add(s); cuts.add(e); }
  for (const [s, e] of jesus || []) { cuts.add(s); cuts.add(e); }
  const pts = [...cuts].filter(x => x >= 0 && x <= len).sort((a, b) => a - b);
  let out = '';
  for (let k = 0; k < pts.length - 1; k++) {
    const s = pts[k], e = pts[k + 1];
    if (e <= s) continue;
    let piece = esc(text.slice(s, e));
    if ((jesus || []).some(([a, b]) => s >= a && e <= b)) piece = `<span class="jw">${piece}</span>`;
    let color = null; for (const [a, b, c] of marks) if (s >= a && e <= b) color = c; // later wins
    if (color) piece = `<mark class="hl ${esc(color)}">${piece}</mark>`;
    out += piece;
  }
  return out;
}

function openChapter(b, c, verseIndex = null) {
  stopSpeaking(false);
  set.pos = { b, c };
  st.sel.clear();
  st.flash = verseIndex;
  if (st.view !== 'read') st.view = 'read';
  closeLayer();
  render();
  if (verseIndex == null) window.scrollTo(0, 0);
}

document.addEventListener('click', e => {
  if (st.view !== 'read') return;
  const id = e.target.closest('button')?.id;
  if (id === 'pick') return openBookPicker();
  if (id === 'trpick') return openTrPicker();
  if (id === 'aa') return openQuickText();
  if (id === 'cmopen') return openCommentary(set.pos.b, set.pos.c);
  if (id === 'planopen') return openPlan();
  if (id === 'prevch' || id === 'nextch') {
    const p = nextPos(set.pos.b, set.pos.c, id === 'prevch' ? -1 : 1);
    if (p) openChapter(p.b, p.c);
    return;
  }
  const nmk = e.target.closest('.nmark');
  if (nmk) return openNote(set.pos.b, set.pos.c, +nmk.dataset.note);
  const v = e.target.closest('#chapter .v');
  if (v) {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim()) return; // selecting words, not tapping
    const i = +v.dataset.i;
    if (st.sel.has(i)) st.sel.delete(i); else st.sel.add(i);
    v.classList.toggle('sel', st.sel.has(i));
    renderSheet(); renderPlayer();
  }
});

// ---------- verse action sheet ----------
function renderSheet() {
  let el = $('#sheet');
  if (st.view !== 'read' || !st.sel.size) { if (el) el.classList.remove('open'); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'sheet'; el.className = 'sheet'; el.setAttribute('role', 'dialog');
    document.body.appendChild(el);
    el.addEventListener('click', onSheet);
  }
  const { b, c } = set.pos; const ch = chapterOf(b, c);
  const idx = [...st.sel].sort((a, b) => a - b); const nums = idx.map(i => verseNum(ch, i));
  const allBm = nums.every(n => S.isBookmarked(st.tr.id, b, c, n));
  el.innerHTML = `<div class="sheet-in"><div class="grab"></div>
    <div class="ttl"><span>${esc(refLabel(b, c, nums))}</span><button class="icon-btn" data-act="close" aria-label="${esc(t('close'))}">${icon('x')}</button></div>
    <div class="swatches">${COLORS.map(col => `<button class="sw ${col}" data-color="${col}" aria-label="${col}"></button>`).join('')}
      <button class="sw none" data-color="" aria-label="${esc(t('clearColor'))}">${icon('erase')}</button></div>
    <div class="acts">
      <button class="btn" data-act="bm">${icon('bookmark', allBm ? t('removeBookmark') : t('bookmark'))}</button>
      <button class="btn" data-act="listen">${icon('speaker', t('playFromHere'))}</button>
      <button class="btn" data-act="copy">${icon('copy', t('copy'))}</button>
      <button class="btn" data-act="share">${icon('share', t('share'))}</button>
      <button class="btn" data-act="notes">${icon('notes', t('commentary'))}</button>
      <button class="btn" data-act="mynote">${icon('pen', t('myNote'))}</button>
      <button class="btn" data-act="picture">${icon('image', t('picture'))}</button>
    </div></div>`;
  requestAnimationFrame(() => el.classList.add('open'));
}
function selectedText() {
  const { b, c } = set.pos; const ch = chapterOf(b, c);
  const idx = [...st.sel].sort((a, b) => a - b);
  const body = idx.map(i => (idx.length > 1 ? `${verseNum(ch, i)} ` : '') + ch.v[i]).join(' ');
  return `${refLabel(b, c, idx.map(i => verseNum(ch, i)))} (${st.tr.short || st.tr.id})\n${body}`;
}
async function onSheet(e) {
  const btn = e.target.closest('button'); if (!btn) return;
  const { b, c } = set.pos; const ch = chapterOf(b, c);
  const idx = [...st.sel].sort((a, b) => a - b);
  if ('color' in btn.dataset) {
    const col = btn.dataset.color || null;
    for (const i of idx) S.paint(st.tr.id, b, c, i, 0, i, ch.v[i].length, col);
    st.sel.clear(); renderRead(); return;
  }
  const act = btn.dataset.act;
  if (act === 'close') { st.sel.clear(); renderRead(); }
  else if (act === 'bm') { const on = S.toggleBookmark(st.tr.id, b, c, idx.map(i => verseNum(ch, i))); toast(on ? t('bookmark') + ' ✓' : t('removeBookmark') + ' ✓'); st.sel.clear(); renderRead(); }
  else if (act === 'copy') { if (await copyText(selectedText())) toast(t('copied')); st.sel.clear(); renderRead(); }
  else if (act === 'share') { const txt = selectedText(); st.sel.clear(); renderRead(); shareText(txt); }
  else if (act === 'listen') { const i = idx[0]; st.sel.clear(); renderRead(); startSpeaking(b, c, i); }
  else if (act === 'notes') { const n = verseNum(ch, idx[0]); st.sel.clear(); renderRead(); openCommentary(b, c, +n || null); }
  else if (act === 'mynote') { st.sel.clear(); renderRead(); openNote(b, c, idx[0]); }
  else if (act === 'picture') { st.sel.clear(); renderRead(); openPicture(b, c, idx); }
}

// ---------- coloring part of a verse (text selection) ----------
let selTimer = null;
document.addEventListener('selectionchange', () => {
  clearTimeout(selTimer);
  selTimer = setTimeout(updateSelBar, 250);
});
function selectionRange() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount || !sel.toString().trim()) return null;
  const chapter = $('#chapter'); if (!chapter) return null;
  const range = sel.getRangeAt(0);
  if (!chapter.contains(range.commonAncestorContainer) && range.commonAncestorContainer !== chapter) return null;
  const vs = [...chapter.querySelectorAll('.v')].filter(v => range.intersectsNode(v));
  if (!vs.length) return null;
  const pos = (v, node, off, atEnd) => {
    const tx = v.querySelector('.tx'); const len = tx.textContent.length;
    if (!v.contains(node)) return atEnd ? len : 0;
    if (!tx.contains(node) && node !== tx) return atEnd ? (v.querySelector('.n').contains(node) || v.querySelector('.pm')?.contains(node) ? 0 : len) : 0;
    const r = document.createRange(); r.setStart(tx, 0); r.setEnd(node, off);
    return Math.min(len, r.toString().length);
  };
  const a = vs[0], z = vs[vs.length - 1];
  const sv = +a.dataset.i, ev = +z.dataset.i;
  const so = pos(a, range.startContainer, range.startOffset, false);
  const eo = pos(z, range.endContainer, range.endOffset, true);
  if (sv === ev && eo <= so) return null;
  return { sv, so, ev, eo };
}
function updateSelBar() {
  let bar = $('#selbar');
  const r = st.view === 'read' ? selectionRange() : null;
  if (!r) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'selbar'; bar.className = 'selbar'; bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', t('selectedText'));
    bar.innerHTML = COLORS.map(col => `<button class="sw ${col}" data-scolor="${col}" aria-label="${col}"></button>`).join('') +
      `<button class="sw none" data-scolor="" aria-label="${esc(t('clearColor'))}">${icon('erase')}</button>`;
    // keep the selection when pressing a color
    bar.addEventListener('pointerdown', e => e.preventDefault());
    bar.addEventListener('mousedown', e => e.preventDefault());
    bar.addEventListener('click', e => {
      const btn = e.target.closest('[data-scolor]'); if (!btn) return;
      const rr = selectionRange(); if (!rr) return;
      S.paint(st.tr.id, set.pos.b, set.pos.c, rr.sv, rr.so, rr.ev, rr.eo, btn.dataset.scolor || null);
      window.getSelection().removeAllRanges();
      bar.remove(); st.sel.clear(); renderRead();
    });
    document.body.appendChild(bar);
  }
  bar.style.top = 'auto';
  bar.style.bottom = `calc(var(--nav-h) + var(--sab) + ${st.speak ? 96 : 14}px)`;
}

// ---------- commentary ----------
// Well-known public-domain commentaries, quoted word for word and credited.
// They are the writers' explanations, not the Bible text, and Christians differ on some points.
function openCommentary(b, c, verse = null) {
  const bk = bookOf(b); if (!bk) return;
  const ch = chapterOf(b, c);
  const src = () => CM.SOURCES.find(x => x.id === set.commentary) || CM.SOURCES[0];
  const body = `<p class="cm-note" role="note">${esc(t('cmNotice'))}</p>
    <div class="seg cm-src-pick" role="group" aria-label="${esc(t('cmSource'))}">${CM.SOURCES.map(x => `<button data-src="${esc(x.id)}" aria-pressed="${src().id === x.id}">${esc(x.name)} <span class="yr">(${esc(x.year)})</span></button>`).join('')}</div>
    <div id="cmbody" class="cm-body" aria-live="polite"><p class="small">${esc(t('loading'))}</p></div>`;
  const ov = overlay(`${t('commentary')} · ${bk.name} ${c}`, body, e => {
    const sb = e.target.closest('[data-src]'); if (!sb) return;
    set.commentary = sb.dataset.src;
    ov.querySelectorAll('[data-src]').forEach(x => x.setAttribute('aria-pressed', x === sb));
    load();
  });
  const versesIn = ch ? (ch.n ? Math.max(...ch.n.map(Number).filter(Number.isFinite)) : ch.v.length) : null;
  let req = 0;
  async function load() {
    const my = ++req, s = src();
    const box = ov.querySelector('#cmbody'); if (!box) return;
    box.innerHTML = `<p class="small">${esc(t('loading'))}</p>`;
    let data;
    try { data = await CM.chapter(s.id, b, c, versesIn); }
    catch { if (my === req) box.innerHTML = `<p class="empty">${esc(t('cmOffline'))}</p>`; return; }
    if (my !== req) return;
    if (!data) { box.innerHTML = `<p class="empty">${esc(t('cmNone', s.name))}</p>${credit(s)}`; return; }
    const ps = arr => arr.map(p => `<p>${esc(p)}</p>`).join('');
    let h = data.intro.length ? `<section class="cm-e"><h3>${esc(t('cmAbout'))}</h3>${ps(data.intro)}</section>` : '';
    h += data.entries.map(e => `<section class="cm-e" data-from="${e.from}" data-to="${e.to}"><h3>${esc(e.from === e.to ? t('cmVerse', e.from) : t('cmVerses', e.from, e.to))}</h3>${ps(e.paras)}</section>`).join('');
    box.innerHTML = h + credit(s);
    if (verse) {
      const hit = [...box.querySelectorAll('.cm-e[data-from]')].find(x => +x.dataset.from <= verse && verse <= +x.dataset.to);
      if (hit) { hit.classList.add('flash'); hit.scrollIntoView({ block: 'start' }); }
      else {
        box.insertAdjacentHTML('afterbegin', `<p class="cm-note">${esc(t('cmNoVerse', verse))}</p>`);
        const near = [...box.querySelectorAll('.cm-e[data-from]')].filter(x => +x.dataset.from < verse).pop();
        if (near) near.scrollIntoView({ block: 'start' });
      }
    }
  }
  const credit = s => `<p class="cm-credit">${esc(t('cmCredit', s.full))}${lang() === 'en' ? '' : ' ' + esc(t('cmEnglish'))}</p>`;
  load();
}

// ---------- my notes ----------
function openNote(b, c, i) {
  const ch = chapterOf(b, c); if (!ch || i == null || i < 0 || i >= ch.v.length) return;
  const n = verseNum(ch, i); const cur = S.getNote(b, c, n);
  const d = document.createElement('dialog');
  d.id = 'notebox';
  d.innerHTML = `<h2 style="margin:0 0 8px;font-size:22px">${esc(t('myNote'))} · ${esc(refLabel(b, c, [n]))}</h2>
    <p class="small" style="margin:0 0 10px">${esc(ch.v[i])}</p>
    <label class="sr" for="notetext">${esc(t('myNote'))}</label>
    <textarea id="notetext" rows="6" maxlength="${S.NOTE_MAX}" style="width:100%;font-size:18px" placeholder="${esc(t('notePlaceholder'))}">${esc(cur ? cur.text : '')}</textarea>
    <div class="btns">${cur ? `<button class="btn small danger" value="delete">${icon('trash', t('delete'))}</button>` : ''}<button class="btn small" value="close">${esc(t('cancel'))}</button><button class="btn small primary" value="save">${icon('check', t('noteSave'))}</button></div>`;
  document.body.appendChild(d);
  d.addEventListener('click', async e => {
    const btn = e.target.closest('button'); if (!btn || btn.classList.contains('dx')) { if (btn) { d.close(); d.remove(); } return; }
    if (btn.value === 'save') { S.setNote(b, c, n, d.querySelector('textarea').value); toast(t('noteSaved')); }
    else if (btn.value === 'delete') { d.close(); d.remove(); if (await confirmBox(t('noteDeleteConfirm'), t('delete'))) { S.setNote(b, c, n, ''); render(); } return; }
    d.close(); d.remove();
    if (st.view === 'read' || st.view === 'saved') render();
  });
  d.addEventListener('cancel', () => d.remove());
  openDialog(d);
  setTimeout(() => d.querySelector('textarea')?.focus(), 50);
}

// ---------- verse picture ----------
async function openPicture(b, c, idx) {
  const ch = chapterOf(b, c); if (!ch || !idx.length) return;
  const text = idx.map(i => ch.v[i]).join(' ');
  if (text.length > PIC.MAX_CHARS) { toast(t('picTooLong'), 4000); return; }
  const ref = `${refLabel(b, c, idx.map(i => verseNum(ch, i)))} (${st.tr.short || st.tr.id})`;
  try { await Promise.all([document.fonts.load('400 60px Literata'), document.fonts.load('700 44px Atkinson')]); } catch {}
  let style = set.picStyle || 'paper';
  const d = document.createElement('dialog');
  d.id = 'picbox';
  d.innerHTML = `<h2 style="margin:0 0 10px;font-size:22px">${esc(t('picture'))}</h2>
    <canvas id="piccanvas" style="width:100%;height:auto;border-radius:12px;border:1px solid var(--edge)" role="img" aria-label="${esc(ref)}"></canvas>
    <div class="seg" role="group" aria-label="${esc(t('picStyle'))}" style="margin-top:10px">${Object.keys(PIC.STYLES).map(k => `<button data-pstyle="${k}" aria-pressed="${k === style}">${esc(t('pic_' + k))}</button>`).join('')}</div>
    <div class="btns"><button class="btn small" value="close">${esc(t('cancel'))}</button><button class="btn small primary" value="share">${icon('share', t('share'))}</button></div>`;
  document.body.appendChild(d);
  const cv = d.querySelector('canvas');
  const paint = () => PIC.draw(cv, { text, ref, style, serif: getComputedStyle(document.documentElement).getPropertyValue('--serif') || undefined });
  paint();
  d.addEventListener('click', async e => {
    const ps = e.target.closest('[data-pstyle]');
    if (ps) { style = ps.dataset.pstyle; set.picStyle = style; d.querySelectorAll('[data-pstyle]').forEach(x => x.setAttribute('aria-pressed', x === ps)); paint(); return; }
    const btn = e.target.closest('button'); if (!btn) return;
    if (btn.value === 'share') await sharePicture(cv, ref);
    d.close(); d.remove();
  });
  d.addEventListener('cancel', () => d.remove());
  openDialog(d);
}
async function sharePicture(cv, ref) {
  const name = `light-bible-verse-${Date.now()}.png`;
  const url = cv.toDataURL('image/png');
  if (isNative) {
    const FS = plugin('Filesystem'), Sh = plugin('Share');
    try {
      const r = await FS.writeFile({ path: name, data: url.split(',')[1], directory: 'CACHE' });
      await Sh.share({ title: ref, files: [r.uri] });
    } catch (e) { if (!(e && /cancel/i.test(e.message || ''))) toast(t('picFailed'), 4000); }
    return;
  }
  try {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: ref }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

// ---------- two Bibles side by side ----------
async function loadSecond() {
  const id = set.compare;
  if (!id || id === st.tr.id) { st.tr2 = null; return; }
  try { st.tr2 = await loadTranslation(id); } catch { st.tr2 = null; set.compare = ''; }
}
function secondSelect(idAttr) {
  const list = installed().filter(x => x.id !== st.tr.id);
  return `<select id="${idAttr}"><option value="">${esc(t('secondNone'))}</option>${list.map(x => `<option value="${esc(x.id)}" ${set.compare === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
}
async function chooseSecond(id) { set.compare = id || ''; await loadSecond(); if (st.view === 'read') renderRead(); }

// ---------- daily reading plan ----------
let kjvBooks = null;
async function planBooks() {
  if (!kjvBooks) { const k = await loadTranslation('KJV'); kjvBooks = k.books.map(x => ({ id: x.id, chapters: x.ch.length, name: x.name })); }
  return kjvBooks;
}
function planState() { const p = PLAN.clean(S.plan()); return p; }
function planToday() {
  const p = planState(); if (!p || !kjvBooks) return null;
  const def = PLAN.PLANS.find(x => x.id === p.id); const day = PLAN.dayIndex(p.start);
  if (day < 0 || day >= def.days) return null;
  return { day, done: p.done.includes(day) };
}
function bookName(id) { return bookOf(id)?.name || (kjvBooks || []).find(x => x.id === id)?.name || id; }
function chaptersLabel(list) {
  const groups = [];
  for (const [b, c] of list) { const g = groups[groups.length - 1]; if (g && g.b === b && g.z === c - 1) g.z = c; else groups.push({ b, a: c, z: c }); }
  return groups.map(g => `${bookName(g.b)} ${g.a}${g.z !== g.a ? '–' + g.z : ''}`).join(', ');
}
async function openPlan() {
  const books = await planBooks();
  const draw = () => {
    const p = planState();
    if (!p) {
      return `<p style="font-size:18px">${esc(t('planIntro'))}</p>
        <div class="list">${PLAN.PLANS.map(x => `<div class="item"><div class="info"><div class="nm">${esc(t('plan_' + x.id))}</div><div class="sub">${esc(t('plan_' + x.id + '_sub'))}</div></div>
          <div class="acts2"><button class="btn small primary" data-plstart="${x.id}">${esc(t('planStart'))}</button></div></div>`).join('')}</div>`;
    }
    const def = PLAN.PLANS.find(x => x.id === p.id); const day = PLAN.dayIndex(p.start);
    const pct = Math.round(p.done.length / def.days * 100);
    let h = `<p class="section-h">${esc(t('plan_' + p.id))}</p>
      <p style="font-size:18px;margin:4px 0">${esc(t('planProgress', p.done.length, def.days))}</p>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>`;
    if (day >= def.days && p.done.length >= def.days) h += `<p class="cm-note">${esc(t('planFinished'))}</p>`;
    const dayBox = (d, title) => {
      const chs = PLAN.dayChapters(def, books, d); const done = p.done.includes(d);
      return `<div class="item"><div class="ref"><span>${esc(title)}</span></div>
        <div class="plan-chs">${chs.map(([b, c]) => `<button class="btn small" data-plgo="${esc(b)}|${c}">${esc(bookName(b))} ${c}</button>`).join('')}</div>
        <div class="acts2"><button class="btn small ${done ? '' : 'primary'}" data-pldone="${d}" aria-pressed="${done}">${icon('check', done ? t('planReadDone') : t('planMarkRead'))}</button></div></div>`;
    };
    if (day >= 0 && day < def.days) h += `<div class="list">${dayBox(day, t('planDay', day + 1, def.days))}</div>`;
    else if (day < 0) h += `<p class="small">${esc(t('planNotYet'))}</p>`;
    const missed = []; for (let d = 0; d < Math.min(day, def.days); d++) if (!p.done.includes(d)) missed.push(d);
    if (missed.length) h += `<p class="section-h">${esc(t('planBehind', missed.length))}</p><div class="list">${missed.slice(0, 3).map(d => dayBox(d, t('planDay', d + 1, def.days))).join('')}</div>`;
    if (isNative) h += `<p class="section-h">${esc(t('planReminder'))}</p>
      <div class="set"><div class="row"><label for="pltime">${esc(t('planReminderAt'))}</label><input type="time" id="pltime" value="${esc(p.remind || '07:00')}" style="font-size:20px">
      <label class="switch"><input type="checkbox" id="plremind" ${p.remind ? 'checked' : ''} aria-label="${esc(t('planReminder'))}"><span></span></label></div>
      <p class="small" style="margin:0 0 8px">${esc(t('planReminderNote'))}</p></div>`;
    h += `<div style="margin-top:18px"><button class="btn danger" data-plstop>${icon('trash', t('planStop'))}</button></div>`;
    return h;
  };
  const ov = overlay(t('planTitle'), draw(), async e => {
    const st0 = e.target.closest('[data-plstart]');
    if (st0) { S.setPlan({ id: st0.dataset.plstart, start: PLAN.todayISO(), done: [], remind: null }); $('#ovbody').innerHTML = draw(); return; }
    const go = e.target.closest('[data-plgo]');
    if (go) { const [b, c] = go.dataset.plgo.split('|'); if (!bookOf(b)) { toast(t('secondMissing'), 3000); return; } closeLayer(); openChapter(b, +c); return; }
    const dn = e.target.closest('[data-pldone]');
    if (dn) { const p = planState(); const d = +dn.dataset.pldone; p.done = p.done.includes(d) ? p.done.filter(x => x !== d) : [...p.done, d]; S.setPlan(p); $('#ovbody').innerHTML = draw(); scheduleReminders(); return; }
    if (e.target.closest('[data-plstop]')) {
      if (!(await confirmBox(t('planStopConfirm'), t('planStop')))) return;
      S.setPlan(null); await scheduleReminders(); $('#ovbody').innerHTML = draw();
    }
  });
  ov.addEventListener('change', async e => {
    if (e.target.id !== 'plremind' && e.target.id !== 'pltime') return;
    const p = planState(); if (!p) return;
    const on = ov.querySelector('#plremind').checked, time = ov.querySelector('#pltime').value;
    if (on && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      const LN = plugin('LocalNotifications');
      try { const r = await LN.requestPermissions(); if (r.display !== 'granted') { toast(t('planNoPermission'), 6000); ov.querySelector('#plremind').checked = false; return; } } catch {}
      p.remind = time;
    } else p.remind = null;
    S.setPlan(p); await scheduleReminders();
    if (p.remind) toast(t('planReminderSet', p.remind), 4000);
  });
}
// Reminders for the next 30 days, each naming that day's chapters. Made again whenever the app opens.
const REMIND_IDS = Array.from({ length: 30 }, (_, k) => 7001 + k);
async function scheduleReminders() {
  const LN = isNative && plugin('LocalNotifications'); if (!LN || !LN.schedule) return;
  try { await LN.cancel({ notifications: REMIND_IDS.map(id => ({ id })) }); } catch {}
  const p = planState(); if (!p || !p.remind) return;
  try { const perm = await LN.checkPermissions(); if (perm.display !== 'granted') return; } catch { return; }
  const books = await planBooks(); const def = PLAN.PLANS.find(x => x.id === p.id);
  const [hh, mm] = p.remind.split(':').map(Number); const now = new Date(); const list = [];
  for (let k = 0; k < 30; k++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hh, mm);
    if (at <= now) continue;
    const day = PLAN.dayIndex(p.start, at); if (day < 0 || day >= def.days || p.done.includes(day)) continue;
    list.push({ id: REMIND_IDS[k], title: t('planReminderTitle'), body: t('planReminderBody', day + 1, chaptersLabel(PLAN.dayChapters(def, books, day))), schedule: { at, allowWhileIdle: true }, extra: { plan: 1 } });
  }
  if (list.length) try { await LN.schedule({ notifications: list }); } catch {}
}

// ---------- pickers ----------
function closeLayer() { $('#layer').innerHTML = ''; document.body.style.overflow = ''; }
function overlay(title, bodyHtml, onClick) {
  const L = $('#layer');
  L.innerHTML = `<div class="overlay" role="dialog" aria-label="${esc(title)}">
    <header class="top"><div class="top-in"><button class="icon-btn" data-close aria-label="${esc(t('close'))}">${icon('x')}</button><h1>${esc(title)}</h1></div></header>
    <div class="body"><div class="wrap" id="ovbody">${bodyHtml}</div></div></div>`;
  document.body.style.overflow = 'hidden';
  const ov = L.firstElementChild;
  ov.addEventListener('click', e => { if (e.target.closest('[data-close]')) return closeLayer(); onClick && onClick(e); });
  return ov;
}
function openBookPicker() {
  const cur = set.pos.b;
  const hasOT = st.tr.books.some(b => !NT.has(b.id)), hasNT = st.tr.books.some(b => NT.has(b.id));
  let tab = NT.has(cur) && hasNT ? 'nt' : hasOT ? 'ot' : 'nt';
  const draw = () => {
    const list = st.tr.books.filter(b => (tab === 'nt') === NT.has(b.id));
    return `${hasOT && hasNT ? `<div class="tabs" role="tablist"><button role="tab" data-tab="ot" aria-selected="${tab === 'ot'}">${esc(t('ot'))}</button><button role="tab" data-tab="nt" aria-selected="${tab === 'nt'}">${esc(t('nt'))}</button></div>` : '<div style="height:12px"></div>'}
      <div class="books">${list.map(b => `<button data-book="${esc(b.id)}" class="${b.id === cur ? 'cur' : ''}">${esc(b.name)}</button>`).join('')}</div>`;
  };
  const ov = overlay(t('books'), draw(), e => {
    const tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; $('#ovbody').innerHTML = draw(); return; }
    const bb = e.target.closest('[data-book]');
    if (bb) {
      const bk = bookOf(bb.dataset.book);
      if (bk.ch.length === 1) return openChapter(bk.id, 1);
      $('#ovbody').innerHTML = `<p class="section-h">${esc(bk.name)} · ${esc(t('chooseChapter'))}</p>
        <div class="chs">${bk.ch.map((_, k) => `<button data-ch="${k + 1}" class="${bk.id === set.pos.b && k + 1 === set.pos.c ? 'cur' : ''}">${k + 1}</button>`).join('')}</div>
        <div style="margin-top:18px"><button class="btn" data-back>${icon('left', t('backToBooks'))}</button></div>`;
      $('#ovbody').dataset.picked = bk.id;
      ov.querySelector('.body').scrollTop = 0;
      return;
    }
    if (e.target.closest('[data-back]')) { $('#ovbody').innerHTML = draw(); return; }
    const cb = e.target.closest('[data-ch]');
    if (cb) openChapter($('#ovbody').dataset.picked, +cb.dataset.ch);
  });
  requestAnimationFrame(() => ov.querySelector('.books .cur')?.scrollIntoView({ block: 'center' }));
}
function openTrPicker() {
  const list = installed();
  overlay(t('bibles'), `<div class="list" style="margin-top:12px">${list.map(x => `
    <div class="item bible"><div class="info"><div class="nm">${esc(x.name)}</div><div class="sub">${esc(x.short || x.id)}${x.builtIn ? ' · ' + esc(t('builtIn')) : ''}</div></div>
    <div class="acts2">${x.id === st.tr.id ? `<span class="tag">${esc(t('inUse'))}</span>` : `<button class="btn small primary" data-use="${esc(x.id)}">${esc(t('use'))}</button>`}</div></div>`).join('')}
    </div><div style="margin-top:16px"><button class="btn" data-more>${icon('download', t('getMore'))}</button></div>`, async e => {
    const u = e.target.closest('[data-use]');
    if (u) { await switchTo(u.dataset.use); closeLayer(); return; }
    if (e.target.closest('[data-more]')) go('bibles');
  });
}
async function switchTo(id) {
  stopSpeaking(false);
  await useTranslation(id);
  await loadSecond();
  st.sel.clear(); st.searchRes = null;
  render();
}
function openQuickText() {
  const draw = () => `
    <div class="set" style="margin-top:12px">
      <div class="preview" lang="${esc(langTag(st.tr.lang))}">${esc(chapterOf(set.pos.b, set.pos.c).v[0])}</div>
      <div class="row"><span class="lbl">${esc(t('textSize'))}</span>
        <button class="btn small" data-sz="-2" aria-label="smaller">A−</button><span class="val">${set.size}</span><button class="btn small" data-sz="2" aria-label="bigger">A+</button></div>
      <div class="row"><div class="themes">${['light', 'sepia', 'dark'].map(x => `<button class="t-${x}" data-th="${x}" aria-pressed="${set.theme === x}">${esc(t(x))}</button>`).join('')}</div></div>
      <div class="row"><label for="q_second">${esc(t('secondBible'))}</label>${secondSelect('q_second')}</div>
    </div>`;
  const qov = overlay(t('display'), draw(), e => {
    const z = e.target.closest('[data-sz]');
    if (z) { set.size = Math.max(16, Math.min(48, set.size + +z.dataset.sz)); applyReading(); $('#ovbody').innerHTML = draw(); renderRead(); return; }
    const th = e.target.closest('[data-th]');
    if (th) { set.theme = th.dataset.th; applyTheme(); $('#ovbody').innerHTML = draw(); }
  });
  qov.addEventListener('change', e => { if (e.target.id === 'q_second') chooseSecond(e.target.value); });
}

// ---------- narrator ----------
function voiceLang() { return TTS.bcp47(st.tr.lang); }
const voiceKey = tag => tag.split('-')[0].toLowerCase().replace(/^tl$/, 'fil');
function chosenVoice(tag = voiceLang()) { return (set.voices || {})[voiceKey(tag)] || ''; }
function chooseVoice(id, tag = voiceLang()) { const v = { ...(set.voices || {}) }; if (id) v[voiceKey(tag)] = id; else delete v[voiceKey(tag)]; set.voices = v; }
const voiceOk = {}; // language tag -> tag the phone accepted, for this session
function voiceLangName(tag) {
  const base = tag.split('-')[0];
  try { const n = new Intl.DisplayNames([lang(), 'en'], { type: 'language' }).of(base); if (n && n !== base) return n; } catch {}
  return st.tr.langName || st.tr.lang || base;
}
// Makes sure the phone has a voice for this Bible's language. Returns the tag to speak with,
// or null after showing the person how to get a voice.
async function ensureVoice() {
  const want = voiceLang();
  if (voiceOk[want]) return voiceOk[want];
  const r = await TTS.check(want);
  if (r.ok) { voiceOk[want] = r.lang; return r.lang; }
  voiceHelp(r.reason, want);
  return null;
}
// The voices the phone has for one language, with a "listen" button for each.
function voiceLabel(v, n) {
  if (v.light || TTS.platform !== 'android') return v.name;
  return t('voiceN', n);
}
function voiceDetails(v) {
  if (v.light) return [v.gender === 'm' ? t('lvMan') : t('lvWoman'), t('lvSub'), t('offline'), t('lvNoWords')].join(' · ');
  const parts = [];
  try { const region = new Intl.Locale(v.lang).region; if (region) parts.push(new Intl.DisplayNames([lang(), 'en'], { type: 'region' }).of(region)); } catch {}
  if (typeof v.quality === 'number') parts.push(v.quality >= 500 ? t('qVeryHigh') : v.quality >= 400 ? t('qHigh') : v.quality >= 300 ? t('qNormal') : t('qLow'));
  if (v.installed === false) parts.push(t('notDownloaded'));
  else if (v.network) parts.push(t('needsNet'));
  else if (TTS.platform === 'android') parts.push(t('offline'));
  return parts.join(' · ');
}
async function drawVoiceList(tag) {
  const all = await TTS.voices();
  const box = $('#vlist'); if (!box) return;
  const vs = TTS.voicesFor(all, tag).slice().sort((a, b) => (!!b.light - !!a.light) ||
    ((b.installed !== false) - (a.installed !== false)) || (!!a.network - !!b.network) || ((b.quality || 0) - (a.quality || 0)) || String(a.lang).localeCompare(String(b.lang)) || String(a.id).localeCompare(String(b.id)));
  const cur = chosenVoice(tag);
  const row = (id, label, sub) => `<div class="vrow"><button class="vpick" role="radio" aria-checked="${cur === id}" data-voice="${esc(id)}">
      <span class="dot" aria-hidden="true"></span><span class="vtxt"><span class="vname">${esc(label)}</span>${sub ? `<span class="vsub">${esc(sub)}</span>` : ''}</span></button>
      <button class="btn small vplay" data-try="${esc(id)}" aria-label="${esc(t('tryVoice', label))}">${icon('play')}</button></div>`;
  let n = 0;
  box.innerHTML = row('', isNative ? t('defaultVoice') : t('defaultVoicePc'), '') + vs.map(v => row(v.id, voiceLabel(v, v.light ? 0 : ++n), voiceDetails(v))).join('')
    + (vs.length ? '' : `<p class="small">${esc(t('noVoicesYet', voiceLangName(tag)))}</p>`);
}
// ---------- downloadable English voices (Android) ----------
const lvState = {};   // voice id -> percent downloaded, while downloading
async function drawLightList() {
  const box = $('#lvlist'); if (!box) return;
  const list = await TTS.lightVoices();
  box.innerHTML = list.map(v => {
    const pct = lvState[v.id];
    const sub = `${v.gender === 'm' ? t('lvMan') : t('lvWoman')} · ${t('lvMB', Math.round(v.bytes / 1e6))}`;
    const btn = v.installed ? `<button class="btn small" data-lvdel="${esc(v.id)}">${esc(t('lvDel'))}</button>`
      : pct != null ? `<button class="btn small" data-lvcancel="${esc(v.id)}">${esc(t('lvCancel'))}</button>`
      : `<button class="btn small primary" data-lvget="${esc(v.id)}">${icon('download', t('lvGet'))}</button>`;
    return `<div class="vrow"><span class="vtxt"><span class="vname">${esc(v.name)}</span><span class="vsub" ${pct != null ? `id="lvp-${esc(v.id)}" role="status"` : ''}>${esc(pct != null ? t('lvGetting', pct) : sub)}</span></span>${btn}</div>`;
  }).join('');
}
TTS.onLightProgress((id, done, total) => {
  if (lvState[id] == null || !total) return;
  lvState[id] = Math.min(99, Math.floor(done * 100 / total));
  const el = document.getElementById('lvp-' + id); if (el) el.textContent = t('lvGetting', lvState[id]);
});
async function getLightVoice(id) {
  if (lvState[id] != null) return;
  const v = (await TTS.lightVoices()).find(x => x.id === id); if (!v) return;
  lvState[id] = 0; drawLightList();
  try {
    await TTS.lightDownload(id);
    delete lvState[id];
    chooseVoice(TTS.LIGHT + id, 'en-US');
    toast(t('lvReady', v.name), 5000);
  } catch (e) {
    delete lvState[id];
    if (e.message === 'space') alertBox(t('lvSpace'));
    else if (e.message !== 'cancelled') toast(t('lvFail'), 6000);
  }
  delete voiceOk[voiceLang()];
  drawLightList(); drawVoiceList(voiceLang());
}
// The voice list shows in Settings and on the Bibles screen.
document.addEventListener('click', e => {
  if (st.view !== 'settings' && st.view !== 'bibles') return;
  const lg = e.target.closest('[data-lvget]'); if (lg) { getLightVoice(lg.dataset.lvget); return; }
  const lc = e.target.closest('[data-lvcancel]'); if (lc) { TTS.lightCancel(lc.dataset.lvcancel); return; }
  const ld = e.target.closest('[data-lvdel]'); if (ld) deleteLightVoice(ld.dataset.lvdel);
});
async function deleteLightVoice(id) {
  const v = (await TTS.lightVoices()).find(x => x.id === id); if (!v) return;
  if (!(await confirmBox(t('lvDelAsk', v.name), t('lvDel')))) return;
  if (st.speak) stopSpeaking();
  await TTS.lightRemove(id);
  if (chosenVoice('en-US') === TTS.LIGHT + id) chooseVoice('', 'en-US');
  delete voiceOk[voiceLang()];
  drawLightList(); drawVoiceList(voiceLang());
}
async function tryVoice(id) {
  const tag = await ensureVoice(); if (!tag) return;
  await TTS.stop();
  const txt = chapterOf(set.pos.b, set.pos.c).v[0];
  TTS.speak(txt, { lang: tag, rate: set.rate, voice: id }).catch(err => { if (err.message !== 'stopped') toast(t('voiceError'), 4000); });
}
function voiceHelp(reason, tag) {
  const name = voiceLangName(tag);
  const android = TTS.platform === 'android', ios = TTS.platform === 'ios';
  let body, canGet = false;
  if (reason === 'noSpeech') body = t('voiceNoSpeech');
  else if (reason === 'noEngine') { body = android ? t('voiceNoEngine') : t('voiceOpenSettings'); canGet = android; }
  else {
    const steps = android ? t('voiceStepsAndroid', name) : ios ? t('voiceStepsIos', name) : t('voiceStepsPc', name);
    body = `${t('voiceNoLang', name)}\n\n${steps}`; canGet = android;
  }
  const d = document.createElement('dialog');
  d.id = 'voicehelp';
  d.innerHTML = `<h2 style="margin:0 0 10px;font-size:22px">${esc(t('voiceTitle'))}</h2>
    ${body.split('\n\n').map(x => `<p style="font-size:18px;margin:0 0 10px">${esc(x)}</p>`).join('')}
    <div class="btns"><button class="btn small" value="close">${esc(canGet ? t('cancel') : t('ok'))}</button>${canGet ? `<button class="btn small primary" value="get">${icon('download', t('getVoice'))}</button>` : ''}</div>`;
  document.body.appendChild(d);
  d.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    d.close(); d.remove();
    if (b.value === 'get') { const opened = await TTS.getVoice(reason); if (opened === 'none') toast(t('voiceOpenSettings'), 6000); }
  });
  d.addEventListener('cancel', () => d.remove());
  openDialog(d);
}
async function startSpeaking(b, c, i = 0) {
  const tag = await ensureVoice();
  if (!tag) return;
  st.speakLang = tag;
  await TTS.stop();
  if (b !== set.pos.b || c !== set.pos.c) openChapter(b, c);
  st.speak = { b, c, i, playing: true };
  renderPlayer(); markSpeaking();
  speakLoop();
}
async function speakLoop() {
  const sp = st.speak; if (!sp) return;
  while (st.speak === sp && sp.playing) {
    const ch = chapterOf(sp.b, sp.c);
    if (sp.i >= ch.v.length) {
      const nx = set.autoNext ? nextPos(sp.b, sp.c, 1) : null;
      if (!nx) { stopSpeaking(); return; }
      sp.b = nx.b; sp.c = nx.c; sp.i = 0;
      if (st.view === 'read') { set.pos = { b: nx.b, c: nx.c }; st.sel.clear(); renderRead(); window.scrollTo(0, 0); }
      renderPlayer();
    }
    markSpeaking();
    const ch2 = chapterOf(sp.b, sp.c);
    let text = ch2.v[sp.i];
    if (sp.i === 0) text = `${bookOf(sp.b).name} ${sp.c}. ${ch2.s ? ch2.s + ' ' : ''}${text}`;
    sp.lead = text.length - ch2.v[sp.i].length;   // words before the verse itself (book and chapter name)
    clearWord();
    try {
      await TTS.speak(text, { lang: st.speakLang || voiceLang(), rate: set.rate, voice: chosenVoice() });
    } catch (e) {
      if (e.message === 'stopped') return;
      stopSpeaking();
      const want = voiceLang(); delete voiceOk[want];
      const r = await TTS.check(want);
      if (r.ok) toast(t('voiceError'), 4000); else voiceHelp(r.reason, want);
      return;
    }
    if (st.speak === sp && sp.playing) sp.i++;
  }
}
// ---------- follow the words ----------
// Lights up the word being read, using the browser's highlight feature, which leaves the page as it is.
const canHighlight = !!(window.CSS && CSS.highlights && window.Highlight);
function clearWord() { if (canHighlight) CSS.highlights.delete('tts-word'); }
function showWord(start, end) {
  const sp = st.speak;
  if (!canHighlight || !set.followWords || !sp || st.view !== 'read' || sp.b !== set.pos.b || sp.c !== set.pos.c) return;
  const s0 = start - (sp.lead || 0), e0 = end - (sp.lead || 0);
  if (e0 <= 0) return clearWord();
  const tx = document.querySelector(`.v[data-i="${sp.i}"] .tx`); if (!tx) return;
  const walker = document.createTreeWalker(tx, NodeFilter.SHOW_TEXT);
  let pos = 0, n, range = null, startNode = null, startOff = 0;
  while ((n = walker.nextNode())) {
    const len = n.data.length;
    if (!startNode && s0 < pos + len) { startNode = n; startOff = Math.max(0, s0 - pos); }
    if (startNode && e0 <= pos + len) { range = document.createRange(); range.setStart(startNode, startOff); range.setEnd(n, Math.max(0, e0 - pos)); break; }
    pos += len;
  }
  if (!range) return;
  CSS.highlights.set('tts-word', new Highlight(range));
}
TTS.onWord(showWord);
function markSpeaking() {
  document.querySelectorAll('.v.speaking').forEach(x => x.classList.remove('speaking'));
  const sp = st.speak;
  if (!sp || st.view !== 'read' || sp.b !== set.pos.b || sp.c !== set.pos.c) { renderPlayer(); return; }
  const el = $(`#chapter .v[data-i="${sp.i}"]`);
  if (el) {
    el.classList.add('speaking');
    const r = el.getBoundingClientRect();
    const bottomLimit = innerHeight - 190;
    if (r.top < 70 || r.bottom > bottomLimit) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  renderPlayer();
}
function stopSpeaking(redraw = true) {
  if (!st.speak) return;
  st.speak = null; TTS.stop(); clearWord();
  document.querySelectorAll('.v.speaking').forEach(x => x.classList.remove('speaking'));
  if (redraw) renderPlayer();
}
async function pauseResume() {
  const sp = st.speak; if (!sp) return;
  if (sp.playing) { sp.playing = false; await TTS.stop(); clearWord(); renderPlayer(); }
  else { sp.playing = true; renderPlayer(); speakLoop(); }
}
async function skip(d) {
  const sp = st.speak; if (!sp) return;
  const ch = chapterOf(sp.b, sp.c);
  sp.i = Math.max(0, Math.min(ch.v.length - 1, sp.i + d));
  const wasPlaying = sp.playing;
  sp.playing = false; await TTS.stop();
  const fresh = { ...sp, playing: wasPlaying }; st.speak = fresh;
  markSpeaking();
  if (wasPlaying) speakLoop();
}
function renderPlayer() {
  let el = $('#player'), fab = $('#fab');
  if (st.speak) {
    if (fab) fab.remove();
    if (!el) {
      el = document.createElement('div'); el.id = 'player'; el.className = 'player'; el.setAttribute('role', 'region');
      el.addEventListener('click', e => {
        const a = e.target.closest('[data-p]')?.dataset.p;
        if (a === 'pp') pauseResume(); else if (a === 'stop') stopSpeaking(); else if (a === 'prev') skip(-1); else if (a === 'next') skip(1);
        else if (a === 'where' && st.speak) { if (st.speak.b !== set.pos.b || st.speak.c !== set.pos.c || st.view !== 'read') { set.pos = { b: st.speak.b, c: st.speak.c }; go('read'); } markSpeaking(); }
      });
      document.body.appendChild(el);
    }
    const sp = st.speak; const ch = chapterOf(sp.b, sp.c);
    el.setAttribute('aria-label', t('narrator'));
    el.innerHTML = `<button class="icon-btn" data-p="prev" aria-label="${esc(t('prevVerse'))}">${icon('prev')}</button>
      <button class="icon-btn play" data-p="pp" aria-label="${esc(sp.playing ? t('pause') : t('resume'))}">${icon(sp.playing ? 'pause' : 'play')}</button>
      <button class="icon-btn" data-p="next" aria-label="${esc(t('nextVerse'))}">${icon('next')}</button>
      <button class="lbl" data-p="where" style="all:unset;flex:1;min-width:0;font-weight:700;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 6px;cursor:pointer">${esc(bookOf(sp.b).name)} ${sp.c}:${verseNum(ch, Math.min(sp.i, ch.v.length - 1))}</button>
      <button class="icon-btn" data-p="stop" aria-label="${esc(t('stop'))}">${icon('stop')}</button>`;
  } else {
    if (el) el.remove();
    if (st.view === 'read' && !st.sel.size) {
      if (!fab) {
        fab = document.createElement('button'); fab.id = 'fab'; fab.className = 'fab';
        fab.addEventListener('click', () => startSpeaking(set.pos.b, set.pos.c, 0));
        document.body.appendChild(fab);
      }
      fab.innerHTML = icon('play', t('listen'));
      fab.setAttribute('aria-label', `${t('listen')}: ${bookOf(set.pos.b).name} ${set.pos.c}`);
    } else if (fab) fab.remove();
  }
}

// ---------- search ----------
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Search text with accents removed, made once per Bible (in small pieces while the phone is idle),
// so a search doesn't redo this work for 31,000 verses every time.
const folded = new WeakMap();
function foldedOf(ch) { let f = folded.get(ch); if (!f) { f = ch.v.map(fold); folded.set(ch, f); } return f; }
function prepareSearch(tr) {
  const jobs = []; for (const bk of tr.books) for (const ch of bk.ch) jobs.push(ch);
  const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
  const step = dl => { while (jobs.length && dl.timeRemaining() > 2) foldedOf(jobs.pop()); if (jobs.length && st.tr === tr) idle(step); };
  idle(step);
}
function doSearch(q, scope) {
  const words = fold(q).split(/[\s,.;:!?"“”]+/).filter(Boolean);
  const res = [];
  if (!words.length) return res;
  for (const bk of st.tr.books) {
    if (scope === 'ot' && NT.has(bk.id)) continue;
    if (scope === 'nt' && !NT.has(bk.id)) continue;
    if (scope === 'book' && bk.id !== set.pos.b) continue;
    bk.ch.forEach((ch, ci) => foldedOf(ch).forEach((f, i) => {
      if (words.every(w => f.includes(w))) res.push([bk.id, ci + 1, i]);
    }));
  }
  return res;
}
function markWords(text, q) {
  const words = fold(q).split(/[\s,.;:!?"“”]+/).filter(Boolean);
  const f = fold(text);
  if (f.length !== text.length) return esc(text); // can't map safely
  const ranges = [];
  for (const w of words) { let k = 0; while ((k = f.indexOf(w, k)) !== -1) { ranges.push([k, k + w.length]); k += w.length; } }
  ranges.sort((a, b) => a[0] - b[0]);
  let out = '', p = 0;
  for (const [s, e] of ranges) { if (s < p) continue; out += esc(text.slice(p, s)) + '<b class="m">' + esc(text.slice(s, e)) + '</b>'; p = e; }
  return out + esc(text.slice(p));
}
function renderSearch() {
  $('#top').innerHTML = `<h1>${esc(t('search'))} · ${esc(st.tr.short || st.tr.id)}</h1>`;
  const scopes = [['all', t('wholeBible')], ['ot', t('ot')], ['nt', t('nt')], ['book', `${t('thisBook')} (${bookOf(set.pos.b).name})`]];
  let h = `<form class="field" id="sform" role="search"><input type="search" id="q" value="${esc(st.searchQ)}" placeholder="${esc(t('searchPlaceholder'))}" aria-label="${esc(t('searchPlaceholder'))}" enterkeyhint="search">
    <button class="btn primary">${icon('search')}<span class="sr">${esc(t('searchBtn'))}</span></button></form>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="small">${esc(t('searchScope'))}:</span>
    <select id="scope" aria-label="${esc(t('searchScope'))}">${scopes.map(([k, l]) => `<option value="${k}" ${st.searchScope === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
  if (st.searchRes) {
    const r = st.searchRes;
    h += `<p class="section-h">${esc(r.length ? t('results', r.length) : '')}</p>`;
    if (!r.length) h += `<p class="empty">${esc(t('noResults'))}</p>`;
    h += `<div class="list">${r.slice(0, st.searchShown).map(([b, c, i]) => {
      const ch = chapterOf(b, c);
      return `<div class="item"><button class="open" data-go="${b}|${c}|${i}"><div class="ref"><span>${esc(bookOf(b).name)} ${c}:${verseNum(ch, i)}</span></div><div class="txt">${markWords(ch.v[i], st.searchQ)}</div></button></div>`;
    }).join('')}</div>`;
    if (r.length > st.searchShown) h += `<div style="margin-top:14px"><button class="btn" id="more" style="width:100%">${esc(t('showMore'))}</button></div>`;
  }
  $('#view').innerHTML = h;
  $('#sform').addEventListener('submit', e => {
    e.preventDefault();
    st.searchQ = $('#q').value.trim(); st.searchScope = $('#scope').value; st.searchShown = 40;
    st.searchRes = doSearch(st.searchQ, st.searchScope);
    renderSearch(); $('#q').blur();
  });
  $('#scope').addEventListener('change', () => { st.searchScope = $('#scope').value; if (st.searchQ) { st.searchRes = doSearch(st.searchQ, st.searchScope); st.searchShown = 40; renderSearch(); } });
  $('#more')?.addEventListener('click', () => { st.searchShown += 40; renderSearch(); });
  if (!st.searchRes) $('#q').focus();
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (!g) return;
  const [b, c, i] = g.dataset.go.split('|');
  openChapter(b, +c, +i);
});

// ---------- saved ----------
function renderSaved() {
  $('#top').innerHTML = `<h1>${esc(t('saved'))}</h1>`;
  let h = `<div class="tabs" role="tablist"><button role="tab" data-stab="bm" aria-selected="${st.savedTab === 'bm'}">${esc(t('bookmarks'))}</button><button role="tab" data-stab="hl" aria-selected="${st.savedTab === 'hl'}">${esc(t('highlights'))}</button><button role="tab" data-stab="nt" aria-selected="${st.savedTab === 'nt'}">${esc(t('notes'))}</button></div>`;
  if (st.savedTab === 'bm') {
    const mine = S.bookmarks().slice().sort((a, b) => b.at - a.at);
    if (!mine.length) h += `<p class="empty">${esc(t('noBookmarks'))}</p>`;
    h += `<div class="list">${mine.map(x => {
      const ch = chapterOf(x.b, x.c); const i = ch ? verseIdx(ch, x.v) : -1;
      const txt = i >= 0 ? ch.v[i] : '';
      return `<div class="item"><div class="ref"><span>${esc(bookOf(x.b)?.name || x.b)} ${esc(x.c)}:${esc(x.v)}</span>
        <button class="icon-btn" data-delbm="${esc(x.id)}" aria-label="${esc(t('removeBookmark'))}">${icon('trash')}</button></div>
        ${i >= 0 ? `<button class="open" data-go="${esc(x.b)}|${esc(x.c)}|${i}"><div class="txt">${esc(txt)}</div></button>` : ''}
        <div class="meta">${new Date(x.at).toLocaleDateString(lang())}</div></div>`;
    }).join('')}</div>`;
  } else if (st.savedTab === 'nt') {
    const mine = S.notes().slice().sort((a, b) => b.at - a.at);
    if (!mine.length) h += `<p class="empty">${esc(t('noNotes'))}</p>`;
    h += `<div class="list">${mine.map(x => {
      const ch = chapterOf(x.b, x.c); const i = ch ? verseIdx(ch, x.v) : -1;
      return `<div class="item"><div class="ref"><span>${esc(bookOf(x.b)?.name || x.b)} ${esc(x.c)}:${esc(x.v)}</span>
        ${i >= 0 ? `<button class="icon-btn" data-editnote="${esc(x.b)}|${esc(x.c)}|${i}" aria-label="${esc(t('myNote'))}">${icon('pen')}</button>` : ''}</div>
        <div class="txt note-txt">${esc(x.text)}</div>
        ${i >= 0 ? `<button class="open" data-go="${esc(x.b)}|${esc(x.c)}|${i}"><div class="txt">${esc(ch.v[i])}</div></button>` : ''}
        <div class="meta">${new Date(x.at).toLocaleDateString(lang())}</div></div>`;
    }).join('')}</div>`;
  } else {
    const all = S.allHighlights().filter(x => x.tr === st.tr.id).slice().sort((a, b) => b.at - a.at);
    if (!all.length) h += `<p class="empty">${esc(t('noHighlights'))}</p>`;
    h += `<div class="list">${all.map(x => {
      const ch = chapterOf(x.b, x.c); if (!ch) return '';
      let txt = '';
      for (let i = x.sv; i <= x.ev && i < ch.v.length; i++) txt += (txt ? ' ' : '') + ch.v[i].slice(i === x.sv ? x.so : 0, i === x.ev ? x.eo : undefined);
      const a = verseNum(ch, x.sv), z = verseNum(ch, Math.min(x.ev, ch.v.length - 1));
      return `<div class="item"><div class="ref"><i class="dot ${esc(x.color)}"></i><span>${esc(bookOf(x.b)?.name || x.b)} ${esc(x.c)}:${esc(a)}${z !== a ? '-' + esc(z) : ''}</span>
        <button class="icon-btn" data-delhl="${esc(x.id)}" aria-label="${esc(t('clearColor'))}">${icon('trash')}</button></div>
        <button class="open" data-go="${esc(x.b)}|${esc(x.c)}|${esc(x.sv)}"><div class="txt">${esc(txt.trim())}</div></button></div>`;
    }).join('')}</div>`;
  }
  $('#view').innerHTML = h;
}
document.addEventListener('click', e => {
  if (st.view !== 'saved') return;
  const tb = e.target.closest('[data-stab]'); if (tb) { st.savedTab = tb.dataset.stab; renderSaved(); return; }
  const db = e.target.closest('[data-delbm]'); if (db) { S.removeBookmark(db.dataset.delbm); renderSaved(); return; }
  const dh = e.target.closest('[data-delhl]'); if (dh) { S.removeHighlight(dh.dataset.delhl); renderSaved(); return; }
  const en = e.target.closest('[data-editnote]'); if (en) { const [b, c, i] = en.dataset.editnote.split('|'); openNote(b, +c, +i); }
});

// ---------- Bibles (installed + downloads) ----------
async function loadCatalog() {
  if (st.catalog) return st.catalog;
  const r = await fetch('data/catalog.json'); st.catalog = (await r.json()).translations; return st.catalog;
}
const FEATURED_LANGS = ['eng', 'tgl', 'ceb', 'ilo', 'hil', 'spa', 'cmn', 'kor'];
function renderBibles() {
  $('#top').innerHTML = `<h1>${esc(t('bibles'))}</h1>`;
  const list = installed();
  let h = `<p class="section-h">${esc(t('installed'))}</p><div class="list">${list.map(x => `
    <div class="item bible"><div class="info"><div class="nm">${esc(x.name)}</div><div class="sub">${esc(x.short || x.id)} · ${x.builtIn ? esc(t('builtIn')) : esc(x.ln || '')}${x.lic ? ' · ' + esc(x.lic) : ''}</div></div>
      <div class="acts2">${x.id === st.tr.id ? `<span class="tag">${esc(t('inUse'))}</span>` : `<button class="btn small primary" data-use="${esc(x.id)}">${esc(t('use'))}</button>`}
      ${x.builtIn ? '' : `<button class="btn small danger" data-del="${esc(x.id)}">${icon('trash', t('delete'))}</button>`}</div></div>`).join('')}</div>`;
  if (TTS.lightAvailable) h += `<p class="section-h">${esc(t('lvTitle'))}</p><p class="small" style="margin:0 4px 8px">${esc(t('lvText'))}</p><div class="vlist" id="lvlist"></div>`;
  h += `<p class="section-h">${esc(t('getMore'))}</p>`;
  if (!isNative && /claude|claudeusercontent|anthropic/i.test(location.hostname)) h += `<p class="note">${esc(t('downloadsNeedApp'))}</p>`;
  h += `<div class="field"><input type="search" id="bq" value="${esc(st.bibleQ)}" placeholder="${esc(t('findBible'))}" aria-label="${esc(t('findBible'))}"></div>
    <div id="langsel"></div><div class="list" id="catalog" style="margin-top:12px"><p class="empty">${esc(t('loading'))}</p></div>`;
  $('#view').innerHTML = h;
  drawLightList();
  $('#bq').addEventListener('input', () => { st.bibleQ = $('#bq').value; st.bibleShown = 30; drawCatalog(); });
  loadCatalog().then(() => { drawLangSel(); drawCatalog(); }).catch(() => { $('#catalog').innerHTML = `<p class="empty">${esc(t('downloadFailed'))}</p>`; });
}
function drawLangSel() {
  const langs = new Map();
  for (const x of st.catalog) if (!langs.has(x.lang)) langs.set(x.lang, x.le && x.le !== x.ln ? `${x.ln} (${x.le})` : x.ln);
  const feat = FEATURED_LANGS.filter(l => langs.has(l));
  const rest = [...langs.keys()].filter(l => !feat.includes(l)).sort((a, b) => langs.get(a).localeCompare(langs.get(b)));
  const opt = l => `<option value="${esc(l)}" ${st.bibleLang === l ? 'selected' : ''}>${esc(langs.get(l))}</option>`;
  $('#langsel').innerHTML = `<label class="small" for="bl">${esc(t('language'))}</label><br><select id="bl" style="width:100%">
    <option value="">${esc(t('allLanguages'))} (${st.catalog.length})</option>${feat.map(opt).join('')}<option disabled>──────</option>${rest.map(opt).join('')}</select>`;
  $('#bl').addEventListener('change', () => { st.bibleLang = $('#bl').value; st.bibleShown = 30; drawCatalog(); });
}
function drawCatalog() {
  const el = $('#catalog'); if (!el || !st.catalog) return;
  const q = fold(st.bibleQ.trim());
  const have = new Set(installed().map(x => x.id));
  let rows = st.catalog.filter(x => (!st.bibleLang || x.lang === st.bibleLang) &&
    (!q || fold(`${x.name} ${x.en} ${x.ln} ${x.le} ${x.id}`).includes(q)));
  // featured languages first, whole Bibles before portions
  const rank = x => (FEATURED_LANGS.includes(x.lang) ? FEATURED_LANGS.indexOf(x.lang) : 99);
  rows.sort((a, b) => rank(a) - rank(b) || (b.b >= 66) - (a.b >= 66) || a.en.localeCompare(b.en));
  el.innerHTML = rows.slice(0, st.bibleShown).map(x => {
    const dl = st.downloading[x.id];
    return `<div class="item bible"><div class="info"><div class="nm">${esc(x.name)}</div>
      <div class="sub">${x.en !== x.name ? esc(x.en) + ' · ' : ''}${esc(x.ln)} · ${x.b} ${esc(t('books').toLowerCase())}</div>
      <div class="sub"><span class="tag">${esc(x.lic)}</span><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(t('licenseOf'))}</a></div>
      ${dl != null ? `<div class="progress" aria-label="${esc(t('downloading'))}"><i style="width:${Math.round(dl * 100)}%"></i></div>` : ''}</div>
      <div class="acts2">${have.has(x.id) ? `<span class="tag">${icon('check')} ${esc(t('installed'))}</span>` :
        dl != null ? `<span class="small">${esc(t('downloading'))}</span>` : `<button class="btn small primary" data-dl="${esc(x.id)}">${icon('download', t('download'))}</button>`}</div></div>`;
  }).join('') + (rows.length > st.bibleShown ? `<button class="btn" id="bmore" style="width:100%">${esc(t('showMore'))}</button>` : '') +
    (!rows.length ? `<p class="empty">${esc(t('noResults'))}</p>` : '');
  $('#bmore')?.addEventListener('click', () => { st.bibleShown += 30; drawCatalog(); });
}
document.addEventListener('click', async e => {
  if (st.view !== 'bibles') return;
  const u = e.target.closest('[data-use]'); if (u) { await switchTo(u.dataset.use); go('read'); return; }
  const d = e.target.closest('[data-del]');
  if (d) {
    const x = installed().find(y => y.id === d.dataset.del);
    if (!(await confirmBox(t('deleteConfirm', x.name), t('delete')))) return;
    await S.deleteBible(x.id); S.removeInstalled(x.id); translations.delete(x.id);
    if (st.tr.id === x.id) await useTranslation('KJV');
    renderBibles(); return;
  }
  const dl = e.target.closest('[data-dl]'); if (dl) download(dl.dataset.dl);
});

const MAX_DL = 80e6; // no Bible is near this size; stops a broken download from filling the phone
async function fetchJson(url, onProgress) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const total = +r.headers.get('content-length') || 0;
    if (total > MAX_DL) throw new Error('too big');
    if (!r.body || !total) return await r.json();
    const reader = r.body.getReader(); const parts = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      parts.push(value); got += value.length;
      if (got > MAX_DL) { reader.cancel(); throw new Error('too big'); }
      onProgress(Math.min(.95, got / total));
    }
    const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    return JSON.parse(new TextDecoder().decode(all));
  } catch (err) {
    // In the phone app, fall back to the native HTTP client (no browser CORS limits).
    const http = isNative && plugin('CapacitorHttp');
    if (!http) throw err;
    onProgress(.3);
    const r = await http.get({ url, responseType: 'json' });
    if (r.status < 200 || r.status >= 300) throw new Error('HTTP ' + r.status);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
}
async function download(id) {
  const meta = st.catalog.find(x => x.id === id); if (!meta) return;
  st.downloading[id] = 0.02; drawCatalog();
  let last = 0;
  try {
    const src = await fetchJson(`${API}/${encodeURIComponent(id)}/complete.json`, p => {
      st.downloading[id] = p; const now = Date.now(); if (now - last > 300) { last = now; drawCatalog(); }
    });
    const tr = convertComplete(src);
    const n = countVerses(tr);
    if (!n.verses) throw new Error('empty');
    tr.verseCount = n.verses;
    await S.putBible(id, tr);
    S.addInstalled({ id, name: tr.name, short: tr.short, lang: tr.lang, ln: meta.ln, lic: meta.lic, url: meta.url, verses: n.verses });
    translations.set(id, tr);
    delete st.downloading[id];
    toast(t('downloaded', tr.name), 3000);
  } catch (err) {
    console.warn('download failed', err);
    delete st.downloading[id];
    toast(!isNative && /claude|claudeusercontent|anthropic/i.test(location.hostname) ? t('downloadsNeedApp') : t('downloadFailed'), 4500);
  }
  if (st.view === 'bibles') renderBibles();
}

// ---------- settings ----------
async function renderSettings() {
  $('#top').innerHTML = `<h1>${esc(t('settings'))}</h1>`;
  const sw = (key, label) => `<div class="row"><label for="s_${key}">${esc(label)}</label><span class="switch"><input type="checkbox" id="s_${key}" data-bool="${key}" ${set[key] ? 'checked' : ''}><span></span></span></div>`;
  const vlang = voiceLang();
  let h = `
  <p class="section-h">${esc(t('appLanguage'))}</p>
  <div class="set"><div class="row"><label for="s_lang">${esc(t('appLanguage'))}</label>
    <select id="s_lang">${LANGS.map(([k, n]) => `<option value="${k}" ${lang() === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div></div>

  <p class="section-h">${esc(t('display'))}</p>
  <div class="set">
    <div class="preview" lang="${esc(langTag(st.tr.lang))}">${esc(chapterOf(set.pos.b, set.pos.c).v[0])}</div>
    <div class="row"><span class="lbl">${esc(t('theme'))}</span><div class="themes">${['auto', 'light', 'sepia', 'dark'].map(x => `<button class="t-${x}" data-theme-btn="${x}" aria-pressed="${set.theme === x}">${esc(t(x))}</button>`).join('')}</div></div>
    <div class="row"><label for="s_size">${esc(t('textSize'))}</label><span class="val" id="v_size">${set.size}</span>
      <input type="range" id="s_size" min="16" max="48" step="1" value="${set.size}"></div>
    <div class="row"><span class="lbl">${esc(t('font'))}</span><div class="seg" role="group">
      <button data-font="serif" aria-pressed="${set.font === 'serif'}" style="font-family:var(--serif)">${esc(t('fontSerif'))}</button>
      <button data-font="sans" aria-pressed="${set.font === 'sans'}">${esc(t('fontSans'))}</button></div></div>
    <div class="row"><label for="s_sp">${esc(t('lineSpacing'))}</label><span class="val" id="v_sp">${(+set.spacing).toFixed(1)}</span>
      <input type="range" id="s_sp" min="1.3" max="2.4" step="0.1" value="${set.spacing}"></div>
    ${sw('redLetters', t('redLetters'))}${sw('verseNumbers', t('verseNumbers'))}
    <div class="row"><label for="s_second">${esc(t('secondBible'))}</label>${secondSelect('s_second')}</div>
  </div>

  <p class="section-h">${esc(t('narrator'))}</p>
  <div class="set">
    <div class="row col"><span class="lbl" id="vlist-h">${esc(t('voicesFor', voiceLangName(vlang)))}</span>
      <div class="vlist" id="vlist" role="radiogroup" aria-labelledby="vlist-h"><p class="small">${esc(t('voiceChecking'))}</p></div></div>
    ${TTS.lightAvailable ? `<div class="row col"><span class="lbl">${esc(t('lvTitle'))}</span><p class="small" style="margin:0">${esc(t('lvText'))}</p>
      <div class="vlist" id="lvlist"></div></div>` : ''}
    <div class="row"><label for="s_rate">${esc(t('speed'))}</label><span class="val" id="v_rate">${(+set.rate).toFixed(2)}×</span>
      <input type="range" id="s_rate" min="0.5" max="1.5" step="0.05" value="${set.rate}"></div>
    ${sw('autoNext', t('autoNext'))}${sw('followWords', t('followWords'))}
    <div class="row"><span class="small" id="vstat" role="status">${esc(t('voiceChecking'))}</span></div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn" id="testv">${icon('speaker', t('testVoice'))}</button>
      <button class="btn" id="getv">${icon('download', t('getVoices'))}</button>
      ${TTS.platform === 'android' ? `<button class="btn" id="enginev">${icon('speaker', t('voiceEngine'))}</button>` : ''}</div>
  </div>

  <p class="section-h">${esc(t('planTitle'))}</p>
  <div class="set"><div class="row"><button class="btn" id="planbtn">${icon('calendar', t('planOpen'))}</button></div></div>

  <p class="section-h">${esc(t('widgetTitle'))}</p>
  <div class="set">
    <div class="row"><p class="small" style="margin:0">${esc(t('widgetText'))}</p></div>
    ${TTS.platform === 'android' ? `<div class="row"><label for="s_wevery">${esc(t('widgetEvery'))}</label><select id="s_wevery">${[1, 5, 10, 30, 60].map(m => `<option value="${m}">${esc(m === 60 ? t('every1h') : t('everyMin', m))}</option>`).join('')}</select></div>` : ''}
    <div class="row" id="wrow">${TTS.platform === 'android' ? `<button class="btn primary" id="addwidget">${icon('plus', t('addWidget'))}</button>` : `<p class="small" style="margin:0">${esc(t('widgetAndroidOnly'))}</p>`}</div>
  </div>

  <p class="section-h">${esc(t('backup'))}</p>
  <div class="set"><div class="row" style="gap:8px">
    <button class="btn small" id="exp">${icon('download', t('exportData'))}</button>
    <button class="btn small" id="imp">${icon('upload', t('importData'))}</button>
    <button class="btn small" id="pasteimp">${icon('copy', t('pasteData'))}</button></div></div>

  <p class="section-h">${esc(t('about'))}</p>
  <div class="set" style="padding:12px 16px">
    <p style="margin:0 0 8px"><b>Light Bible</b> · ${esc(t('version'))} <span id="appver">${VERSION}</span></p>
    <p style="margin:0 0 12px"><button class="btn small" id="checkupd">${icon('download', t('checkUpd'))}</button></p>
    <p class="small" style="margin:0 0 8px">${esc(t('privacy'))}</p>
    <p class="small" style="margin:0 0 4px"><b>${esc(t('licenses'))}</b></p>
    <ul class="small" style="margin:0;padding-left:20px">
      <li>King James Version (1769): public domain. Text from eBible.org, checked against two other sources. In the United Kingdom the KJV is under Crown copyright.</li>
      ${S.installedList().map(x => `<li>${esc(x.name)}: ${esc(x.lic || '')}${x.url ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(t('source'))}</a>` : ''}</li>`).join('')}
      <li>Downloads: Free Use Bible API (bible.helloao.org) by AO Lab.</li>
      <li>Commentaries: Jamieson, Fausset &amp; Brown (1871) and Matthew Henry (1706–1721), public domain, from the Free Use Bible API.</li>
      ${TTS.lightAvailable ? '<li>Downloadable English voices Kristin, Linda (LJ Speech) and Norman: Piper voices trained on public-domain recordings, downloaded from Hugging Face. They are read on the phone by sherpa-onnx (Apache-2.0) and ONNX Runtime (MIT).</li>' : ''}
      <li>Letters: Literata and Atkinson Hyperlegible (SIL Open Font License).</li>
    </ul>
  </div>`;
  $('#view').innerHTML = h;
  // the installed app's real version number
  if (isNative) { const A = plugin('App'); if (A && A.getInfo) A.getInfo().then(i => { const el = $('#appver'); if (el && i && i.version) el.textContent = i.version; }).catch(() => {}); }
  if (tauri) tauri.invoke('plugin:app|version').then(v => { const el = $('#appver'); if (el && v) el.textContent = v; }).catch(() => {});
  // is there a voice for this Bible's language?
  TTS.check(voiceLang()).then(r => {
    const el = $('#vstat'); if (!el) return;
    el.textContent = r.ok ? t('voiceReady', voiceLangName(voiceLang())) : r.reason === 'noSpeech' ? t('voiceNoSpeech') : t('voiceMissing', voiceLangName(voiceLang()));
    if (r.ok) voiceOk[voiceLang()] = r.lang;
  });
  // voices for the language of the Bible being read
  drawVoiceList(vlang);
  drawLightList();
  if (TTS.platform === 'android') TTS.widgetStatus().then(w => {
    const r = $('#wrow'); if (r && w && w.placed) r.insertAdjacentHTML('beforeend', `<p class="small" style="margin:0">${esc(t('widgetPlaced'))}</p>`);
    const sel = $('#s_wevery'); if (sel && w && w.every) sel.value = String(w.every);
  });
}
document.addEventListener('input', e => {
  if (st.view !== 'settings') return;
  const id = e.target.id;
  if (id === 's_size') { set.size = +e.target.value; $('#v_size').textContent = set.size; applyReading(); }
  else if (id === 's_sp') { set.spacing = +e.target.value; $('#v_sp').textContent = set.spacing.toFixed(1); applyReading(); }
  else if (id === 's_rate') { set.rate = +e.target.value; $('#v_rate').textContent = set.rate.toFixed(2) + '×'; }
});
document.addEventListener('change', e => {
  if (st.view !== 'settings') return;
  const el = e.target;
  if (el.id === 's_lang') { set.lang = el.value; setLang(el.value); render(); }
  else if (el.id === 's_second') chooseSecond(el.value);
  else if (el.id === 's_wevery') TTS.setWidgetEvery(+el.value).then(ok => toast(ok ? t('widgetEverySet') : t('voiceOpenSettings'), 3000));
  else if (el.dataset.bool) set[el.dataset.bool] = el.checked;
});
document.addEventListener('click', async e => {
  if (st.view !== 'settings') return;
  const th = e.target.closest('[data-theme-btn]');
  if (th) { set.theme = th.dataset.themeBtn; applyTheme(); document.querySelectorAll('[data-theme-btn]').forEach(b => b.setAttribute('aria-pressed', b === th)); return; }
  const f = e.target.closest('[data-font]');
  if (f) { set.font = f.dataset.font; applyReading(); document.querySelectorAll('[data-font]').forEach(b => b.setAttribute('aria-pressed', b === f)); return; }
  const vp = e.target.closest('[data-voice]');
  if (vp) { chooseVoice(vp.dataset.voice); document.querySelectorAll('[data-voice]').forEach(b => b.setAttribute('aria-checked', b === vp)); tryVoice(vp.dataset.voice); return; }
  const vt = e.target.closest('[data-try]');
  if (vt) { tryVoice(vt.dataset.try); return; }
  const id = e.target.closest('button')?.id;
  if (id === 'planbtn') { openPlan(); return; }
  if (id === 'checkupd') { toast(t('updChecking'), 2000); checkForUpdate(true); return; }
  if (id === 'enginev') { if (!(await TTS.openEngineSettings())) toast(t('voiceOpenSettings'), 6000); return; }
  if (id === 'addwidget') {
    const w = await TTS.widgetStatus();
    if (w && w.canPin && await TTS.pinWidget()) toast(t('widgetAsked'), 6000);
    else alertBox(t('widgetSteps'));
    return;
  }
  if (id === 'testv') {
    const tag = await ensureVoice(); if (!tag) return;
    await TTS.stop();
    const txt = chapterOf(set.pos.b, set.pos.c).v[0];
    TTS.speak(txt, { lang: tag, rate: set.rate, voice: chosenVoice() }).catch(err => { if (err.message !== 'stopped') { delete voiceOk[voiceLang()]; toast(t('voiceError'), 4000); } });
  } else if (id === 'getv') {
    const want = voiceLang();
    const r = await TTS.check(want);
    if (TTS.platform === 'android' && r.reason !== 'noSpeech') { const opened = await TTS.getVoice(r.reason || 'noLang'); if (opened === 'none') toast(t('voiceOpenSettings'), 6000); }
    else voiceHelp(r.ok ? 'noLang' : r.reason, want);
  } else if (id === 'exp') {
    await saveBackupFile();
  } else if (id === 'imp') {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json,text/plain'; inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      try { if (f.size > 20e6) throw new Error('big'); S.importBackup(await f.text()); toast(t('importDone')); }
      catch { toast(t('importBad'), 3500); }
    });
    inp.addEventListener('cancel', () => inp.remove());
    inp.click();
  } else if (id === 'pasteimp') {
    pasteRestore();
  }
});

// Saves bookmarks and highlights as a file the person can keep or send to a new phone.
async function saveBackupFile() {
  const data = S.exportBackup();
  const name = `light-bible-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (isNative) {
    const FS = plugin('Filesystem'), Sh = plugin('Share');
    try {
      const r = await FS.writeFile({ path: name, data, directory: 'CACHE', encoding: 'utf8' });
      await Sh.share({ title: name, files: [r.uri] });
      return;
    } catch (e) {
      if (e && /cancel/i.test(e.message || '')) return;
    }
    if (await copyText(data)) toast(t('backupCopied'), 6000);
    return;
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Restore from backup text that was copied earlier (when a file could not be saved).
function pasteRestore() {
  const d = document.createElement('dialog');
  d.id = 'pastebackup';
  d.innerHTML = `<h2 style="margin:0 0 10px;font-size:22px">${esc(t('pasteData'))}</h2>
    <label for="pastetext" style="font-size:18px;display:block;margin-bottom:8px">${esc(t('pasteHint'))}</label>
    <textarea id="pastetext" rows="6" style="width:100%;font-size:16px" spellcheck="false"></textarea>
    <div class="btns"><button class="btn small" value="close">${esc(t('cancel'))}</button><button class="btn small primary" value="restore">${icon('check', t('restore'))}</button></div>`;
  document.body.appendChild(d);
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.value === 'restore') {
      const text = d.querySelector('textarea').value.trim();
      try { if (text.length > 20e6) throw new Error('big'); S.importBackup(text); toast(t('importDone')); }
      catch { toast(t('importBad'), 3500); return; }
    }
    d.close(); d.remove();
  });
  d.addEventListener('cancel', () => d.remove());
  openDialog(d);
}

function handleBack() {
  const dlg = $('dialog[open]'); if (dlg) { closeDialog(dlg); return true; }
  if ($('#layer').innerHTML) { closeLayer(); return true; }
  if (st.sel.size) { st.sel.clear(); renderRead(); return true; }
  if (st.view !== 'read') { go('read'); return true; }
  return false;
}
// A tap on the home screen verse widget opens the app at that verse.
// Only links like com.liwanagbible.app://read?b=JHN&c=3&v=16 with a real book and chapter are followed.
function openFromLink(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'com.liwanagbible.app:' || u.host !== 'read') return;
    const b = u.searchParams.get('b'), c = +u.searchParams.get('c'), v = +u.searchParams.get('v');
    if (!/^[1-3]?[A-Z]{2,3}$/.test(b || '') || !Number.isInteger(c) || !Number.isInteger(v) || c < 1 || v < 1) return;
    const bk = bookOf(b); if (!bk || c > bk.ch.length) return;
    const ch = chapterOf(b, c); const i = ch.n ? ch.n.indexOf(v) : v - 1;
    openChapter(b, c, i >= 0 && i < ch.v.length ? i : null);
  } catch {}
}
if (isNative) {
  const App = plugin('App');
  App && App.addListener && App.addListener('appUrlOpen', e => { if (st.tr) openFromLink(e && e.url); });
  App && App.addListener && App.addListener('backButton', () => { if (!handleBack()) App.exitApp(); });
  // Coming back from the phone's voice screen: look again for new voices.
  App && App.addListener && App.addListener('resume', () => {
    TTS.resetVoices(); for (const k in voiceOk) delete voiceOk[k];
    checkForUpdate();
    if (st.view === 'settings' && !$('dialog[open]')) renderSettings();
  });
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') handleBack();
  if (st.view === 'read' && !$('#layer').innerHTML && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
    if (e.key === 'ArrowLeft') $('#prevch')?.click();
    if (e.key === 'ArrowRight') $('#nextch')?.click();
  }
});

// ---------- new version ----------
// Store installs: asks Google Play or the App Store, at most once a day, whether a newer version is out.
// Test builds (installed from a .apk file): looks at the list of test builds on GitHub. That list can only
// be read while the project is public; while it is private, "Check for updates" opens the list instead.
const UPDATE_EVERY = 24 * 3600e3;
const BUILDS_API = 'https://api.github.com/repos/maickelzki/liwanag-bible/releases?per_page=10';
async function installedVersionCode() {
  try { const i = await plugin('App').getInfo(); return +i.build || 0; } catch { return 0; }
}
async function newerTestBuild() {
  const mine = await installedVersionCode(); if (!mine) return null;
  const r = await fetch(BUILDS_API, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const list = await r.json();
  const nums = (Array.isArray(list) ? list : []).map(x => /^test-build-(\d{1,7})$/.exec(x && x.tag_name || '')).filter(Boolean).map(m => +m[1]);
  const best = Math.max(0, ...nums);
  return best > mine ? best : null;
}
async function checkForUpdate(manual = false) {
  if (tauri) {
    // The Windows test builds are on the same private Releases page as the phone ones.
    if (!manual) return;
    let v = ''; try { v = String(await tauri.invoke('plugin:app|version')).split('.').pop(); } catch {}
    toast(t('updTestPrivate', v), 7000); setTimeout(() => openInBrowser(TEST_BUILDS_PAGE), 1500);
    return;
  }
  const U = isNative && plugin('AppUpdate');
  if (!U || !U.getAppUpdateInfo) { if (manual) toast(t('updStoreOnly'), 6000); return; }
  if (!manual && Date.now() - (set.updateChecked || 0) < UPDATE_EVERY) return;
  set.updateChecked = Date.now();
  try {
    const info = await U.getAppUpdateInfo();
    if (info && info.updateAvailability === 2) return showUpdateBar(info);       // 2 = update available
    if (info && info.updateAvailability === 1) { if (manual) toast(t('updNone'), 5000); return; }
  } catch { /* not installed from a store: a test build */ }
  if (TTS.platform !== 'android') { if (manual) toast(t('updStoreOnly'), 6000); return; }
  try {
    const n = await newerTestBuild();
    if (n) return showUpdateBar({ testBuild: n });
    if (manual) toast(t('updNone'), 5000);
  } catch {
    // The list of test builds is private, so the app can't read it. Show it in the browser instead.
    if (manual) { const v = await installedVersionCode(); toast(t('updTestPrivate', v), 7000); setTimeout(() => TTS.openTestBuilds(), 1500); }
  }
}
function showUpdateBar(info) {
  if ($('#updbar')) return;
  const bar = document.createElement('div');
  bar.id = 'updbar'; bar.className = 'updbar'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<p>${esc(info.testBuild ? t('updTestReady', info.testBuild) : t('updTitle'))}</p><div class="btns"><button class="btn small" data-upd="later">${esc(t('updLater'))}</button><button class="btn small primary" data-upd="go">${icon('download', t('updNow'))}</button></div>`;
  document.body.appendChild(bar);
  bar.addEventListener('click', async e => {
    const b = e.target.closest('[data-upd]'); if (!b) return;
    bar.remove();
    if (b.dataset.upd !== 'go') return;
    if (info.testBuild) { if (!(await TTS.openTestBuilds())) toast(t('updStoreOnly'), 6000); return; }
    const U = plugin('AppUpdate');
    try { if (TTS.platform === 'android' && info.immediateUpdateAllowed) await U.performImmediateUpdate(); else await U.openAppStore(); }
    catch { try { await U.openAppStore(); } catch { toast(t('updStoreOnly'), 6000); } }
  });
}

// ---------- start ----------
async function start() {
  setLang(set.lang || guessLang());
  applyTheme(); applyReading();
  try { await useTranslation(set.tr || 'KJV'); }
  catch (e) { $('#view').innerHTML = `<p class="empty">${esc(t('downloadFailed'))}</p>`; return; }
  try { await planBooks(); } catch {}
  await loadSecond();
  render();
  scheduleReminders();
  if (isNative) { const LN = plugin('LocalNotifications'); try { LN && LN.addListener && LN.addListener('localNotificationActionPerformed', a => { if (a && a.notification && a.notification.extra && a.notification.extra.plan) openPlan(); }); } catch {} }
  if (isNative) { const A = plugin('App'); if (A && A.getLaunchUrl) A.getLaunchUrl().then(r => r && r.url && openFromLink(r.url)).catch(() => {}); }
  checkForUpdate();
  const sp = isNative && plugin('SplashScreen'); if (sp) try { sp.hide(); } catch {}
}
start();
