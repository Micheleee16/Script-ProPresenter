// Messaggio con "Giovanni 1:1-4" in testa ma il testo fino al versetto 14, e in fondo un versetto
// con il riferimento scritto sotto ("18 «…»" e poi "Giovanni 1:18").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadEngine } from './carica.mjs';

const E = loadEngine();
const r = E.readMessage(readFileSync(new URL('./fixtures/messaggio-giovanni-1.txt', import.meta.url), 'utf8'));

test('due passi, nessun errore', () => {
  assert.equal(r.errs.length, 0, JSON.stringify(r.errs));
  assert.deepEqual(r.passages.map((p) => p.label), ['Giovanni 1:1-14', 'Giovanni 1:18']);
});

test('il testo oltre il riferimento continua con i versetti numerati e viene incluso, con un avviso', () => {
  const p = r.passages[0];
  assert.deepEqual(p.verses.map((v) => v[0]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.equal(p.verses[3][1], 'In lei era la vita, e la vita era la luce degli uomini.');
  assert.match(p.verses[13][1], /unigenito dal Padre\.$/);
  assert.ok(r.warns.some((w) => w.pid === p.pid && /fino al versetto 4, ma il testo continua fino al 14/.test(w.msg)));
});

test('il versetto con il riferimento sotto appartiene al suo riferimento', () => {
  const p = r.passages[1];
  assert.deepEqual(p.verses.map((v) => v[0]), [18]);
  assert.match(p.verses[0][1], /^«Nessuno ha mai visto Dio.*conoscere\.»$/);
  assert.ok(r.warns.some((w) => w.pid === p.pid && /dopo il testo/.test(w.msg)));
  assert.ok(!r.passages[0].verses.some((v) => /Nessuno ha mai visto/.test(v[1])));
});
