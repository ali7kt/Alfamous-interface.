// Journal des clics (chantier 3) : fonctions pures du serveur et du navigateur. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  analyserCle, validerDemande, comptable, recherchePubliable, normaliserRecherche, NB_VERSETS,
} from '../functions/clics-outils.js';
import { abreger, nombreComplet, libelleCompteur, cleRecherche, requeteDeCle, versetsComptes } from '../src/js/clics-outils.js';
import { analyserRequete } from '../src/js/recherche.js';

const NBSP = ' ';

test('grands nombres abrégés : 999 · 1,2 k · 12 k · 3,4 M · 1,2 Md (tronqués, jamais arrondis vers le haut)', () => {
  assert.equal(abreger(0), '0');
  assert.equal(abreger(999), '999');
  assert.equal(abreger(1000), `1${NBSP}k`);
  assert.equal(abreger(1234), `1,2${NBSP}k`);
  assert.equal(abreger(1299), `1,2${NBSP}k`);
  assert.equal(abreger(9999), `9,9${NBSP}k`);
  assert.equal(abreger(12345), `12${NBSP}k`);
  assert.equal(abreger(999999), `999${NBSP}k`);
  assert.equal(abreger(3_456_789), `3,4${NBSP}M`);
  assert.equal(abreger(1_200_000_000), `1,2${NBSP}Md`);
  assert.equal(abreger(undefined), '0');
  assert.equal(abreger(-5), '0');
});

test('infobulle : nombre complet et ce qui est mesuré', () => {
  assert.match(nombreComplet(1234), /^1\s234$/);
  assert.match(libelleCompteur('article:x', 1234), /^1\s234 lectures$/);
  assert.equal(libelleCompteur('article:x', 1), '1 lecture');
  assert.equal(libelleCompteur('fil:x', 2), '2 ouvertures');
  assert.equal(libelleCompteur('profil:x', 3), '3 visites');
  assert.equal(libelleCompteur('verset:2:255', 4), '4 consultations');
  assert.equal(libelleCompteur('recherche:r:صوم', 5), '5 recherches');
});

test('nombre de versets par sourate : identique à donnees/sourates.json (6 236 versets)', () => {
  const sourates = JSON.parse(readFileSync('donnees/sourates.json', 'utf8'));
  assert.deepEqual(NB_VERSETS, sourates.map((x) => x.versets));
  assert.equal(NB_VERSETS.reduce((a, b) => a + b, 0), 6236);
});

test('clés valides : article, fil, profil, verset, recherche', () => {
  assert.deepEqual(analyserCle('article:abc_D-9'), { type: 'article', cle: 'article:abc_D-9', id: 'article-abc_D-9' });
  assert.equal(analyserCle('fil:Xy12').id, 'fil-Xy12');
  assert.equal(analyserCle('profil:uidABC').id, 'profil-uidABC');
  assert.deepEqual(analyserCle('verset:2:255'), { type: 'verset', cle: 'verset:2:255', id: 'verset-2-255' });
  assert.equal(analyserCle('verset:114:6').id, 'verset-114-6');
  const r = analyserCle('recherche:  Salat   Prière ');
  assert.equal(r.cle, 'recherche:salat prière');
  assert.match(r.id, /^recherche-[0-9a-f]{32}$/);
  assert.equal(analyserCle('recherche:salat prière').id, r.id, 'même recherche, même compteur');
  assert.notEqual(analyserCle('recherche:r:صوم').id, r.id);
});

test('clés refusées : type inconnu, identifiant douteux, verset inexistant, recherche trop longue', () => {
  for (const c of ['', 'x:1', 'article:', 'article:a/b', 'article:../x', 'fil:a b', 'verset:0:1', 'verset:115:1',
    'verset:1:8', 'verset:2:287', 'verset:2', 'verset:a:b', 'recherche:', 'recherche:   ', `recherche:${'a'.repeat(81)}`,
    'recherche:<script>', 'recherche:a\u0000b', 42, null, {}]) {
    assert.throws(() => analyserCle(c), { code: 'invalid-argument' }, String(c));
  }
});

