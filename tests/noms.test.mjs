// Tests des noms affichés (fonctions pures des Cloud Functions nomLibre et changerNom) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validerNom, cleNom, prochainChangement, verifierChangement, revendicationsNom, journalDesNoms, planMigration, NOM_MAX } from '../functions/noms-outils.js';

const JOUR = 24 * 3600 * 1000;

test('nom : nettoyé, refusé s\'il est vide, trop long ou contient @ < >', () => {
  assert.equal(validerNom('  Amina   Kaci '), 'Amina Kaci');
  assert.equal(validerNom('أمينة'), 'أمينة');
  for (const mauvais of [undefined, 3, '', '   ', 'x'.repeat(NOM_MAX + 1), 'a@b', '<b>', 'ligne\u0007']) {
    assert.throws(() => validerNom(mauvais), { code: 'invalid-argument' }, String(mauvais));
  }
  assert.equal(validerNom('x'.repeat(NOM_MAX)).length, NOM_MAX);
});

test('clé de comparaison : sans majuscules, accents ni espaces superflues', () => {
  assert.equal(cleNom('  Amélie   DUPRÉ '), 'amelie dupre');
  assert.equal(cleNom('Amelie Dupre'), cleNom('AMÉLIE  dupré'));
  assert.equal(cleNom('مُحَمَّد'), cleNom('محمد'));
  assert.notEqual(cleNom('Amina K.'), cleNom('Amina K'));
});

test('délai : un changement tous les 30 jours', () => {
  const t0 = Date.UTC(2026, 10, 29, 17);
  assert.equal(prochainChangement(null, t0), null);
  assert.equal(prochainChangement(t0, t0 + 29 * JOUR), t0 + 30 * JOUR);
  assert.equal(prochainChangement(t0, t0 + 30 * JOUR), null);
});

test('changement : premier nom libre ; ensuite délai et nom différent exigés', () => {
  const t0 = Date.UTC(2026, 10, 29, 17);
  // Premier nom (inscription, compte migré sans nom) : jamais limité.
  verifierChangement({ actuel: '', nouveau: 'Amina', depuisMs: t0, maintenantMs: t0 });
  assert.throws(() => verifierChangement({ actuel: 'Amina', nouveau: 'Amina', depuisMs: null, maintenantMs: t0 }), /déjà le vôtre/);
  assert.throws(() => verifierChangement({ actuel: 'Amina', nouveau: 'Amina K.', depuisMs: t0, maintenantMs: t0 + 2 * JOUR }),
    (e) => e.code === 'failed-precondition' && /29 déc\. 2026/.test(e.message));
  verifierChangement({ actuel: 'Amina', nouveau: 'Amina K.', depuisMs: t0, maintenantMs: t0 + 31 * JOUR });
  // Jamais changé depuis l'inscription (depuis = null) : permis tout de suite.
  verifierChangement({ actuel: 'Amina', nouveau: 'amina', depuisMs: null, maintenantMs: t0 });
});

test('revendications : le nom s\'ajoute sans perdre le niveau', () => {
  assert.deepEqual(revendicationsNom({ niveau: 3 }, 'Admin'), { niveau: 3, nom: 'Admin' });
  assert.deepEqual(revendicationsNom(undefined, 'Moi'), { nom: 'Moi' });
  assert.deepEqual(revendicationsNom({ nom: 'Ancien', niveau: 2 }, 'Nouveau'), { nom: 'Nouveau', niveau: 2 });
});

test('journal des noms : une ligne par changement, plus récents en premier', () => {
  const j = journalDesNoms([
    { uid: 'a', nom: 'Amina Kaci', anciens: [{ nom: 'Amina K.', jusqua: 300 }, { nom: 'Amina', jusqua: 100 }] },
    { uid: 'b', nom: 'Yanis', anciens: [{ nom: 'Y.', jusqua: 200 }] },
    { uid: 'c', nom: 'Sans changement', anciens: [] },
  ]);
  assert.deepEqual(j, [
    { le: 300, avant: 'Amina K.', apres: 'Amina Kaci' },
    { le: 200, avant: 'Y.', apres: 'Yanis' },
    { le: 100, avant: 'Amina', apres: 'Amina K.' },
  ]);
});

test('migration : les noms déjà posés d\'abord, puis profil nettoyé, sans doublon', () => {
  const plan = planMigration([
    { uid: 'a', displayName: 'Amina', customClaims: {} },
    { uid: 'b', displayName: 'Ancienne', customClaims: { nom: 'AMINA', niveau: 3 } },
    { uid: 'c', displayName: '  ', email: 'yanis.b@exemple.ca' },
    { uid: 'd', displayName: 'amina' },
    { uid: 'e', displayName: '<b>x@y</b>' },
    { uid: 'f' },
  ]);
  const par = Object.fromEntries(plan.map((p) => [p.uid, p]));
  assert.deepEqual(par.b, { uid: 'b', nom: 'AMINA', cle: 'amina', poser: false });
  assert.equal(par.a.nom, 'Amina (2)');
  assert.equal(par.d.nom, 'amina (3)');
  assert.equal(par.c.nom, 'yanis.b');
  assert.equal(par.e.nom, 'b x y /b');
  assert.equal(par.f.nom, 'Membre');
  assert.ok(plan.filter((p) => p.poser).every((p) => validerNom(p.nom) === p.nom));
});
