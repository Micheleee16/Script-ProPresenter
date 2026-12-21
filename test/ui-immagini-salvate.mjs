// Prova nel browser: raccolta di immagini salvate per lo sfondo e per l'immagine tra i passi.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'file://' + fileURLToPath(new URL('../dist/Script-Pro.html', import.meta.url));
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errori = []; const fail = (m) => errori.push(m);
pg.on('pageerror', (e) => fail('pageerror: ' + e.message)); pg.on('console', (m) => m.type() === 'error' && fail('console: ' + m.text()));
pg.on('dialog', (d) => d.accept());
await pg.goto(url);
const png = (col) => pg.evaluate((col) => { const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 32, 18); return c.toDataURL('image/png').split(',')[1]; }, col);
const file = async (name, col) => ({ name, mimeType: 'image/png', buffer: Buffer.from(await png(col), 'base64') });
const nome = async (k) => (await pg.locator('#fn-' + k).innerText()).split(' (')[0];
const attendi = () => pg.waitForTimeout(400);
const apri = async () => { await pg.click('#gear'); await pg.waitForSelector('#settings.show'); await pg.waitForTimeout(450); };

await pg.fill('#msg', 'Romani 6:5\n5 Se siamo stati uniti a lui.\n\nGiovanni 3:16\n16 Dio ha tanto amato il mondo.');
await apri();
await pg.click('#pick-bg'); await attendi();
if (await pg.locator('#lib-bg').isHidden()) fail('toccando «Scegli» la tendina degli sfondi non si apre');
if (!/Nessuna immagine salvata/.test(await pg.locator('#lib-bg').innerText())) fail('all\'inizio la raccolta deve essere vuota');
await pg.setInputFiles('#lib-bg input[data-add]', await file('Sfondo domenica.png', '#036')); await attendi();
if (await nome('bg') !== 'Sfondo domenica.png') fail('lo sfondo caricato dalla tendina non è in uso');
if (await pg.locator('#lib-bg').isVisible()) fail('dopo il caricamento la tendina si deve chiudere');
await pg.setInputFiles('#f-bg', await file('Sfondo Natale.png', '#600')); await attendi();      // anche dal vecchio modo / trascinando
await pg.setInputFiles('#f-sep', await file('Stacco Natale.png', '#660')); await attendi();
await pg.click('#pick-bg'); await attendi();
if ((await pg.locator('#lib-bg .lib-pick').count()) !== 2) fail('nella raccolta degli sfondi dovrebbero esserci 2 immagini: ' + await pg.locator('#lib-bg').innerText());
if (!(await pg.locator('#lib-bg .lib-i.on').innerText()).includes('Sfondo Natale')) fail('lo sfondo in uso non è segnato');
if (await pg.locator('#lib-sep .lib-pick').count()) fail('le raccolte dello sfondo e dell\'immagine tra i passi devono essere separate');
const ordine = (k) => pg.locator('#lib-' + k + ' .lib-n').allInnerTexts();
if ((await ordine('bg')).join('|') !== 'Carica nuova|Sfondo Natale|Sfondo domenica') fail('ordine sbagliato (prima il +, poi la più recente): ' + (await ordine('bg')).join('|'));
if (!(await pg.evaluate(() => { const g = document.querySelector('#lib-bg .lib-g'); return getComputedStyle(g).overflowX === 'auto' && getComputedStyle(g).display === 'flex'; }))) fail('la fila delle immagini deve scorrere di lato');
await pg.click('#lib-bg .lib-pick:has-text("Sfondo domenica")'); await attendi();
await pg.click('#pick-bg'); await attendi();
if ((await ordine('bg')).join('|') !== 'Carica nuova|Sfondo domenica|Sfondo Natale') fail('dopo averla usata, «Sfondo domenica» deve venire subito dopo il +: ' + (await ordine('bg')).join('|'));
await pg.click('#pick-bg'); await attendi();
if (await nome('bg') !== 'Sfondo domenica.png') fail('scegliendo dalla tendina lo sfondo non cambia');
if (await nome('sep') !== 'Stacco Natale.png') fail('cambiando lo sfondo l\'immagine tra i passi non deve cambiare');
// l'immagine tolta dal riquadro resta nella raccolta
await pg.click('#rm-bg'); await attendi();
await pg.click('#pick-bg'); await attendi();
if ((await pg.locator('#lib-bg .lib-pick').count()) !== 2) fail('togliendo lo sfondo in uso non deve sparire dalla raccolta');
await pg.keyboard.press('Escape'); await attendi();
if (await pg.locator('#lib-bg').isVisible()) fail('Esc deve chiudere la tendina');
if (!(await pg.locator('#settings').evaluate((d) => d.open))) fail('Esc nella tendina non deve chiudere le impostazioni');
// riaperta la pagina, le raccolte ci sono ancora
await pg.reload(); await pg.waitForTimeout(800); await apri();
await pg.click('#pick-bg'); await attendi();
if ((await pg.locator('#lib-bg .lib-pick').count()) !== 2) fail('dopo la riapertura gli sfondi salvati non ci sono più');
await pg.click('#lib-bg .lib-del[aria-label*="Sfondo Natale"]'); await attendi();
if ((await pg.locator('#lib-bg .lib-pick').count()) !== 1) fail('l\'immagine non è stata tolta dalla raccolta');
await pg.click('#pick-sep'); await attendi();
if (await pg.locator('#lib-bg').isVisible()) fail('si apre una tendina per volta');
if (!(await pg.locator('#lib-sep .lib-i.on').innerText()).includes('Stacco Natale')) fail('l\'immagine tra i passi in uso non è nella sua raccolta');

