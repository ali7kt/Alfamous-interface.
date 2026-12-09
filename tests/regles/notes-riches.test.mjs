// Règles des notes riches (coller tout le presse-papiers, 8 déc. 2026) : champs html et pieces des notes (Firestore),
// images et pièces jointes dans Storage notes/{uid}/{note}/images|fichiers/. npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import { doc, getDoc, setDoc, updateDoc, writeBatch, serverTimestamp, Timestamp, setLogLevel } from 'firebase/firestore';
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
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const ctx = (p) => { if (!p) return env.unauthenticatedContext(); const { uid, ...j } = PROFILS[p]; return env.authenticatedContext(uid, j); };
const db = (p) => ctx(p).firestore();
const st = (p) => ctx(p).storage();
const T0 = Timestamp.fromDate(new Date('2026-11-01T12:00:00Z'));
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
const semerFichier = (chemin, type = 'image/png') => env.withSecurityRulesDisabled((c) => uploadBytes(ref(c.storage(), chemin), new Uint8Array([1, 2, 3]), { contentType: type }));
async function lire(chemin) { let d; await env.withSecurityRulesDisabled(async (c) => { d = (await getDoc(doc(c.firestore(), chemin))).data(); }); return d; }

const PIECE = { nom: 'a.pdf', chemin: 'notes/membre/n1/fichiers/a.pdf', url: 'https://x/a.pdf', type: 'application/pdf', taille: 1000 };
const existante = (extra = {}) => ({
  auteurUid: 'membre', auteurNom: 'Membre Essai', titre: 'Titre', texte: 'Texte', lien: null, publie: false,
  creeLe: T0, modifieLe: T0, publieLe: null, activiteLe: T0, nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null, ...extra,
});
const nouvelle = (extra = {}) => ({
  auteurUid: 'membre', auteurNom: 'Membre Essai', titre: '', texte: 'Ma note', lien: null, publie: false,
  creeLe: serverTimestamp(), modifieLe: serverTimestamp(), activiteLe: serverTimestamp(), publieLe: null,
  nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null, ...extra,
});
const creer = (p, chemin, data) => { const d = db(p); return lotAvecLimite(d, PROFILS[p].uid, (b) => b.set(doc(d, chemin), data)); };

// ---------- Firestore ----------
test('créer une note riche (html, pièces) ; refus au-delà des limites', async () => {
  await assertSucceeds(creer('membre', 'notes/n1', nouvelle({ html: '<p>Ma <b>note</b></p>', pieces: [PIECE] })));
  await assertSucceeds(creer('membre', 'notes/n2', nouvelle())); // note simple, comme avant
  await assertFails(creer('membre', 'notes/n3', nouvelle({ html: 'x'.repeat(300001) })));
  await assertFails(creer('membre', 'notes/n4', nouvelle({ pieces: Array(11).fill(PIECE) })));
  await assertFails(creer('membre', 'notes/n5', nouvelle({ html: 12 })));
  await assertFails(creer('membre', 'notes/n6', nouvelle({ autre: 'x' })));
});

test('modifier : html et pièces en note privée, publication, fil publié avec historique (html gardé)', async () => {
  await semer('notes/n1', existante());
  await assertSucceeds(updateDoc(doc(db('membre'), 'notes/n1'), { html: '<p>Riche</p>', texte: 'Riche', pieces: [PIECE], modifieLe: serverTimestamp() }));
  await assertSucceeds(updateDoc(doc(db('membre'), 'notes/n1'), { titre: 'Fil', publie: true, publieLe: serverTimestamp(), activiteLe: serverTimestamp(), modifieLe: serverTimestamp(), html: '<p>Publié</p>' }));
  const n = await lire('notes/n1');
  const d = db('membre');
  // Version sans le html de la note : refusée ; avec : acceptée.
  let b = writeBatch(d);
  b.set(doc(d, `notes/n1/versions/${n.nbVersions}`), { titre: n.titre, texte: n.texte, lien: n.lien, le: n.modifieLe });
  b.update(doc(d, 'notes/n1'), { html: '<p>v2</p>', modifieLe: serverTimestamp(), nbVersions: n.nbVersions + 1 });
  await assertFails(b.commit());
  b = writeBatch(d);
  b.set(doc(d, `notes/n1/versions/${n.nbVersions}`), { titre: n.titre, texte: n.texte, lien: n.lien, le: n.modifieLe, html: n.html, pieces: n.pieces });
  b.update(doc(d, 'notes/n1'), { html: '<p>v2</p>', modifieLe: serverTimestamp(), nbVersions: n.nbVersions + 1 });
  await assertSucceeds(b.commit());
  await assertFails(updateDoc(doc(db('autre'), 'notes/n1'), { html: '<p>pirate</p>' }));
});

test('masquer un fil riche : html et pièces mis à part, puis remis', async () => {
  await semer('notes/n1', existante({ publie: true, publieLe: T0, html: '<p>Riche</p>', pieces: [PIECE] }));
  const d = db('modo');
  // Masquage qui laisse le html visible : refusé.
  let b = writeBatch(d);
  b.set(doc(d, 'notes/n1/prive/texte'), { titre: 'Titre', texte: 'Texte' });
  b.update(doc(d, 'notes/n1'), { titre: '', texte: '', masque: { par: 'modo', parNom: 'Modo Essai', le: serverTimestamp() } });
  await assertFails(b.commit());
  b = writeBatch(d);
  b.set(doc(d, 'notes/n1/prive/texte'), { titre: 'Titre', texte: 'Texte', html: '<p>Riche</p>', pieces: [PIECE] });
  b.update(doc(d, 'notes/n1'), { titre: '', texte: '', html: '', pieces: [], masque: { par: 'modo', parNom: 'Modo Essai', le: serverTimestamp() } });
  await assertSucceeds(b.commit());
  b = writeBatch(d);
  b.delete(doc(d, 'notes/n1/prive/texte'));
  b.update(doc(d, 'notes/n1'), { titre: 'Titre', texte: 'Texte', html: '<p>Riche</p>', pieces: [PIECE], masque: null });
  await assertSucceeds(b.commit());
  assert.equal((await lire('notes/n1')).html, '<p>Riche</p>');
});

