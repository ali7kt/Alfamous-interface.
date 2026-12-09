// Historique d'annulation de l'éditeur commun (réglage Simple) : src/js/historique-saisie.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerHistorique, raccourci, lireReference, avecEspaces } from '../src/js/historique-saisie.js';

test('frappe continue : une seule étape ; pause : nouvelle étape', () => {
  const h = creerHistorique('');
  h.noter('a', 1, { regrouper: true, maintenant: 1000 });
  h.noter('ab', 2, { regrouper: true, maintenant: 1300 });
  h.noter('abc', 3, { regrouper: true, maintenant: 1600 });
  h.noter('abc d', 5, { regrouper: true, maintenant: 3000 });
  assert.equal(h.annuler().v, 'abc');
  assert.equal(h.annuler().v, '');
  assert.equal(h.annuler(), null);
  assert.equal(h.retablir().v, 'abc');
  assert.equal(h.retablir().v, 'abc d');
  assert.equal(h.retablir(), null);
});

test('collage, mention, Tout effacer : étapes à part, même pendant la frappe', () => {
  const h = creerHistorique('');
  h.noter('Voir', 4, { regrouper: true, maintenant: 1000 });
  h.noter('Voir 2:255 ', 11, { maintenant: 1100 });
  h.noter('Voir 2:255 x', 12, { regrouper: true, maintenant: 1200 });
  h.noter('', 0, { maintenant: 1300 });
  assert.equal(h.annuler().v, 'Voir 2:255 x');
  assert.equal(h.annuler().v, 'Voir 2:255 ');
  assert.equal(h.annuler().v, 'Voir');
});

test('après annuler, une nouvelle frappe efface la suite à rétablir', () => {
  const h = creerHistorique('x');
  h.noter('xy', 2, { maintenant: 1 });
  h.annuler();
  assert.ok(h.peutRetablir());
  h.noter('xz', 2, { regrouper: true, maintenant: 2 });
  assert.ok(!h.peutRetablir());
  assert.equal(h.annuler().v, 'x');
});

test('curseur rendu ; rien de noté si le texte ne change pas ; rebaser', () => {
  const h = creerHistorique('abc');
  assert.equal(h.noter('abc', 1), false);
  h.noter('aXbc', 2);
  h.noter('aXbcd', 5);
  assert.deepEqual([h.annuler().v, h.actuel()], ['aXbc', 'aXbc']);
  h.rebaser('autre');
  assert.ok(!h.peutAnnuler() && !h.peutRetablir());
  assert.equal(h.actuel(), 'autre');
});

test('taille limitée', () => {
  const h = creerHistorique('', { max: 3 });
  for (const v of ['a', 'b', 'c', 'd']) h.noter(v);
  assert.equal(h.annuler().v, 'c');
  assert.equal(h.annuler().v, 'b');
  assert.equal(h.annuler(), null);
});

test('raccourcis : Ctrl+Z, Ctrl+Y, Ctrl+Maj+Z, ⌘Z, ⇧⌘Z ; Alt ignoré', () => {
  assert.equal(raccourci({ ctrlKey: true, key: 'z' }), 'annuler');
  assert.equal(raccourci({ ctrlKey: true, key: 'Z', shiftKey: true }), 'retablir');
  assert.equal(raccourci({ ctrlKey: true, key: 'y' }), 'retablir');
  assert.equal(raccourci({ metaKey: true, key: 'z' }), 'annuler');
  assert.equal(raccourci({ metaKey: true, shiftKey: true, key: 'z' }), 'retablir');
  assert.equal(raccourci({ ctrlKey: true, altKey: true, key: 'z' }), null);
  assert.equal(raccourci({ key: 'z' }), null);
});

test('référence de verset : formats acceptés, versets hors sourate refusés', () => {
  const n = (s) => ({ 1: 7, 2: 286, 112: 4 })[s] || 10;
  assert.equal(lireReference('2:255', n), '2:255');
  assert.equal(lireReference(' 2.255 ', n), '2:255');
  assert.equal(lireReference('2:255-257', n), '2:255-257');
  assert.equal(lireReference('1:8', n), null);
  assert.equal(lireReference('115:1', n), null);
  assert.equal(lireReference('2:257-255', n), null);
  assert.equal(lireReference('112', n), null);
  assert.equal(lireReference('abc', n), null);
});

test('espaces autour de l\'insertion', () => {
  assert.equal(avecEspaces('2:255', 'Voir', ''), ' 2:255 ');
  assert.equal(avecEspaces('2:255', 'Voir ', ' et'), '2:255');
  assert.equal(avecEspaces('2:255', '', ''), '2:255 ');
});
