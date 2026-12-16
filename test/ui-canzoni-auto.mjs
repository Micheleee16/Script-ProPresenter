// Prova nel browser delle canzoni: righe divise in automatico (con avviso e Annulla), comanda l'inglese,
// lettere del PDF da confermare dentro la sezione.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const FX = (n) => fileURLToPath(new URL('./fixtures/' + n, import.meta.url));
const url = 'file://' + fileURLToPath(new URL('../dist/Script-Pro.html', import.meta.url));
const b = await chromium.launch(); const pg = await b.newPage();
const errori = []; const fail = (m) => errori.push(m);
pg.on('pageerror', (e) => fail('pageerror: ' + e.message)); pg.on('console', (m) => m.type() === 'error' && fail('console: ' + m.text()));
await pg.goto(url);

// ---- versetti: numero mancante, si tocca la parola dove comincia
await pg.fill('#msg', 'Giovanni 3:16-18\n16 Perché Dio ha tanto amato il mondo. Infatti Dio non ha mandato il Figlio. Chi crede in lui non è giudicato.');
await pg.waitForSelector('#plist .vw');
if (!/versetto 17/.test(await pg.locator('#plist .vnum').innerText())) fail('manca la domanda sul versetto 17');
await pg.click('#plist .vw:text-is("Infatti")');
await pg.waitForSelector('#plist .vnum-h:has-text("versetto 18")');
await pg.click('#plist .vw:text-is("Chi")');
await pg.waitForFunction(() => !document.querySelector('#plist .pc.err'));
if (!(await pg.inputValue('#msg')).includes('mondo. 17 Infatti Dio non ha mandato il Figlio. 18 Chi crede')) fail('i numeri non sono stati scritti nel messaggio: ' + (await pg.inputValue('#msg')));
await pg.click('#clear');

await pg.click('#tab-canzoni');
// come un "incolla": il testo arriva tutto insieme
const incolla = (id, t) => pg.evaluate(([id, t]) => { const el = document.getElementById(id); el.value = t; el.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true })); }, [id, t]);
const scrivi = (id, t) => pg.fill('#' + id, t);
const card = (n) => '#c-list .pc:has(h3:text-is("' + n + '")) >> nth=0';
const attendi = () => pg.waitForTimeout(350);

// ---- 1. divisione automatica
const IT = 'Strofa 1\nUno due tre\nQuattro cinque\n\nBridge\nApri i tuoi occhi e\nVedrai un grande re\nGrande e potente è\n';
const EN = 'Verse 1\nOne two three\nFour five\n\nBridge\nOpen your eyes and see Mighty and Great is He (Mighty and Great is He)\n';
await incolla('c-it', IT); await incolla('c-en', EN); await attendi();
const en = await pg.inputValue('#c-en');
if (!en.includes('Open your eyes and see\nMighty and Great is He\n(Mighty and Great is He)')) fail('la riga inglese non è stata divisa: ' + JSON.stringify(en));
const nota = await pg.locator(card('Bridge') + ' >> .note.a').first().innerText().catch(() => '');
if (!/Sistemato in automatico/i.test(nota) || !/divisa in 3/i.test(nota)) fail('manca l\'avviso della divisione automatica: ' + nota);
if (await pg.locator(card('Bridge') + ' >> .cell.mis').count()) fail('dopo la divisione il Bridge dovrebbe essere in pari');
// Annulla: torna la riga com'era e non si divide più da sola
await pg.click(card('Bridge') + ' >> [data-act="auto-undo"]'); await attendi();
if (!(await pg.inputValue('#c-en')).includes('Open your eyes and see Mighty and Great is He (Mighty and Great is He)')) fail('Annulla non ha rimesso la riga');
if (await pg.locator(card('Bridge') + ' >> .note.a').count()) fail('dopo Annulla l\'avviso dovrebbe sparire');
if (!(await pg.locator(card('Bridge') + ' >> .cell.mis').count())) fail('dopo Annulla le righe non corrispondono più');
// scrivendo a mano non si divide da sola; il pulsante della nota sì
await scrivi('c-en', EN + '\n'); await attendi();
if ((await pg.inputValue('#c-en')).includes('see\nMighty')) fail('scrivendo a mano non dovrebbe dividere da sola');
await pg.click(card('Bridge') + ' >> [data-act="auto-do"]'); await attendi();
if (!(await pg.inputValue('#c-en')).includes('see\nMighty and Great is He\n(Mighty')) fail('«Dividi in automatico» non ha diviso');