// ---------- Storage ----------
const png = new Uint8Array([137, 80, 78, 71]);
test('Storage : l\'auteur envoie images et pièces (avant même la note), dans ses limites', async () => {
  await assertSucceeds(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/images/a.png'), png, { contentType: 'image/png' }));
  await assertSucceeds(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/fichiers/a.pdf'), png, { contentType: 'application/pdf' }));
  await assertFails(uploadBytes(ref(st('autre'), 'notes/membre/nouvelle/images/b.png'), png, { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(st(null), 'notes/membre/nouvelle/images/c.png'), png, { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/images/d.svg'), png, { contentType: 'image/svg+xml' }));
  await assertFails(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/images/e.pdf'), png, { contentType: 'application/pdf' }));
  await assertFails(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/fichiers/f.html'), png, { contentType: 'text/html' }));
  await assertFails(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/fichiers/g.js'), png, { contentType: 'application/javascript' }));
  await assertFails(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/images/h.png'), new Uint8Array(5 * 1024 * 1024 + 1), { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(st('membre'), 'notes/membre/nouvelle/fichiers/i.pdf'), new Uint8Array(10 * 1024 * 1024 + 1), { contentType: 'application/pdf' }));
});

test('Storage : note privée lue par son auteur seulement ; publiée, par tous ; masquée, plus par les visiteurs', async () => {
  await semerFichier('notes/membre/n1/images/a.png');
  await semerFichier('notes/membre/n1/fichiers/p.pdf', 'application/pdf');
  await semer('notes/n1', existante());
  await assertSucceeds(getBytes(ref(st('membre'), 'notes/membre/n1/images/a.png')));
  await assertFails(getBytes(ref(st('autre'), 'notes/membre/n1/images/a.png')));
  await assertFails(getBytes(ref(st(null), 'notes/membre/n1/fichiers/p.pdf')));
  await assertSucceeds(getBytes(ref(st('modo'), 'notes/membre/n1/images/a.png')));
  await semer('notes/n1', existante({ publie: true, publieLe: T0 }));
  await assertSucceeds(getBytes(ref(st(null), 'notes/membre/n1/images/a.png')));
  await assertSucceeds(getBytes(ref(st('autre'), 'notes/membre/n1/fichiers/p.pdf')));
  // Chemin d'un autre auteur que celui de la note publiée : refusé.
  await semerFichier('notes/autre/n1/images/x.png');
  await assertFails(getBytes(ref(st(null), 'notes/autre/n1/images/x.png')));
  await semer('notes/n1', existante({ publie: true, publieLe: T0, masque: { par: 'modo', parNom: 'Modo Essai', le: T0 } }));
  await assertFails(getBytes(ref(st(null), 'notes/membre/n1/images/a.png')));
});

test('Storage : effacer, par l\'auteur ou l\'admin seulement', async () => {
  await semerFichier('notes/membre/n1/images/a.png');
  await semerFichier('notes/membre/n1/images/b.png');
  await assertFails(deleteObject(ref(st('autre'), 'notes/membre/n1/images/a.png')));
  await assertFails(deleteObject(ref(st('modo'), 'notes/membre/n1/images/a.png')));
  await assertSucceeds(deleteObject(ref(st('membre'), 'notes/membre/n1/images/a.png')));
  await assertSucceeds(deleteObject(ref(st('admin'), 'notes/membre/n1/images/b.png')));
});

// ---------- Contexte d'une note (éditeur unique, 9 déc. 2026) ----------
test('contexte d\'une note : privé à son auteur, même publiée ; écrit avec la note ; supprimé avec elle', async () => {
  const contexte = () => ({ contexte: { versets: [{ ref: '112:1', cite: false, note: '' }] }, majLe: serverTimestamp() });
  const C = 'notes/n1/atelier/contexte';
  let d = db('membre');
  await assertSucceeds(lotAvecLimite(d, 'membre', (b) => { b.set(doc(d, 'notes/n1'), nouvelle()); b.set(doc(d, C), contexte()); }));
  await assertFails(setDoc(doc(db('membre'), 'notes/absente/atelier/contexte'), contexte()), 'note absente');
  await assertFails(setDoc(doc(db('membre'), 'notes/n1/atelier/autre'), contexte()), 'autre document');
  await assertFails(setDoc(doc(db('membre'), C), { ...contexte(), x: 1 }), 'champ en trop');
  await assertFails(setDoc(doc(db('membre'), C), { contexte: 'x', majLe: serverTimestamp() }), 'pas une liste de champs');
  await assertSucceeds(setDoc(doc(db('membre'), C), contexte()));
  await semer('notes/n1', existante({ publie: true, publieLe: T0 }));
  await assertSucceeds(getDoc(doc(db('membre'), C)));
  for (const p of [null, 'autre', 'modo', 'admin']) {
    await assertFails(getDoc(doc(db(p), C)), `${p} : lecture`);
    await assertFails(setDoc(doc(db(p), C), contexte()), `${p} : écriture`);
  }
  await semer('notes/n1', existante());
  d = db('membre');
  const b = writeBatch(d);
  b.delete(doc(d, C)); b.delete(doc(d, 'notes/n1'));
  await assertSucceeds(b.commit());
});
