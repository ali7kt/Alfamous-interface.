// Tests de la liste Tafsir et de l'adresse de la fiche du verset (chantier Tafsir 4) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleFiche, lienFiche, LISTE_VERSETS, versetsInterpretes, filtrerVersetsTafsir } from '../src/js/interpretations-outils.js';
import { plier } from '../src/js/surligner.js';

const d = (cle, uid, nom, texte, cree, extra = {}) => ({ cle, auteurUid: uid, auteurNom: nom, texte, creeLe: new Date(cree), modifieLe: null, masque: null, ...extra });
const DOCS = [
  d('112:1', 'a', 'Amha Nathali', 'Dis : il est l\'unique.', '2026-01-10'),
  d('2:255', 'a', 'Amha Nathali', 'Le Trône embrasse les cieux.', '2026-01-05'),
  d('112:1', 'b', 'Afrukh Ifereles', 'Dis : Il est Un, sans pareil.', '2026-02-01'),
  d('1:1', 'b', 'Afrukh Ifereles', 'Au nom de Dieu, le Bienveillant.', '2025-12-01', { modifieLe: new Date('2026-03-01') }),
  d('2:2', 'c', 'Modo', '', '2026-01-01', { masque: { par: 'm' } }),
];

test('fiche : adresse lue et construite', () => {
  assert.equal(cleFiche('#/tafsir/2:255'), '2:255');
  assert.equal(cleFiche('#/tafsir/2.255'), '2:255');
  assert.equal(cleFiche('#/tafsir/002:007/'), '2:7');
  assert.equal(cleFiche('#/tafsir'), null);
  assert.equal(cleFiche(LISTE_VERSETS), null); // la liste des versets n'est pas une fiche
  assert.equal(LISTE_VERSETS, '#/tafsir/versets');
  assert.equal(cleFiche('#/tafsir/2'), null);
  assert.equal(cleFiche('#/tafsir/abc'), null);
  assert.equal(lienFiche('2:255'), '#/tafsir/2:255');
});

test('liste : une ligne par verset, ordre du Coran, auteurs du plus récent au plus ancien', () => {
  const l = versetsInterpretes(DOCS);
  assert.deepEqual(l.map((x) => x.cle), ['1:1', '2:255', '112:1']);
  assert.deepEqual(l[2].auteurs.map((a) => a.nom), ['Afrukh Ifereles', 'Amha Nathali']);
  assert.equal(l[2].le, new Date('2026-02-01').getTime());
  assert.equal(l[0].le, new Date('2026-03-01').getTime(), 'la modification compte comme date');
});

test('liste : masquées seulement pour un modérateur ; ordre « plus récentes »', () => {
  assert.equal(versetsInterpretes(DOCS).some((x) => x.cle === '2:2'), false);
  const m = versetsInterpretes(DOCS, { voirMasquees: true });
  assert.equal(m.find((x) => x.cle === '2:2').auteurs[0].masque, true);
  assert.deepEqual(versetsInterpretes(DOCS, { ordre: 'recent' }).map((x) => x.cle), ['1:1', '112:1', '2:255']);
});

test('liste : documents vides ou sans clé ignorés', () => {
  assert.deepEqual(versetsInterpretes([{ texte: 'x' }, d('3:1', 'a', 'A', '', '2026-01-01')]), []);
});

test('filtre : sourate, verset, nom de sourate, auteur et texte (sans accents)', () => {
  const l = versetsInterpretes(DOCS);
  const noms = { 1: 'Al-Fātiḥa', 2: 'Al-Baqara', 112: 'Al-Iḫlāṣ' };
  const f = (q) => filtrerVersetsTafsir(l, q, { nomSourate: (s) => noms[s], plier }).map((x) => x.cle);
  assert.deepEqual(f(''), ['1:1', '2:255', '112:1']);
  assert.deepEqual(f('2'), ['2:255']);
  assert.deepEqual(f('112:1'), ['112:1']);
  assert.deepEqual(f('112.1'), ['112:1']);
  assert.deepEqual(f('2:7'), []);
  assert.deepEqual(f('fatiha'), ['1:1']);
  assert.deepEqual(f('afrukh'), ['1:1', '112:1']);
  assert.deepEqual(f('TRONE'), ['2:255']);
});

test('racines du verset : ordre du verset, sans doublon, mots et sens', async () => {
  const { racinesDuVerset } = await import('../src/js/lexique-outils.js');
  const r = racinesDuVerset(['قول', '', 'الله', 'قول'], [['qul', 'قول', 'قُلْ', 'Dis'], ['wa', '', 'وَ', 'et'], ['allāhu', 'الله', 'ٱللَّهُ', 'Dieu'], ['qāla', 'قول', 'قَالَ', 'il dit']]);
  assert.deepEqual(r.map((x) => x.racine), ['قول', 'الله']);
  assert.deepEqual(r[0].mots, [{ ar: 'قُلْ', sens: 'Dis' }, { ar: 'قَالَ', sens: 'il dit' }]);
  assert.deepEqual(racinesDuVerset(['أحد'], null), [{ racine: 'أحد', mots: [] }]);
  assert.deepEqual(racinesDuVerset(undefined), []);
});

test('lexique : entrée « à étudier » quand aucune interprétation visible n\'a de texte', async () => {
  const { grouperEntrees } = await import('../src/js/lexique-outils.js');
  const d = (cle, texte, j, masque = null) => ({ cle, texte, creeLe: new Date(2026, 0, j), masque });
  const [a, b, c] = grouperEntrees([
    d('خوف', '', 1), d('صبر', '', 3), d('صبر', 'Endurer', 2), d('نفس', '', 1, { par: 'm' }),
  ]).sort((x, y) => x.cle.localeCompare(y.cle, 'ar'));
  assert.equal(a.cle, 'خوف'); assert.equal(a.aEtudier, true); assert.equal(a.derniere.texte, '');
  assert.equal(b.cle, 'صبر'); assert.equal(b.aEtudier, false); assert.equal(b.derniere.texte, 'Endurer', 'l\'extrait prend celle qui a un texte');
  assert.equal(c.cle, 'نفس'); assert.equal(c.aEtudier, false, 'masquée seulement : pas « à étudier »');
});

test('verset à interpréter : filtre « 3:5 » ou « 3.5 » absent de la liste', async () => {
  const { versetAInterpreter } = await import('../src/js/interpretations-outils.js');
  const nb = (s) => ({ 2: 286, 3: 200 })[s] || 0;
  const liste = [{ cle: '2:255' }];
  assert.equal(versetAInterpreter('3.5', liste, nb), '3:5');
  assert.equal(versetAInterpreter(' 3 : 5 ', liste, nb), '3:5');
  assert.equal(versetAInterpreter('2:255', liste, nb), null);
  assert.equal(versetAInterpreter('3:201', liste, nb), null);
  assert.equal(versetAInterpreter('3', liste, nb), null);
  assert.equal(versetAInterpreter('patience', liste, nb), null);
});
