// Tests des mentions « @Nom » (src/js/mentions-outils.js) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requeteMention, suggestions, insererMention, decouperMentions } from '../src/js/mentions-outils.js';

const NOMS = ['Amina Kaci', 'Amar Ould', 'Amel S.', 'Yanis B.', 'Élise', 'محمد'];

test('mention en cours : après « @ » et au moins une lettre, pas dans une adresse courriel', () => {
  assert.deepEqual(requeteMention('Je rejoins @Am', 14), { debut: 11, requete: 'Am' });
  assert.deepEqual(requeteMention('@Amina K', 8), { debut: 0, requete: 'Amina K' });
  assert.deepEqual(requeteMention('(@ya', 4), { debut: 1, requete: 'ya' });
  assert.equal(requeteMention('Je rejoins @', 12), null);
  assert.equal(requeteMention('écrire à moi@exemple', 20), null);
  assert.equal(requeteMention('@ Am', 4), null);
  assert.equal(requeteMention('@Am\nsuite', 9), null);
  assert.equal(requeteMention(`@${'a'.repeat(41)}`, 42), null);
  // Curseur au milieu : seul le texte avant le curseur compte.
  assert.deepEqual(requeteMention('@Am et la suite', 3), { debut: 0, requete: 'Am' });
});

test('suggestions : début du nom d\'abord, puis début d\'un mot ; sans majuscules ni accents', () => {
  assert.deepEqual(suggestions(NOMS, 'am'), ['Amar Ould', 'Amel S.', 'Amina Kaci']);
  assert.deepEqual(suggestions(NOMS, 'ka'), ['Amina Kaci']);
  assert.deepEqual(suggestions(NOMS, 'elis'), ['Élise']);
  assert.deepEqual(suggestions(NOMS, 'Amina K'), ['Amina Kaci']);
  assert.deepEqual(suggestions(NOMS, 'مح'), ['محمد']);
  assert.deepEqual(suggestions(NOMS, 'zz'), []);
  assert.equal(suggestions(Array.from({ length: 20 }, (_, i) => `Nom ${i}`), 'nom').length, 8);
});

test('insertion : « @req » remplacé par « @Nom » et une espace', () => {
  assert.deepEqual(insererMention('Je rejoins @Am', 11, 14, 'Amina Kaci'), { texte: 'Je rejoins @Amina Kaci ', curseur: 23 });
  assert.deepEqual(insererMention('@Am, merci', 0, 3, 'Amel S.'), { texte: '@Amel S. , merci', curseur: 9 });
  assert.deepEqual(insererMention('@Am merci', 0, 3, 'Amel S.'), { texte: '@Amel S. merci', curseur: 8 });
});

test('affichage : seules les mentions de membres inscrits sont reconnues', () => {
  assert.deepEqual(decouperMentions('Merci @amina kaci, et @Inconnu.', NOMS), [
    { mention: false, t: 'Merci ' }, { mention: true, t: '@amina kaci' }, { mention: false, t: ', et @Inconnu.' },
  ]);
  // Le nom le plus long l'emporte ; un nom suivi d'une lettre n'est pas une mention.
  assert.deepEqual(decouperMentions('@Amina Kaci', ['Amina', 'Amina Kaci']), [{ mention: true, t: '@Amina Kaci' }]);
  assert.deepEqual(decouperMentions('@Aminata', ['Amina']), [{ mention: false, t: '@Aminata' }]);
  assert.deepEqual(decouperMentions('a@Amina', ['Amina']), [{ mention: false, t: 'a@Amina' }]);
  assert.deepEqual(decouperMentions('sans arobase', NOMS), [{ mention: false, t: 'sans arobase' }]);
});