test('demande : listes bornées, doublons retirés, une clé comptée n\'est pas relue', () => {
  const d = validerDemande({ compter: ['verset:1:1', 'verset:1:1', 'article:a'], lire: ['verset:1:1', 'verset:1:2'] });
  assert.deepEqual(d.compter.map((k) => k.cle), ['verset:1:1', 'article:a']);
  assert.deepEqual(d.lire.map((k) => k.cle), ['verset:1:2']);
  assert.deepEqual(validerDemande({}), { compter: [], lire: [] });
  assert.throws(() => validerDemande({ compter: 'verset:1:1' }), { code: 'invalid-argument' });
  assert.throws(() => validerDemande({ lire: Array.from({ length: 61 }, (_, i) => `verset:2:${i + 1}`) }), { code: 'invalid-argument' });
  assert.throws(() => validerDemande({ compter: Array.from({ length: 11 }, (_, i) => `verset:2:${i + 1}`) }), { code: 'invalid-argument' });
  assert.throws(() => validerDemande({ compter: ['article:a', 'fil:b', 'profil:c', 'biblio:d'] }), { code: 'invalid-argument' });
  assert.throws(() => validerDemande({ compter: ['verset:999:1'] }), { code: 'invalid-argument' });
});

test('tous les objets : entrée du lexique (mot, racine, expression), témoignage, ressource de la Biblio', () => {
  const r = analyserCle('lexique:صوم');
  assert.equal(r.cle, 'lexique:صوم');
  assert.match(r.id, /^lexique-[0-9a-f]{32}$/);
  assert.equal(analyserCle('lexique:  بسم   الله ').cle, 'lexique:بسم الله', 'expression : espaces simples');
  assert.equal(analyserCle('lexique:Salat').cle, 'lexique:Salat', 'clé gardée telle qu\'enregistrée');
  assert.notEqual(analyserCle('lexique:صوم').id, analyserCle('recherche:صوم').id);
  assert.equal(analyserCle('temoignage:abc').id, 'temoignage-abc');
  assert.equal(analyserCle('biblio:xyz').id, 'biblio-xyz');
  for (const c of ['lexique:', `lexique:${'ب'.repeat(201)}`, 'lexique:<b>', 'temoignage:a/b', 'biblio:']) {
    assert.throws(() => analyserCle(c), { code: 'invalid-argument' }, c);
  }
  assert.equal(comptable('lexique', { existe: true }), true);
  assert.equal(comptable('lexique', undefined), false);
  assert.equal(comptable('temoignage', { titre: 't' }), true);
  assert.equal(comptable('temoignage', { masque: { par: 'x' } }), false);
  assert.equal(comptable('biblio', { statut: 'publiee' }), true);
  assert.equal(comptable('biblio', { statut: 'proposee' }), false);
  assert.equal(libelleCompteur('lexique:صوم', 2), '2 consultations');
  assert.equal(libelleCompteur('temoignage:t', 1), '1 lecture');
  assert.equal(libelleCompteur('biblio:b', 3), '3 consultations');
  // Une page : un contenu + sa recherche + une entrée du lexique, au plus 3 objets hors versets.
  assert.equal(validerDemande({ compter: ['article:a', 'recherche:x', 'lexique:صوم'] }).compter.length, 3);
});

test('seuls les contenus publics comptent', () => {
  assert.equal(comptable('verset'), true);
  assert.equal(comptable('recherche'), true);
  assert.equal(comptable('article', { statut: 'publie' }), true);
  assert.equal(comptable('article', { statut: 'brouillon' }), false);
  assert.equal(comptable('article', { statut: 'retire' }), false);
  assert.equal(comptable('article', undefined), false);
  assert.equal(comptable('fil', { publie: true }), true);
  assert.equal(comptable('fil', { publie: true, masque: { par: 'x' } }), false);
  assert.equal(comptable('fil', { publie: false }), false);
  assert.equal(comptable('profil', { nom: 'A' }), true);
  assert.equal(comptable('profil', undefined), false);
});

