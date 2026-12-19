import { JSDOM } from 'jsdom';
const dom = new JSDOM('', { url: 'https://example.test/' });
for (const k of ['window','document','localStorage']) globalThis[k] = dom.window[k];
localStorage.setItem('liwanag.v1', JSON.stringify({ settings: { size: 9999, theme: 'x"><img>', lang: '<b>', rate: 'fast', pos: { b: 'GEN', c: -3 }, redLetters: 'yes' }, bookmarks: 'oops', highlights: [null, 5] }));
const S = await import('/home/user/bible-app/www/js/store.js');
const s = S.settings; console.log('size', s.size, '| theme', s.theme, '| lang', s.lang, '| rate', s.rate, '| pos', s.pos.b, s.pos.c, '| red', s.redLetters, '| bookmarks', S.bookmarks().length);
