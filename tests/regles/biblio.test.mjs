// Règles de Biblio (docs/MODELE-DONNEES.md, docs/DROITS.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel,
  collection, query, where,
} from 'firebase/firestore';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const PROFILS = {
  membre: { uid: 'membre', name: 'Membre Essai', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', name: 'Autre Membre', nom: 'Autre Membre', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'Non Vérifié', nom: 'Non Vérifié', email_verified: false },
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));

const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const CONTENU = {
  titre: 'La patience dans le Coran', type: 'livre', auteurs: 'A. Auteur', langue: 'fr', annee: '2019',
  url: 'https://archive.org/details/essai', resume: 'r'.repeat(300), utilite: '', liens: ['2:153', 'r:صبر'],
};
const nouvelle = (p, extra = {}) => ({
  ...CONTENU, gratuit: true, statut: 'proposee', motifRefus: '', proposeParUid: PROFILS[p].uid, proposeParNom: PROFILS[p].name,
  valideParNom: '', valideLe: null, creeLe: serverTimestamp(), modifieLe: null, nbVersions: 1, ...extra,
});
const proposer = (p, id, data) => {
  const d = db(p);
  return lotAvecLimite(d, PROFILS[p].uid, (b) => b.set(doc(d, `biblio/${id}`), data));
};
// Fiche existante proposée par « membre ».
async function existante(id = 'b1', extra = {}) {
  const data = { ...nouvelle('membre'), creeLe: T0, ...extra };
  await semer(`biblio/${id}`, data);
  return data;
}
function modifier(p, id, avant, changements) {
  const d = db(p);
  const b = writeBatch(d);
  const ancien = Object.fromEntries(Object.keys(CONTENU).map((k) => [k, avant[k]]));
  b.set(doc(d, `biblio/${id}/versions/${avant.nbVersions}`), { ...ancien, le: avant.modifieLe ?? avant.creeLe });
  b.update(doc(d, `biblio/${id}`), { ...changements, modifieLe: serverTimestamp(), nbVersions: avant.nbVersions + 1 });
  return b.commit();
}
const decider = (p, id, statut, motifRefus = '') => updateDoc(doc(db(p), `biblio/${id}`),
  { statut, motifRefus, valideParNom: PROFILS[p].name, valideLe: serverTimestamp() });

// ---------- Lecture ----------
test('fiche publiée lue par tous ; proposée lue seulement par la personne qui propose et les modérateurs', async () => {
  await existante('pub', { statut: 'publiee' });
  await existante('prop');
  for (const p of [null, 'autre', 'membre']) await assertSucceeds(getDoc(doc(db(p), 'biblio/pub')));
  for (const p of ['membre', 'modo', 'admin']) await assertSucceeds(getDoc(doc(db(p), 'biblio/prop')));
  for (const p of [null, 'autre']) await assertFails(getDoc(doc(db(p), 'biblio/prop')));
});

test('requêtes : publiées pour tous, les siennes pour un membre, tout pour un modérateur', async () => {
  await existante('pub', { statut: 'publiee' });
  await existante('prop');
  await assertSucceeds(getDocs(query(collection(db(null), 'biblio'), where('statut', '==', 'publiee'))));
  await assertSucceeds(getDocs(query(collection(db('membre'), 'biblio'), where('proposeParUid', '==', 'membre'))));
  await assertSucceeds(getDocs(query(collection(db('modo'), 'biblio'), where('statut', '==', 'proposee'))));
  await assertFails(getDocs(query(collection(db('autre'), 'biblio'), where('statut', '==', 'proposee'))));
  await assertFails(getDocs(collection(db(null), 'biblio')));
});

// ---------- Proposer ----------
test('un membre vérifié propose (statut proposée, limite de fréquence) ; visiteur et non vérifié refusés', async () => {
  await assertSucceeds(proposer('membre', 'n1', nouvelle('membre')));
  await assertFails(setDoc(doc(db(null), 'biblio/n2'), nouvelle('membre')));
  await assertFails(proposer('nonVerifie', 'n3', nouvelle('nonVerifie')));
  // Sans la limite de fréquence dans le même lot
  await assertFails(setDoc(doc(db('membre'), 'biblio/n4'), nouvelle('membre')));
});

test('proposition invalide refusée : publiée d\'office, résumé court, http, gratuit non attesté, autre nom, type inconnu', async () => {
  const cas = [
    { statut: 'publiee' }, { resume: 'trop court' }, { url: 'http://archive.org/x' }, { gratuit: false },
    { proposeParNom: 'Quelqu\'un' }, { proposeParUid: 'autre' }, { type: 'film' }, { langue: 'de' },
    { liens: Array.from({ length: 21 }, (_, i) => `1:${i + 1}`) }, { valideParNom: 'Moi' }, { champ: 'en trop' },
  ];
  for (const [i, extra] of cas.entries()) await assertFails(proposer('membre', `x${i}`, nouvelle('membre', extra)));
});

// ---------- Modifier ----------
test('la personne qui propose modifie sa fiche proposée ou refusée (redevient proposée), avec historique', async () => {
  const avant = await existante('b1');
  await assertSucceeds(modifier('membre', 'b1', avant, { titre: 'Nouveau titre' }));
  const refusee = await existante('b2', { statut: 'refusee', motifRefus: 'Résumé insuffisant' });
  await assertSucceeds(modifier('membre', 'b2', refusee, { resume: 's'.repeat(400), statut: 'proposee', motifRefus: '' }));
});

