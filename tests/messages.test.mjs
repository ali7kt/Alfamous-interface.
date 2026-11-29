// Messagerie Contact : logique pure (src/js/messages-outils.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  verifierMessage, verifierReponse, estNonLu, dansOnglet, messageModifiable, reponseModifiable, signature, texteFiltre,
  parActivite,
} from '../src/js/messages-outils.js';

test('verifierMessage : public, anonyme, objet et texte ; brouillon plus souple', () => {
  assert.equal(verifierMessage({ objet: 'O', texte: 'T', a: 1, anonyme: false }), '');
  assert.match(verifierMessage({ objet: 'O', texte: 'T', a: 1, anonyme: true }), /anonyme/);
  assert.equal(verifierMessage({ objet: 'O', texte: 'T', a: 0, anonyme: true }), '');
  assert.match(verifierMessage({ objet: 'O', texte: 'T', a: 4, anonyme: false }), /qui/);
  assert.match(verifierMessage({ objet: ' ', texte: 'T', a: 1, anonyme: false }), /objet/);
  assert.match(verifierMessage({ objet: 'O', texte: '', a: 1, anonyme: false }), /Écrivez/);
  assert.match(verifierMessage({ objet: 'x'.repeat(141), texte: 'T', a: 1, anonyme: false }), /140/);
  assert.equal(verifierMessage({ objet: '', texte: 'début', a: 2, anonyme: false }, { brouillon: true }), '');
  assert.match(verifierMessage({ objet: '', texte: '', a: 2, anonyme: false }, { brouillon: true }), /vide/);
  assert.equal(verifierReponse('ok'), '');
  assert.match(verifierReponse('  '), /Écrivez/);
});

test('estNonLu : activité plus récente que la première visite et la dernière ouverture', () => {
  const lus = { depuis: 100, vus: { m1: 300 } };
  assert.equal(estNonLu({ id: 'm1', activiteLe: 250 }, lus), false); // ouvert après
  assert.equal(estNonLu({ id: 'm1', activiteLe: 400 }, lus), true); // nouvelle réponse
  assert.equal(estNonLu({ id: 'm2', activiteLe: 50 }, lus), false); // avant la première visite
  assert.equal(estNonLu({ id: 'm2', activiteLe: 150 }, lus), true);
  assert.equal(estNonLu({ id: 'm2', activiteLe: 150 }, null), false); // première visite : rien de non lu
  assert.equal(estNonLu({ id: 'b', brouillon: true, modifieLe: 500 }, lus), false);
  assert.equal(estNonLu({ id: 'm3', activiteLe: { toMillis: () => 200 } }, { depuis: { toMillis: () => 100 }, vus: {} }), true);
});

test('dansOnglet : réception, envois, répondus, signalés', () => {
  const mien = (m) => m.moi === true;
  const ctx = { lus: null, mien };
  const autre = { nbReponses: 0, nbReponsesAutrui: 0 };
  const moiSansRep = { moi: true, nbReponses: 1, nbReponsesAutrui: 0 };
  const moiRepondu = { moi: true, nbReponses: 2, nbReponsesAutrui: 1 };
  const brouillon = { moi: true, brouillon: true };
  assert.equal(dansOnglet('reception', autre, ctx), true);
  assert.equal(dansOnglet('reception', moiSansRep, ctx), false);
  assert.equal(dansOnglet('reception', moiRepondu, ctx), true);
  assert.equal(dansOnglet('reception', brouillon, ctx), false);
  assert.equal(dansOnglet('envois', brouillon, ctx), true);
  assert.equal(dansOnglet('envois', autre, ctx), false);
  assert.equal(dansOnglet('repondus', moiSansRep, ctx), true);
  assert.equal(dansOnglet('repondus', autre, ctx), false);
  assert.equal(dansOnglet('signales', { nbSignalements: 2 }, ctx), true);
  assert.equal(dansOnglet('tous', brouillon, ctx), true);
});

test('modifiable : message sans réponse ; réponse tant qu\'elle est la dernière', () => {
  assert.equal(messageModifiable({ nbReponses: 0 }, true), true);
  assert.equal(messageModifiable({ nbReponses: 1 }, true), false);
  assert.equal(messageModifiable({ nbReponses: 0 }, false), false);
  assert.equal(messageModifiable({ nbReponses: 0, masque: { par: 'x' } }, true), false);
  assert.equal(reponseModifiable({ id: '3' }, { numDerniere: 3 }, true), true);
  assert.equal(reponseModifiable({ id: '2' }, { numDerniere: 3 }, true), false);
  assert.equal(reponseModifiable({ id: '3' }, { numDerniere: 3 }, false), false);
});

test('signature, filtre et tri', () => {
  assert.equal(signature({ anonyme: true }), 'Anonyme');
  assert.equal(signature({ anonyme: true }, { reponse: true }), 'Anonyme (auteur du message)');
  assert.equal(signature({ anonyme: false, auteurNom: 'Yacine' }), 'Yacine');
  const t = texteFiltre({ auteurNom: 'Yacine', objet: 'ṣabr', texte: 'constance' }, [{ auteurNom: 'Karim', texte: 'endurance' }]);
  assert.match(t, /Yacine/); assert.match(t, /Karim/); assert.match(t, /endurance/);
  const l = [{ id: 'a', activiteLe: 1 }, { id: 'b', activiteLe: 3 }, { id: 'c', brouillon: true, modifieLe: 2 }].sort(parActivite);
  assert.deepEqual(l.map((x) => x.id), ['b', 'c', 'a']);
});
