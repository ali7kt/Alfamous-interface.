// Règles des notifications (docs/maquettes/notifications.html, 8 déc. 2026) : npm run test:regles
// notifications/{uid}/recues : écrites par le serveur seul ; le titulaire lit, marque comme lu, efface.
// notifications/{uid}/appareils : abonnements Web Push du titulaire. reglagesNotifs/{uid} : réglages privés.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, setLogLevel } from 'firebase/firestore';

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
  await env.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'notifications/membre/recues/n1'), { type: 'mention', deNom: 'Autre', phrase: 'vous a mentionné', lu: false, lien: '#/', source: 'commentaires/c1' });
  });
});

const PROFILS = {
  membre: { uid: 'membre', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', nom: 'Autre', email_verified: true },
  admin: { uid: 'admin', nom: 'Admin', email_verified: true, niveau: 3 },
  nonVerifie: { uid: 'membre', email_verified: false },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const recue = (p, uid = 'membre') => doc(db(p), `notifications/${uid}/recues/n1`);
const appareil = (p, uid = 'membre') => doc(db(p), `notifications/${uid}/appareils/a1`);
const abonnement = { endpoint: 'https://web.push.apple.com/abc', cles: { p256dh: 'BCD', auth: 'xyz' }, nom: 'iPhone', creeLe: serverTimestamp() };

test('notifications reçues : le titulaire lit, marque comme lu, efface', async () => {
  await assertSucceeds(getDoc(recue('membre')));
  await assertSucceeds(getDocs(collection(db('membre'), 'notifications/membre/recues')));
  await assertSucceeds(updateDoc(recue('membre'), { lu: true }));
  await assertSucceeds(deleteDoc(recue('membre')));
});

test('notifications reçues : personne d\'autre ; aucune écriture du navigateur hors « lu »', async () => {
  for (const p of [null, 'autre', 'admin']) await assertFails(getDoc(recue(p)));
  await assertFails(getDocs(collection(db('autre'), 'notifications/membre/recues')));
  await assertFails(updateDoc(recue('membre'), { phrase: 'piège' }));
  await assertFails(updateDoc(recue('membre'), { lu: 'oui' }));
  await assertFails(setDoc(doc(db('membre'), 'notifications/membre/recues/n2'), { type: 'mention', lu: false }));
  await assertFails(setDoc(doc(db('autre'), 'notifications/membre/recues/n2'), { type: 'mention', lu: false }));
  await assertFails(deleteDoc(recue('autre')));
});

test('appareils : le titulaire (courriel vérifié) inscrit et retire ; forme contrôlée', async () => {
  await assertSucceeds(setDoc(appareil('membre'), abonnement));
  await assertSucceeds(getDoc(appareil('membre')));
  await assertFails(getDoc(appareil('autre')));
  await assertFails(setDoc(appareil('autre'), abonnement));
  await assertFails(setDoc(doc(db('nonVerifie'), 'notifications/membre/appareils/a2'), abonnement));
  await assertFails(setDoc(doc(db('membre'), 'notifications/membre/appareils/a3'), { ...abonnement, endpoint: 'http://non-sur' }));
  await assertFails(setDoc(doc(db('membre'), 'notifications/membre/appareils/a4'), { ...abonnement, autre: 1 }));
  await assertFails(setDoc(doc(db('membre'), 'notifications/membre/appareils/a5'), { ...abonnement, cles: { p256dh: 'a', auth: 'b', x: 'c' } }));
  await assertSucceeds(deleteDoc(appareil('membre')));
});

test('réglages : privés, cases booléennes connues seulement', async () => {
  const r = (p, uid = 'membre') => doc(db(p), `reglagesNotifs/${uid}`);
  await assertSucceeds(setDoc(r('membre'), { mention: true, reponse: false, commentaire: true, interpretation: false, tout: false }));
  await assertSucceeds(updateDoc(r('membre'), { tout: true }));
  await assertSucceeds(getDoc(r('membre')));
  await assertFails(getDoc(r('autre')));
  await assertFails(setDoc(r('autre'), { mention: false }));
  await assertFails(setDoc(r('membre'), { mention: 'oui' }));
  await assertFails(setDoc(r('membre'), { piege: true }));
  await assertFails(setDoc(r(null), { mention: true }));
});
