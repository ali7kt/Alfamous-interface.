// Règles de la banque de voix (onglet Sons, chantier 4, docs/SONS.md) : npm run test:regles
// Firestore : compteursAudio/{langue} et audios/{langue}_{n} ; Storage : sons/{langue}_{n}.{ext}.
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import { doc, getDoc, deleteDoc, setDoc, serverTimestamp, setLogLevel } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';

setLogLevel('silent');

let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-alfamous1',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await env.clearStorage(); });

const PROFILS = {
  membre: { uid: 'membre', name: 'Membre Essai', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', name: 'Autre Membre', nom: 'Autre Membre', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'Non Vérifié', nom: 'Non Vérifié', email_verified: false },
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
};
const ctx = (p) => {
  if (!p) return env.unauthenticatedContext();
  const { uid, ...jeton } = PROFILS[p];
  return env.authenticatedContext(uid, jeton);
};
const db = (p) => ctx(p).firestore();
const st = (p) => ctx(p).storage();

const fiche = (langue, n, extra = {}) => ({
  langue, n, son: 'b', syllabe: 'ba', mot: 'bateau', fichier: `${langue}_${n}.webm`, type: 'audio/webm', duree: 2.5,
  auteurUid: 'membre', auteurNom: 'Membre Essai', creeLe: serverTimestamp(), ...extra,
});
// Comme le client : compteur + fiche + limite dans le même lot.
function publier(p, langue, n, { compteur = n, extra = {}, id = `${langue}_${n}` } = {}) {
  const d = db(p);
  return lotAvecLimite(d, PROFILS[p]?.uid, (b) => {
    if (compteur != null) b.set(doc(d, `compteursAudio/${langue}`), { n: compteur });
    b.set(doc(d, `audios/${id}`), fiche(langue, n, extra));
  });
}

test('un membre enregistre fr_1 puis fr_2 ; lecture publique ; compteur lisible des membres', async () => {
  await assertSucceeds(publier('membre', 'fr', 1));
  await assertSucceeds(publier('membre', 'fr', 2));
  await assertSucceeds(publier('membre', 'ar', 1, { extra: { syllabe: 'بَ', mot: 'بَاب' } }));
  await assertSucceeds(getDoc(doc(db(), 'audios/fr_2')));
  await assertFails(getDoc(doc(db(), 'compteursAudio/fr')));
  await assertSucceeds(getDoc(doc(db('membre'), 'compteursAudio/fr')));
});

test('le numéro vient du compteur, augmenté dans le même lot (jamais deux fois le même)', async () => {
  await assertFails(publier('membre', 'fr', 1, { compteur: null }), 'sans compteur');
  await assertFails(publier('membre', 'fr', 2), 'compteur absent : on commence à 1');
  await assertSucceeds(publier('membre', 'fr', 1));
  await assertFails(publier('membre', 'fr', 3), 'saut de numéro');
  await assertFails(publier('membre', 'fr', 1, { compteur: 2, id: 'fr_2' }), 'identifiant différent du numéro');
  // Compteur seul, sans fiche : refusé.
  await assertFails(setDoc(doc(db('membre'), 'compteursAudio/fr'), { n: 2 }));
  // Après suppression de fr_1, le numéro 1 n'est pas repris.
  await assertSucceeds(deleteDoc(doc(db('membre'), 'audios/fr_1')));
  await assertFails(publier('membre', 'fr', 1, { compteur: 1 }));
  await assertSucceeds(publier('membre', 'fr', 2));
});

test('fiche refusée si elle est mal formée', async () => {
  const cas = {
    'langue inconnue': ['xx', 1, {}],
    'tifinagh (écriture, pas langue)': ['tfng', 1, {}],
    'son inconnu': ['fr', 1, { son: 'x' }],
    'syllabe vide': ['fr', 1, { syllabe: '' }],
    'mot trop long': ['fr', 1, { mot: 'm'.repeat(61) }],
    'type non audio': ['fr', 1, { type: 'video/webm' }],
    'fichier au mauvais nom': ['fr', 1, { fichier: 'fr_9.webm' }],
    'extension qui ne suit pas le type': ['fr', 1, { type: 'audio/mp4' }],
    'durée de 20 s': ['fr', 1, { duree: 20 }],
    'au nom d\'un autre': ['fr', 1, { auteurNom: 'Amha Nathali' }],
    'pour un autre compte': ['fr', 1, { auteurUid: 'autre' }],
    'champ en plus': ['fr', 1, { url: 'https://exemple' }],
  };
  for (const [nom, [langue, n, extra]] of Object.entries(cas)) {
    await assertFails(publier('membre', langue, n, { extra }), nom);
  }
  await assertSucceeds(publier('membre', 'fr', 1, { extra: { type: 'audio/mp4', fichier: 'fr_1.m4a', son: null, mot: '' } }));
});

test('visiteur et courriel non vérifié ne peuvent pas enregistrer', async () => {
  await assertFails(publier(null, 'fr', 1));
  await assertFails(publier('nonVerifie', 'fr', 1, { extra: { auteurUid: 'nv', auteurNom: 'Non Vérifié' } }));
});

test('suppression : l\'auteur ou un modérateur ; pas de modification', async () => {
  await publier('membre', 'fr', 1);
  await publier('membre', 'fr', 2);
  await assertFails(deleteDoc(doc(db('autre'), 'audios/fr_1')));
  await assertFails(setDoc(doc(db('membre'), 'audios/fr_1'), fiche('fr', 1, { mot: 'autre' })));
  await assertSucceeds(deleteDoc(doc(db('membre'), 'audios/fr_1')));
  await assertSucceeds(deleteDoc(doc(db('modo'), 'audios/fr_2')));
});

// ---------- Storage ----------
const SON = new Uint8Array(2048).fill(7);
const envoyer = (p, nom, type = 'audio/webm', octets = SON) => uploadBytes(ref(st(p), `sons/${nom}`), octets, { contentType: type });

test('Storage : l\'auteur de la fiche envoie son fichier une fois ; lecture publique', async () => {
  await publier('membre', 'fr', 1);
  const refus = async (p, nom) => { try { await assertFails(p); } catch (e) { throw new Error(`devrait être refusé : ${nom}`); } };
  await refus(envoyer('autre', 'fr_1.webm'), 'un autre membre');
  await refus(envoyer('membre', 'fr_1.webm', 'audio/mp4'), 'type différent de la fiche');
  await refus(envoyer('membre', 'fr_1.m4a', 'audio/webm'), 'nom différent de la fiche');
  await refus(envoyer('membre', 'fr_9.webm'), 'sans fiche');
  await refus(envoyer('membre', 'fr_1.webm', 'audio/webm', new Uint8Array(1024 * 1024 + 1)), 'plus de 1 Mo');
  await assertSucceeds(envoyer('membre', 'fr_1.webm'));
  await refus(envoyer('membre', 'fr_1.webm'), 'remplacer le fichier');
  await assertSucceeds(getBytes(ref(st(null), 'sons/fr_1.webm')));
  await assertFails(envoyer(null, 'fr_1.webm'));
});

// Fichiers à part (en_…) : le nettoyage de Storage entre deux tests n'est pas immédiat.
test('Storage : suppression par l\'auteur ou un modérateur, pas par un autre membre', async () => {
  await publier('membre', 'en', 1);
  await publier('membre', 'en', 2);
  await envoyer('membre', 'en_1.webm');
  await envoyer('membre', 'en_2.webm');
  await assertFails(deleteObject(ref(st('autre'), 'sons/en_1.webm')));
  await assertSucceeds(deleteObject(ref(st('membre'), 'sons/en_1.webm')));
  await assertSucceeds(deleteObject(ref(st('modo'), 'sons/en_2.webm')));
});

test('WAV (morceaux de l\'enregistrement en série) : fiche et fichier acceptés', async () => {
  await assertSucceeds(publier('membre', 'kab', 1, { extra: { type: 'audio/wav', fichier: 'kab_1.wav' } }));
  await assertFails(publier('membre', 'kab', 2, { extra: { type: 'audio/wav', fichier: 'kab_2.webm' } }), 'extension');
  await assertSucceeds(envoyer('membre', 'kab_1.wav', 'audio/wav'));
  await assertFails(envoyer('membre', 'kab_1.webm', 'audio/webm'), 'autre nom que la fiche');
});

test('nature (syllabe, mot, terme) facultative ; terme jusqu\'à 40 caractères', async () => {
  await assertSucceeds(publier('membre', 'ar', 1, { extra: { nature: 'mot', syllabe: 'ٱلْعَٰلَمِينَ', mot: 'لْ عَا لَ مِي نَ', son: null } }));
  await assertSucceeds(publier('membre', 'ar', 2, { extra: { nature: 'syllabe' } }));
  await assertSucceeds(publier('membre', 'ar', 3), 'sans nature (anciennes versions de l\'application)');
  await assertFails(publier('membre', 'ar', 4, { extra: { nature: 'phrase' } }));
  await assertSucceeds(publier('membre', 'ar', 4, { extra: { nature: 'terme', syllabe: 'x'.repeat(40) } }));
  await assertFails(publier('membre', 'ar', 5, { extra: { syllabe: 'x'.repeat(41) } }));
});
