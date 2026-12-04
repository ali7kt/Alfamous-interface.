// Tests des interprétations de versets (fonctions pures) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  idInterpretation, sourceDe, valeurMembre, optionsMenu, trierInterpretations, carteInterpretations, libelleBouton,
} from '../src/js/interpretations-outils.js';

test('identifiant : une interprétation par membre et par verset', () => {
  assert.equal(idInterpretation('2:255', 'abc'), '2-255_abc');
  assert.equal(idInterpretation('112:1', 'U1'), '112-1_U1');
});

test('valeur du menu → source (aucune, Tanzil, membre)', () => {
  assert.equal(sourceDe(''), null);
  assert.equal(sourceDe('m:'), null);
  assert.deepEqual(sourceDe('fr.hamidullah'), { categorie: 'tanzil', id: 'fr.hamidullah' });
  assert.deepEqual(sourceDe(valeurMembre('abc')), { categorie: 'alfamous', uid: 'abc' });
});

test('menu de l\'en-tête : No Comment, groupes Tanzil et Alfamous, vous en premier', () => {
  const html = optionsMenu(
    [{ id: 'fr.hamidullah', nom: 'Muhammad Hamidullah', langue: 'fr' }],
    [{ uid: 'b', nom: 'Zoé' }, { uid: 'a', nom: 'Amha <x>' }, { uid: 'moi', nom: 'Moi' }],
    'moi',
  );
  assert.match(html, /^<option value="">No Comment<\/option>/);
  assert.match(html, /<optgroup label="Tanzil"><option value="fr.hamidullah">Muhammad Hamidullah \(fr\)<\/option><\/optgroup>/);
  const alfamous = html.slice(html.indexOf('label="Alfamous"'));
  assert.ok(alfamous.indexOf('Moi (vous)') < alfamous.indexOf('Amha') && alfamous.indexOf('Amha') < alfamous.indexOf('Zoé'));
  assert.match(html, /Amha &lt;x&gt;/);
  assert.doesNotMatch(optionsMenu([], []), /optgroup/);
});

test('ordre des interprétations : la vôtre, celle de l\'en-tête, puis par nom', () => {
  const l = [{ auteurUid: 'c', auteurNom: 'Élie' }, { auteurUid: 'b', auteurNom: 'Bruno' }, { auteurUid: 'moi', auteurNom: 'Zed' }, { auteurUid: 'x', auteurNom: 'Ali' }];
  assert.deepEqual(trierInterpretations(l, 'moi', 'c').map((x) => x.auteurUid), ['moi', 'c', 'x', 'b']);
  assert.deepEqual(trierInterpretations(l).map((x) => x.auteurNom), ['Ali', 'Bruno', 'Élie', 'Zed']);
});

test('carte d\'un membre : masquées et vides exclues', () => {
  const carte = carteInterpretations([
    { cle: '1:1', texte: 'Au nom' }, { cle: '1:2', texte: '', masque: { par: 'm' } }, { cle: '1:3', texte: '' },
  ]);
  assert.deepEqual([...carte], [['1:1', 'Au nom']]);
});

test('libellé du bouton sous le verset', () => {
  assert.deepEqual(libelleBouton(undefined), { long: 'Interprétations', court: '' });
  assert.deepEqual(libelleBouton(0), { long: 'Interpréter', court: '' });
  assert.deepEqual(libelleBouton(1), { long: '1 interprétation', court: '1' });
  assert.deepEqual(libelleBouton(3), { long: '3 interprétations', court: '3' });
  assert.equal(libelleBouton(3, true).long, 'Fermer');
});
