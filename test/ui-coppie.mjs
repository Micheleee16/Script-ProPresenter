// Prova nel browser: coppie di immagini dei versetti (sfondo + tra i passi) salvate con un nome e riprese.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'file://' + fileURLToPath(new URL('../dist/Script-Pro.html', import.meta.url));
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errori = []; const fail = (m) => errori.push(m);
pg.on('pageerror', (e) => fail('pageerror: ' + e.message)); pg.on('console', (m) => m.type() === 'error' && fail('console: ' + m.text()));
pg.on('dialog', (d) => d.accept());
await pg.goto(url);
// un'immagine PNG 16:9 di un colore
const png = (col) => pg.evaluate((col) => { const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 32, 18); return c.toDataURL('image/png').split(',')[1]; }, col);
const file = async (name, col) => ({ name, mimeType: 'image/png', buffer: Buffer.from(await png(col), 'base64') });
const nomi = async () => [await pg.locator('#fn-bg').innerText(), await pg.locator('#fn-sep').innerText()].map((t) => t.split(' (')[0]).join(' + ');
const attendi = () => pg.waitForTimeout(400);

await pg.fill('#msg', 'Romani 6:5\n5 Se siamo stati uniti a lui.\n\nGiovanni 3:16\n16 Dio ha tanto amato il mondo.');
await pg.click('#gear'); await pg.waitForSelector('#settings[open]');
if (!/Nessuna coppia/.test(await pg.locator('#sets-l').innerText())) fail('all\'inizio non ci sono coppie');
if (!(await pg.locator('#sets-save').isDisabled())) fail('senza immagini non si salva una coppia');
await pg.setInputFiles('#f-bg', await file('sfondo-domenica.png', '#036')); await attendi();
await pg.setInputFiles('#f-sep', await file('stacco-domenica.png', '#063')); await attendi();
await pg.click('#sets-save'); await pg.fill('#sets-name', 'Domenica'); await pg.press('#sets-name', 'Enter'); await attendi();
if (!(await pg.locator('.set-chip.on').innerText()).includes('Domenica')) fail('la coppia Domenica non risulta in uso');
// cambio a mano: non è più la coppia Domenica
await pg.setInputFiles('#f-bg', await file('sfondo-evento.png', '#600')); await attendi();
if (await pg.locator('.set-chip.on').count()) fail('dopo un cambio a mano nessuna coppia deve risultare in uso');
await pg.setInputFiles('#f-sep', await file('stacco-evento.png', '#660')); await attendi();
await pg.click('#sets-save'); await pg.fill('#sets-name', 'Conferenza'); await pg.click('#sets-ok'); await attendi();
if ((await pg.locator('.set-pick').count()) !== 2) fail('dovrebbero esserci 2 coppie');
await pg.click('.set-pick:has-text("Domenica")'); await attendi();
if (await nomi() !== 'sfondo-domenica.png + stacco-domenica.png') fail('scegliendo Domenica non tornano le sue immagini: ' + await nomi());
await pg.click('#set-close'); await attendi();
// scelta rapida sopra le slide
if (await pg.locator('#sets-q').isHidden()) fail('manca la scelta rapida delle immagini sopra le slide');
await pg.selectOption('#sets-sel', { label: 'Conferenza' }); await attendi();
if (!/sfondo-evento/.test(await pg.evaluate(() => getComputedStyle(document.getElementById('plist')).getPropertyValue('--bgimg'))) && !(await nomi()).includes('sfondo-evento')) fail('la scelta rapida non cambia le immagini: ' + await nomi());
if (await nomi() !== 'sfondo-evento.png + stacco-evento.png') fail('scelta rapida: immagini sbagliate ' + await nomi());
// dopo aver riaperto la pagina le coppie ci sono ancora
await pg.reload(); await pg.waitForTimeout(800);
if (await pg.inputValue('#sets-sel').then((v) => !v)) fail('dopo la riapertura la coppia in uso si è persa');
await pg.click('#gear'); await pg.waitForSelector('#settings[open]');
if ((await pg.locator('.set-pick').count()) !== 2) fail('dopo la riapertura le coppie non ci sono più');
if (await nomi() !== 'sfondo-evento.png + stacco-evento.png') fail('dopo la riapertura le immagini sono sbagliate: ' + await nomi());
// aggiornare la coppia in uso, poi eliminarla
await pg.setInputFiles('#f-sep', await file('stacco-nuovo.png', '#999')); await attendi();
await pg.click('#sets-save'); await pg.fill('#sets-name', 'conferenza'); await pg.click('#sets-ok'); await attendi();
if ((await pg.locator('.set-pick').count()) !== 2) fail('lo stesso nome deve aggiornare la coppia, non crearne un\'altra');
await pg.click('.set-pick:has-text("Domenica")'); await attendi();
if (!(await pg.locator('#sets-save').isDisabled())) fail('con una coppia in uso non serve salvarla di nuovo');
await pg.click('.set-pick:has-text("Conferenza")'); await attendi();
if (await nomi() !== 'sfondo-evento.png + stacco-nuovo.png') fail('la coppia aggiornata non ha la nuova immagine: ' + await nomi());
await pg.click('.set-del[aria-label*="Conferenza"]'); await attendi();
if ((await pg.locator('.set-pick').count()) !== 1) fail('la coppia non è stata eliminata');
if (await nomi() !== 'sfondo-evento.png + stacco-nuovo.png') fail('eliminando la coppia le immagini in uso non devono cambiare');

console.log({ errori });
await b.close();
if (errori.length) process.exit(1);