// lo sfondo in uso c'è sempre nella fila, anche se era stato tolto
await pg.click('#pick-bg'); await attendi();
await pg.click('#lib-bg .lib-pick:has-text("Sfondo domenica")'); await attendi();
await pg.click('#pick-bg'); await attendi();
await pg.click('#lib-bg .lib-del[aria-label*="Sfondo domenica"]'); await attendi();
await pg.click('#pick-bg'); await pg.click('#pick-bg'); await attendi();
if (!(await pg.locator('#lib-bg .lib-i.on').innerText().catch(() => '')).includes('Sfondo domenica')) fail('lo sfondo in uso deve comparire nella fila');

// caratteri: stessa fila
const FONT = fileURLToPath(new URL('./fixtures/EricaOne-Regular.ttf', import.meta.url));
await pg.click('#pick-font'); await attendi();
if ((await ordine('font')).join('|') !== 'Carica nuovo') fail('all\'inizio non ci sono caratteri salvati: ' + (await ordine('font')).join('|'));
await pg.setInputFiles('#lib-font input[data-add]', FONT); await pg.waitForFunction(() => /Erica One/.test(document.getElementById('f-name').textContent));
await pg.click('#f-rm'); await attendi();
await pg.click('#pick-font'); await attendi();
if ((await ordine('font')).join('|') !== 'Carica nuovo|Erica One') fail('il carattere caricato deve restare salvato: ' + (await ordine('font')).join('|'));
await pg.click('#lib-font .lib-pick'); await pg.waitForFunction(() => /Erica One/.test(document.getElementById('f-name').textContent), null, { timeout: 4000 }).catch(() => fail('scegliendo il carattere salvato non viene usato'));

// video di sfondo delle canzoni: stessa fila (si salvano nome, durata e fotogramma, non il file)
await pg.click('#set-close'); await pg.waitForTimeout(500);
await pg.click('#tab-canzoni'); await apri();
await pg.click('#pick-video'); await attendi();
if ((await ordine('video')).join('|') !== 'Carica nuovo|Sfondo 1') fail('la fila dei video deve avere il + e il video del modello: ' + (await ordine('video')).join('|'));
await pg.setInputFiles('#lib-video input[data-add]', { name: 'Sfondo Natale.mov', mimeType: 'video/quicktime', buffer: Buffer.from('non leggibile') });
await pg.waitForFunction(() => document.getElementById('c-vname').value === 'Sfondo Natale.mov', null, { timeout: 8000 }).catch(() => fail('il video caricato dalla fila non è in uso'));
await pg.fill('#c-vname', 'Sfondo Pasqua.mov'); await pg.press('#c-vname', 'Tab'); await attendi();
await pg.click('#pick-video'); await attendi();
if ((await ordine('video')).join('|') !== 'Carica nuovo|Sfondo Pasqua|Sfondo Natale|Sfondo 1') fail('ordine dei video sbagliato: ' + (await ordine('video')).join('|'));
await pg.click('#lib-video .lib-pick:has-text("Sfondo Natale")'); await attendi();
if (await pg.inputValue('#c-vname') !== 'Sfondo Natale.mov') fail('scegliendo un video salvato il nome non cambia');
await pg.click('#pick-video'); await attendi();
await pg.click('#lib-video .lib-pick:has-text("Sfondo 1")'); await attendi();
if (await pg.inputValue('#c-vname') !== 'Sfondo 1.mov') fail('si deve poter tornare al video del modello');
await pg.click('#set-close'); await pg.waitForTimeout(500);
await pg.click('#tab-bibbia');

// le coppie della versione 3.9 diventano immagini delle raccolte
const idb = `const db=await new Promise((ok,ko)=>{const q=indexedDB.open('versi',1);q.onupgradeneeded=()=>q.result.createObjectStore('img');q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error);});
  const run=(m,f)=>new Promise((ok,ko)=>{const t=db.transaction('img',m),r=f(t.objectStore('img'));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>ko(t.error);});
  const DB={get:(k)=>run('readonly',(s)=>s.get(k)),set:(k,v)=>run('readwrite',(s)=>s.put(v,k))};`;
await pg.evaluate(async (idb) => {
  const DB = await (new Function('return (async()=>{' + idb + 'return DB;})()'))();
  const c = document.createElement('canvas'); c.width = 16; c.height = 9; const blob = await new Promise((r) => c.toBlob(r)); const bytes = new Uint8Array(await blob.arrayBuffer());
  const im = (n) => ({ name: n, type: 'image/png', bytes, w: 16, h: 9 });
  await DB.set('set:x1', { bg: im('Vecchio sfondo.png'), sep: im('Vecchio stacco.png') });
  await DB.set('sets', [{ id: 'x1', name: 'Domenica' }]);
}, idb);
await pg.reload(); await pg.waitForTimeout(800); await apri();
await pg.click('#pick-sep'); await attendi();
if (!(await pg.locator('#lib-sep').innerText()).includes('Vecchio stacco')) fail('le coppie salvate prima non sono passate nelle raccolte');
if (await pg.evaluate(async (idb) => { const DB = await (new Function('return (async()=>{' + idb + 'return DB;})()'))(); return DB.get('sets'); }, idb)) fail('le vecchie coppie dovrebbero essere state spostate');

console.log({ errori });
await b.close();
if (errori.length) process.exit(1);
