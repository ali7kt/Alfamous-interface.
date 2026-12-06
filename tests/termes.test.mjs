// Tests du menu des termes (commandes selon le terme) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandesTerme, versArabeRecherche } from '../src/js/termes-outils.js';

const acts = (t, o) => commandesTerme(t, o).map((c) => c.act);

test('mot d\'un verset : écouter, rechercher, fiche, racine, enregistrer (membre), copier', () => {
  assert.deepEqual(acts('بِسْمِ', { ref: '1:1:0', membre: true }), ['ecouter', 'chercher', 'fiche', 'racine', 'enregistrer', 'copier']);
  assert.deepEqual(acts('بِسْمِ', { ref: '1:1:0' }), ['ecouter', 'chercher', 'fiche', 'racine', 'copier'], 'visiteur : pas d\'enregistrement');
  assert.deepEqual(acts('بِسْمِ'), ['ecouter', 'chercher', 'copier'], 'mot hors verset : ni fiche ni racine');
});

test('syllabe arabe : fiche du son ; plusieurs mots : rechercher ces mots', () => {
  assert.deepEqual(acts('بَ', { membre: true }), ['ecouter', 'son', 'enregistrer', 'copier']);
  assert.equal(commandesTerme('بِسْمِ ٱللَّهِ').find((c) => c.act === 'chercher').libelle, '🔍 Rechercher ces mots');
});

test('latin : rechercher, et chercher en arabe sans les voyelles', () => {
  assert.deepEqual(acts('kitab'), ['ecouter', 'chercher', 'chercher-ar', 'copier']);
  assert.equal(versArabeRecherche('kitab'), 'كتب');
  assert.equal(versArabeRecherche('rahma'), 'رحم');
  assert.match(commandesTerme('kitab').find((c) => c.act === 'chercher-ar').libelle, /كتب/);
  assert.deepEqual(commandesTerme('  '), []);
});

test('long passage (plus de 40 caractères) : le menu reste, avec Écouter et Copier', () => {
  const long = 'إِنَّا هَدَيْنَـٰهُ ٱلسَّبِيلَ إِمَّا شَاكِرًا وَإِمَّا كَفُورًا';
  assert.ok([...long].length > 40);
  assert.deepEqual(acts(long, { membre: true }), ['ecouter', 'copier']);
  assert.deepEqual(acts('Le choix est donc simple : montrer ce que l\'on a reçu, ou le couvrir.', { membre: true }), ['ecouter', 'copier']);
  assert.deepEqual(acts('x'.repeat(40), { membre: true }).at(-1), 'copier', '40 caractères : menu complet');
  assert.ok(acts('x'.repeat(40), { membre: true }).includes('enregistrer'));
});
