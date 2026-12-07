// Règles de « Ma récitation » (docs/maquettes/recitation.html) : npm run test:regles
// recitationsPerso/{uid} : privé — lu et écrit par le membre seul (courriel vérifié, non bloqué), forme contrôlée ;
// personne d'autre, admins compris.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, serverTimestamp, setLogLevel } from 'firebase/firestore';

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
  membre: { uid: 'membre', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', nom: 'Autre', email_verified: true },
  admin: { uid: 'admin', nom: 'Admin', email_verified: true, niveau: 3 },
  nonVerifie: { uid: 'membre', email_verified: false },
  bloque: { uid: 'membre', email_verified: true, niveau: 0 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const ref = (p, uid = 'membre') => doc(db(p), `recitationsPerso/${uid}`);
const lien = 'https://moi.exemple.ca/coran/{SSS}{VVV}.mp3';

test('le membre écrit, relit et efface ses réglages', async () => {
  await assertSucceeds(setDoc(ref('membre'), { lien, majLe: serverTimestamp() }, { merge: true }));
  await assertSucceeds(setDoc(ref('membre'), { appareils: { a1: { nom: 'iPhone (Safari)', versets: 6236, le: 1 } }, majLe: serverTimestamp() }, { merge: true }));
  await assertSucceeds(getDoc(ref('membre')));
  await assertSucceeds(updateDoc(ref('membre'), { 'appareils.a1': deleteField(), majLe: serverTimestamp() }));
  await assertSucceeds(setDoc(ref('membre'), { lien: '', majLe: serverTimestamp() }, { merge: true }));
  await assertSucceeds(deleteDoc(ref('membre')));
});

test('personne d\'autre ne lit ni n\'écrit : autre membre, admin, visiteur', async () => {
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'recitationsPerso/membre'), { lien }));
  for (const p of ['autre', 'admin', null]) {
    await assertFails(getDoc(ref(p)));
    await assertFails(setDoc(ref(p), { lien: '' }, { merge: true }));
  }
});

test('courriel non vérifié ou compte bloqué : refusé', async () => {
  await assertFails(setDoc(ref('nonVerifie'), { lien }));
  await assertFails(setDoc(ref('bloque'), { lien }));
  await assertFails(getDoc(ref('bloque')));
});

test('forme contrôlée : https seulement, champs connus, 20 appareils au plus, heure du serveur', async () => {
  await assertFails(setDoc(ref('membre'), { lien: 'http://moi.exemple.ca/{SSS}{VVV}.mp3' }));
  await assertFails(setDoc(ref('membre'), { lien: `https://x.ca/${'a'.repeat(500)}` }));
  await assertFails(setDoc(ref('membre'), { lien, autre: 1 }));
  await assertFails(setDoc(ref('membre'), { lien, majLe: new Date(0) }));
  const trop = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`a${i}`, { nom: 'x', versets: 1, le: 1 }]));
  await assertFails(setDoc(ref('membre'), { appareils: trop }));
  await assertSucceeds(setDoc(ref('membre'), { lien }));
});
