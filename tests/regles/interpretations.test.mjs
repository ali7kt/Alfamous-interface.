// Règles des interprétations de versets (tafsīr) et de l'annuaire des interprètes : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import {
  doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel,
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
  sansNom: { uid: 'sansnom', name: 'Sans Nom', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'Non Vérifié', nom: 'Non Vérifié', email_verified: false },
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => {
  if (!p) return env.unauthenticatedContext().firestore();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton).firestore();
};

const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const ID = '112-1_membre';
const existant = (extra = {}) => ({
  cle: '112:1', auteurUid: 'membre', auteurNom: 'Membre Essai', texte: 'Interprétation d\'essai',
  creeLe: T0, modifieLe: null, nbVersions: 1, masque: null, ...extra,
});
const nouvelle = (extra = {}) => ({
  cle: '112:1', auteurUid: 'membre', auteurNom: 'Membre Essai', texte: 'Nouvelle interprétation',
  creeLe: serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null, ...extra,
});
const creer = (p, chemin, data) => { const d = db(p); return lotAvecLimite(d, p ? PROFILS[p].uid : null, (b) => b.set(doc(d, chemin), data)); };
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
// Publication « comme l'application » : interprétation + entrée de l'annuaire des interprètes, dans le même lot.
const publier = (p, id, data, interprete = { nom: PROFILS[p].nom, dernier: id, majLe: serverTimestamp() }) => {
  const d = db(p);
  return lotAvecLimite(d, PROFILS[p].uid, (b) => {
    b.set(doc(d, `interpretations/${id}`), data);
    b.set(doc(d, `interpretes/${PROFILS[p].uid}`), interprete);
  });
};
function lotModifier(d, id, ancien, texte) {
  const b = writeBatch(d);
  b.set(doc(d, `interpretations/${id}/versions/${ancien.nbVersions}`), { texte: ancien.texte, le: ancien.modifieLe ?? ancien.creeLe });
  b.update(doc(d, `interpretations/${id}`), { texte, modifieLe: serverTimestamp(), nbVersions: ancien.nbVersions + 1 });
  return b.commit();
}
function lotMasquer(d, id, texte, p = 'modo') {
  const b = writeBatch(d);
  b.set(doc(d, `interpretations/${id}/prive/texte`), { texte });
  b.update(doc(d, `interpretations/${id}`), { texte: '', masque: { par: PROFILS[p].uid, parNom: PROFILS[p].nom, le: serverTimestamp() } });
  return b.commit();
}
function lotDemasquer(d, id, texte) {
  const b = writeBatch(d);
  b.delete(doc(d, `interpretations/${id}/prive/texte`));
  b.update(doc(d, `interpretations/${id}`), { texte, masque: null });
  return b.commit();
}

test('lecture publique des interprétations et de l\'annuaire (visiteur compris)', async () => {
  await semer(`interpretations/${ID}`, existant());
  await semer('interpretes/membre', { nom: 'Membre Essai', dernier: ID, majLe: T0 });
  await assertSucceeds(getDoc(doc(db(), `interpretations/${ID}`)));
  await assertSucceeds(getDocs(collection(db(), 'interpretations')));
  await assertSucceeds(getDocs(collection(db(), 'interpretes')));
});

test('niveau 1 publie son interprétation et entre dans l\'annuaire (même lot)', async () => {
  await assertSucceeds(publier('membre', ID, nouvelle()));
  await assertSucceeds(publier('membre', '2-255_membre', nouvelle({ cle: '2:255' })));
});

test('identifiant imposé : une seule interprétation par membre et par verset', async () => {
  await assertFails(creer('membre', 'interpretations/libre', nouvelle()));
  await assertFails(creer('membre', 'interpretations/112-2_membre', nouvelle())); // autre verset que la clé
  await assertFails(creer('membre', 'interpretations/112-1_autre', nouvelle())); // au nom d'un autre
  await assertSucceeds(creer('membre', `interpretations/${ID}`, nouvelle()));
  // Deuxième création sur le même document : c'est une mise à jour, refusée (il faut passer par une version).
  await assertFails(creer('membre', `interpretations/${ID}`, nouvelle({ texte: 'Encore' })));
});

test('visiteur, courriel non vérifié et compte sans nom ne publient pas', async () => {
  await assertFails(creer(null, `interpretations/${ID}`, nouvelle()));
  await assertFails(creer('nonVerifie', 'interpretations/112-1_nv', nouvelle({ auteurUid: 'nv', auteurNom: 'Non Vérifié' })));
  await assertFails(creer('sansNom', 'interpretations/112-1_sansnom', nouvelle({ auteurUid: 'sansnom', auteurNom: '' })));
});

