// Règles de Contact et de l'infolettre (docs/MODELE-DONNEES.md, docs/DROITS.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, Timestamp, setLogLevel } from 'firebase/firestore';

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
  membre: { uid: 'membre', name: 'Membre Essai', email_verified: true },
  modo: { uid: 'modo', name: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const MESSAGE = { nom: 'Yasmine', courriel: 'y@example.com', sujet: 'Q', message: 'Bonjour', uid: null, compteVerifie: false,
  infolettre: false, creeLe: T0, activiteLe: T0, traite: false, nbReponses: 0 };

test('messages : lus par modérateurs et admin seulement ; personne ne les écrit depuis le navigateur', async () => {
  await semer('contact/m1', MESSAGE);
  await semer('contact/m1/reponses/r1', { texte: 'Merci', parUid: 'modo', parNom: 'Modo Essai', le: T0, envoye: true });
  for (const p of ['modo', 'admin']) {
    await assertSucceeds(getDocs(collection(db(p), 'contact')));
    await assertSucceeds(getDocs(collection(db(p), 'contact/m1/reponses')));
  }
  for (const p of [null, 'membre']) {
    await assertFails(getDoc(doc(db(p), 'contact/m1')));
    await assertFails(getDocs(collection(db(p), 'contact/m1/reponses')));
  }
  for (const p of [null, 'membre', 'modo', 'admin']) {
    await assertFails(setDoc(doc(db(p), 'contact/m2'), MESSAGE));
    await assertFails(setDoc(doc(db(p), 'contact/m1/reponses/r2'), { texte: 'x' }));
  }
});

test('traité / non traité : modérateurs (ce champ seulement) ; suppression : admin', async () => {
  await semer('contact/m1', MESSAGE);
  await assertSucceeds(updateDoc(doc(db('modo'), 'contact/m1'), { traite: true }));
  await assertFails(updateDoc(doc(db('modo'), 'contact/m1'), { traite: false, message: 'changé' }));
  await assertFails(updateDoc(doc(db('membre'), 'contact/m1'), { traite: false }));
  await assertFails(deleteDoc(doc(db('modo'), 'contact/m1')));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'contact/m1')));
});

test('abonnés, infolettre, envois, limites, courriels d\'essai : fermés à tous, admin compris', async () => {
  const chemins = ['abonnes/a1', 'infolettre/etat', 'envoisInfolettre/e1', 'limitesContact/l1', 'courrielsEssai/c1'];
  for (const c of chemins) await semer(c, { x: 1 });
  for (const p of [null, 'membre', 'modo', 'admin']) {
    for (const c of chemins) {
      await assertFails(getDoc(doc(db(p), c)));
      await assertFails(setDoc(doc(db(p), c), { x: 2 }));
    }
  }
});
