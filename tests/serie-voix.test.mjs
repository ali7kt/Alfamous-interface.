// Tests de l'enregistrement en série (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SERIE, rangVoisin, motsDuChamp, decouper, ajusterMorceaux, reechantillonner, encoderWav } from '../src/js/serie-voix-outils.js';

const index = JSON.parse(readFileSync(new URL('../donnees/syllabes.json', import.meta.url), 'utf8'));

// Prise simulée : [durée, amplitude] ; un léger bruit de fond partout.
function prise(parties, f = 16000) {
  let graine = 3;
  const bruit = () => { graine = (graine * 16807) % 2147483647; return (graine / 2147483647 - 0.5) * 0.004; };
  const n = parties.reduce((s, [d]) => s + Math.round(d * f), 0);
  const x = new Float32Array(n);
  let o = 0;
  for (const [d, a] of parties) { for (let i = 0; i < Math.round(d * f); i++) x[o + i] = a * Math.sin(i * 0.3) + bruit(); o += Math.round(d * f); }
  return x;
}
const secondes = (m, f = 16000) => m.map((x) => [+(x.debut / f).toFixed(2), +(x.fin / f).toFixed(2)]);

test('SERIE : 196 syllabes, lettre par lettre, dans l\'ordre a, ā, i, ī, u, ū, soukoun ; toutes dans l\'index', () => {
  assert.equal(SERIE.length, 196);
  assert.deepEqual(SERIE.slice(0, 7).map((x) => x.cle), ['بَ', 'بَا', 'بِ', 'بِي', 'بُ', 'بُو', 'بْ']);
  assert.equal(SERIE[7].cle, 'تَ');
  assert.equal(SERIE.at(-1).cle, 'ءْ');
  assert.equal(new Set(SERIE.map((x) => x.cle)).size, 196);
  assert.ok(SERIE.every((x) => index.cles[x.cle]?.mots?.length === 2), 'deux mots proposés pour chaque syllabe');
  assert.ok(Object.values(index.cles).every((e) => e.mots.every((m) => [...m.ar].length <= 20)));
});

test('rangVoisin : suivant, précédent, saut des syllabes faites, bornes', () => {
  assert.equal(rangVoisin(0, 1), 1);
  assert.equal(rangVoisin(0, -1), 0, 'pas avant la première');
  assert.equal(rangVoisin(195, 1), 195, 'pas après la dernière');
  const faites = new Set(['بَا', 'بِ']);
  assert.equal(rangVoisin(0, 1, faites, true), 3);
  assert.equal(rangVoisin(0, 1, faites, false), 1);
  assert.deepEqual(motsDuChamp(' بَابٌ  · بَيْتٌ, ٱلْبَيْتِ '), ['بَابٌ', 'بَيْتٌ', 'ٱلْبَيْتِ']);
});

test('decouper : syllabe … mot … mot, une petite pause dans un mot ne le coupe pas', () => {
  const x = prise([[0.3, 0], [0.4, 0.5], [0.6, 0], [0.5, 0.4], [0.08, 0], [0.3, 0.4], [0.6, 0], [0.5, 0.3], [0.4, 0]]);
  const m = decouper(x, 16000);
  assert.equal(m.length, 3, JSON.stringify(secondes(m)));
  // Bornes du son ± la marge de 0,05 s : [0,3 ; 0,7], [1,3 ; 2,18] (petite pause comprise), [2,78 ; 3,28].
  const attendu = [[0.25, 0.75], [1.25, 2.23], [2.73, 3.33]];
  secondes(m).forEach(([a, b], k) => {
    assert.ok(Math.abs(a - attendu[k][0]) <= 0.03 && Math.abs(b - attendu[k][1]) <= 0.03, `${k} : ${a}–${b}`);
  });
  assert.deepEqual(decouper(prise([[1, 0]]), 16000), [], 'prise muette');
  assert.equal(decouper(prise([[0.3, 0], [0.02, 0.6], [0.5, 0]]), 16000).length, 0, 'un clic est écarté');
});

test('ajusterMorceaux : fusionne les morceaux les plus proches jusqu\'au nombre attendu', () => {
  const m = [{ debut: 0, fin: 10 }, { debut: 12, fin: 20 }, { debut: 40, fin: 50 }, { debut: 80, fin: 90 }];
  assert.deepEqual(ajusterMorceaux(m, 3), [{ debut: 0, fin: 20 }, { debut: 40, fin: 50 }, { debut: 80, fin: 90 }]);
  assert.deepEqual(ajusterMorceaux(m, 1), [{ debut: 0, fin: 90 }]);
  assert.equal(ajusterMorceaux(m.slice(0, 2), 3).length, 2, 'moins que prévu : laissés tels quels');
});

test('encoderWav et reechantillonner', () => {
  const w = encoderWav(new Float32Array([0, 1, -1, 0.5]), 16000);
  const v = new DataView(w.buffer);
  assert.equal(w.length, 44 + 8);
  assert.equal(String.fromCharCode(...w.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...w.slice(8, 12)), 'WAVE');
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getUint16(22, true), 1, 'mono');
  assert.deepEqual([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)], [0, 32767, -32768]);
  const r = reechantillonner(new Float32Array(48000).map((_, i) => i / 48000), 48000, 16000);
  assert.equal(r.length, 16000);
  assert.ok(Math.abs(r[8000] - 0.5) < 0.001);
});

test('modeInitial : une syllabe arabe ouvre le mode Syllabes sur elle ; un autre terme, le mode Libre', async () => {
  const { modeInitial } = await import('../src/js/serie-voix-outils.js');
  assert.deepEqual(modeInitial({ terme: 'بَ' }), { mode: 'syllabes', depart: 'بَ' });
  assert.deepEqual(modeInitial({ terme: 'أَ' }), { mode: 'syllabes', depart: 'ءَ' }, 'forme de base');
  assert.deepEqual(modeInitial({ terme: 'بِسْمِ' }), { mode: 'libre', depart: null });
  assert.deepEqual(modeInitial({ terme: 'ba' }), { mode: 'libre', depart: null });
  assert.deepEqual(modeInitial({}), { mode: 'syllabes', depart: null }, 'sans argument : la série des syllabes');
  assert.deepEqual(modeInitial({ mode: 'mots', terme: 'بَ' }), { mode: 'mots', depart: null }, 'mode imposé');
});