test('interprétation refusée si elle est mal formée', async () => {
  const cas = {
    'signée d\'un autre nom': nouvelle({ auteurNom: 'Amha Nathali' }),
    'au nom d\'un autre compte': nouvelle({ auteurUid: 'autre' }),
    'texte vide': nouvelle({ texte: '' }),
    'texte de 4 001 caractères': nouvelle({ texte: 'x'.repeat(4001) }),
    'date fournie par le client': nouvelle({ creeLe: T0 }),
    'déjà masquée': nouvelle({ masque: { par: 'membre' } }),
    'plusieurs versions': nouvelle({ nbVersions: 2 }),
    'champ en trop': nouvelle({ type: 'verset' }),
  };
  for (const [nom, data] of Object.entries(cas)) await assertFails(creer('membre', `interpretations/${ID}`, data), nom);
  for (const cle of ['0:1', '1:0', '2-255', '1234:1', '']) {
    await assertFails(creer('membre', `interpretations/${cle.replace(':', '-')}_membre`, nouvelle({ cle })), cle);
  }
  await assertSucceeds(creer('membre', `interpretations/${ID}`, nouvelle({ texte: 'x'.repeat(4000) })));
});

test('annuaire : seulement soi, sous son nom, avec une interprétation à soi écrite dans le lot', async () => {
  await semer('interpretations/112-1_autre', existant({ auteurUid: 'autre', auteurNom: 'Autre Membre' }));
  const d = db('membre');
  // Sans interprétation dans le lot (ou celle d'un autre) : refusé.
  await assertFails(setDoc(doc(d, 'interpretes/membre'), { nom: 'Membre Essai', dernier: ID, majLe: serverTimestamp() }));
  await assertFails(setDoc(doc(d, 'interpretes/membre'), { nom: 'Membre Essai', dernier: '112-1_autre', majLe: serverTimestamp() }));
  // Autre nom, autre compte, champ en trop : refusé.
  await assertFails(publier('membre', ID, nouvelle(), { nom: 'Faux Nom', dernier: ID, majLe: serverTimestamp() }));
  await assertFails(publier('membre', ID, nouvelle(), { nom: 'Membre Essai', dernier: ID, majLe: serverTimestamp(), nb: 3 }));
  await assertFails(lotAvecLimite(d, 'membre', (b) => {
    b.set(doc(d, `interpretations/${ID}`), nouvelle());
    b.set(doc(d, 'interpretes/autre'), { nom: 'Membre Essai', dernier: ID, majLe: serverTimestamp() });
  }));
  // Effacer l'entrée : admin seulement.
  await semer('interpretes/membre', { nom: 'Membre Essai', dernier: ID, majLe: T0 });
  await assertFails(deleteDoc(doc(db('membre'), 'interpretes/membre')));
  await assertFails(deleteDoc(doc(db('modo'), 'interpretes/membre')));
  await assertSucceeds(deleteDoc(doc(db('admin'), 'interpretes/membre')));
});

test('l\'auteur modifie son interprétation ; l\'ancienne version est gardée', async () => {
  await semer(`interpretations/${ID}`, existant());
  await assertSucceeds(lotModifier(db('membre'), ID, existant(), 'Version 2'));
  await assertSucceeds(getDoc(doc(db(), `interpretations/${ID}/versions/1`)));
  let apres;
  await env.withSecurityRulesDisabled(async (c) => { apres = (await getDoc(doc(c.firestore(), `interpretations/${ID}`))).data(); });
  if (apres.nbVersions !== 2 || apres.texte !== 'Version 2') throw new Error('modification non enregistrée');
  await assertSucceeds(lotModifier(db('membre'), ID, apres, 'Version 3'));
});

test('modification refusée sans version, par un autre, ou en changeant le verset', async () => {
  await semer(`interpretations/${ID}`, existant());
  const d = db('membre');
  await assertFails(updateDoc(doc(d, `interpretations/${ID}`), { texte: 'Sans version', modifieLe: serverTimestamp(), nbVersions: 2 }));
  await assertFails(lotModifier(db('autre'), ID, existant(), 'Pas à moi'));
  await assertFails(lotModifier(db('modo'), ID, existant(), 'Pas à moi non plus'));
  const b = writeBatch(d);
  b.set(doc(d, `interpretations/${ID}/versions/1`), { texte: 'Faux original', le: T0 });
  b.update(doc(d, `interpretations/${ID}`), { texte: 'V2', modifieLe: serverTimestamp(), nbVersions: 2 });
  await assertFails(b.commit());
  await assertFails(updateDoc(doc(d, `interpretations/${ID}`), { cle: '1:1' }));
});

