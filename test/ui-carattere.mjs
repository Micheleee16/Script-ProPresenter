// Prova nel browser: testo in maiuscolo e carattere caricato (anteprima, scaricamento, ricordo per la volta dopo).
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'file://' + fileURLToPath(new URL('../dist/Script-Pro.html', import.meta.url));
const fontPath = fileURLToPath(new URL('./fixtures/EricaOne-Regular.ttf', import.meta.url));
const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true, reducedMotion: 'reduce' }); const pg = await ctx.newPage();
const errori = []; const fail = (m) => errori.push(m);
const apri = async () => { await pg.click('#gear'); await pg.waitForSelector('#settings.show'); await pg.waitForTimeout(450); };
const chiudi = async () => { await pg.click('#set-close'); await pg.waitForFunction(() => !document.getElementById('settings').open); };
pg.on('pageerror', (e) => fail('pageerror: ' + e.message));
await pg.goto(url);
await pg.fill('#msg', 'Romani 6:5-6\n5 Testo di prova uno è ciò\n6 Testo di prova due');
await pg.waitForSelector('button.slide');

// maiuscolo ovunque sulla slide
const testo = await pg.locator('button.slide .stext').first().textContent(), rif = await pg.locator('button.slide .sref').first().textContent();
if (testo !== testo.toUpperCase() || !/TESTO DI PROVA UNO È CIÒ/.test(testo)) fail('il testo della slide non è in maiuscolo: ' + testo);
if (rif !== 'ROMANI 6:5-6') fail('il riferimento non è in maiuscolo: ' + rif);

// carattere del modello di partenza
if (!/Neue Montreal/.test(await pg.locator('#f-name').textContent())) fail('manca il carattere del modello');
await apri();

// carattere non valido
await pg.locator('#f-file').setInputFiles({ name: 'finto.ttf', mimeType: 'font/ttf', buffer: Buffer.from('non sono un carattere') });
await pg.waitForFunction(() => /non è un carattere/.test(document.getElementById('toast').textContent));
if (await pg.locator('#f-rm').isVisible()) fail('un file non valido non deve essere accettato');

// carattere valido
await pg.locator('#f-file').setInputFiles(fontPath);
await pg.waitForFunction(() => /Erica One/.test(document.getElementById('f-name').textContent));
if (await pg.evaluate(() => document.documentElement.getAttribute('data-customfont')) !== '1') fail('manca data-customfont');
const fam = await pg.locator('button.slide').first().evaluate((el) => getComputedStyle(el).fontFamily);
if (!/^"?SPCarattere/.test(fam)) fail('l\'anteprima non usa il carattere scelto: ' + fam);
if (!(await pg.evaluate(() => document.fonts.check('40px SPCarattere')))) fail('il carattere non è caricato');
if (!/EricaOne-Regular/.test(await pg.locator('#f-info').textContent())) fail('manca il nome per ProPresenter');
await chiudi();

// il file scaricato usa il carattere e il testo maiuscolo
const [d1] = await Promise.all([pg.waitForEvent('download'), pg.click('#dlbtn')]);
const s1 = readFileSync(await d1.path()).toString('latin1');
if (!s1.includes('fonttbl\\f0\\fnil\\fcharset0 EricaOne-Regular;') || s1.includes('NeueMontreal-Regular')) fail('il .pro non usa il carattere scelto');
if (!s1.includes('TESTO DI PROVA UNO')) fail('il .pro non è in maiuscolo');

// si ricorda per la volta dopo
const pg2 = await ctx.newPage(); await pg2.goto(url);
await pg2.waitForFunction(() => /Erica One/.test(document.getElementById('f-name').textContent), null, { timeout: 5000 }).catch(() => fail('il carattere non è stato ricordato'));
await pg2.close();

// canzoni
await pg.click('#tab-canzoni');
await pg.fill('#c-it', 'Verse 1\nCome il sole che sorge\nLa tua bontà\n\nChorus\nBuono sei\nBuono sei');
await pg.fill('#c-en', 'Verse 1\nSure as the sun\nYour goodness\n\nChorus\nYou are good\nYou are good');
await pg.waitForSelector('#c-list .pc');
const [d2] = await Promise.all([pg.waitForEvent('download'), pg.click('#dlbtn')]);
const s2 = readFileSync(await d2.path()).toString('latin1');
if (!s2.includes('fonttbl\\f0\\fnil\\fcharset0 EricaOne-Regular;')) fail('la canzone non usa il carattere scelto');
if (!s2.includes('SURE AS THE SUN')) fail('le note della canzone non sono in maiuscolo');

// si toglie e torna quello del modello
await pg.click('#tab-bibbia'); await apri(); await pg.click('#f-rm'); await chiudi();
await pg.waitForFunction(() => /Neue Montreal/.test(document.getElementById('f-name').textContent));
if (await pg.evaluate(() => document.documentElement.getAttribute('data-customfont'))) fail('data-customfont dovrebbe sparire');
const [d3] = await Promise.all([pg.waitForEvent('download'), pg.click('#dlbtn')]);
if (!readFileSync(await d3.path()).toString('latin1').includes('NeueMontreal-Regular')) fail('senza carattere scelto si doveva tornare al modello');
await b.close();
console.log({ errori });
if (errori.length) process.exit(1);
