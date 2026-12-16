// Prova nel browser: testi copiati da internet (Rit., [Ponte], (x2), autori), la canzone a schermo intero
// nell'ordine vero, la lingua nel riquadro sbagliato con «Scambia».
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'file://' + fileURLToPath(new URL('../dist/Script-Pro.html', import.meta.url));
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errori = []; const fail = (m) => errori.push(m);
pg.on('pageerror', (e) => fail('pageerror: ' + e.message)); pg.on('console', (m) => m.type() === 'error' && fail('console: ' + m.text()));
await pg.goto(url);
await pg.click('#tab-canzoni');
const incolla = (id, t) => pg.evaluate(([id, t]) => { const el = document.getElementById(id); el.value = t; el.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true })); }, [id, t]);
const attendi = () => pg.waitForTimeout(400);
const titoli = () => pg.locator('#c-list .pc h3').allInnerTexts();

// ---- 1. testo copiato da internet
const IT = 'Grande è il Signore\nTesto e musica di Mario Rossi\n\nStrofa 1:\nGrande è il Signore e degno di lode\nNella città del nostro Dio\n\nRit.\nAlleluia (x2)\nGloria a Te\n\nRit.\n\nwww.testi.it';
const EN = 'Verse 1\nGreat is the Lord and worthy of glory\nIn the city of our God\n\nChorus\nHallelujah\nHallelujah\nGlory to You\n\nChorus';
await incolla('c-it', IT); await incolla('c-en', EN); await attendi();
const t = await titoli();
if (t.join('|') !== 'Verse 1|Chorus|Chorus') fail('ordine delle sezioni sbagliato: ' + t.join('|'));
if (await pg.locator('#c-list .cell.mis').count()) fail('il ritornello con (x2) dovrebbe essere in pari');
const nota = await pg.locator('#c-list .pc:has(h3:text-is("Chorus")) >> nth=0 >> .note.a').first().innerText().catch(() => '');
if (!/Rit\./.test(nota) || !/Ripetizione/i.test(nota)) fail('manca l\'avviso su «Rit.» e (x2): ' + nota);
const info = await pg.locator('#c-info-l').textContent();
if (!/Mario Rossi/.test(info) || !/testi\.it/.test(info)) fail('mancano le righe tolte (autori, sito): ' + info);

// ---- 2. a schermo intero: sfondo, parole, slide vuota
await pg.selectOption('#c-add', 'blank'); await pg.click('#c-add-btn');
await pg.selectOption('#c-add', 'chorus'); await pg.click('#c-add-btn'); await attendi();
await pg.click('#c-play'); await pg.waitForSelector('#viewer.show');
if (await pg.locator('#vtitle').innerText() !== 'Sfondo' || !(await pg.locator('#vslide .sl.vid').count())) fail('la prima slide a schermo intero deve essere lo sfondo');
const viste = [];
for (let i = 0; i < 20; i++) {
  viste.push((await pg.locator('#vtitle').innerText()) + ' = ' + (await pg.locator('#vslide').innerText()).replace(/\n/g, ' / '));
  if (await pg.locator('#vnext').isDisabled()) break;
  await pg.keyboard.press('ArrowRight'); await pg.waitForTimeout(60);
}
const v = viste.join('\n');
if (viste.length !== 1 + 2 + 3 + 3 + 1 + 3) fail('numero di slide a schermo intero sbagliato (' + viste.length + '):\n' + v);
if (!/^Verse 1 · 1\/2 = GRANDE È IL SIGNORE E DEGNO DI LODE \/ GREAT IS THE LORD AND WORTHY OF GLORY$/m.test(v)) fail('slide con l\'inglese sotto l\'italiano mancante:\n' + v);
if (!/^Slide vuota = $/m.test(v)) fail('manca la slide vuota:\n' + v);
await pg.keyboard.press('Escape'); await pg.waitForFunction(() => !document.getElementById('viewer').open);
await pg.click('#c-views [data-v="preview"]'); await pg.waitForSelector('#c-list .sprev .sp');
await pg.click('#c-list .pc:has(h3:text-is("Chorus")) >> nth=0 >> .sp >> nth=1'); await pg.waitForSelector('#viewer.show');
if (!/ALLELUIA/.test(await pg.locator('#vslide').innerText()) || !/Slide 5 di/.test(await pg.locator('#vinfo').innerText())) fail('toccando una slide dell\'anteprima non si apre lì: ' + await pg.locator('#vinfo').innerText());
await pg.click('#vclose'); await pg.waitForFunction(() => !document.getElementById('viewer').open);
await pg.click('#c-views [data-v="table"]');
await pg.click('#c-clear');

// ---- 3. lingua nel riquadro sbagliato
await incolla('c-it', EN); await incolla('c-en', 'Verse 1\nGrande è il Signore e degno di lode\nNella città del nostro Dio\n\nChorus\nAlleluia\nAlleluia\nGloria a Te'); await attendi();
if (await pg.locator('#c-swap').isHidden()) fail('i testi invertiti non vengono segnalati');
await pg.click('#c-swap-btn'); await attendi();
if (!(await pg.inputValue('#c-it')).includes('Grande è il Signore') || !(await pg.inputValue('#c-en')).includes('Great is the Lord')) fail('lo scambio non ha funzionato');
if (await pg.locator('#c-swap').isVisible()) fail('dopo lo scambio l\'avviso deve sparire');
await pg.click('#c-undo'); await attendi();
if (!(await pg.inputValue('#c-it')).includes('Great is the Lord')) fail('Annulla non riporta i testi di prima');
await pg.click('#c-swap-no');
if (await pg.locator('#c-swap').isVisible()) fail('«Va bene così» deve chiudere l\'avviso');
await pg.click('#c-clear');
await incolla('c-it', EN); await attendi();
if (!/Spostalo in Inglese/.test(await pg.locator('#c-swap-btn').innerText())) fail('inglese nel riquadro italiano (l\'altro vuoto) non segnalato');
await pg.click('#c-swap-btn'); await attendi();
if ((await pg.inputValue('#c-it')).trim() || !(await pg.inputValue('#c-en')).includes('Great')) fail('lo spostamento in Inglese non ha funzionato');

console.log({ errori });
await b.close();
if (errori.length) process.exit(1);
