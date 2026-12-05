// Messaggio del 05/12/2026: passi con il solo capitolo ("Giovanni 1" a capo, versetti numerati sotto),
// riferimenti con la virgola ("Giovanni 6,35: «…»") e un passo senza numeri dentro il testo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEngine } from './carica.mjs';

const E = loadEngine();
const r = E.readMessage(readFileSync(new URL('./fixtures/messaggio-2026-12-05.txt', import.meta.url), 'utf8'));
const by = (l) => r.passages.find((p) => p.label === l);

test('riconosce tutti e 7 i passi, senza errori', () => {
  assert.equal(r.errs.length, 0);
  assert.deepEqual(r.passages.map((p) => p.label), [
    'Giovanni 1:45-51', 'Matteo 2:5-6', 'Luca 2:1-6', 'Giovanni 6:35', 'Isaia 11:1', 'Matteo 13:53-58', 'Isaia 55:10-11']);
  assert.deepEqual(r.ignored, ['ora invio i versi della predica']);
});

test('solo il capitolo: il primo versetto è il numero che segue, e finisce dove finiscono i numeri', () => {
  assert.deepEqual(by('Giovanni 1:45-51').verses.map((v) => v[0]), [45, 46, 47, 48, 49, 50, 51]);
  assert.deepEqual(by('Luca 2:1-6').verses.map((v) => v[0]), [1, 2, 3, 4, 5, 6]);
  assert.match(by('Luca 2:1-6').verses[0][1], /^In quei giorni un decreto/);
  // il riferimento senza versetti non è un'imprecisione: nessun avviso "non indica l'ultimo versetto" per questi due
  const avvisi = r.warns.filter((w) => /Giovanni 1:|Luca 2:/.test(w.ref));
  assert.deepEqual(avvisi, []);
});

test('virgola al posto dei due punti e testo tra virgolette «»', () => {
  assert.equal(by('Giovanni 6:35').verses[0][1], '«Io sono il pane della vita».');
  assert.match(by('Isaia 11:1').verses[0][1], /^«Un germoglio .*\(netzer\).*radici».$/);
});

test('un riferimento attaccato al testo e quello che indica solo il primo versetto restano come prima', () => {
  assert.deepEqual(by('Matteo 2:5-6').verses.map((v) => v[0]), [5, 6]);
  assert.match(by('Matteo 2:5-6').verses[0][1], /^Essi gli dissero/);
  assert.deepEqual(by('Isaia 55:10-11').verses.map((v) => v[0]), [10, 11]);
});

test('nessuna parola persa e la presentazione si costruisce e si rilegge', () => {
  assert.equal(r.check.left, 0);
  const bytes = E.buildPresentation(r.passages, 'Prova', 120, 200, { bg: null, sep: null });
  assert.deepEqual(E.verifyPresentation(bytes, r.passages, 120, 200, { bg: null, sep: null }), []);
});

test('le virgolette « » complete non si tolgono, quelle spaiate sì', () => {
  const g = (t) => E.readMessage('Atti 1:1\n1 ' + t).passages[0].verses[0][1];
  assert.equal(g('«Ciao a tutti».'), '«Ciao a tutti».');
  assert.equal(g('«Ciao a tutti'), 'Ciao a tutti');
  assert.equal(g('Ciao a tutti»'), 'Ciao a tutti');
});