// ---- 2. comanda l'inglese
const IT2 = 'Strofa\nUno\nDue\n\nRitornello\nTre\nQuattro\n\nFinale\nCinque\n';
const EN2 = 'Verse\nOne\nTwo\n\nChorus\nThree\nFour\n\nTag\nSix\n';
await pg.click('#c-clear');
await incolla('c-it', IT2); await incolla('c-en', EN2); await attendi();
const nomi = await pg.evaluate(() => [...document.querySelectorAll('#c-list .pc h3')].map((h) => h.textContent));
if (nomi.join('|') !== 'Verse 1|Chorus|Tag') fail('i nomi devono essere quelli inglesi: ' + nomi.join('|'));
const tag = await pg.locator(card('Tag')).innerText();
if (!/Sistemato in automatico/i.test(tag) || !/Sezione abbinata/i.test(tag)) fail('Tag inglese e Finale italiano dovrebbero essere abbinati, con avviso: ' + tag);
if (!/CINQUE/.test(tag)) fail('la slide del Tag dovrebbe avere il testo italiano del Finale');
// correggere una riga italiana di una sezione abbinata finisce nel Finale
await pg.click(card('Tag') + ' >> .cell.it >> button.ln');
await pg.fill('#c-list .ed-in', 'Cinque e sei'); await pg.press('#c-list .ed-in', 'Enter'); await attendi();
if (!(await pg.inputValue('#c-it')).includes('Finale\nCinque e sei')) fail('la correzione non è finita nel Finale italiano');
// sezione solo in inglese: inglese sulle slide, con avviso
await scrivi('c-en', EN2 + '\nBridge\nSeven\n'); await attendi();
const out = await pg.locator(card('Bridge')).innerText();
if (!/SEVEN/.test(out) || !/Manca l'italiano/.test(out)) fail('il Bridge solo inglese dovrebbe avere l\'inglese sulle slide e un avviso: ' + out);
// sezione solo in italiano: segnalata
await scrivi('c-it', IT2.replace('Finale\nCinque', 'Finale\nCinque e sei') + '\nPonte\nSette\n\nPre-Ritornello\nOtto\n'); await attendi();
const info = await pg.locator('#c-info').textContent();
if ( !/non usata/.test(info)) fail('la sezione italiana in più non è segnalata: ' + info);

// ---- 3. lettere del PDF da confermare dentro la sezione
await pg.click('#c-clear');
await pg.setInputFiles('#cf-en', FX('taste-en.pdf'));
await pg.waitForFunction(() => document.getElementById('c-en').value.includes('Sure as the sun'));
await pg.setInputFiles('#cf-it', FX('taste-it.pdf'));
await pg.waitForFunction(() => document.getElementById('c-it').value.includes('Come il sole'));
await attendi();
// le lettere con una proposta si mettono da sole, e si dice dove
if ((await pg.inputValue('#c-it')).includes('{?')) fail('le lettere del PDF dovrebbero essere state messe da sole');
const fxNote = await pg.locator('#c-list .pc:has(h3:text-is("Verse 1")) >> nth=0 >> .auto-l').innerText().catch(() => '');
if (!/Lettere del PDF italiano completate/i.test(fxNote) || !/mattino/.test(fxNote)) fail('manca l\'avviso delle lettere completate: ' + fxNote);
if (await pg.locator('#c-list .fx-inline').count()) fail('non dovrebbero restare lettere da confermare');
// Annulla: tornano da confermare, dentro la sezione
await pg.click('#c-list .pc:has(h3:text-is("Verse 1")) >> nth=0 >> .auto-l [data-act="auto-undo"]'); await attendi();
if (!(await pg.inputValue('#c-it')).includes('ma{?1}no')) fail('Annulla non ha rimesso le lettere da confermare');
if (!(await pg.locator('#c-list .fx-inline').count()) || !(await pg.locator('#c-list mark.fxm').count())) fail('dopo Annulla manca la conferma dentro la sezione');
for (let k = 0; k < 6 && (await pg.locator('#c-list .fx-inline [data-act="fx-one"]').count()); k++) { await pg.click('#c-list .fx-inline [data-act="fx-one"] >> nth=0'); await attendi(); }
if ((await pg.inputValue('#c-it')).includes('{?')) fail('le lettere non sono state sostituite');
if (await pg.locator('#c-list .fx-inline').count()) fail('dopo le conferme il riquadro deve sparire');
if (!(await pg.locator('#fx-it').isHidden())) fail('anche il riquadro a sinistra deve sparire');

