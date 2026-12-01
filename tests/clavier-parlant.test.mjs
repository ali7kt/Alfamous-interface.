// Tests du clavier parlant (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { langueDeTouche, ficheDeTouche, toutesLesFiches, texteAInserer, unitesDeLecture } from '../src/js/clavier-parlant-outils.js';

const index = JSON.parse(readFileSync(new URL('../donnees/syllabes.json', import.meta.url), 'utf8'));
const lu = (t, d = 0) => unitesDeLecture(t, d).map((u) => [t.slice(u.debut, u.fin), u.dire, u.langue]);

test('langueDeTouche : arabe, français, kabyle, tifinagh ; rien pour une voyelle ou un signe', () => {
  assert.equal(langueDeTouche('ب'), 'ar');
  assert.equal(langueDeTouche('أ'), 'ar', 'hamza sur alif');
  assert.equal(langueDeTouche('b'), 'fr');
  assert.equal(langueDeTouche('B'), 'fr');
  assert.equal(langueDeTouche('ɛ'), 'kab');
  assert.equal(langueDeTouche('ḥ'), 'kab');
  assert.equal(langueDeTouche('ⵃ'), 'tfng');
  for (const c of ['a', 'e', 'َ', ' ', '1', '?', 'ا', 'ab', '']) assert.equal(langueDeTouche(c), null, JSON.stringify(c));
});

test('ficheDeTouche : fiche complète ; exemples du Coran avec l\'index', () => {
  const b = ficheDeTouche('b');
  assert.match(b, /^b — « bé » · ب · ⴱ · \[b\]\n/);
  assert.match(b, /bè {2}≈ بَ ba · bêler 🐑/);
  const ha = ficheDeTouche('ح', index);
  assert.match(ha, /^ح — حَاء/);
  assert.match(ha, /حَ {2}ḥa · ḥa · ⵃⴰ · \d+:\d+:\d+/);
  assert.equal(ficheDeTouche('a'), null);
});

test('toutesLesFiches : une fiche par lettre, séparées par une ligne vide', () => {
  assert.equal(toutesLesFiches('ar').split('\n\n').length, 28);
  assert.equal(toutesLesFiches('fr').split('\n\n').length, 20);
  assert.ok(toutesLesFiches('tfng').split('\n\n').length >= 28);
  assert.equal(toutesLesFiches('xx'), '');
});

test('texteAInserer : la fiche commence toujours une nouvelle ligne', () => {
  assert.equal(texteAInserer('', 0, 'F'), 'F\n');
  assert.equal(texteAInserer('abc', 3, 'F'), '\nF\n');
  assert.equal(texteAInserer('a\nb', 2, 'F'), 'F\n');
  assert.equal(texteAInserer('ab', 1, 'F'), '\nF\n');
});

test('unitesDeLecture : syllabes parlées de l\'arabe (soukoun rattaché, lettres muettes surlignées avec leur voisine)', () => {
  assert.deepEqual(lu('بِسْمِ'), [['بِسْ', 'بِسْ', 'ar'], ['مِ', 'مِ', 'ar']]);
  assert.deepEqual(lu('ٱللَّهِ'), [['ٱللَّ', 'لَا', 'ar'], ['هِ', 'هِ', 'ar']]);
  assert.deepEqual(lu('رَبِّ'), [['رَ', 'رَبْ', 'ar'], ['بِّ', 'بِ', 'ar']]);
  assert.deepEqual(lu('كِتَٰبٌ'), [['كِ', 'كِ', 'ar'], ['تَٰ', 'تَا', 'ar'], ['بٌ', 'بُنْ', 'ar']]);
  assert.deepEqual(lu('قَالُوا۟'), [['قَا', 'قَا', 'ar'], ['لُوا۟', 'لُو', 'ar']]);
  assert.deepEqual(lu('الٓمٓ').map((x) => x[1]), ['أَلِفْ', 'لَام', 'مِيم']);
});

test('unitesDeLecture : tifinagh lu en arabe, latin par mot, nombres et symboles ignorés, départ au curseur', () => {
  assert.deepEqual(lu('ⵃⴰ ⴱ'), [['ⵃⴰ', 'حَ', 'ar'], ['ⴱ', 'بْ', 'ar']]);
  assert.deepEqual(lu('  ba  بَ ba · bateau 🐑 1:2:1'), [['ba', 'ba', 'fr'], ['بَ', 'بَ', 'ar'], ['ba', 'ba', 'fr'], ['bateau', 'bateau', 'fr']]);
  assert.deepEqual(lu('bonjour le monde', 9).map((x) => x[0]), ['le', 'monde'], 'curseur dans « le »');
  assert.deepEqual(lu('bonjour le monde', 10).map((x) => x[0]), ['le', 'monde'], 'curseur à la fin de « le »');
  assert.deepEqual(lu('abc', 3).map((x) => x[0]), ['abc'], 'curseur en fin de texte, collé au mot');
  assert.deepEqual(lu('abc ', 4), []);
  // Positions exactes, même avec un tatwīl.
  const t = 'ٱلرَّحْمَـٰنِ';
  const u = unitesDeLecture(t);
  assert.equal(u.map((x) => t.slice(x.debut, x.fin)).join(''), t);
});

test('unitesDeLecture sur les vrais mots du Coran (shadda écrite avant la voyelle) : positions justes partout', () => {
  const lire = (s) => JSON.parse(readFileSync(new URL(`../donnees/mots/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8'));
  const fatiha = lire(1).versets['1'].map((m) => m[2]);
  assert.deepEqual(fatiha.flatMap((w) => unitesDeLecture(w).map((u) => w.slice(u.debut, u.fin).normalize('NFC'))),
    ['بِسْ', 'مِ', 'ٱللَّ', 'هِ', 'ٱلرَّحْ', 'مَٰ', 'نِ', 'ٱلرَّ', 'حِي', 'مِ'].map((x) => x.normalize('NFC')));
  // Sur deux sourates entières : unités dans l'ordre, sans chevauchement, chacune commence par une lettre.
  for (const s of [2, 112]) {
    for (const liste of Object.values(lire(s).versets)) {
      for (const [, , w] of liste) {
        const u = unitesDeLecture(w);
        let fin = 0;
        for (const x of u) {
          assert.ok(x.debut >= fin && x.fin > x.debut, `${w} : ${JSON.stringify(u)}`);
          assert.match(w.slice(x.debut, x.fin), /^[ء-يٱ]/u, w);
          fin = x.fin;
        }
      }
    }
  }
});
