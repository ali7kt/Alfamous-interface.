#!/usr/bin/env node
// Noms affichés (docs/maquettes/mon-compte.html) : donne à chaque compte existant sa revendication « nom »,
// seule signature acceptée par les règles depuis ce chantier, et remplit nomsMembres (mentions « @ », unicité).
// Profil public (chantier « Qui suis-je », 30 nov. 2026) : crée aussi profils/{uid} de chaque compte (nom, date
// d'inscription) ou y remet le nom actuel ; la présentation écrite par le membre n'est jamais touchée.
//
//   npm run migrer:noms                                  émulateurs : montre ce qui serait fait
//   npm run migrer:noms -- --ecrire                      émulateurs : le fait
//   npm run migrer:noms -- --projet essai --ecrire
//   npm run migrer:noms -- --projet prod --ecrire        (confirmation demandée)
//   Relançable sans risque (chantier profil public : à relancer une fois après la mise en ligne).
//
// À lancer juste après le déploiement des règles et des fonctions : jusque-là, un compte sans « nom » ne peut
// plus publier. Le nom de profil actuel est gardé ; un doublon (même nom sans majuscules ni accents) reçoit
// « (2) », « (3) »… : le compte le plus ancien garde le nom. Relancer le script ne change rien de plus.
// Pour un vrai projet : clé de compte de service HORS du dépôt (set GOOGLE_APPLICATION_CREDENTIALS=C:\…\cle.json).
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { planMigration, profilInitial } from '../functions/noms-outils.js';

const args = process.argv.slice(2);
const iProjet = args.indexOf('--projet');
const alias = iProjet >= 0 ? args[iProjet + 1] : null;
const ecrire = args.includes('--ecrire');
const arreter = (m) => { console.error(m); process.exit(1); };

let app;
if (!alias) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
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
    const ok = (await rl.question('Production : poser le nom de chaque compte ? (oui/non) ')).trim().toLowerCase() === 'oui';
    rl.close();
    if (!ok) arreter('Annulé.');
  }
}

const auth = getAuth(app);
const db = getFirestore(app);
const comptes = [];
let page;
do {
  page = await auth.listUsers(1000, page?.pageToken);
  comptes.push(...page.users);
} while (page.pageToken);
// Le plus ancien d'abord : c'est lui qui garde un nom en double.
comptes.sort((a, b) => Date.parse(a.metadata.creationTime) - Date.parse(b.metadata.creationTime));
const parUid = new Map(comptes.map((c) => [c.uid, c]));

const plan = planMigration(comptes);
let poses = 0;
let profils = 0;
for (const p of plan) {
  const c = parUid.get(p.uid);
  const renomme = p.poser && p.nom !== (c.displayName || '');
  if (p.poser) console.log(`${(c.email || p.uid).padEnd(34)} → « ${p.nom} »${renomme ? `  (profil : « ${c.displayName || ''} »)` : ''}`);
  if (!ecrire) continue;
  if (p.poser) {
    await auth.setCustomUserClaims(p.uid, { ...(c.customClaims || {}), nom: p.nom });
    if (renomme) await auth.updateUser(p.uid, { displayName: p.nom });
    poses++;
  }
  await db.doc(`nomsMembres/${p.uid}`).set({ nom: p.nom, cle: p.cle }, { merge: true }); // garde « anciennes »
  const h = db.doc(`nomsHistorique/${p.uid}`);
  if (!(await h.get()).exists) await h.set({ nom: p.nom, depuis: null, anciens: [] });
  const profil = db.doc(`profils/${p.uid}`);
  if ((await profil.get()).exists) await profil.set({ nom: p.nom, cle: p.cle }, { merge: true });
  else { await profil.set(profilInitial({ nom: p.nom, cle: p.cle, inscritMs: Date.parse(c.metadata.creationTime) })); profils++; }
}
console.log(ecrire
  ? `${poses} compte(s) reçoivent leur nom ; ${plan.length} nom(s) dans nomsMembres ; ${profils} profil(s) public(s) créé(s). Chacun le voit en rechargeant la page.`
  : `${plan.filter((p) => p.poser).length} compte(s) à migrer sur ${plan.length}. Rien n'est écrit : ajoutez --ecrire.`);
