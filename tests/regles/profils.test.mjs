// Règles du profil public « Qui suis-je » (décision du 30 nov. 2026) : npm run test:regles
// - profils/{uid} lisible par tous, visiteurs compris (liste comprise : annuaire des mentions « @ ») ;
// - le titulaire (courriel vérifié, non bloqué) ne change que sa présentation (3 000 caractères au plus) ;
// - nom, clé et date d'inscription : jamais écrits par une page (serveur seulement) ;
// - un modérateur peut effacer une présentation (trace « efface ») ; personne d'autre n'y écrit.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'profils/membre'), {
    nom: 'Membre Essai', cle: 'membre essai', inscritLe: Timestamp.now(), presentation: 'Bonjour', majLe: null, efface: null,
  }));
});

const PROFILS = {
  membre: { uid: 'membre', nom: 'Membre Essai', email_verified: true },
  nonVerifie: { uid: 'membre', nom: 'Membre Essai', email_verified: false },
  bloque: { uid: 'membre', nom: 'Membre Essai', email_verified: true, niveau: 0 },
  autre: { uid: 'autre', nom: 'Autre', email_verified: true },
  modo: { uid: 'modo', nom: 'Modo Essai', email_verified: true, niveau: 2 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const ref = (p) => doc(db(p), 'profils/membre');
const presentation = (texte) => ({ presentation: texte, majLe: serverTimestamp(), efface: null });

test('lecture : tout le monde, visiteurs compris (document et liste)', async () => {
  await assertSucceeds(getDoc(ref(null)));
  await assertSucceeds(getDocs(collection(db(null), 'profils')));
  await assertSucceeds(getDoc(ref('autre')));
});

test('le titulaire écrit sa présentation, rien d\'autre', async () => {
  await assertSucceeds(updateDoc(ref('membre'), presentation('Qui suis-je : 2:255, @Autre')));
  await assertSucceeds(updateDoc(ref('membre'), presentation('')));
  await assertSucceeds(updateDoc(ref('membre'), presentation('x'.repeat(3000))));
  await assertFails(updateDoc(ref('membre'), presentation('x'.repeat(3001))));
  await assertFails(updateDoc(ref('membre'), { presentation: 'Sans date', majLe: Timestamp.now(), efface: null }));
  await assertFails(updateDoc(ref('membre'), { presentation: 42, majLe: serverTimestamp() }));
  // Nom, clé, date d'inscription : réservés au serveur.
  await assertFails(updateDoc(ref('membre'), { ...presentation('ok'), nom: 'Admin Essai' }));
  await assertFails(updateDoc(ref('membre'), { ...presentation('ok'), cle: 'admin essai' }));
  await assertFails(updateDoc(ref('membre'), { ...presentation('ok'), inscritLe: Timestamp.fromMillis(0) }));
  // S'attribuer une fausse trace d'effacement : refusé.
  await assertFails(updateDoc(ref('membre'), { ...presentation(''), efface: { par: 'modo', parNom: 'Modo Essai', le: serverTimestamp() } }));
  // Ni création, ni suppression, ni remplacement complet.
  await assertFails(deleteDoc(ref('membre')));
  await assertFails(setDoc(doc(db('autre'), 'profils/autre'), { nom: 'Autre', cle: 'autre', presentation: '', majLe: serverTimestamp(), efface: null }));
});

test('courriel non vérifié, compte bloqué, autre membre, visiteur : aucune écriture', async () => {
  for (const p of ['nonVerifie', 'bloque', 'autre', null]) {
    await assertFails(updateDoc(ref(p), presentation('Usurpation')));
  }
});

test('modérateur : efface une présentation avec sa trace, ne la remplace pas', async () => {
  const efface = { par: 'modo', parNom: 'Modo Essai', le: serverTimestamp() };
  await assertFails(updateDoc(ref('modo'), { presentation: 'Autre texte', majLe: serverTimestamp(), efface }));
  await assertFails(updateDoc(ref('modo'), { presentation: '', majLe: serverTimestamp(), efface: null }));
  await assertFails(updateDoc(ref('modo'), { presentation: '', majLe: serverTimestamp(), efface: { ...efface, parNom: 'Quelqu\'un' } }));
  await assertSucceeds(updateDoc(ref('modo'), { presentation: '', majLe: serverTimestamp(), efface }));
  // Le titulaire peut ensuite en écrire une nouvelle (la trace disparaît).
  await assertSucceeds(updateDoc(ref('membre'), presentation('Nouvelle présentation')));
});