test('la personne qui propose ne modifie plus une fiche publiée ; un autre membre jamais ; sans historique refusé', async () => {
  const pub = await existante('b1', { statut: 'publiee' });
  await assertFails(modifier('membre', 'b1', pub, { titre: 'Changé' }));
  const prop = await existante('b2');
  await assertFails(modifier('autre', 'b2', prop, { titre: 'Changé' }));
  await assertFails(updateDoc(doc(db('membre'), 'biblio/b2'), { titre: 'Changé', modifieLe: serverTimestamp(), nbVersions: 2 }));
  // Se publier soi-même en modifiant
  await assertFails(modifier('membre', 'b2', prop, { titre: 'Changé', statut: 'publiee' }));
});

test('un modérateur modifie toute fiche (contenu seulement), avec historique', async () => {
  const pub = await existante('b1', { statut: 'publiee' });
  await assertSucceeds(modifier('modo', 'b1', pub, { resume: 'm'.repeat(350) }));
  const prop = await existante('b2');
  await assertFails(modifier('modo', 'b2', prop, { titre: 'X', proposeParNom: 'Modo Essai' }));
});

// ---------- Décisions ----------
test('un modérateur publie, refuse avec motif, masque, republie', async () => {
  await existante('b1');
  await assertSucceeds(decider('modo', 'b1', 'publiee'));
  await assertSucceeds(decider('modo', 'b1', 'masquee', 'Lien vers une copie non autorisée'));
  await assertSucceeds(decider('admin', 'b1', 'publiee'));
  await existante('b2');
  await assertSucceeds(decider('modo', 'b2', 'refusee', 'Résumé insuffisant'));
});

test('décisions refusées : membre, refus sans motif, masquer une proposée, autre nom de modérateur', async () => {
  await existante('b1');
  await assertFails(decider('membre', 'b1', 'publiee'));
  await assertFails(decider('modo', 'b1', 'refusee', ''));
  await assertFails(decider('modo', 'b1', 'masquee'));
  await assertFails(updateDoc(doc(db('modo'), 'biblio/b1'), { statut: 'publiee', motifRefus: '', valideParNom: 'Admin Essai', valideLe: serverTimestamp() }));
  await existante('b2', { statut: 'refusee', motifRefus: 'x' });
  await assertFails(decider('modo', 'b2', 'publiee'));
});

// ---------- Historique ----------
test('historique : lu comme la fiche ; version fabriquée refusée', async () => {
  const avant = await existante('b1', { statut: 'publiee' });
  await assertSucceeds(modifier('modo', 'b1', avant, { titre: 'Nouveau' }));
  await assertSucceeds(getDoc(doc(db(null), 'biblio/b1/versions/1')));
  await existante('b2');
  const d = db('membre');
  const b = writeBatch(d);
  b.set(doc(d, 'biblio/b2/versions/1'), { ...CONTENU, titre: 'Inventé', le: T0 });
  b.update(doc(d, 'biblio/b2'), { titre: 'Autre', modifieLe: serverTimestamp(), nbVersions: 2 });
  await assertFails(b.commit());
  await assertFails(getDoc(doc(db('autre'), 'biblio/b2/versions/1')));
});

// ---------- Signalements ----------
test('lien mort : un membre signale une fiche publiée ; les modérateurs lisent et effacent', async () => {
  await existante('b1', { statut: 'publiee' });
  const d = db('autre');
  await assertSucceeds(lotAvecLimite(d, 'autre', (b) => b.set(doc(d, 'biblio/b1/signalements/autre'), { nom: 'Autre Membre', le: serverTimestamp() })));
  await assertSucceeds(getDocs(collection(db('modo'), 'biblio/b1/signalements')));
  await assertFails(getDocs(collection(db('membre'), 'biblio/b1/signalements')));
  await assertSucceeds(deleteDoc(doc(db('modo'), 'biblio/b1/signalements/autre')));
  // Pour quelqu'un d'autre, ou sur une fiche non publiée
  await assertFails(lotAvecLimite(d, 'autre', (b) => b.set(doc(d, 'biblio/b1/signalements/membre'), { nom: 'Autre Membre', le: serverTimestamp() })));
  await existante('b2');
  const m = db('membre');
  await assertFails(lotAvecLimite(m, 'membre', (b) => b.set(doc(m, 'biblio/b2/signalements/membre'), { nom: 'Membre Essai', le: serverTimestamp() })));
});

// ---------- Supprimer ----------
test('suppression : la personne qui propose retire sa proposition (avec l\'historique) ; publiée : admin seulement', async () => {
  const avant = await existante('b1');
  await modifier('membre', 'b1', avant, { titre: 'V2' });
  const d = db('membre');
  const b = writeBatch(d);
  b.delete(doc(d, 'biblio/b1/versions/1'));
  b.delete(doc(d, 'biblio/b1'));
  await assertSucceeds(b.commit());
  await existante('b2', { statut: 'publiee' });
  await assertFails(deleteDoc(doc(db('membre'), 'biblio/b2')));
  await assertFails(deleteDoc(doc(db('modo'), 'biblio/b2')));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'biblio/b2')));
});
