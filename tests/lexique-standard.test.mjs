// Tests de la page Lexique standardisée (chantier B, 8 déc. 2026) : auteurs, ordre, export et import « clé|texte ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  grouperEntrees, filtrerEntrees, auteursLexique, sienne, lireFichierLexique, planImportLexique, fichierLexique, nomFichierLexique,
} from '../src/js/lexique-outils.js';

const d = (id, cle, uid, nom, texte, cree, extra = {}) => ({ id, cle, auteurUid: uid, auteurNom: nom, texte, creeLe: new Date(cree), modifieLe: null, nbVersions: 1, masque: null, ...extra });
const DEFS = [
  d('1', 'شكر', 'a', 'Amha Nathali', 'Rendre visible le bien reçu', '2026-12-02'),
  d('2', 'بشر', 'a', 'Amha Nathali', 'Mettre à nu', '2026-11-01', { modifieLe: new Date('2026-12-04') }),
  d('3', 'بشر', 'b', 'Meryem', 'Annoncer', '2026-11-20'),
  d('4', 'كفر', 'a', 'Amha Nathali', '', '2026-12-03'),
  d('5', 'ذكر', 'c', 'Modo', '', '2026-10-01', { masque: { par: 'm' } }),
];

test('grouperEntrees : un auteur seulement, ordre alphabétique ou plus récentes, noms et date', () => {
  assert.deepEqual(grouperEntrees(DEFS).map((e) => e.cle), ['بشر', 'ذكر', 'شكر', 'كفر']);
  const recent = grouperEntrees(DEFS, { ordre: 'recent' });
  assert.deepEqual(recent.map((e) => e.cle), ['بشر', 'كفر', 'شكر', 'ذكر'], 'bشر : modifiée le 4 déc.');
  const bsr = recent[0];
  assert.deepEqual(bsr.auteurs, ['Amha Nathali', 'Meryem']);
  assert.equal(bsr.le, new Date('2026-12-04').getTime());
  const mes = grouperEntrees(DEFS, { auteur: 'b' });
  assert.deepEqual(mes.map((e) => [e.cle, e.definitions, e.derniere.texte]), [['بشر', 1, 'Annoncer']]);
  assert.equal(grouperEntrees(DEFS).find((e) => e.cle === 'كفر').aEtudier, true);
});

test('filtrerEntrees : par nom d\'auteur, et seulement dans les textes de l\'auteur choisi', () => {
  const e = grouperEntrees(DEFS);
  assert.deepEqual(filtrerEntrees(e, DEFS, 'meryem').map((x) => x.cle), ['بشر']);
  assert.deepEqual(filtrerEntrees(e, DEFS, 'annoncer', { auteur: 'a' }).map((x) => x.cle), []);
  assert.deepEqual(filtrerEntrees(e, DEFS, 'RECU').map((x) => x.cle), ['شكر'], 'sans accents ni majuscules');
});

test('auteursLexique : vous d\'abord, puis par nom ; masquées exclues', () => {
  assert.deepEqual(auteursLexique(DEFS, 'b'), [{ uid: 'b', nom: 'Meryem' }, { uid: 'a', nom: 'Amha Nathali' }]);
  assert.deepEqual(auteursLexique(DEFS).map((m) => m.uid), ['a', 'b']);
});

test('sienne : la plus récente non masquée du membre, sinon null', () => {
  const avecDouble = [...DEFS, d('6', 'بشر', 'a', 'Amha Nathali', 'Plus récente', '2026-12-05')];
  assert.equal(sienne(avecDouble, 'بشر', 'a').id, '6');
  assert.equal(sienne(DEFS, 'بشر', 'c'), null);
  assert.equal(sienne(DEFS, 'ذكر', 'c'), null, 'masquée');
});

test('lireFichierLexique : clé sans voyelles, texte vide = à étudier, erreurs, doublons, BOM et commentaires', () => {
  const lu = lireFichierLexique('﻿# entête\n\nشَكَرَ|Rendre\nvisible\nكفر|\nsans barre\n|texte sans clé\nبشر | Un \nبشر|Deux\n');
  assert.deepEqual(lu.entrees.map((e) => [e.cle, e.texte]), [['بشر', 'Deux'], ['شكر', 'Rendre'], ['كفر', '']]);
  assert.deepEqual(lu.erreurs.map((e) => [e.ligne, e.raison]), [[4, 'format attendu : clé|texte'], [6, 'format attendu : clé|texte'], [7, 'clé vide']]);
  assert.deepEqual(lu.doublons, [{ cle: 'بشر', lignes: [8, 9] }]);
  const long = lireFichierLexique(`${'ب'.repeat(201)}|x\nبشر|${'a'.repeat(4001)}`);
  assert.equal(long.entrees.length, 0);
  assert.equal(long.erreurs.length, 2);
});

test('planImportLexique : nouvelles, remplacées (la plus récente), identiques, masquées', () => {
  const miennes = [
    d('1', 'شكر', 'a', 'A', 'Rendre visible', '2026-12-02'),
    d('2', 'بشر', 'a', 'A', 'Ancienne', '2026-11-01'),
    d('6', 'بشر', 'a', 'A', 'Récente', '2026-12-05'),
    d('7', 'ذكر', 'a', 'A', '', '2026-10-01', { masque: { par: 'm' } }),
  ];
  const p = planImportLexique([
    { cle: 'شكر', texte: 'Rendre visible' }, { cle: 'بشر', texte: 'Nouveau texte' }, { cle: 'ذكر', texte: 'x' }, { cle: 'نور', texte: '' },
  ], miennes);
  assert.deepEqual(p.nouvelles.map((e) => e.cle), ['نور']);
  assert.deepEqual(p.remplacees.map((e) => [e.cle, e.avant.id]), [['بشر', '6']]);
  assert.deepEqual(p.identiques.map((e) => e.cle), ['شكر']);
  assert.deepEqual(p.masquees.map((e) => e.cle), ['ذكر']);
});

test('fichierLexique → lireFichierLexique : aller-retour identique, à étudier gardé, masquées exclues', () => {
  const miennes = [...DEFS.filter((x) => x.auteurUid === 'a'), d('8', 'بشر', 'a', 'Amha Nathali', 'Plus récente\nsur deux lignes', '2026-12-06')];
  const texte = fichierLexique(miennes, { nom: 'Amha Nathali', date: '2026-12-08' });
  assert.match(texte, /^# Lexique de Amha Nathali/);
  assert.match(texte, /3 entrées/);
  assert.match(texte, /^كفر\|$/m);
  const lu = lireFichierLexique(texte);
  assert.equal(lu.erreurs.length, 0);
  const p = planImportLexique(lu.entrees, miennes);
  assert.equal(p.nouvelles.length + p.remplacees.length, 0, 'réimport : tout est identique');
  assert.equal(p.identiques.length, 3);
  assert.equal(fichierLexique([DEFS[4]], { nom: 'Modo', date: 'x' }).split('\n').filter((l) => l && !l.startsWith('#')).length, 0);
});

test('nomFichierLexique : sans accents ni caractères interdits', () => {
  assert.equal(nomFichierLexique('Amha NathAli'), 'Lexique-Amha-NathAli.txt');
  assert.equal(nomFichierLexique('Éloïse / Ü'), 'Lexique-Eloise-U.txt');
  assert.equal(nomFichierLexique(''), 'Lexique-membre.txt');
});
