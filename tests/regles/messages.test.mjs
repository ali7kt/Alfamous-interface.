// Règles de la messagerie Contact (docs/maquettes/contact-messagerie.html, docs/DROITS.md) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, collectionGroup, query, where, writeBatch,
  serverTimestamp, increment, Timestamp, setLogLevel,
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
  nonverifie: { uid: 'nv', name: 'Pas Vérifié', nom: 'Pas Vérifié', email_verified: false },
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};
const uid = (p) => PROFILS[p].uid;
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));

// Message déjà enregistré (semé sans règles).
const msgSeme = (a, auteur, extra = {}) => ({
  a, anonyme: false, auteurUid: uid(auteur), auteurNom: PROFILS[auteur].name, objet: 'Objet', texte: 'Texte', creeLe: T0,
  modifieLe: null, activiteLe: T0, nbReponses: 0, numDerniere: 0, nbReponsesAutrui: 0, nbSignalements: 0, retiree: null,
  masque: null, ...extra,
});
// Nouveau message « comme le client ».
const nouveau = (p, { a = 1, anonyme = false } = {}) => ({
  a, anonyme, auteurUid: anonyme ? null : uid(p), auteurNom: anonyme ? '' : PROFILS[p].name, objet: 'Bonjour',
  texte: 'Un message.', creeLe: serverTimestamp(), modifieLe: null, activiteLe: serverTimestamp(), nbReponses: 0,
  numDerniere: 0, nbReponsesAutrui: 0, nbSignalements: 0, retiree: null, masque: null,
});
const envoyer = (p, id, opts = {}) => {
  const d = db(p);
  return lotAvecLimite(d, uid(p), (b) => {
    b.set(doc(d, `messages/${id}`), nouveau(p, opts));
    if (opts.anonyme && !opts.sansAuteur) b.set(doc(d, `messages/${id}/auteurMessage/${uid(p)}`), { uid: uid(p), nom: PROFILS[p].name });
  });
};
// Réponse n au message id (compteurs dans le même lot).
const repondre = (p, id, n, { parAuteur = false, anonyme = false } = {}) => {
  const d = db(p);
  return lotAvecLimite(d, uid(p), (b) => {
    b.set(doc(d, `messages/${id}/reponsesMessage/${n}`), {
      auteurUid: anonyme ? null : uid(p), auteurNom: anonyme ? '' : PROFILS[p].name, anonyme, parAuteur, texte: 'Réponse',
      creeLe: serverTimestamp(), modifieLe: null, masque: null,
    });
    b.update(doc(d, `messages/${id}`), {
      nbReponses: increment(1), numDerniere: increment(1), nbReponsesAutrui: increment(parAuteur ? 0 : 1), activiteLe: serverTimestamp(),
    });
  });
};

test('lecture : selon le public « a » (0 tous, 1 membres, 2 modérateurs, 3 admin) ; l\'auteur lit toujours le sien', async () => {
  for (const a of [0, 1, 2, 3]) await semer(`messages/m${a}`, msgSeme(a, 'membre'));
  await assertSucceeds(getDoc(doc(db(null), 'messages/m0')));
  await assertFails(getDoc(doc(db(null), 'messages/m1')));
  await assertFails(getDoc(doc(db('nonverifie'), 'messages/m1')));
  await assertSucceeds(getDoc(doc(db('autre'), 'messages/m1')));
  await assertFails(getDoc(doc(db('autre'), 'messages/m2')));
  await assertSucceeds(getDoc(doc(db('modo'), 'messages/m2')));
  await assertFails(getDoc(doc(db('modo'), 'messages/m3')));
  await assertSucceeds(getDoc(doc(db('admin'), 'messages/m3')));
  await assertSucceeds(getDoc(doc(db('membre'), 'messages/m3'))); // son auteur
  // Requêtes : contraintes sur « a » ou sur l'auteur, sinon refusées.
  await assertSucceeds(getDocs(query(collection(db(null), 'messages'), where('a', '<=', 0))));
  await assertSucceeds(getDocs(query(collection(db('autre'), 'messages'), where('a', '<=', 1))));
  await assertFails(getDocs(query(collection(db('autre'), 'messages'), where('a', '<=', 2))));
  await assertFails(getDocs(collection(db('autre'), 'messages')));
  await assertSucceeds(getDocs(query(collection(db('membre'), 'messages'), where('auteurUid', '==', 'membre'))));
  // Réponses : même public que le message.
  await semer('messages/m2/reponsesMessage/1', { auteurUid: 'modo', auteurNom: 'Modo Essai', anonyme: false, parAuteur: false, texte: 'R', creeLe: T0, modifieLe: null, masque: null });
  await assertSucceeds(getDocs(collection(db('membre'), 'messages/m2/reponsesMessage')));
  await assertFails(getDocs(collection(db('autre'), 'messages/m2/reponsesMessage')));
});

