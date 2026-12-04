#!/usr/bin/env node
// Chantier Tafsir 3 : import des interprétations préparées (format tanzil) et des rendus de versets des articles.
// Décisions de l'auteur (4 déc. 2026, docs/DECISIONS.md) : scripts/lib/import-interpretations.mjs.
//
// Source : import/interpretations/ (jamais dans Git) : Interpretations-<Nom>.txt et controle-<Nom>.csv par auteur.
//
//   npm run importer:interpretations                                à blanc : rapport, rien n'est écrit
//   npm run importer:interpretations -- --projet essai --ecrire     écrit sur alfamous-essai
//   npm run importer:interpretations -- --projet essai --purger     retire ce que ce script a écrit (interprétations
//        importées sans modification ultérieure, commentaires tirés des articles) ; les commentaires du classeur
//        supprimés reviennent avec « npm run importer -- --projet essai --ecrire ».
//   --projet prod : alfamous-atelier, confirmation PROD demandée. Sans --projet avec --ecrire : émulateurs.
//   --source <dossier> : autre dossier que import/interpretations.
//
// Comptes : Amha Nathali = compte de l'auteur (sur les émulateurs : admin@essai.local) ; un autre auteur = le membre
// dont le profil porte ce nom, sinon un identifiant « import-<nom> » sans compte (signature sans lien de profil).
// Pour un vrai projet : clé de compte de service HORS du dépôt (GOOGLE_APPLICATION_CREDENTIALS).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { lireCsv } from './lib/csv.mjs';
import { extraireVersets, harmoniserAuteur, SOURCE as SOURCE_CLASSEUR } from './lib/import.mjs';
import { AUTEUR as AUTEUR_BLOG, COURRIEL_AUTEUR, SOURCE as SOURCE_BLOGGER } from './lib/import-articles.mjs';
import {
  auteurDuFichier, suffixe, lireControle, preparerAuteur, commentairesRemplaces,
  SOURCE_INTERPRETATIONS, SOURCE_RENDUS, BLOG,
} from './lib/import-interpretations.mjs';
import { planImport, idInterpretation } from '../src/js/interpretations-outils.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const valeur = (nom) => { const i = args.indexOf(nom); return i >= 0 ? args[i + 1] : null; };
const alias = valeur('--projet');
const source = valeur('--source') || join(RACINE, 'import/interpretations');
const mode = args.includes('--purger') ? 'purger' : args.includes('--ecrire') ? 'ecrire' : 'a-blanc';
const arreter = (msg) => { console.error(msg); process.exit(1); };

const nbParSourate = new Map(JSON.parse(readFileSync(join(RACINE, 'donnees/sourates.json'), 'utf8')).map((s) => [s.n, s.versets]));
const nbVersets = (s) => nbParSourate.get(s) || 0;

// ---------- Fichiers préparés ----------
if (!existsSync(source)) arreter(`Dossier introuvable : ${source}`);
const auteurs = readdirSync(source).map((f) => ({ fichier: f, auteur: auteurDuFichier(f) })).filter((x) => x.auteur)
  .map(({ fichier, auteur }) => {
    const csv = join(source, `controle-${suffixe(auteur)}.csv`);
    if (!existsSync(csv)) arreter(`Fiche de contrôle absente pour ${auteur} : ${csv}`);
    const prep = preparerAuteur({ txt: readFileSync(join(source, fichier), 'utf8'), controle: lireControle(readFileSync(csv, 'utf8')), nbVersets });
    return { auteur, fichier, ...prep };
  });
if (!auteurs.length) arreter(`Aucun fichier Interpretations-<Nom>.txt dans ${source}.`);

