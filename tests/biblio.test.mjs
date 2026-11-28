// Biblio : fonctions pures (src/js/biblio-outils.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyserLiens, liensEnTexte, cibleLien, verifierRessource, memeContenu, domaine, LIMITES_BIBLIO,
} from '../src/js/biblio-outils.js';

const RESUME = 'x'.repeat(LIMITES_BIBLIO.resumeMin);
const valide = { url: 'https://archive.org/details/x', titre: 'Titre', type: 'livre', langue: 'fr', auteurs: '', annee: '', resume: RESUME, utilite: '' };

test('analyserLiens : versets, racines (mot arabe ou r:), lexique (l:, lexique: ou texte latin), doublons retirés', () => {
  assert.deepEqual(analyserLiens('2:153 · صبر · 103:3, r:رحم ; lexique:sabr\nl:نور · 2:153'),
    ['2:153', 'r:صبر', '103:3', 'r:رحم', 'l:sabr', 'l:نور']);
  assert.deepEqual(analyserLiens('صَبَرَ'), ['r:صبر'], 'voyelles retirées');
  assert.deepEqual(analyserLiens(' 002 : 07 '), ['2:7']);
  assert.deepEqual(analyserLiens(''), []);
  assert.equal(analyserLiens(Array.from({ length: 30 }, (_, i) => `1:${i + 1}`).join(',')).length, LIMITES_BIBLIO.liens);
});

test('liensEnTexte relit ce qu\'analyserLiens a produit', () => {
  const l = ['2:153', 'r:صبر', 'l:sabr'];
  assert.equal(liensEnTexte(l), '2:153 · صبر · lexique:sabr');
  assert.deepEqual(analyserLiens(liensEnTexte(l)), l);
});

test('cibleLien : adresse de recherche ou du lexique', () => {
  assert.equal(cibleLien('2:153').href, '#/q/2%3A153');
  assert.equal(cibleLien('r:صبر').href, `#/q/${encodeURIComponent('r:صبر')}`);
  assert.equal(cibleLien('r:صبر').libelle, 'racine');
  assert.equal(cibleLien('l:sabr').href, '#/lexique/sabr');
});

test('verifierRessource : https, type, langue, résumé de 300 caractères au moins', () => {
  assert.equal(verifierRessource(valide), '');
  assert.match(verifierRessource({ ...valide, url: 'http://x.org' }), /https/);
  assert.match(verifierRessource({ ...valide, url: 'https://a b' }), /https/);
  assert.match(verifierRessource({ ...valide, type: 'film' }), /type/);
  assert.match(verifierRessource({ ...valide, langue: '' }), /langue/);
  assert.match(verifierRessource({ ...valide, resume: 'court' }), /5 \/ 300/);
  assert.match(verifierRessource({ ...valide, titre: '' }), /titre/i);
});

test('memeContenu et domaine', () => {
  assert.ok(memeContenu({ ...valide, liens: ['2:1'], statut: 'proposee' }, { ...valide, liens: ['2:1'], statut: 'publiee' }));
  assert.ok(!memeContenu({ ...valide, liens: ['2:1'] }, { ...valide, liens: [] }));
  assert.equal(domaine('https://www.archive.org/details/x'), 'archive.org');
  assert.equal(domaine('pas une adresse'), '');
});