test('masquage par un modérateur ; texte original réservé aux modérateurs', async () => {
  await semer(`interpretations/${ID}`, existant());
  await assertFails(lotMasquer(db('membre'), ID, 'Interprétation d\'essai', 'membre'));
  await assertFails(lotMasquer(db('modo'), ID, 'Texte changé'));
  await assertSucceeds(lotMasquer(db('modo'), ID, 'Interprétation d\'essai'));
  await assertFails(getDoc(doc(db('membre'), `interpretations/${ID}/prive/texte`)));
  await assertSucceeds(getDoc(doc(db('modo'), `interpretations/${ID}/prive/texte`)));
  await assertFails(getDoc(doc(db(), `interpretations/${ID}/versions/1`)));
  const masquee = (await getDoc(doc(db(), `interpretations/${ID}`))).data();
  await assertFails(lotModifier(db('membre'), ID, masquee, 'Contourner'));
  await assertFails(lotDemasquer(db('modo'), ID, 'Autre texte'));
  await assertSucceeds(lotDemasquer(db('modo'), ID, 'Interprétation d\'essai'));
});

test('signaler : une fois, pas sa propre interprétation ; lu par les modérateurs', async () => {
  await semer(`interpretations/${ID}`, existant());
  const chemin = `interpretations/${ID}/signalements/autre`;
  await assertFails(creer('membre', `interpretations/${ID}/signalements/membre`, { motif: '', le: serverTimestamp() }));
  await assertFails(creer('autre', `interpretations/${ID}/signalements/membre`, { motif: '', le: serverTimestamp() }));
  await assertSucceeds(creer('autre', chemin, { motif: 'Hors sujet', le: serverTimestamp() }));
  await assertFails(creer('autre', chemin, { motif: 'Encore', le: serverTimestamp() }));
  await assertFails(getDocs(collection(db('membre'), `interpretations/${ID}/signalements`)));
  await assertSucceeds(getDocs(collection(db('modo'), `interpretations/${ID}/signalements`)));
});

test('suppression définitive : admin seulement (l\'auteur ne supprime pas)', async () => {
  await semer(`interpretations/${ID}`, existant());
  await semer(`interpretations/${ID}/versions/1`, { texte: 'V1', le: T0 });
  await assertFails(deleteDoc(doc(db('membre'), `interpretations/${ID}`)));
  await assertFails(deleteDoc(doc(db('modo'), `interpretations/${ID}`)));
  await assertSucceeds(deleteDoc(doc(db('admin'), `interpretations/${ID}/versions/1`)));
  await assertSucceeds(deleteDoc(doc(db('admin'), `interpretations/${ID}`)));
});

// ---------- Import au format tanzil (chantier Tafsir 3) : lots de la page Tafsir ----------
test('import : 20 créations dans un lot (une publication comptée), avec l\'annuaire', async () => {
  const d = db('membre');
  const cles = Array.from({ length: 20 }, (_, i) => `2:${i + 1}`);
  await assertSucceeds(lotAvecLimite(d, 'membre', (b) => {
    for (const cle of cles) b.set(doc(d, `interpretations/${cle.replace(':', '-')}_membre`), nouvelle({ cle }));
    b.set(doc(d, 'interpretes/membre'), { nom: 'Membre Essai', dernier: '2-20_membre', majLe: serverTimestamp() });
  }));
  // Une ligne d'un autre membre glissée dans le lot : tout le lot est refusé.
  await assertFails(lotAvecLimite(d, 'membre', (b) => {
    b.set(doc(d, 'interpretations/3-1_membre'), nouvelle({ cle: '3:1' }));
    b.set(doc(d, 'interpretations/3-2_autre'), nouvelle({ cle: '3:2', auteurUid: 'autre', auteurNom: 'Autre Membre' }));
  }));
});

test('import : 5 remplacements dans un lot (version précédente + nouveau texte)', async () => {
  const ids = [1, 2, 3, 4, 5].map((v) => `1-${v}_membre`);
  for (const [i, id] of ids.entries()) await semer(`interpretations/${id}`, existant({ cle: `1:${i + 1}` }));
  const d = db('membre');
  const b = writeBatch(d);
  for (const id of ids) {
    b.set(doc(d, `interpretations/${id}/versions/1`), { texte: 'Interprétation d\'essai', le: T0 });
    b.update(doc(d, `interpretations/${id}`), { texte: 'Texte importé', modifieLe: serverTimestamp(), nbVersions: 2 });
  }
  await assertSucceeds(b.commit());
  // Celle d'un autre membre ne peut pas être remplacée par un import.
  await semer('interpretations/1-6_autre', existant({ cle: '1:6', auteurUid: 'autre', auteurNom: 'Autre Membre' }));
  await assertFails(lotModifier(d, '1-6_autre', existant(), 'Texte importé'));
});
