// Mot à mot des versets absents de la feuille 22 (donnees/complements-mots.json, scripts/lib/complements-mots.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { completerMots } from '../scripts/lib/complements-mots.mjs';

const lire = (c) => JSON.parse(readFileSync(new URL(`../${c}`, import.meta.url), 'utf8'));
const complements = lire('donnees/complements-mots.json');
const texte9 = lire('donnees/texte/009.json');

test('complements-mots.json : mêmes mots que le texte du verset, racine et sens pour chacun', () => {
  const mots = new Map();
  const { ajoutes } = completerMots(complements, mots, new Map([[9, texte9]]));
  assert.deepEqual(ajoutes, ['9:128', '9:129']);
  for (const [cle, liste] of Object.entries(complements.versets)) {
    for (const [racine, ar, sens] of liste) assert.ok(racine && ar && sens, `${cle} : ${ar}`);
  }
  // [translittération, racine, arabe, sens], comme la feuille 22.
  assert.deepEqual(mots.get(9)[129][6], ['ilāha', 'أله', 'إِلَٰهَ', 'dieu / divinité']);
});

test('un verset déjà dans la feuille 22 n\'est jamais remplacé', () => {
  const classeur = [['laqad', 'قد', 'لَقَدْ', 'du classeur']];
  const mots = new Map([[9, { 128: classeur }]]);
  const { ajoutes, ignores } = completerMots(complements, mots, new Map([[9, texte9]]));
  assert.deepEqual(ignores, ['9:128']);
  assert.deepEqual(ajoutes, ['9:129']);
  assert.equal(mots.get(9)[128], classeur);
});

test('un complément qui ne correspond pas au texte du verset est refusé', () => {
  const faux = { versets: { '9:128': complements.versets['9:128'].slice(1) } };
  assert.throws(() => completerMots(faux, new Map(), new Map([[9, texte9]])), /ne correspond pas/);
});

test('mots/009.json va jusqu\'au dernier verset de la sourate 9', () => {
  const mots9 = lire('donnees/mots/009.json');
  assert.equal(texte9.versets.length, 129);
  for (const v of [128, 129]) {
    assert.equal(mots9.versets[v].length, texte9.versets.find((x) => x.v === v).ar.split(/\s+/).length, `9:${v}`);
  }
});
