// Tests des sons (fiches, découpage en syllabes, recherche) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SONS, LETTRES_FR, VOYELLES_FR } from '../src/js/sons-donnees.js';
import {
  syllabes, cleSyllabe, lireMot, lireSyllabe, fiche, ficheTexte, chercherSons, sonDeTouche,
  filtrerSons, syllabesDuSon, motDecoupe, occurrencesDansSourate, lettresFrancaisesDuSon,
} from '../src/js/sons-outils.js';
import { construireIndex } from '../scripts/construire-syllabes.mjs';

const lire = (s) => JSON.parse(readFileSync(new URL(`../donnees/mots/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8'));

test('données : 28 sons arabes, identifiants uniques, chaque lettre française pointe vers un son connu', () => {
  const ids = SONS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(SONS.filter((s) => s.arabe !== false).length, 28);
  for (const s of SONS) assert.ok(s.ar || s.arApprox, s.id);
  for (const [l, d] of Object.entries(LETTRES_FR)) {
    assert.ok(ids.includes(d.son), l);
    for (const x of d.syllabes ? d.syllabes.split('|') : []) {
      const [syl, g, mot, son] = x.split('/');
      assert.ok(syl && mot, `${l} : ${x}`);
      assert.ok(VOYELLES_FR.some((v) => v.g === g), `${l} : voyelle ${g}`);
      if (son) assert.ok(ids.includes(son), `${l} : son ${son}`);
    }
  }
});

test('syllabes : voyelles brèves, soukoun, voyelles longues', () => {
  assert.equal(lireMot('بِسْمِ'), 'bi·s·mi');
  assert.equal(lireMot('ٱلْعَـٰلَمِينَ'), 'l·ʿā·la·mī·na');
  assert.equal(lireMot('قَالُوا۟'), 'qā·lū');
  assert.equal(lireMot('فِى'), 'fī');
  assert.equal(lireMot('عَلَىٰ'), 'ʿa·lā');
  assert.equal(lireMot('ٱلصَّلَوٰةَ'), 'ṣ·ṣa·lā·ta', 'alif suscrit porté par waw ; ة = t');
  assert.equal(lireMot('لَهُۥ'), 'la·hū', 'petit waw');
  assert.equal(lireMot('جَآءَ'), 'ǧā·ʾa', 'alif + madda gardés séparés');
  assert.equal(lireMot('آمَنَ'), 'ʾā·ma·na', 'آ en tête de mot');
});

test('syllabes : shadda = lettre doublée, tanwin = voyelle + n, iqlab = m', () => {
  assert.equal(lireMot('رَبِّ'), 'ra·b·bi');
  assert.equal(lireMot('كِتَـٰبٌ'), 'ki·tā·bu·n');
  assert.equal(lireMot('عَلِيمًا'), 'ʿa·lī·ma·n', "l'alif après tanwin est muet");
  assert.equal(lireMot('سَمِيعٌۢ'), 'sa·mī·ʿu·m');
  assert.equal(lireMot('مِنۢ'), 'mi·m');
  const r = syllabes('رَبِّ');
  assert.deepEqual(r.map((x) => [x.son, x.v, !!x.geminee]), [['r', 'a', false], ['b', '0', true], ['b', 'i', false]]);
});

test('syllabes : liaison, lām solaire, nom divin, consonne cachée, diphtongue, lettres isolées', () => {
  assert.equal(lireMot('ٱلشَّمْسِ'), 'š·ša·m·si');
  assert.deepEqual(syllabes('ٱلشَّمْسِ').slice(0, 2).map((x) => x.type), ['liaison', 'assimilee']);
  assert.equal(lireMot('ٱللَّهِ'), 'l·lā·hi');
  assert.equal(lireMot('لِلَّهِ'), 'li·l·lā·hi');
  assert.equal(lireMot('مِن'), 'mi·n');
  assert.equal(syllabes('مِن')[1].cache, true);
  assert.equal(lireMot('أَرَدتُّمْ'), 'ʾa·ra·t·tu·m');
  assert.equal(lireMot('عَصَوا۟'), 'ʿa·ṣa·w');
  assert.equal(lireMot('الٓمٓ'), 'alif·lām·mīm');
  assert.deepEqual(syllabes(''), []);
});

test('cleSyllabe et lectures : hamza sur support = ء, lecture française et tifinagh', () => {
  const [hamza] = syllabes('أُو۟لَـٰٓئِكَ');
  assert.equal(cleSyllabe(hamza), 'ءُ');
  const [ba] = syllabes('بَابٌ');
  assert.equal(cleSyllabe(ba), 'بَا');
  assert.equal(lireSyllabe(ba, 'fr'), 'bâ');
  assert.equal(lireSyllabe(ba, 'tfng'), 'ⴱⴰ');
  assert.equal(lireMot('ٱلْحَمْدُ', 'fr'), 'l·ḥa·m·dou');
});

test('fiche française de b : nom, syllabes exactes et approchées, emojis de l\'auteur', () => {
  const f = fiche('b', 'fr');
  assert.match(f.titre, /^b — « bé » · ب · ⴱ · \[b\]/);
  const ba = f.lignes.find((x) => x.syllabe === 'ba');
  assert.deepEqual([ba.ar, ba.din, ba.exact, ba.mot], ['بَ', 'ba', true, 'bateau']);
  const bo = f.lignes.find((x) => x.syllabe === 'bo');
  assert.equal(bo.exact, false);
  assert.equal(f.lignes.find((x) => x.syllabe === 'bè').emoji, '🐑');
  assert.equal(f.lignes.find((x) => x.syllabe === 'bou').emoji, '😒');
  assert.equal(fiche('c', 'fr').lignes.find((x) => x.syllabe === 'ci').ar, 'سِ', 'c devant i se lit s');
  assert.equal(fiche('p', 'fr').lignes[0].exact, false, "p n'existe pas en arabe");
  assert.match(ficheTexte(f), /bè {2}≈ بَ ba · bêler 🐑/);
});

test('fiche arabe : 7 formes, exemples du Coran pris dans l\'index ; fiches kabyle et tifinagh', () => {
  const index = JSON.parse(readFileSync(new URL('../donnees/syllabes.json', import.meta.url), 'utf8'));
  const f = fiche('ح', 'ar', index);
  assert.deepEqual(f.lignes.map((x) => x.ar), ['حَ', 'حَا', 'حِ', 'حِي', 'حُ', 'حُو', 'حْ']);
  assert.ok(f.lignes.every((x) => x.n > 0 && /^\d+:\d+:\d+$/.test(x.ref)));
  assert.equal(fiche('أ', 'ar').son, 'ʾ');
  assert.deepEqual(fiche('ⵃ', 'tfng').lignes.map((x) => x.tfng), ['ⵃⴰ', 'ⵃⵉ', 'ⵃⵓ', 'ⵃⴻ', 'ⵃ']);
  assert.equal(fiche('ɛ', 'kab').son, 'ʿ');
  assert.equal(sonDeTouche('§', 'fr'), null);
  assert.equal(fiche('§', 'fr'), null);
});

test('chercherSons : par n\'importe quelle écriture, par syllabe, par mot-exemple', () => {
  for (const q of ['ḥ', 'ح', 'ħ', 'ⵃ', 'ḥāʾ']) assert.equal(chercherSons(q)[0].son, 'ḥ', q);
  assert.equal(chercherSons('kh')[0].son, 'ḫ');
  assert.equal(chercherSons('ɛ')[0].son, 'ʿ');
  assert.deepEqual(chercherSons('ba')[0], { son: 'b', voyelle: 'a', score: 2 });
  assert.deepEqual(chercherSons('bou')[0], { son: 'b', voyelle: 'u', score: 2 });
  assert.equal(chercherSons('bā')[0].voyelle, 'a');
  assert.equal(chercherSons('clavier')[0].son, 'k');
  assert.deepEqual(chercherSons('th').map((x) => x.son).slice(0, 2), ['ṯ', 'ḏ']);
  assert.deepEqual(chercherSons('  '), []);
});

test('donnees/syllabes.json est à jour : 196 syllabes (28 sons × 7 formes), toutes présentes dans le Coran', () => {
  const index = construireIndex(lire);
  const fichier = JSON.parse(readFileSync(new URL('../donnees/syllabes.json', import.meta.url), 'utf8'));
  assert.deepEqual(fichier, index, 'relancer npm run syllabes');
  assert.equal(Object.keys(index.cles).length, 196);
  assert.equal(index.mots, 77433); // 77 399 + 9:128-129 (29 mots) + 5 mots que Tanzil sépare (بَعْدَ مَا…)
});

test('règles Firestore : les commentaires de type « son » acceptent exactement les identifiants des fiches', () => {
  const regles = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const m = regles.match(/d\.type == 'son' && d\.cle in \[([^\]]+)\]/);
  assert.ok(m, 'règle du type son introuvable');
  const ids = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  assert.deepEqual(ids, SONS.map((s) => s.id));
});

test("filtrerSons : tous sans saisie, exacts d'abord, puis début d'écriture ou de mot-exemple", () => {
  assert.equal(filtrerSons('').length, SONS.length);
  assert.deepEqual(filtrerSons('ḥa'), [{ son: 'ḥ', voyelle: 'a' }]);
  assert.deepEqual(filtrerSons('cl'), [{ son: 'k', voyelle: null }], 'début de « clavier »');
  assert.equal(filtrerSons('k')[0].son, 'k');
  assert.deepEqual(filtrerSons('§§'), []);
});

test("syllabesDuSon : 7 lignes, total = somme ; rien pour un son absent de l'arabe", () => {
  const index = JSON.parse(readFileSync(new URL('../donnees/syllabes.json', import.meta.url), 'utf8'));
  const { lignes, total } = syllabesDuSon('ḥ', index);
  assert.deepEqual(lignes.map((l) => l.cle), ['حَ', 'حَا', 'حِ', 'حِي', 'حُ', 'حُو', 'حْ']);
  assert.equal(total, lignes.reduce((s, l) => s + l.n, 0));
  const tous = SONS.filter((s) => s.arabe !== false).reduce((s, x) => s + syllabesDuSon(x.id, index).total, 0);
  assert.equal(tous, index.syllabes, 'chaque syllabe prononcée appartient à un son');
  assert.deepEqual(syllabesDuSon('p', index), { lignes: [], total: 0 });
});

test("motDecoupe : le mot se recompose à l'identique, la syllabe cherchée est repérée", () => {
  for (const mot of ['ٱلرَّحْمَٰنِ', 'كِتَٰبٌ', 'سَمِيعٌۢ', 'قَالُوا۟', 'ٱللَّهِ', 'رَبِّ']) {
    assert.equal(motDecoupe(mot).map((x) => x.ar).join(''), mot, mot);
  }
  const d = motDecoupe('رَبِّ', 'بِ');
  assert.deepEqual(d.map((x) => [x.din, x.cible]), [['ra', false], ['b', false], ['bi', true]]);
});

test('occurrencesDansSourate et lettresFrancaisesDuSon', () => {
  const fatiha = lire(1);
  const occ = occurrencesDansSourate(fatiha, 'حِي');
  assert.deepEqual(occ.map((o) => o.ref), ['1:1:4', '1:3:2']);
  assert.deepEqual(lettresFrancaisesDuSon('s'), ['c', 's']);
  assert.deepEqual(lettresFrancaisesDuSon('ž'), ['g', 'j']);
  assert.deepEqual(lettresFrancaisesDuSon('ʿ'), []);
});