test('écrire : membre au courriel vérifié, signé de son nom ; visiteurs et comptes non vérifiés refusés', async () => {
  await assertSucceeds(envoyer('membre', 'm1', { a: 3 }));
  await assertFails(envoyer('nonverifie', 'm2'));
  await assertFails(setDoc(doc(db(null), 'messages/m3'), { ...nouveau('membre'), auteurUid: null }));
  const d = db('membre');
  await assertFails(lotAvecLimite(d, 'membre', (b) => b.set(doc(d, 'messages/m4'), { ...nouveau('membre'), auteurNom: 'Quelqu\'un d\'autre' })));
  await assertFails(lotAvecLimite(d, 'membre', (b) => b.set(doc(d, 'messages/m5'), { ...nouveau('membre'), a: 4 })));
  await assertFails(lotAvecLimite(d, 'membre', (b) => b.set(doc(d, 'messages/m6'), { ...nouveau('membre'), nbReponses: 3 })));
  await assertFails(lotAvecLimite(d, 'membre', (b) => b.set(doc(d, 'messages/m7'), { ...nouveau('membre'), objet: '' })));
});

test('anonyme : public « tous les visiteurs » obligatoire ; auteur réel lu par lui seul et l\'admin', async () => {
  await assertSucceeds(envoyer('membre', 'a1', { a: 0, anonyme: true }));
  await assertFails(envoyer('membre', 'a2', { a: 1, anonyme: true }));
  await assertFails(envoyer('membre', 'a3', { a: 0, anonyme: true, sansAuteur: true }));
  const m = (await getDoc(doc(db('admin'), 'messages/a1'))).data();
  if (m.auteurUid !== null || m.auteurNom !== '') throw new Error('le message anonyme ne doit pas porter l\'auteur');
  await assertFails(getDoc(doc(db('autre'), 'messages/a1/auteurMessage/membre')));
  await assertFails(getDoc(doc(db('modo'), 'messages/a1/auteurMessage/membre')));
  await assertSucceeds(getDoc(doc(db('admin'), 'messages/a1/auteurMessage/membre')));
  await assertSucceeds(getDocs(query(collectionGroup(db('membre'), 'auteurMessage'), where('uid', '==', 'membre'))));
  await assertFails(getDocs(query(collectionGroup(db('autre'), 'auteurMessage'), where('uid', '==', 'membre'))));
  // Personne ne s'attribue un message existant.
  await assertFails(setDoc(doc(db('autre'), 'messages/a1/auteurMessage/autre'), { uid: 'autre', nom: 'Autre Membre' }));
});

test('réponses : par qui voit le message ; l\'auteur anonyme répond anonymement dans son fil', async () => {
  await semer('messages/m1', msgSeme(1, 'membre'));
  await semer('messages/m2', msgSeme(2, 'membre'));
  await assertSucceeds(repondre('autre', 'm1', 1));
  await assertFails(repondre('autre', 'm1', 3)); // numéro suivant obligatoire
  await assertFails(repondre('autre', 'm2', 1)); // ne voit pas le message
  await assertSucceeds(repondre('modo', 'm2', 1));
  await assertSucceeds(repondre('membre', 'm2', 2, { parAuteur: true }));
  await assertFails(repondre('autre', 'm1', 2, { parAuteur: true })); // pas l'auteur
  const m1 = (await getDoc(doc(db('membre'), 'messages/m1'))).data();
  if (m1.nbReponses !== 1 || m1.nbReponsesAutrui !== 1 || m1.numDerniere !== 1) throw new Error('compteurs');
  await assertSucceeds(envoyer('membre', 'a1', { a: 0, anonyme: true }));
  await assertSucceeds(repondre('membre', 'a1', 1, { parAuteur: true, anonyme: true }));
  await assertFails(repondre('autre', 'a1', 2, { anonyme: true }));
  await assertSucceeds(repondre('autre', 'a1', 2));
  await assertFails(repondre('nonverifie', 'a1', 3));
});