test('un compteur par commentaire : clé, visibilité, quotas d\'un appel', () => {
  assert.equal(analyserCle('commentaire:Ab12_x').id, 'commentaire-Ab12_x');
  assert.throws(() => analyserCle('commentaire:a/b'), { code: 'invalid-argument' });
  assert.equal(comptable('commentaire', { texte: 't', masque: null }), true);
  assert.equal(comptable('commentaire', { texte: '', masque: { par: 'x' } }), false);
  assert.equal(comptable('commentaire', undefined), false);
  assert.equal(libelleCompteur('commentaire:c', 2), '2 lectures');
  // Une page : 10 versets, 40 commentaires et 3 autres objets au plus par appel.
  const coms = Array.from({ length: 40 }, (_, i) => `commentaire:c${i}`);
  const vers = Array.from({ length: 10 }, (_, i) => `verset:2:${i + 1}`);
  assert.equal(validerDemande({ compter: [...coms, ...vers, 'article:a', 'recherche:x', 'lexique:صوم'] }).compter.length, 53);
  assert.throws(() => validerDemande({ compter: [...coms, 'commentaire:c40'] }), { code: 'invalid-argument' });
});

test('l\'auteur compte aussi (décision de l\'auteur) : plus aucune exclusion côté serveur', async () => {
  const outils = await import('../functions/clics-outils.js');
  assert.equal(outils.estAuteur, undefined);
  const index = readFileSync('functions/index.js', 'utf8');
  assert.doesNotMatch(index, /estAuteur/);
});

test('palmarès : pas d\'adresse ni de numéro dans les recherches publiées', () => {
  assert.equal(recherchePubliable('salat'), true);
  assert.equal(recherchePubliable('r:صوم'), true);
  assert.equal(recherchePubliable('nom@exemple.ca'), false);
  assert.equal(recherchePubliable('https://exemple.ca'), false);
  assert.equal(recherchePubliable('www.exemple'), false);
  assert.equal(recherchePubliable('5145551234'), false);
});

test('clé d\'une recherche : relance la même recherche ; même clé côté navigateur et serveur', () => {
  const racines = new Set(['صوم', 'صلو']);
  const cas = [['صوم', 'recherche:r:صوم'], ['r: صوم  صلو', 'recherche:r:صوم صلو'], ['m:صوم', 'recherche:m:صوم'],
    ['الصلوة', 'recherche:m:الصلوة'], ['Salat  Prière', 'recherche:salat prière']];
  for (const [q, attendu] of cas) {
    const cle = cleRecherche(analyserRequete(q, racines));
    assert.equal(cle, attendu, q);
    assert.equal(analyserCle(cle).cle, cle, `${q} : déjà sous forme canonique`);
    // Relancer la requête redonne la même clé.
    assert.equal(cleRecherche(analyserRequete(requeteDeCle(cle), racines)), cle, `${q} : relance`);
  }
  assert.equal(cleRecherche(analyserRequete('2:255')), null);
  assert.equal(cleRecherche(analyserRequete('p 3')), null);
  assert.equal(normaliserRecherche(' A  b '), 'a b');
});

test('versets comptés : une consultation ciblée seulement (10 versets au plus)', () => {
  assert.deepEqual(versetsComptes(2, 255, 255), ['verset:2:255']);
  assert.deepEqual(versetsComptes(2, 255, 257), ['verset:2:255', 'verset:2:256', 'verset:2:257']);
  assert.equal(versetsComptes(2, 1, 10).length, 10);
  assert.deepEqual(versetsComptes(2, 1, 11), []);
  assert.deepEqual(versetsComptes(2, 5, 3), []);
});
