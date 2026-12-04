// Texte du Coran de Tanzil, la référence depuis le 3 déc. 2026 (scripts/lib/tanzil.mjs, npm run tanzil) ;
// cohérence de texte/ et mots/ ; écriture de Tanzil (hamza sur tatwīl) dans le découpage en syllabes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireTanzil, sansBasmala, versetTanzil } from '../scripts/lib/tanzil.mjs';
import { syllabes, cleSyllabe } from '../src/js/sons-outils.js';

const lire = (c) => JSON.parse(readFileSync(new URL(`../${c}`, import.meta.url), 'utf8'));
const num = (n) => String(n).padStart(3, '0');
const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

test('lireTanzil : format txt-2, avis de droits à part, 6 236 versets exigés', () => {
  const lignes = ['#  Tanzil Quran Text (Uthmani, Version 1.1)'];
  for (let i = 1; i <= 6236; i++) lignes.push(`1|${i}|نص`);
  const t = lireTanzil(lignes.join('\n'));
  assert.equal(t.versets.size, 6236);
  assert.deepEqual(t.licence, ['#  Tanzil Quran Text (Uthmani, Version 1.1)']);
  assert.throws(() => lireTanzil('1|1|نص\n'), /1 versets lus/);
});

test('basmala retirée du verset 1, même écrite بِّسْمِ (95:1, 97:1) ; jamais ailleurs', () => {
  const t = { versets: new Map([['1:1', BASMALA], ['95:1', `بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ وَٱلتِّينِ وَٱلزَّيْتُونِ`], ['95:2', 'وَطُورِ سِينِينَ']]) };
  assert.equal(versetTanzil(t, 95, 1, true), 'وَٱلتِّينِ وَٱلزَّيْتُونِ');
  assert.equal(versetTanzil(t, 95, 2, true), 'وَطُورِ سِينِينَ');
  assert.equal(versetTanzil(t, 1, 1, false), BASMALA);
  assert.equal(sansBasmala('بِسْمِ رَبِّكَ', BASMALA), 'بِسْمِ رَبِّكَ');
});

// Le sens peut être vide quand la traduction l'a reporté sur un mot voisin (11:36 : أَنَّهُۥ « il n'y aura », لَن vide).
test('texte/ et mots/ : mêmes mots partout, une racine par mot', () => {
  let versets = 0;
  for (let s = 1; s <= 114; s++) {
    const t = lire(`donnees/texte/${num(s)}.json`);
    const m = lire(`donnees/mots/${num(s)}.json`);
    for (const x of t.versets) {
      const mots = m.versets[x.v];
      assert.ok(mots?.length && mots.every(Boolean), `${s}:${x.v} : mot à mot manquant ou troué`);
      assert.equal(mots.map((w) => w[2]).join(' '), x.ar, `${s}:${x.v} : mot à mot ≠ texte`);
      assert.equal(x.racines.length, mots.length, `${s}:${x.v} : racines`);
      for (const w of mots) assert.ok(w[1], `${s}:${x.v} : ${w[2]} sans racine`);
      versets++;
    }
  }
  assert.equal(versets, 6236);
});

test('9:128-129 : décisions de l\'auteur (3 et 4 déc. 2026)', () => {
  const m = lire('donnees/mots/009.json').versets;
  const t = lire('donnees/texte/009.json').versets.find((x) => x.v === 129);
  assert.deepEqual([m[128][5][2], m[128][5][3]], ['عَزِيزٌ', 'puissant']); // à étudier
  assert.deepEqual([m[128][9][2], m[128][9][3]], ['حَرِيصٌ', 'alerte (très vigilant)']); // à confirmer après étude
  // إِلَٰهَ sous أله, comme les 151 autres إله / ءَالِهَة du Coran (décision du 4 déc., qui remplace الله du 3 déc.).
  assert.equal(m[129][6][1], 'أله');
  assert.equal(t.racines[6], 'أله');
  const r = lire('donnees/racines.json');
  assert.ok(r['أله'].includes('9:129:7') && !r['الله'].includes('9:129:7'));
});

test('syllabes : hamza posée sur un tatwīl (écriture de Tanzil) = même découpage que ء', () => {
  const cles = (w) => syllabes(w).map(cleSyllabe).filter(Boolean).join(' ');
  for (const [tanzil, ancien] of [['ٱلْـَٔاخِرَةِ', 'ٱلْءَاخِرَةِ'], ['يَسْـَٔلُونَكَ', 'يَسْءَلُونَكَ'], ['شَيْـًٔا', 'شَيْءًا'], ['لِـَٔادَمَ', 'لِءَادَمَ'],
    ['ٱلنَّبِيِّـۧنَ', 'ٱلنَّبِيِّۦنَ']]) {
    assert.equal(cles(tanzil), cles(ancien), tanzil);
    // L'écrit est gardé : le mot se recompose à l'identique.
    assert.equal(syllabes(tanzil).map((x) => (x.geminee || (x.tanwin && x.v === '0') ? '' : x.ar)).join(''), tanzil.normalize('NFC'));
  }
});