test('modifier, supprimer : message sans réponse ; réponse tant qu\'elle est la dernière ; l\'admin supprime tout', async () => {
  await semer('messages/m1', msgSeme(1, 'membre'));
  const maj = (p, id, data) => updateDoc(doc(db(p), `messages/${id}`), { ...data, modifieLe: serverTimestamp() });
  await assertSucceeds(maj('membre', 'm1', { objet: 'Nouvel objet', a: 2 }));
  await assertFails(maj('autre', 'm1', { objet: 'Pas à moi' }));
  await assertFails(maj('membre', 'm1', { objet: 'X', nbReponses: 5 }));
  await assertSucceeds(maj('membre', 'm1', { a: 1 }));
  await assertSucceeds(repondre('autre', 'm1', 1));
  await assertFails(maj('membre', 'm1', { objet: 'Après une réponse' }));
  await assertFails(deleteDoc(doc(db('membre'), 'messages/m1')));
  // La réponse 1 est la dernière : son auteur la modifie, puis plus après la réponse 2.
  const majRep = (p, n) => updateDoc(doc(db(p), `messages/m1/reponsesMessage/${n}`), { texte: 'Corrigée', modifieLe: serverTimestamp() });
  await assertSucceeds(majRep('autre', 1));
  await assertFails(majRep('membre', 1));
  await assertSucceeds(repondre('membre', 'm1', 2, { parAuteur: true }));
  await assertFails(majRep('autre', 1));
  // Supprimer la dernière : compteurs dans le même lot (retiree).
  const retirer = (p, n, parAuteur) => {
    const d = db(p); const b = writeBatch(d);
    b.delete(doc(d, `messages/m1/reponsesMessage/${n}`));
    b.update(doc(d, 'messages/m1'), { nbReponses: increment(-1), nbReponsesAutrui: increment(parAuteur ? 0 : -1), retiree: String(n) });
    return b.commit();
  };
  await assertFails(retirer('autre', 1, false)); // plus la dernière
  await assertSucceeds(retirer('membre', 2, true));
  await assertFails(retirer('autre', 1, false)); // numDerniere reste 2 : la 1 n'est plus modifiable
  // Compteurs trafiqués sans suppression : refusé.
  await assertFails(updateDoc(doc(db('membre'), 'messages/m1'), { nbReponses: 0, nbReponsesAutrui: 0, retiree: '1' }));
  await assertSucceeds(retirer('admin', 1, false));
  const m = (await getDoc(doc(db('membre'), 'messages/m1'))).data();
  if (m.nbReponses !== 0 || m.nbReponsesAutrui !== 0) throw new Error('compteurs après retrait');
  await assertFails(deleteDoc(doc(db('autre'), 'messages/m1')));
  await assertSucceeds(deleteDoc(doc(db('membre'), 'messages/m1')));
  await semer('messages/m2', msgSeme(1, 'membre', { nbReponses: 3, numDerniere: 3 }));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'messages/m2')));
  // Message anonyme : son auteur le supprime avec auteurMessage.
  await assertSucceeds(envoyer('membre', 'a1', { a: 0, anonyme: true }));
  await assertFails(deleteDoc(doc(db('autre'), 'messages/a1')));
  const d = db('membre'); const b = writeBatch(d);
  b.delete(doc(d, 'messages/a1')); b.delete(doc(d, 'messages/a1/auteurMessage/membre'));
  await assertSucceeds(b.commit());
});

