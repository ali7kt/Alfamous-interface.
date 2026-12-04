// Tests du parcours « Apprendre » (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ETAPES, ALPHABET, formes, voyellesDe, creerQuestion, lectureCle, morceauxMot, etoiles, MAX_ETOILES, versetVoisin, dureeRepeter, positionsMots, motAuCaractere, calendrierMots } from '../src/js/apprendre-outils.js';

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

test('étoiles : une par étape ouverte, jusqu\'à trois pour le jeu selon le meilleur score', () => {
  assert.equal(etoiles(1, {}), 0);
  assert.equal(etoiles(1, { vues: [1] }), 1);
  assert.equal(etoiles(3, { vues: [3] }), 1, 'jeu ouvert sans score');
  assert.equal(etoiles(3, { vues: [3], score: 0 }), 1);
  assert.equal(etoiles(3, { score: 4 }), 1);
  assert.equal(etoiles(3, { score: 7 }), 2);
  assert.equal(etoiles(3, { score: 10 }), 3);
  assert.equal(ETAPES.reduce((t, e) => t + etoiles(e.n, { vues: [1, 2, 3, 4], score: 10 }), 0), MAX_ETOILES);
});

test('verset voisin : dans la sourate, d\'une sourate à l\'autre, aux bouts du Coran', () => {
  const sourates = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url), 'utf8'));
  assert.equal(versetVoisin(1, 1, sourates), '1:2');
  assert.equal(versetVoisin(1, 7, sourates), '2:1');
  assert.equal(versetVoisin(2, 1, sourates, -1), '1:7');
  assert.equal(versetVoisin(1, 1, sourates, -1), null);
  assert.equal(versetVoisin(114, 6, sourates), null);
});

test('mot à mot : temps pour répéter, entre 1,2 et 4 secondes', () => {
  assert.equal(dureeRepeter(1), 1250);
  assert.equal(dureeRepeter(0), 1250);
  assert.equal(dureeRepeter(3), 2150);
  assert.equal(dureeRepeter(20), 4000);
});

test('lecture normale : positions des mots, mot au caractère, calendrier estimé', () => {
  const mots = ['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَٰنِ'];
  const { texte, debuts } = positionsMots(mots);
  assert.equal(texte, mots.join(' '));
  assert.deepEqual(debuts, [0, mots[0].length + 1, mots[0].length + mots[1].length + 2]);
  assert.equal(motAuCaractere(debuts, 0), 0);
  assert.equal(motAuCaractere(debuts, debuts[1]), 1);
  assert.equal(motAuCaractere(debuts, debuts[1] - 1), 0, 'l\'espace appartient au mot d\'avant');
  assert.equal(motAuCaractere(debuts, 999), 2);
  const c = calendrierMots(['بِسْمِ', 'ٱللَّهِ'], 100);
  assert.deepEqual(c.departs, [0, 400], 'بسم : 3 lettres + 1');
  assert.equal(c.total, 900, 'الله : 4 lettres + 1');
});

// ---------- Étoiles liées au compte (point 3.3, 4 déc. 2026) ----------
import { fusionnerAvancements as fusionAv, memeAvancement as memeAv } from '../src/js/apprendre-outils.js';

test('fusionnerAvancements : étapes réunies et triées, meilleur score gardé, rien de perdu', () => {
  assert.deepEqual(fusionAv({ vues: [3, 1], score: 6 }, { vues: [1, 4], score: 9 }), { vues: [1, 3, 4], score: 9 });
  assert.deepEqual(fusionAv({ vues: [2], score: null }, {}), { vues: [2], score: null });
  assert.deepEqual(fusionAv(), { vues: [], score: null });
  assert.deepEqual(fusionAv({ vues: [0, 5, 2.5, '1', 2], score: 11 }, { score: -1 }, null, { vues: 'x', score: '7' }), { vues: [2], score: null });
  assert.deepEqual(fusionAv({ score: 0 }), { vues: [], score: 0 });
});

test('memeAvancement : même contenu, quel que soit l\'ordre ; majLe ignoré', () => {
  assert.ok(memeAv({ vues: [2, 1], score: 3, majLe: 1 }, { vues: [1, 2], score: 3 }));
  assert.ok(!memeAv({ vues: [1], score: 3 }, { vues: [1], score: 4 }));
});
