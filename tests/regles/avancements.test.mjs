// Règles de l'avancement d'iqraʾ (étoiles liées au compte, docs/MODELE-DONNEES.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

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

const db = (uid, verifie = true) => (uid ? env.authenticatedContext(uid, { email_verified: verifie }) : env.unauthenticatedContext()).firestore();
const av = (extra = {}) => ({ vues: [1, 3], score: 8, majLe: serverTimestamp(), ...extra });
const semer = () => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'avancements/membre'), { vues: [1], score: 5, majLe: Timestamp.now() }));

test('titulaire : crée, lit, met à jour et efface ses étoiles (score absent : null)', async () => {
  const d = db('membre');
  await assertSucceeds(setDoc(doc(d, 'avancements/membre'), av({ score: null })));
  await assertSucceeds(getDoc(doc(d, 'avancements/membre')));
  await assertSucceeds(setDoc(doc(d, 'avancements/membre'), av({ vues: [1, 2, 3, 4], score: 10 })));
  await assertSucceeds(deleteDoc(doc(d, 'avancements/membre')));
});

test('compte au courriel non vérifié : a aussi ses étoiles', async () => {
  await assertSucceeds(setDoc(doc(db('nv', false), 'avancements/nv'), av()));
});

test('personne d\'autre ne lit ni n\'écrit les étoiles d\'un membre, admin compris', async () => {
  await semer();
  for (const d of [db(null), db('autre')]) {
    await assertFails(getDoc(doc(d, 'avancements/membre')));
    await assertFails(setDoc(doc(d, 'avancements/membre'), av()));
    await assertFails(deleteDoc(doc(d, 'avancements/membre')));
  }
  const admin = env.authenticatedContext('admin', { email_verified: true, niveau: 3 }).firestore();
  await assertFails(getDoc(doc(admin, 'avancements/membre')));
});

test('forme refusée : score hors 0-10 ou non entier, plus de 4 étapes, champ inconnu, date du client, sans score', async () => {
  const d = db('membre');
  for (const extra of [{ score: 11 }, { score: -1 }, { score: 7.5 }, { score: '7' }, { vues: [1, 2, 3, 4, 1] }, { vues: '1' }, { autre: 1 }, { majLe: Timestamp.now() }]) {
    await assertFails(setDoc(doc(d, 'avancements/membre'), av(extra)));
  }
  await assertFails(setDoc(doc(d, 'avancements/membre'), { vues: [1], majLe: serverTimestamp() }));
});
