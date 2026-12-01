// Tests du parcours « Apprendre » (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ETAPES, ALPHABET, formes, voyellesDe, creerQuestion, lectureCle, morceauxMot } from '../src/js/apprendre-outils.js';

const index = JSON.parse(readFileSync(new URL('../donnees/syllabes.json', import.meta.url), 'utf8'));
const graine = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

test('4 étapes ; alphabet : alif, 27 consonnes, hamza', () => {
  assert.deepEqual(ETAPES.map((e) => e.n), [1, 2, 3, 4]);
  assert.equal(ALPHABET.length, 29);
  assert.equal(ALPHABET.map((x) => x.lettre).join(''), 'ابتثجحخدذرزسشصضطظعغفقكلمنهويء');
  assert.equal(ALPHABET[0].son, null);
  assert.ok(ALPHABET.slice(1).every((x) => x.son && x.nomAr));
});

test('formes : lettre liante (ب) et non liante (د)', () => {
  assert.deepEqual(formes('ب'), { isolee: 'ب', debut: 'ب‍', milieu: '‍ب‍', fin: '‍ب', lieApres: true });
  assert.deepEqual(formes('د'), { isolee: 'د', debut: 'د', milieu: '‍د', fin: '‍د', lieApres: false });
  assert.equal(formes('ء').lieApres, false);
  assert.deepEqual(['ا', 'د', 'ذ', 'ر', 'ز', 'و'].map((l) => formes(l).lieApres), [false, false, false, false, false, false]);
});

test('voyellesDe : 4 formes, 3 longues, shadda, tanwin', () => {
  const v = voyellesDe('ب');
  assert.deepEqual(v.map((x) => x.ar), ['بَ', 'بِ', 'بُ', 'بْ', 'بَا', 'بِي', 'بُو', 'بَّ', 'بٌ']);
  assert.deepEqual(v.map((x) => x.lecture), ['ba', 'bi', 'bu', 'b', 'bā', 'bī', 'bū', 'b·ba', 'bu·n']);
  assert.deepEqual(voyellesDe('ا'), []);
  assert.equal(voyellesDe('ء')[0].ar, 'ءَ');
});

test('creerQuestion : 4 choix distincts dont la bonne, toutes présentes dans le Coran', () => {
  const rng = graine(7);
  for (const mode of ['voyelle', 'lettre', 'tout']) {
    for (let i = 0; i < 50; i++) {
      const q = creerQuestion(mode, rng);
      assert.equal(q.choix.length, 4, mode);
      assert.equal(new Set(q.choix).size, 4, `${mode} : ${q.choix}`);
      assert.ok(q.choix.includes(q.bonne));
      assert.ok(q.choix.every((k) => index.cles[k]), `${mode} : ${q.choix}`);
      const lettre = (k) => [...k][0];
      if (mode === 'voyelle') assert.ok(q.choix.every((k) => lettre(k) === lettre(q.bonne)), 'même lettre');
    }
  }
  assert.equal(lectureCle('حَ'), 'ḥa');
  assert.equal(lectureCle('بُو'), 'bū');
});

test('creerQuestion « lettre » : même voyelle, sons voisins proposés d\'abord', () => {
  const q = creerQuestion('lettre', () => 0.0); // ء + fatha ; voisins de ʾ : ʿ
  const signe = (k) => [...k].slice(1).join('');
  assert.ok(q.choix.every((k) => signe(k) === signe(q.bonne)), q.choix.join(' '));
  assert.ok(q.choix.includes('عَ'), 'ʿ, voisin de la hamza');
});

test('morceauxMot : unités cliquables, le mot se recompose', () => {
  for (const mot of ['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَٰنِ', 'ٱلْعَٰلَمِينَ', 'قَالُوا۟', 'عَلِيمًا', 'الٓمٓ']) {
    const m = morceauxMot(mot);
    assert.equal(m.map((x) => x.texte).join(''), mot, mot);
    assert.ok(m.some((x) => x.unite), mot);
  }
  assert.deepEqual(morceauxMot('بِسْمِ').map((x) => [x.texte, x.unite?.dire]), [['بِسْ', 'بِسْ'], ['مِ', 'مِ']]);
});