// ---- slide vuota tra due gruppi
await pg.click('#c-clear');
await incolla('c-it', IT2); await incolla('c-en', EN2); await attendi();
await pg.click('#c-list li >> nth=0 >> .gap-add'); await attendi();
const nomiV = await pg.evaluate(() => [...document.querySelectorAll('#c-list .pc h3')].map((h) => h.textContent));
if (nomiV.join('|') !== 'Verse 1|Slide vuota|Chorus|Tag') fail('la slide vuota non è stata aggiunta dopo Verse 1: ' + nomiV.join('|'));
if ((await pg.locator('#ackwrap').isVisible()) && !(await pg.isChecked('#ack'))) await pg.click('#ackwrap');
const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#dlbtn')]);
await pg.waitForFunction(() => document.getElementById('dlbtn').dataset.state === 'done');
if (!/controllato/.test(await pg.locator('#dlstatus').innerText())) fail('il file con la slide vuota non ha passato la rilettura: ' + (await pg.locator('#dlstatus').innerText()));
await pg.click('#c-list .pc.blank >> button[data-act="del"]'); await attendi();
if (await pg.locator('#c-list .pc.blank').count()) fail('la slide vuota non si toglie');

// ---- trascinare una sezione
await pg.click('#c-clear');
await incolla('c-it', IT2); await incolla('c-en', EN2); await attendi();
{
  const g = await pg.locator('#c-list li >> nth=0 >> .grip').boundingBox();
  await pg.mouse.move(g.x + 8, g.y + 8); await pg.mouse.down(); await attendi();
  if (!(await pg.locator('#c-list.compact').count())) fail('durante il trascinamento le sezioni dovrebbero stringersi');
  const last = await pg.locator('#c-list li >> nth=2').boundingBox();
  for (let i = 1; i <= 8; i++) { await pg.mouse.move(g.x + 8, g.y + (last.y + last.height - g.y) * i / 8 + 10); await pg.waitForTimeout(30); }
  await pg.mouse.up(); await attendi();
  const n = await pg.evaluate(() => [...document.querySelectorAll('#c-list .pc h3')].map((h) => h.textContent).join('|'));
  if (n !== 'Chorus|Tag|Verse 1') fail('trascinando Verse 1 in fondo, l\'ordine è ' + n);
  if (await pg.locator('#c-list.compact').count()) fail('dopo il trascinamento le sezioni dovrebbero riaprirsi');
  await pg.click('#c-undo'); await attendi();
  const n2 = await pg.evaluate(() => [...document.querySelectorAll('#c-list .pc h3')].map((h) => h.textContent).join('|'));
  if (n2 !== 'Verse 1|Chorus|Tag') fail('Annulla dopo il trascinamento: ' + n2);
}

// la bozza ricorda le divisioni automatiche
await pg.click('#c-clear');
await incolla('c-it', IT); await incolla('c-en', EN); await attendi(); await pg.waitForTimeout(700);
await pg.reload(); await pg.waitForSelector('#c-list .pc');
if (!(await pg.locator(card('Bridge') + ' >> .note.a').count())) fail('dopo il ricaricamento l\'avviso della divisione si è perso');

