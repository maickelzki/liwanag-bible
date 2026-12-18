import { JSDOM } from 'jsdom';
const dom = new JSDOM('', { url: 'https://example.test/' });
for (const k of ['window','document','localStorage']) globalThis[k] = dom.window[k];
const S = await import('/home/user/bible-app/www/js/store.js');
S.toggleBookmark('KJV','GEN',1,[3]);
S.paint('KJV','GEN',1,0,0,0,10,'yellow');
const good = S.exportBackup();
console.log('export:', good.length, 'chars');
localStorage.clear();
const bad = JSON.stringify({ app:'liwanag-bible', v:1, bookmarks:[{tr:'<img src=x onerror=alert(1)>'.repeat(10),b:'GEN',c:1,v:1}], highlights:[{id:'a',tr:'KJV',b:'GEN',c:1,sv:0,so:0,ev:0,eo:5,color:'red;background:url(x)'}] });
try { S.importBackup(bad); console.log('bad accepted: WRONG'); } catch { console.log('bad file refused'); }
try { S.importBackup('not json'); console.log('WRONG'); } catch { console.log('non-json refused'); }
S.importBackup(good); S.importBackup(good);
const d = JSON.parse(S.exportBackup()); console.log('after restoring twice:', d.bookmarks.length, 'bookmark,', d.highlights.length, 'highlight');
const sneaky = JSON.stringify({ app:'liwanag-bible', v:1, bookmarks:[{id:'"><img src=x>',tr:'KJV',b:'GEN"><x',c:1,v:2},{tr:'KJV',b:'GEN',c:1,v:'<b>'}], highlights:[{id:'x"y',tr:'KJV',b:'GEN',c:1,sv:0,so:0,ev:0,eo:5,color:'yellow'},{id:'r1',tr:'KJV',b:'GEN',c:1,sv:3,so:0,ev:1,eo:5,color:'blue'}] });
try { S.importBackup(sneaky); console.log('sneaky accepted: WRONG'); } catch { console.log('sneaky ids and reversed range refused'); }
const mixed = JSON.stringify({ app:'liwanag-bible', v:1, bookmarks:[{id:'bad"id',tr:'KJV',b:'EXO',c:2,v:4,at:9e15}], highlights:[] });
S.importBackup(mixed); const m = JSON.parse(S.exportBackup()).bookmarks.find(x => x.b === 'EXO');
console.log('bad id replaced:', m.id, '| future date fixed:', m.at < Date.now() + 1e6);
