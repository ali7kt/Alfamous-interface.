// Tests de l'import et de l'export au format tanzil (chantier Tafsir 3) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lireFichierTanzil, planImport, fichierTanzil, nomFichierTanzil, enLots, uneLigne, comparerCles,
} from '../src/js/interpretations-outils.js';

const nbVersets = (s) => ({ 1: 7, 2: 286, 112: 4 }[s] || 0);

test('lecture : lignes valides, commentaires et lignes vides ignorés, tri par verset', () => {
  const r = lireFichierTanzil('﻿# entête\r\n\r\n112|1|Dis : il est unique.\n1|1| Au nom   d\'Allah \n2|255|Texte | avec barre\n', nbVersets);
  assert.deepEqual(r.entrees.map((e) => e.cle), ['1:1', '2:255', '112:1']);
  assert.equal(r.entrees[0].texte, 'Au nom d\'Allah');
  assert.equal(r.entrees[1].texte, 'Texte | avec barre');
  assert.equal(r.entrees[2].ligne, 3);
  assert.deepEqual(r.erreurs, []);
});

test('lecture : erreurs signalées avec leur ligne', () => {
  const long = 'x'.repeat(4001);
  const r = lireFichierTanzil(`bonjour\n1|8|verset absent\n115|1|sourate absente\n1|2|   \n1|3|${long}\n1|4|bon`, nbVersets);
  assert.deepEqual(r.erreurs.map((e) => [e.ligne, e.raison]), [
    [1, 'format attendu : sourate|verset|texte'],
    [2, 'verset 1:8 inexistant'],
    [3, 'verset 115:1 inexistant'],
    [4, 'texte vide'],
    [5, '4001 caractères (4000 au plus)'],
  ]);
  assert.ok(r.erreurs[4].extrait.length <= 80);
  assert.deepEqual(r.entrees.map((e) => e.cle), ['1:4']);
});

test('lecture : un verset en double, la dernière ligne l\'emporte', () => {
  const r = lireFichierTanzil('1|1|premier\n1|2|autre\n1|1|second', nbVersets);
  assert.equal(r.entrees.find((e) => e.cle === '1:1').texte, 'second');
  assert.deepEqual(r.doublons, [{ cle: '1:1', lignes: [1, 3] }]);
});

test('plan : nouvelles, remplacées, identiques (aux espaces près), masquées', () => {
  const { entrees } = lireFichierTanzil('1|1|a\n1|2|b nouveau\n1|3|c d\n1|4|e', nbVersets);
  const plan = planImport(entrees, [
    { id: '1-2_u', cle: '1:2', texte: 'b ancien', masque: null },
    { id: '1-3_u', cle: '1:3', texte: 'c\n d', masque: null },
    { id: '1-4_u', cle: '1:4', texte: '', masque: { par: 'm' } },
  ]);
  assert.deepEqual(plan.nouvelles.map((e) => e.cle), ['1:1']);
  assert.deepEqual(plan.remplacees.map((e) => [e.cle, e.avant.id]), [['1:2', '1-2_u']]);
  assert.deepEqual(plan.identiques.map((e) => e.cle), ['1:3']);
  assert.deepEqual(plan.masquees.map((e) => e.cle), ['1:4']);
});

test('export : format tanzil, masquées exclues, une ligne par verset, réimportable', () => {
  const txt = fichierTanzil([
    { cle: '112:1', texte: 'Dis :\nil est unique.' },
    { cle: '2:255', texte: 'Le Trône' },
    { cle: '1:1', texte: '', masque: { par: 'm' } },
  ], { nom: 'Amha Nathali', date: '2026-12-04' });
  const lignes = txt.split('\n');
  assert.match(lignes[0], /^# Interprétations de Amha Nathali/);
  assert.match(lignes[1], /2 versets/);
  assert.deepEqual(lignes.slice(2, 4), ['2|255|Le Trône', '112|1|Dis : il est unique.']);
  const relu = lireFichierTanzil(txt, nbVersets);
  assert.deepEqual(relu.entrees.map((e) => e.cle), ['2:255', '112:1']);
  assert.deepEqual(relu.erreurs, []);
});

test('nom du fichier exporté, lots, utilitaires', () => {
  assert.equal(nomFichierTanzil('Amha Nathali'), 'Interpretations-Amha-Nathali.txt');
  assert.equal(nomFichierTanzil('Zoé  d\'Été / x'), 'Interpretations-Zoe-d-Ete-x.txt');
  assert.equal(nomFichierTanzil(''), 'Interpretations-membre.txt');
  assert.deepEqual(enLots([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(enLots([], 3), []);
  assert.equal(uneLigne(' a\r\n\n b  c '), 'a b c');
  assert.deepEqual(['112:1', '2:10', '2:9', '1:7'].sort(comparerCles), ['1:7', '2:9', '2:10', '112:1']);
});
