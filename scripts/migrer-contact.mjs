#!/usr/bin/env node
// Passage de l'ancien Contact (courriels, infolettre) à la messagerie (docs/maquettes/contact-messagerie.html).
//
//   node scripts/migrer-contact.mjs --projet essai            montre ce qui serait fait (rien n'est écrit)
//   node scripts/migrer-contact.mjs --projet essai --ecrire   le fait
//   node scripts/migrer-contact.mjs --projet prod --ecrire    (confirmation demandée)
//   node scripts/migrer-contact.mjs                           émulateurs
//
// 1. Chaque contact/{id} devient messages/{id} : adressé aux « Modérateurs » (a = 2, comme avant), signé du nom
//    donné, ses réponses deviennent reponsesMessage/1, 2, 3… Un expéditeur sans compte n'a que son courriel pour
//    être joint : il est ajouté à la fin du texte (déjà visible des modérateurs dans l'ancien Contact).
// 2. Les collections de l'infolettre et de l'envoi de courriels sont effacées : abonnes, infolettre,
//    envoisInfolettre, limitesContact, courrielsEssai, puis contact.
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
const ecrire = args.includes('--ecrire');
const arreter = (m) => { console.error(m); process.exit(1); };

let app;
if (!alias) {
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  app = initializeApp({ projectId: 'demo-alfamous1' });
  console.log('Cible : émulateurs (demo-alfamous1).');
} else {
  const projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
  if (!projectId) arreter(`Projet inconnu : ${alias} (essai ou prod).`);
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : set GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
  app = initializeApp({ credential: applicationDefault(), projectId });
  console.log(`Cible : ${projectId}.`);
  if (ecrire && alias === 'prod') {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ok = (await rl.question('Production : migrer Contact et effacer l\'infolettre ? (oui/non) ')).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}
const db = getFirestore(app);
const TEXTE_MAX = 8000;

// Ancien message (+ ses réponses) → nouveau message et ses réponses.
function convertir(ancien, reponses) {
  const reps = [...reponses].sort((a, b) => (a.le?.toMillis?.() ?? 0) - (b.le?.toMillis?.() ?? 0));
  const piedCourriel = !ancien.uid && ancien.courriel ? `\n\n— Courriel de l'expéditeur (sans compte) : ${ancien.courriel}` : '';
  const texte = `${String(ancien.message || '').slice(0, TEXTE_MAX - piedCourriel.length)}${piedCourriel}` || '(message vide)';
  const nouvelles = reps.map((r, i) => ({
    id: String(i + 1),
    data: {
      auteurUid: r.parUid || null, auteurNom: r.parNom || 'Alfamous', anonyme: false, parAuteur: !!r.parUid && r.parUid === ancien.uid,
      texte: String(r.texte || '').slice(0, TEXTE_MAX) || '(réponse vide)', creeLe: r.le || ancien.creeLe, modifieLe: null, masque: null,
    },
  }));
  const message = {
    a: 2, anonyme: false, auteurUid: ancien.uid || null, auteurNom: ancien.nom || 'Visiteur',
    objet: String(ancien.sujet || 'Sans objet').slice(0, 140), texte, creeLe: ancien.creeLe, modifieLe: null,
    activiteLe: ancien.activiteLe || ancien.creeLe, nbReponses: nouvelles.length, numDerniere: nouvelles.length,
    nbReponsesAutrui: nouvelles.filter((r) => !r.data.parAuteur).length, nbSignalements: 0, retiree: null, masque: null,
  };
  return { message, reponses: nouvelles };
}

const anciens = (await db.collection('contact').get()).docs;
console.log(`${anciens.length} message(s) de l'ancien Contact.`);
for (const d of anciens) {
  const reps = (await d.ref.collection('reponses').get()).docs.map((r) => r.data());
  const { message, reponses } = convertir(d.data(), reps);
  console.log(` - ${d.id} : « ${message.objet} » de ${message.auteurNom}, ${reponses.length} réponse(s)`);
  if (!ecrire) continue;
  const lot = db.batch();
  lot.set(db.doc(`messages/${d.id}`), message);
  reponses.forEach((r) => lot.set(db.doc(`messages/${d.id}/reponsesMessage/${r.id}`), r.data));
  await lot.commit();
}
for (const c of ['abonnes', 'infolettre', 'envoisInfolettre', 'limitesContact', 'courrielsEssai', 'contact']) {
  const n = (await db.collection(c).count().get()).data().count;
  console.log(`${c} : ${n} document(s) ${ecrire ? 'effacé(s)' : 'à effacer'}.`);
  if (ecrire && n) await db.recursiveDelete(db.collection(c));
}
console.log(ecrire ? 'Migration terminée.' : 'Rien n\'a été écrit (ajoutez --ecrire).');