test('signaler : une fois, jamais son propre contenu ; les modérateurs lisent et remettent à zéro', async () => {
  await semer('messages/m1', msgSeme(1, 'membre'));
  await semer('messages/m1/reponsesMessage/1', { auteurUid: 'autre', auteurNom: 'Autre Membre', anonyme: false, parAuteur: false, texte: 'R', creeLe: T0, modifieLe: null, masque: null });
  const signaler = (p, cle, cible) => {
    const d = db(p);
    return lotAvecLimite(d, uid(p), (b) => {
      b.set(doc(d, `messages/m1/signalements/${cle}`), { cible, motif: 'Déplacé', le: serverTimestamp() });
      b.update(doc(d, 'messages/m1'), { nbSignalements: increment(1) });
    });
  };
  await assertSucceeds(signaler('autre', 'autre', 'message'));
  await assertFails(signaler('autre', 'autre', 'message'));
  await assertFails(signaler('membre', 'membre', 'message')); // son propre message
  await assertSucceeds(signaler('membre', 'membre_1', '1'));
  await assertFails(signaler('autre', 'autre_1', '1')); // sa propre réponse
  await assertFails(signaler('autre', 'membre_1', '1')); // au nom d'un autre
  await assertFails(getDocs(collection(db('membre'), 'messages/m1/signalements')));
  await assertSucceeds(getDocs(collection(db('modo'), 'messages/m1/signalements')));
  if ((await getDoc(doc(db('modo'), 'messages/m1'))).data().nbSignalements !== 2) throw new Error('compteur des signalements');
  await assertFails(updateDoc(doc(db('autre'), 'messages/m1'), { nbSignalements: 0 }));
  const d = db('modo'); const b = writeBatch(d);
  b.delete(doc(d, 'messages/m1/signalements/autre')); b.delete(doc(d, 'messages/m1/signalements/membre_1'));
  b.update(doc(d, 'messages/m1'), { nbSignalements: 0 });
  await assertSucceeds(b.commit());
});

test('masquer : modérateurs (réversible), texte mis à part ; pas les membres', async () => {
  await semer('messages/m1', msgSeme(0, 'membre', { objet: 'Spam', texte: 'Pub' }));
  const masquer = (p) => {
    const d = db(p); const b = writeBatch(d);
    b.set(doc(d, 'messages/m1/prive/texte'), { objet: 'Spam', texte: 'Pub' });
    b.update(doc(d, 'messages/m1'), { objet: '', texte: '', masque: { par: uid(p), parNom: PROFILS[p].name, le: serverTimestamp() } });
    return b.commit();
  };
  await assertFails(masquer('autre'));
  await assertSucceeds(masquer('modo'));
  await assertFails(getDoc(doc(db('autre'), 'messages/m1/prive/texte')));
  await assertFails(updateDoc(doc(db('membre'), 'messages/m1'), { objet: 'Retour', modifieLe: serverTimestamp() }));
  const d = db('modo'); const b = writeBatch(d);
  b.update(doc(d, 'messages/m1'), { objet: 'Spam', texte: 'Pub', masque: null });
  b.delete(doc(d, 'messages/m1/prive/texte'));
  await assertSucceeds(b.commit());
});

test('brouillons et messages lus : privés à chaque membre', async () => {
  const br = (p, extra = {}) => ({ auteurUid: uid(p), anonyme: false, a: 1, objet: '', texte: 'Début…', modifieLe: serverTimestamp(), ...extra });
  await assertSucceeds(setDoc(doc(db('membre'), 'brouillonsMessages/b1'), br('membre')));
  await assertFails(setDoc(doc(db('membre'), 'brouillonsMessages/b2'), br('membre', { anonyme: true, a: 2 })));
  await assertFails(setDoc(doc(db('autre'), 'brouillonsMessages/b3'), br('membre')));
  await assertFails(setDoc(doc(db('autre'), 'brouillonsMessages/b1'), br('autre')));
  await assertFails(getDoc(doc(db('autre'), 'brouillonsMessages/b1')));
  await assertSucceeds(getDocs(query(collection(db('membre'), 'brouillonsMessages'), where('auteurUid', '==', 'membre'))));
  await assertSucceeds(deleteDoc(doc(db('membre'), 'brouillonsMessages/b1')));
  await assertSucceeds(setDoc(doc(db('membre'), 'lus/membre'), { depuis: serverTimestamp(), vus: { m1: serverTimestamp() } }));
  await assertFails(getDoc(doc(db('autre'), 'lus/membre')));
  await assertFails(setDoc(doc(db('autre'), 'lus/membre'), { depuis: serverTimestamp(), vus: {} }));
  await assertFails(setDoc(doc(db('nonverifie'), 'lus/nv'), { depuis: serverTimestamp(), vus: {} }));
});
