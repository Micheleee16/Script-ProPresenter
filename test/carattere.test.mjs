import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { loadEngine } from './carica.mjs';

const E = loadEngine();
const ttf = new Uint8Array(readFileSync(new URL('./fixtures/EricaOne-Regular.ttf', import.meta.url)));

// Un .woff costruito dal .ttf: stesse tabelle, compresse una per una
function toWoff(src) {
  const dv = new DataView(src.buffer, src.byteOffset, src.byteLength), n = dv.getUint16(4);
  const tabs = [];
  for (let i = 0; i < n; i++) {
    const e = 12 + i * 16, off = dv.getUint32(e + 8), len = dv.getUint32(e + 12);
    const data = src.subarray(off, off + len), z = deflateSync(data);
    tabs.push({ tag: src.subarray(e, e + 4), checksum: src.subarray(e + 4, e + 8), data: z.length < len ? z : data, orig: len });
  }
  let off = 44 + n * 20; const parts = [], dirs = [];
  for (const t of tabs) {
    const d = Buffer.alloc(20); Buffer.from(t.tag).copy(d, 0); d.writeUInt32BE(off, 4); d.writeUInt32BE(t.data.length, 8); d.writeUInt32BE(t.orig, 12); Buffer.from(t.checksum).copy(d, 16);
    dirs.push(d); const pad = (4 - (t.data.length % 4)) % 4; parts.push(Buffer.from(t.data), Buffer.alloc(pad)); off += t.data.length + pad;
  }
  const h = Buffer.alloc(44); h.write('wOFF', 0, 'latin1'); h.writeUInt32BE(0x00010000, 4); h.writeUInt32BE(off, 8); h.writeUInt16BE(n, 12);
  return new Uint8Array(Buffer.concat([h, ...dirs, ...parts]));
}

test('si legge il nome di un carattere .ttf', async () => {
  const f = await E.parseFont(ttf);
  assert.equal(f.postscript, 'EricaOne-Regular');
  assert.equal(f.family, 'Erica One');
});

test('si legge il nome anche da un .woff', async () => {
  const f = await E.parseFont(toWoff(ttf));
  assert.equal(f.postscript, 'EricaOne-Regular');
});

test('file che non sono caratteri: errori chiari', async () => {
  await assert.rejects(E.parseFont(new TextEncoder().encode('ciao, non sono un carattere')), /non è un carattere/);
  await assert.rejects(E.parseFont(Uint8Array.from([0x77, 0x4f, 0x46, 0x32, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), /woff2/);
  await assert.rejects(E.parseFont(new Uint8Array(4)), /non è un carattere/);
});

const font = { postscript: 'EricaOne-Regular', family: 'Erica One' };
const passi = E.readMessage('Romani 6:5-6\n5 Testo di prova uno, con àccenti è ciò\n6 Testo di prova due').passages;
const imgs = { bg: null, sep: null };
const rtfs = (bytes) => {
  const top = E.parse(bytes), grp = top.find((x) => x.f === 12), td = new TextDecoder();
  const order = E.parse(grp.v).filter((x) => x.f === 2).map((x) => td.decode(E.parse(x.v)[0].v));
  const cues = {}; top.forEach((x) => { if (x.f === 13) cues[td.decode(E.path(x.v, 1, 1))] = x.v; });
  return order.map((id) => cues[id]);
};

test('versetti: tutto il testo delle slide è in maiuscolo', () => {
  const bytes = E.buildPresentation(passi, 'Prova', 120, 200, imgs);
  const s = Buffer.from(bytes).toString('latin1');
  assert.ok(s.includes('TESTO DI PROVA UNO, CON \\\'c0CCENTI \\\'c8 CI\\\'d2'));
  assert.ok(s.includes('ROMANI 6:5-6'));
  assert.ok(!s.includes('Testo di prova uno'));
  assert.deepEqual(E.verifyPresentation(bytes, passi, 120, 200, imgs), []);
});

test('versetti: il carattere scelto è scritto in tutte le caselle di testo', () => {
  const bytes = E.buildPresentation(passi, 'Prova', 120, 200, imgs, font);
  assert.deepEqual(E.verifyPresentation(bytes, passi, 120, 200, imgs, font), []);
  const s = Buffer.from(bytes).toString('latin1');
  assert.ok(s.includes('fonttbl\\f0\\fnil\\fcharset0 EricaOne-Regular;'));
  assert.ok(!s.includes('NeueMontreal-Regular'));
  assert.ok(s.includes('Erica One'));
  // senza carattere scelto, la rilettura lo nota se si aspettava quello nuovo
  const senza = E.buildPresentation(passi, 'Prova', 120, 200, imgs);
  assert.ok(E.verifyPresentation(senza, passi, 120, 200, imgs, font).some((p) => /carattere scelto/.test(p)));
});

test('versetti: dimensioni e posizioni restano quelle del modello con un altro carattere', () => {
  const a = rtfs(E.buildPresentation(passi, 'Prova', 120, 200, imgs)), b = rtfs(E.buildPresentation(passi, 'Prova', 120, 200, imgs, font));
  const box = (c) => Buffer.from(E.pick(c, [[10, 0], [23, 0], [2, 0], [1, 0], [1, 0], [1, 0], [3, 0]])).toString('hex');
  assert.equal(box(a[0]), box(b[0]));
  assert.equal(E.latin1Str(E.pick(b[0], [[10, 0], [23, 0], [2, 0], [1, 0], [1, 0], [1, 0], [13, 0], [5, 0]])).includes('\\fs120'), true);
});

const blocks = E.songBlocks(E.makeSong(E.parseSongText('Verse 1\nCome il sole che sorge\nLa tua bontà\n\nChorus\nBuono sei\nBuono sei', 'Italiano'), E.parseSongText('Verse 1\nSure as the sun\nYour goodness\n\nChorus\nYou are good\nYou are good', 'Inglese'))).blocks;

test('canzoni: italiano e inglese in maiuscolo, rilettura senza problemi', () => {
  const bytes = E.buildSongFile(blocks, 'Prova', { video: false });
  assert.deepEqual(E.verifySongFile(bytes, blocks, { video: false }), []);
  const s = Buffer.from(bytes).toString('latin1');
  assert.ok(s.includes('SURE AS THE SUN') && !s.includes('Sure as the sun'));
});

test('canzoni: con un carattere scelto cambia il nome e si toglie il grassetto', () => {
  const bytes = E.buildSongFile(blocks, 'Prova', { video: false, font });
  assert.deepEqual(E.verifySongFile(bytes, blocks, { video: false, font }), []);
  const s = Buffer.from(bytes).toString('latin1');
  assert.ok(s.includes('fonttbl\\f0\\fnil\\fcharset0 EricaOne-Regular;'));
  assert.ok(!s.includes('\\f0\\b\\fs160 \\cf2 COME'));
  const normale = Buffer.from(E.buildSongFile(blocks, 'Prova', { video: false })).toString('latin1');
  assert.ok(normale.includes('\\f0\\b\\fs160 \\cf2 COME'));
});
