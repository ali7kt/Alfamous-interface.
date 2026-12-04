// Tests de la préparation de l'import des interprétations (chantier Tafsir 3) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  auteurDuFichier, suffixe, lireControle, preparerAuteur, commentairesRemplaces, idRendu, dateDuJour,
} from '../scripts/lib/import-interpretations.mjs';

const nbVersets = (s) => ({ 1: 7, 2: 286 }[s] || 0);
const q = (x) => `"${String(x).replace(/"/g, '""')}"`;
const ligne = (...c) => c.map(q).join(';');
const CONTROLE = '﻿' + [
  ligne('verset', 'retenu', 'source', 'date', 'complet', 'couverture %', 'remarque', 'titre', 'adresse', 'texte', 'texte arabe du verset'),
  ligne('1:1', 'oui', 'classeur', '2024-09-13', 'oui', '', '', 'Commentaire du classeur', '', 'Au nom d’Allah,  le Sage', 'ar'),
  ligne('1:2', 'oui', 'article', '2025-04-24', 'oui', '91', '', 'Titre « A »', '/2025/04/a.html', 'Louange à Allah', 'ar'),
  ligne('1:2', 'non', 'classeur', '2024-01-01', 'oui', '', '', 'Commentaire du classeur', '', 'Ancienne louange', 'ar'),
  ligne('1:3', 'non', 'article', '2025-05-20', 'non', '8', 'citation partielle', 'Titre B', '/2025/05/b.html', '→ Sensé comme « x »', 'ar'),
  ligne('1:4', 'oui', 'classeur', '', 'oui', '', '', 'Commentaire du classeur', '', 'Maître du Jour', 'ar'),
].join('\r\n') + '\r\n';
const TXT = '# entête\n1|1|Au nom d’Allah, le Sage\n1|2|Louange à Allah\n1|4|Maître du Jour (corrigé)\n';

test('auteur tiré du nom du fichier', () => {
  assert.equal(auteurDuFichier('Interpretations-Amha-Nathali.txt'), 'Amha Nathali');
  assert.equal(auteurDuFichier('controle-Amha-Nathali.csv'), null);
  assert.equal(suffixe('Afrukh Ifereles'), 'Afrukh-Ifereles');
});

test('fiche de contrôle lue (BOM, « ; », guillemets)', () => {
  const c = lireControle(CONTROLE);
  assert.equal(c.length, 5);
  assert.deepEqual([c[1].cle, c[1].retenu, c[1].source, c[1].titre, c[1].adresse], ['1:2', true, 'article', 'Titre « A »', '/2025/04/a.html']);
  assert.throws(() => lireControle('a;b\n1;2\n'), /colonne « verset »/);
});

test('préparation : interprétations datées, commentaires à supprimer, rendus des articles', () => {
  const p = preparerAuteur({ txt: TXT, controle: lireControle(CONTROLE), nbVersets });
  assert.deepEqual(p.interpretations.map((x) => [x.cle, x.origine]), [['1:1', 'classeur'], ['1:2', 'article'], ['1:4', 'classeur']]);
  assert.equal(p.interpretations[0].creeLe.toISOString(), '2024-09-13T16:00:00.000Z'); // midi à Montréal (HAE)
  assert.equal(p.interpretations[2].creeLe, null); // date absente : heure de l'import
  assert.deepEqual(p.modifiees, ['1:4']);
  // Seules les lignes retenues venant du classeur : le texte d'origine sert à retrouver le commentaire.
  assert.deepEqual(p.aSupprimer, [{ cle: '1:1', texte: 'Au nom d’Allah, le Sage' }, { cle: '1:4', texte: 'Maître du Jour' }]);
  // Tous les rendus des articles, complets ou non.
  assert.deepEqual(p.rendus.map((r) => [r.cle, r.id]), [['1:2', idRendu('1:2', '/2025/04/a.html')], ['1:3', idRendu('1:3', '/2025/05/b.html')]]);
  assert.match(p.rendus[0].id, /^imp-r-1-2-[0-9a-f]{10}$/);
});

test('commentaires remplacés : même auteur, même verset, même texte (espaces et retours à la ligne près)', () => {
  const ids = commentairesRemplaces([{ cle: '1:1', texte: 'Au nom d’Allah, le Sage' }], [
    { id: 'imp-v-1-1-0', type: 'verset', cle: '1:1', auteurNom: 'Amha Nathali', texte: 'Au nom d’Allah,\n  le Sage ' },
    { id: 'imp-v-1-1-1', type: 'verset', cle: '1:1', auteurNom: 'Amha Nathali', texte: 'Autre remarque' },
    { id: 'imp-v-1-1-2', type: 'verset', cle: '1:1', auteurNom: 'Afrukh Ifereles', texte: 'Au nom d’Allah, le Sage' },
    { id: 'imp-l-x-0', type: 'lexique', cle: '1:1', auteurNom: 'Amha Nathali', texte: 'Au nom d’Allah, le Sage' },
  ], 'Amha Nathali');
  assert.deepEqual(ids, ['imp-v-1-1-0']);
});

test('dates de la fiche', () => {
  assert.equal(dateDuJour('2024-01-15').toISOString(), '2024-01-15T17:00:00.000Z'); // HNE
  assert.equal(dateDuJour(''), null);
  assert.equal(dateDuJour('15/01/2024'), null);
});