// ---------- Firebase ----------
let db = null; let auth = null; let FieldValue = null; let Timestamp = null;
if (mode !== 'a-blanc' || alias) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const fs = await import('firebase-admin/firestore');
  const { getAuth } = await import('firebase-admin/auth');
  ({ FieldValue, Timestamp } = fs);
  let app;
  if (!alias) {
    process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
    process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
    app = initializeApp({ projectId: 'demo-alfamous1' });
    console.log('Cible : émulateurs (demo-alfamous1).');
  } else {
    const projets = JSON.parse(readFileSync(join(RACINE, '.firebaserc'), 'utf8')).projects;
    const projectId = projets[alias];
    if (!projectId || alias === 'default') arreter(`Projet inconnu : ${alias} (essai ou prod).`);
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service : set GOOGLE_APPLICATION_CREDENTIALS=C:\\chemin\\hors\\depot\\cle.json');
    app = initializeApp({ credential: applicationDefault(), projectId });
    console.log(`Cible : ${projectId}.`);
  }
  db = fs.getFirestore(app);
  auth = getAuth(app);
}

// Compte de chaque auteur.
const pseudo = (nom) => `import-${nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
async function uidDe(auteur) {
  if (!auth) return pseudo(auteur);
  if (auteur === AUTEUR_BLOG) {
    for (const courriel of [COURRIEL_AUTEUR, ...(alias ? [] : ['admin@essai.local'])]) {
      try { return (await auth.getUserByEmail(courriel)).uid; } catch { /* suivant */ }
    }
    arreter(`Aucun compte ${COURRIEL_AUTEUR} sur ce projet : import impossible pour ${auteur}.`);
  }
  const snap = await db.collection('profils').where('nom', '==', auteur).limit(1).get();
  return snap.empty ? pseudo(auteur) : snap.docs[0].id;
}
for (const a of auteurs) {
  a.uid = await uidDe(a.auteur);
  // Signature : celle du fichier (comme l'import du classeur) ; prévenir si le compte porte un autre nom.
  if (db && !a.uid.startsWith('import-')) {
    const nom = (await db.doc(`profils/${a.uid}`).get()).data()?.nom;
    if (nom && nom !== a.auteur) console.log(`Attention : le compte de ${a.auteur} s'affiche « ${nom} » ; les interprétations importées sont signées « ${a.auteur} ».`);
  }
}

// ---------- Articles (lien des commentaires tirés des articles) ----------
const articlesParUrl = new Map();
if (db) {
  const snap = await db.collection('articles').where('import.source', '==', SOURCE_BLOGGER).get();
  for (const d of snap.docs) { const x = d.data(); if (x.import?.url) articlesParUrl.set(x.import.url, { id: d.id, slug: x.slug || null, titre: x.titre }); }
}

