// Règles des noms affichés (maquette docs/maquettes/mon-compte.html) : npm run test:regles
// - la signature vient de la revendication « nom » posée par le serveur, jamais du « name » modifiable par le navigateur ;
// - nomsMembres : lisible par les membres connectés, jamais écrit par une page ;
// - nomsHistorique : lisible par le membre lui-même et par les admins, jamais écrit par une page.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';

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
  // Profil modifié par la console du navigateur (name) sans passer par le serveur (nom inchangé).
  usurpateur: { uid: 'membre', name: 'Admin Essai', nom: 'Membre Essai', email_verified: true },
  // Compte ancien, pas encore migré : aucune revendication « nom ».
  sansNom: { uid: 'ancien', name: 'Ancien Membre', email_verified: true },
  autre: { uid: 'autre', name: 'Autre', nom: 'Autre', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'NV', nom: 'NV', email_verified: false },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
const commentaire = (uid, auteurNom) => ({
  type: 'verset', cle: '112:1', auteurUid: uid, auteurNom, texte: 'Essai',
  creeLe: serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
});
const publier = (p, auteurNom) => {
  const d = db(p);
  return lotAvecLimite(d, PROFILS[p].uid, (b) => b.set(doc(d, `commentaires/c-${p}`), commentaire(PROFILS[p].uid, auteurNom)));
};

test('signature : seule la revendication « nom » compte', async () => {
  await assertSucceeds(publier('membre', 'Membre Essai'));
  // name changé dans le navigateur : signer « Admin Essai » est refusé, la signature reste « Membre Essai ».
  await assertFails(publier('usurpateur', 'Admin Essai'));
  await assertSucceeds(publier('usurpateur', 'Membre Essai'));
  // Sans revendication « nom » (compte pas encore migré) : aucune publication.
  await assertFails(publier('sansNom', 'Ancien Membre'));
  await assertFails(publier('sansNom', ''));
});

test('nomsMembres : lu par les membres connectés, jamais écrit par une page', async () => {
  await semer('nomsMembres/autre', { nom: 'Autre', cle: 'autre' });
  await assertSucceeds(getDocs(collection(db('membre'), 'nomsMembres')));
  await assertFails(getDocs(collection(db(null), 'nomsMembres')));
  await assertFails(getDocs(collection(db('nonVerifie'), 'nomsMembres')));
  for (const p of ['membre', 'admin']) {
    await assertFails(setDoc(doc(db(p), `nomsMembres/${PROFILS[p].uid}`), { nom: 'Autre', cle: 'autre' }));
    await assertFails(deleteDoc(doc(db(p), 'nomsMembres/autre')));
  }
});

test('nomsHistorique : lu par soi et par les admins, jamais écrit par une page', async () => {
  const h = { nom: 'Membre Essai', depuis: Timestamp.now(), anciens: [{ nom: 'Membre', jusqua: Timestamp.now() }] };
  await semer('nomsHistorique/membre', h);
  await assertSucceeds(getDoc(doc(db('membre'), 'nomsHistorique/membre')));
  await assertSucceeds(getDoc(doc(db('admin'), 'nomsHistorique/membre')));
  await assertFails(getDoc(doc(db('autre'), 'nomsHistorique/membre')));
  await assertFails(getDoc(doc(db(null), 'nomsHistorique/membre')));
  // Effacer son historique pour remettre le délai à zéro : refusé.
  await assertFails(setDoc(doc(db('membre'), 'nomsHistorique/membre'), { ...h, depuis: null }));
  await assertFails(deleteDoc(doc(db('membre'), 'nomsHistorique/membre')));
  await assertFails(setDoc(doc(db('admin'), 'nomsHistorique/membre'), h));
});