// ---- accenti e punteggiatura a fine riga
await pg.click('#c-clear');
await incolla('c-it', "Strofa\nE' Lui il Re,\nperche' ci ama.\n"); await incolla('c-en', 'Verse\nHe is the King,\nfor He loves us.\n'); await attendi();
if (!(await pg.inputValue('#c-it')).includes('È Lui il Re,\nperché ci ama.')) fail('accenti non corretti: ' + (await pg.inputValue('#c-it')));
if (!/Accenti corretti/i.test(await pg.locator('#c-list .auto-l').first().innerText())) fail('manca l\'avviso degli accenti');
await pg.click('#c-views [data-v="preview"]'); await attendi();
let sl = await pg.locator('#c-list .sprev .sl-it').allInnerTexts();
if (sl[0] !== 'È LUI IL RE,') fail('senza l\'opzione la virgola resta: ' + sl[0]);
await pg.click('#gear'); await pg.waitForSelector('#settings.show'); await pg.waitForTimeout(450);
await pg.click('label:has(#c-punt)');
await pg.click('#set-close'); await pg.waitForFunction(() => !document.getElementById('settings').open);
sl = await pg.locator('#c-list .sprev .sl-it').allInnerTexts();
if (sl.join('|') !== 'È LUI IL RE|PERCHÉ CI AMA') fail('punteggiatura a fine riga non tolta: ' + sl.join('|'));
const fc = await pg.locator('#c-list .sprev .sl-en').allInnerTexts();
if (fc.join('|') !== 'HE IS THE KING|FOR HE LOVES US') fail('punteggiatura non tolta dalle note: ' + fc.join('|'));
await pg.click('#gear'); await pg.waitForSelector('#settings.show'); await pg.waitForTimeout(450);
await pg.click('label:has(#c-punt)');
await pg.click('#set-close'); await pg.waitForFunction(() => !document.getElementById('settings').open);
await pg.click('#c-views [data-v="table"]');

// una bozza salvata prima della correzione automatica: le lettere si completano da sole anche lì
await pg.evaluate(() => {
  localStorage.setItem('versi.bozza', JSON.stringify({ v: 1, t: Date.now(), mode: 'canzoni', msg: '', it: 'Strofa\nEro ro{?2}o e legato\n', en: 'Verse\nI was bound and broken\n',
    order: null, touched: false, extra: {}, uid: 0, fix: { it: [{ mark: '{?2}', suggest: 'tt', ctx: ['ro{?2}o'] }], en: [] }, nome: null, title: '' }));
});
await pg.reload(); await pg.waitForSelector('#c-list .pc'); await attendi();
if (!(await pg.inputValue('#c-it')).includes('Ero rotto e legato')) fail('nella bozza ripresa le lettere non sono state completate: ' + (await pg.inputValue('#c-it')));
if (await pg.locator('#c-list .fx-inline').count()) fail('nella bozza ripresa non dovrebbero restare conferme');
if (!(await pg.locator('#c-list .auto-l').count())) fail('nella bozza ripresa manca l\'avviso');

// lo sfondo (un fotogramma del video scelto) si vede nell'anteprima e nelle impostazioni
await pg.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 16; c.height = 9; const x = c.getContext('2d'); x.fillStyle = '#c00'; x.fillRect(0, 0, 16, 9);
  localStorage.setItem('versi.videoFrame', c.toDataURL('image/jpeg'));
});
await pg.reload(); await pg.waitForSelector('#c-list .pc');
await pg.click('#c-views [data-v="preview"]'); await pg.waitForSelector('#c-list .sprev .sl');
if (!/url\(/.test(await pg.evaluate(() => getComputedStyle(document.querySelector('#c-bgcard .sl.vid')).backgroundImage))) fail('lo sfondo del video non si vede nell\'anteprima');
if (await pg.locator('#c-vthumb').getAttribute('hidden') !== null) fail('nelle impostazioni manca il fotogramma del video');
if (/url\(/.test(await pg.evaluate(() => getComputedStyle(document.querySelector('#c-list .sprev .sl')).backgroundImage))) fail('lo sfondo deve essere solo nella prima slide');
await pg.click('#c-views [data-v="table"]');

console.log({ errori });
await b.close();
if (errori.length) process.exit(1);