// ---------- Commentaires du classeur (phase 4) ----------
// Sur un projet : lus dans Firestore. À blanc sans projet : reconstitués depuis le classeur (simulation).
async function commentairesClasseur() {
  if (db) {
    const snap = await db.collection('commentaires').where('import.source', '==', SOURCE_CLASSEUR).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  const csv = join(RACINE, 'import/Lexique-Coran - Versets1.csv');
  if (!existsSync(csv)) return null;
  return extraireVersets(lireCsv(readFileSync(csv, 'utf8')))
    .map((c) => ({ id: `imp-v-${c.cle.replace(':', '-')}-${c.ordre}`, type: 'verset', cle: c.cle, auteurNom: harmoniserAuteur(c.auteur), texte: c.texte }));
}
const classeur = await commentairesClasseur();

// ---------- Plan ----------
const L = [`Import des interprétations (${mode === 'a-blanc' ? 'à blanc' : mode}${alias ? ` sur ${alias}` : db ? ' sur les émulateurs' : ''}) — ${new Date().toISOString().slice(0, 16)}`, ''];
for (const a of auteurs) {
  const existantes = db ? (await db.collection('interpretations').where('auteurUid', '==', a.uid).get()).docs.map((d) => ({ id: d.id, ...d.data() })) : [];
  a.existantes = existantes;
  a.plan = planImport(a.interpretations, existantes);
  a.remplaces = classeur ? commentairesRemplaces(a.aSupprimer, classeur, a.auteur) : [];
  const trouves = new Set(a.remplaces.map((id) => id.replace(/^imp-v-(\d+)-(\d+)-\d+$/, '$1:$2')));
  // Commentaire introuvable : normal si l'interprétation est déjà en place (import précédent) ; à signaler sinon.
  const enPlace = new Set(a.plan.identiques.map((e) => e.cle));
  a.dejaTraites = a.aSupprimer.filter((x) => !trouves.has(x.cle) && enPlace.has(x.cle)).length;
  a.introuvables = a.aSupprimer.filter((x) => !trouves.has(x.cle) && !enPlace.has(x.cle)).map((x) => x.cle);
  a.sansArticle = a.rendus.filter((r) => db && !articlesParUrl.has(`${BLOG}${r.adresse}`)).length;
  L.push(`${a.auteur} (${a.fichier}) — compte ${!auth ? "cherché au moment d'écrire" : a.uid.startsWith('import-') ? `aucun (identifiant ${a.uid})` : a.uid}`,
    `  Interprétations : ${a.interpretations.length} (nouvelles ${a.plan.nouvelles.length}, remplacées ${a.plan.remplacees.length}, identiques ${a.plan.identiques.length}, masquées ignorées ${a.plan.masquees.length})`,
    `  Lignes en erreur : ${a.erreurs.length}${a.erreurs.map((e) => `\n    ligne ${e.ligne} : ${e.raison} — ${e.extrait}`).join('')}`,
    `  Versets en double dans le fichier : ${a.doublons.length}${a.doublons.map((d) => ` ${d.cle}`).join('')}`,
    `  Textes corrigés depuis la fiche de contrôle : ${a.modifiees.length}${a.modifiees.length ? ` (${a.modifiees.join(', ')})` : ''}`,
    `  Commentaires du classeur remplacés (supprimés) : ${a.remplaces.length} sur ${a.aSupprimer.length}${classeur ? '' : ' (classeur absent : non simulé)'}`,
    ...(a.dejaTraites ? [`    déjà supprimés lors d'un import précédent : ${a.dejaTraites}`] : []),
    ...(a.introuvables.length ? [`    non trouvés (modifiés ou supprimés depuis l'import du classeur, laissés tels quels) : ${a.introuvables.join(', ')}`] : []),
    `  Commentaires tirés des articles : ${a.rendus.length}${db ? ` (article introuvable dans l'application : ${a.sansArticle}, lien vers le blog)` : ''}`,
    '');
}
const rapport = L.join('\n');
writeFileSync(join(source, 'rapport-import.txt'), rapport + '\n', 'utf8');
console.log(rapport);
console.log(`Rapport : ${join(source, 'rapport-import.txt')}`);
if (mode === 'a-blanc') process.exit(0);

if (alias === 'prod') {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const r = await rl.question(`PRODUCTION (alfamous-atelier) : ${mode === 'ecrire' ? 'importer les interprétations' : 'retirer ce qui a été importé'} ? Tapez PROD : `);
  rl.close();
  if (r.trim() !== 'PROD') arreter('Annulé.');
}

async function parLots(operations, taille = 400) {
  for (let i = 0; i < operations.length; i += taille) {
    const lot = db.batch();
    operations.slice(i, i + taille).forEach((op) => op(lot));
    await lot.commit();
  }
}
const ts = (d) => (d ? Timestamp.fromDate(d) : FieldValue.serverTimestamp());

if (mode === 'purger') {
  for (const a of auteurs) {
    const snap = await db.collection('interpretations').where('auteurUid', '==', a.uid).get();
    // Seulement les interprétations créées par ce script et jamais modifiées depuis (une modification = travail du membre).
    const miennes = snap.docs.filter((d) => d.data().import?.source === SOURCE_INTERPRETATIONS && d.data().nbVersions === 1);
    for (const d of miennes) await db.recursiveDelete(d.ref);
    const restantes = snap.size - miennes.length;
    if (!restantes) await db.doc(`interpretes/${a.uid}`).delete();
    console.log(`${a.auteur} : ${miennes.length} interprétations retirées ; ${restantes} gardées (écrites ou modifiées dans l'application).`);
  }
  const rendus = await db.collection('commentaires').where('import.source', '==', SOURCE_RENDUS).get();
  const nonModifies = rendus.docs.filter((d) => d.data().nbVersions === 1);
  for (const d of nonModifies) await db.recursiveDelete(d.ref);
  console.log(`Commentaires tirés des articles retirés : ${nonModifies.length} (${rendus.size - nonModifies.length} modifiés depuis, gardés).`);
  console.log('Commentaires du classeur supprimés : npm run importer -- --projet <essai|prod> --ecrire les remet.');
  process.exit(0);
}

// ---------- Écriture ----------
const maintenant = FieldValue.serverTimestamp();
for (const a of auteurs) {
  const p = a.plan;
  const ops = [];
  for (const e of p.nouvelles) {
    ops.push((lot) => lot.set(db.doc(`interpretations/${idInterpretation(e.cle, a.uid)}`), {
      cle: e.cle, auteurUid: a.uid, auteurNom: a.auteur, texte: e.texte,
      creeLe: ts(e.creeLe), modifieLe: null, nbVersions: 1, masque: null,
      import: { source: SOURCE_INTERPRETATIONS, fichier: a.fichier, origine: e.origine, le: maintenant },
    }));
  }
  for (const e of p.remplacees) {
    const c = e.avant;
    ops.push((lot) => lot.set(db.doc(`interpretations/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe }));
    ops.push((lot) => lot.update(db.doc(`interpretations/${c.id}`), { texte: e.texte, modifieLe: maintenant, nbVersions: c.nbVersions + 1 }));
  }
  const dernier = a.interpretations.at(-1);
  if (dernier) ops.push((lot) => lot.set(db.doc(`interpretes/${a.uid}`), { nom: a.auteur, dernier: idInterpretation(dernier.cle, a.uid), majLe: maintenant }));
  await parLots(ops);

  // Commentaires du classeur remplacés : seulement pour un verset dont l'interprétation est bien en place.
  for (const id of a.remplaces) await db.recursiveDelete(db.doc(`commentaires/${id}`));

  // Rendus des articles → commentaires signés de l'auteur (un commentaire déjà modifié par l'auteur est laissé).
  const existants = new Map((await db.collection('commentaires').where('import.source', '==', SOURCE_RENDUS).get()).docs.map((d) => [d.id, d.data()]));
  const opsR = [];
  let gardes = 0;
  for (const r of a.rendus) {
    if (existants.get(r.id)?.nbVersions > 1) { gardes++; continue; }
    const url = `${BLOG}${r.adresse}`;
    const art = articlesParUrl.get(url);
    opsR.push((lot) => lot.set(db.doc(`commentaires/${r.id}`), {
      type: 'verset', cle: r.cle, auteurUid: a.uid.startsWith('import-') ? null : a.uid, auteurNom: a.auteur, texte: r.texte,
      creeLe: ts(r.creeLe), modifieLe: null, nbVersions: 1, masque: null,
      article: { id: art?.id ?? null, slug: art?.slug ?? null, titre: art?.titre ?? r.titre, url },
      import: { source: SOURCE_RENDUS, url, le: maintenant },
    }));
  }
  await parLots(opsR);
  console.log(`${a.auteur} : ${p.nouvelles.length} interprétations créées, ${p.remplacees.length} remplacées ; ${a.remplaces.length} commentaires du classeur supprimés ; ${opsR.length} commentaires tirés des articles écrits${gardes ? ` (${gardes} modifiés depuis, laissés)` : ''}.`);
}
console.log('Terminé.');
process.exit(0);
