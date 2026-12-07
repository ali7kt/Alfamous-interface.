#!/usr/bin/env node
// Crée dans les émulateurs un compte d'essai par niveau (docs/DROITS.md), des commentaires d'essai
// sur 112:1, des définitions du lexique d'essai, des notes et fils du forum et des articles d'essai : npm run emulateurs:peupler
// À lancer pendant que « npm run emulateurs » tourne. Ne touche jamais un vrai projet :
// le script refuse de tourner si l'émulateur n'est pas visé.
//
//   visiteur@essai.local  niveau 0 (courriel non vérifié)
//   membre@essai.local    niveau 1
//   modo@essai.local      niveau 2
//   admin@essai.local     niveau 3
// Mot de passe de tous les comptes d'essai : essai123 (émulateur seulement).
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cleNom } from '../functions/noms-outils.js';

process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
const PROJET = 'demo-alfamous1';
if (!PROJET.startsWith('demo-')) throw new Error('Projet réel refusé : ce script ne vise que l\'émulateur.');

const app = initializeApp({ projectId: PROJET });
const auth = getAuth(app);
const db = getFirestore(app);
const uids = {};
const COMPTES = [
  { email: 'visiteur@essai.local', nom: 'Visiteur Essai', niveau: 0, verifie: false },
  { email: 'membre@essai.local', nom: 'Membre Essai', niveau: 1, verifie: true },
  { email: 'modo@essai.local', nom: 'Modo Essai', niveau: 2, verifie: true },
  // Admin : permission « Lire la récitation depuis EveryAyah » (case de Membres, 7 déc. 2026) ; le membre ne l'a pas.
  { email: 'admin@essai.local', nom: 'Admin Essai', niveau: 3, verifie: true, everyayah: true },
];

for (const c of COMPTES) {
  let u;
  try {
    u = await auth.getUserByEmail(c.email);
  } catch {
    u = await auth.createUser({ email: c.email, password: 'essai123', displayName: c.nom, emailVerified: c.verifie });
  }
  // Nom posé comme le fait la Cloud Function changerNom (signature lue par les règles, mentions « @ »).
  await auth.setCustomUserClaims(u.uid, { niveau: c.niveau, nom: c.nom, ...(c.everyayah ? { everyayah: true } : {}) });
  await db.doc(`nomsMembres/${u.uid}`).set({ nom: c.nom, cle: cleNom(c.nom) });
  await db.doc(`nomsHistorique/${u.uid}`).set({ nom: c.nom, depuis: null, anciens: [] });
  uids[c.niveau] = u.uid;
  console.log(`${c.email.padEnd(22)} niveau ${c.niveau}  uid ${u.uid}`);
}
console.log('Comptes d\'essai prêts (mot de passe : essai123).');

// Commentaires d'essai (textes fictifs, identifiants fixes : relancer le script les remet à zéro).
const jour = (j) => Timestamp.fromDate(new Date(Date.UTC(2026, 10, j, 15)));
const com = (cle, auteurUid, auteurNom, texte, j, extra = {}) => ({
  type: 'verset', cle, auteurUid, auteurNom, texte, creeLe: jour(j), modifieLe: null, nbVersions: 1, masque: null, ...extra,
});
const ESSAIS = {
  'essai-1': com('112:1', null, 'Amha Nathali', "[Texte d'essai] Commentaire importé (sans compte). Renvois : 2:255, r:أحد.", 2),
  'essai-2': com('112:1', uids[1], 'Membre Essai', "[Texte d'essai] Commentaire du membre, déjà modifié une fois.", 19,
    { modifieLe: jour(20), nbVersions: 2 }),
  'essai-3': com('112:1', uids[2], 'Modo Essai', '', 21,
    { masque: { par: uids[2], parNom: 'Modo Essai', le: jour(22) } }),
  'essai-4': com('112:1', uids[3], 'Admin Essai', "[Texte d'essai] Le plus récent s'affiche en haut. Voir aussi @Membre Essai.", 23),
};
for (const [id, data] of Object.entries(ESSAIS)) await db.doc(`commentaires/${id}`).set(data);
await db.doc('commentaires/essai-2/versions/1').set({ texte: "[Texte d'essai] Première version.", le: jour(19) });
await db.doc('commentaires/essai-3/prive/texte').set({ texte: "[Texte d'essai] Commentaire masqué par un modérateur." });
await db.doc(`commentaires/essai-4/signalements/${uids[1]}`).set({ motif: 'Essai de signalement', le: jour(23) });
console.log('Commentaires d\'essai prêts sur 112:1 (ouvrir http://localhost:5050/#/q/112).');

// Interprétations de versets d'essai (tafsīr, textes fictifs) : une par membre et par verset, id « s-v_uid ».
const interp = (cle, uid, nom, texte, j, extra = {}) => [`${cle.replace(':', '-')}_${uid}`,
  { cle, auteurUid: uid, auteurNom: nom, texte, creeLe: jour(j), modifieLe: null, nbVersions: 1, masque: null, ...extra }];
for (const [id, data] of [
  interp('112:1', uids[3], 'Admin Essai', "[Texte d'essai] Interprétation de l'admin : dis, il est l'unique, sans semblable.", 18,
    { modifieLe: jour(19), nbVersions: 2 }),
  interp('112:2', uids[3], 'Admin Essai', "[Texte d'essai] Interprétation de l'admin sur le verset suivant.", 18),
]) await db.doc(`interpretations/${id}`).set(data);
await db.doc(`interpretations/112-1_${uids[3]}/versions/1`).set({ texte: "[Texte d'essai] Première version de l'admin.", le: jour(18) });
await db.doc(`interpretes/${uids[3]}`).set({ nom: 'Admin Essai', dernier: `112-2_${uids[3]}`, majLe: jour(18) });
console.log('Interprétations d\'essai prêtes : Admin Essai sur 112:1 et 112:2 (bouton Interprétations).');

// Définitions du lexique d'essai (commentaires de type « lexique », textes fictifs).
const def = (cle, auteurUid, auteurNom, texte, j, extra = {}) => com(cle, auteurUid, auteurNom, texte, j, { type: 'lexique', ...extra });
const LEXIQUE = {
  'essai-l1': def('بشر', null, 'Amha Nathali', "[Texte d'essai] Interprétation importée (sans compte). Renvois : 2:155, r:بشر.", 12),
  'essai-l2': def('بشر', uids[1], 'Membre Essai', "[Texte d'essai] Interprétation du membre, la plus récente.", 23),
  'essai-l3': def('أرض', uids[3], 'Admin Essai', "[Texte d'essai] Interprétation d'une autre racine.", 15),
  'essai-l4': def('صلاة الجمعة', uids[1], 'Membre Essai', "[Texte d'essai] Une expression (pas une racine).", 16),
};
for (const [id, data] of Object.entries(LEXIQUE)) await db.doc(`commentaires/${id}`).set(data);
console.log('Lexique d\'essai prêt : 3 entrées, 4 interprétations (http://localhost:5050/#/lexique).');

// Notes et fils du forum d'essai (identifiants fixes).
const note = (auteurUid, auteurNom, titre, texte, lien, publie, j, extra = {}) => ({
  auteurUid, auteurNom, titre, texte, lien, publie, creeLe: jour(j), modifieLe: jour(j), publieLe: publie ? jour(j) : null,
  activiteLe: jour(j), nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null, ...extra,
});
const NOTES = {
  'essai-n1': note(uids[1], 'Membre Essai', 'Premières remarques', "[Texte d'essai] Note privée du membre sur 112:1.", { type: 'verset', cle: '112:1' }, false, 20),
  'essai-f1': note(uids[1], 'Membre Essai', 'Le mot « aḥad » dans 112:1', "[Texte d'essai] Fil publié par le membre. Renvois : 2:255, r:أحد.",
    { type: 'verset', cle: '112:1' }, true, 18, { nbReponses: 2, nbReponsesAutrui: 1, activiteLe: jour(22) }),
  'essai-f2': note(uids[3], 'Admin Essai', 'Méthode : lire par les occurrences', "[Texte d'essai] Fil libre, sans lien.", null, true, 10),
};
for (const [id, data] of Object.entries(NOTES)) await db.doc(`notes/${id}`).set(data);
const rep = (auteurUid, auteurNom, texte, j) => ({ auteurUid, auteurNom, texte, creeLe: jour(j), modifieLe: null, nbVersions: 1, masque: null });
await db.doc('notes/essai-f1/reponses/1').set(rep(uids[3], 'Admin Essai', "[Texte d'essai] Première réponse.", 19));
await db.doc('notes/essai-f1/reponses/2').set(rep(uids[1], 'Membre Essai', "[Texte d'essai] Réponse de l'auteur du fil.", 22));
console.log('Notes et fils d\'essai prêts (Mes Notes : membre@essai.local ; forum : http://localhost:5050/#/forum).');

// Articles d'essai (textes fictifs ; versets copiés de donnees/texte) : un publié par l'admin, un publié par le
// modérateur, un brouillon du modérateur ; atelier, version, adresse réservée, commentaire.
const t112 = JSON.parse(await readFile(new URL('../donnees/texte/112.json', import.meta.url), 'utf8')).versets[0];
const blocVerset = `<div class="verset-bloc" data-ref="112:1"><p class="ar" lang="ar" dir="rtl">${t112.ar}</p><p class="tr">${t112.tr}</p></div>`;
const art = (auteurUid, auteurNom, titre, famille, statut, j, extra = {}) => ({
  titre, slug: null, famille, libelles: [], resume: "[Texte d'essai] Résumé de l'article.", image: null,
  corps: `<p>[Texte d'essai] Introduction.</p><h2>Le verset</h2>${blocVerset}<p>[Texte d'essai] Analyse.</p>`,
  statut, auteurUid, auteurNom, creeLe: jour(j), modifieLe: jour(j), publieLe: null, republieLe: null,
  versets: ['112:1'], sourates: [112], racines: ['أحد'], lexique: [], sources: [{ titre: "Source d'essai", url: 'https://alfamous.ca', note: '' }],
  liens: [], nbVersions: 0, ...extra,
});
const ARTICLES = {
  'essai-a1': art(uids[3], 'Admin Essai', "[Essai] Le mot aḥad dans 112:1", 'racines', 'publie', 18,
    { slug: 'essai-le-mot-ahad', publieLe: jour(18), nbVersions: 1, libelles: ['Les mots du Coran'] }),
  'essai-a2': art(uids[2], 'Modo Essai', "[Essai] Article critique du modérateur", 'critiques', 'publie', 20,
    // Résumé fait des premiers mots du texte, comme les articles importés de Blogger : pas de chapeau en double.
    { slug: 'essai-article-critique', publieLe: jour(20), nbVersions: 1, libelles: ['Société'], resume: "[Texte d'essai] Introduction…" }),
  'essai-a3': art(uids[2], 'Modo Essai', "[Essai] Brouillon du modérateur", 'reflexions', 'brouillon', 22, { corps: '' }),
};
for (const [id, a] of Object.entries(ARTICLES)) {
  await db.recursiveDelete(db.doc(`articles/${id}`));
  await db.doc(`articles/${id}`).set(a);
  await db.doc(`articles/${id}/atelier/brouillon`).set({
    titre: a.titre, famille: a.famille, libelles: a.libelles, resume: a.resume, image: null,
    corps: a.statut === 'brouillon' ? "<p>[Texte d'essai] Brouillon en cours.</p>" : a.corps,
    contexte: { versets: [{ ref: '112:1', cite: true, note: '' }], sources: a.sources.map((s) => ({ ...s, publique: true })), fichiers: [] },
    majLe: a.modifieLe, majPar: a.auteurUid,
  });
  if (a.slug) {
    await db.doc(`slugs/${a.slug}`).set({ article: id });
    await db.doc(`articles/${id}/versions/1`).set({ titre: a.titre, corps: a.corps, resume: a.resume, famille: a.famille, libelles: a.libelles, le: a.publieLe, parUid: a.auteurUid, parNom: a.auteurNom, publiee: true });
  }
}
await db.doc('commentaires/essai-art-1').set(com('essai-a1', uids[1], 'Membre Essai', "[Texte d'essai] Commentaire sur l'article.", 21, { type: 'article' }));
console.log('Articles d\'essai prêts : 2 publiés, 1 brouillon (http://localhost:5050/#/articles ; rédiger : modo@ ou admin@essai.local).');

// Témoignages d'essai du membre : un signé, un anonyme (« Masquer mon nom ») ; prive/auteur dit qui en est l'auteur.
const TEM = {
  'essai-tem-1': { titre: "[Essai] Témoignage signé", anonyme: false, auteurUid: uids[1], auteurNom: 'Membre Essai', j: 24 },
  'essai-tem-2': { titre: "[Essai] Témoignage anonyme", anonyme: true, auteurUid: null, auteurNom: '', j: 25 },
};
for (const [id, t] of Object.entries(TEM)) {
  await db.recursiveDelete(db.doc(`temoignages/${id}`));
  await db.doc(`temoignages/${id}`).set({
    titre: t.titre, texte: "[Texte d'essai] Un parcours raconté en quelques lignes.\n\nSecond paragraphe : la connexion en membre@essai.local permet de le modifier.",
    anonyme: t.anonyme, auteurUid: t.auteurUid, auteurNom: t.auteurNom, creeLe: jour(t.j), modifieLe: null, nbVersions: 1, masque: null,
  });
  await db.doc(`temoignages/${id}/prive/auteur`).set({ auteurUid: uids[1], auteurNom: 'Membre Essai' });
}
console.log('Témoignages d\'essai prêts : 1 signé, 1 anonyme (membre@essai.local).');

// Biblio d'essai : 2 fiches publiées, 1 proposée et 1 refusée (proposées par membre@essai.local ; à valider : modo@).
const resumeEssai = (sujet) => `[Texte d'essai] ${sujet} Ce résumé fictif décrit de quoi traite la ressource, ce qu'elle apporte à la recherche `
  + 'coranique et ses limites. Il dépasse les trois cents caractères demandés pour chaque fiche de la Biblio, afin que la liste, '
  + 'la fiche, le filtre et le Dossier pour Claude puissent être essayés avec un texte de longueur réaliste.';
const bib = (titre, type, langue, statut, j, extra = {}) => ({
  titre, type, auteurs: 'Auteur Fictif', langue, annee: '2020', url: 'https://example.org/ressource-essai', resume: resumeEssai(titre),
  utilite: '', liens: ['2:153', 'r:صبر'], gratuit: true, statut, motifRefus: '', proposeParUid: uids[1], proposeParNom: 'Membre Essai',
  valideParNom: statut === 'proposee' ? '' : 'Modo Essai', valideLe: statut === 'proposee' ? null : jour(j + 1),
  creeLe: jour(j), modifieLe: null, nbVersions: 1, ...extra,
});
const BIB = {
  'essai-bib-1': bib('[Essai] La patience (sabr) dans le Coran', 'livre', 'fr', 'publiee', 20),
  'essai-bib-2': bib('[Essai] Lire le Coran par le Coran', 'video', 'en', 'publiee', 22, { liens: ['39:23'] }),
  'essai-bib-3': bib('[Essai] Proposition en attente', 'article', 'fr', 'proposee', 26),
  'essai-bib-4': bib('[Essai] Proposition refusée', 'site', 'ar', 'refusee', 26, { motifRefus: 'Résumé insuffisant (essai).' }),
};
for (const [id, data] of Object.entries(BIB)) {
  await db.recursiveDelete(db.doc(`biblio/${id}`));
  await db.doc(`biblio/${id}`).set(data);
}
console.log('Biblio d\'essai prête : 2 publiées, 1 proposée, 1 refusée (membre@essai.local ; valider : modo@essai.local).');

// Messagerie Contact d'essai (docs/maquettes/contact-messagerie.html) : publics différents, un anonyme, des réponses,
// un signalement. « lus » du membre, du modo et de l'admin : première visite le 20 nov., pour voir des messages non lus.
const base = { modifieLe: null, nbSignalements: 0, retiree: null, masque: null };
const MESSAGES = {
  'essai-msg-1': { ...base, a: 1, anonyme: false, auteurUid: uids[1], auteurNom: 'Membre Essai', objet: '[Essai] Traduction de ṣabr dans 2:153',
    texte: "[Texte d'essai] « Patience » me semble réducteur : la racine ص ب ر porte aussi l'idée de constance.",
    creeLe: jour(22), activiteLe: jour(26), nbReponses: 1, numDerniere: 1, nbReponsesAutrui: 1 },
  'essai-msg-2': { ...base, a: 0, anonyme: true, auteurUid: null, auteurNom: '', objet: '[Essai] Merci pour ce site',
    texte: "[Texte d'essai] Je lis chaque soir avec la recherche par racine. Merci à toute l'équipe.",
    creeLe: jour(18), activiteLe: jour(18), nbReponses: 0, numDerniere: 0, nbReponsesAutrui: 0 },
  'essai-msg-3': { ...base, a: 2, anonyme: false, auteurUid: uids[1], auteurNom: 'Membre Essai', objet: '[Essai] Erreur de racine pour 96:1 ?',
    texte: "[Texte d'essai] Le mot est rattaché à la mauvaise racine, il me semble.",
    creeLe: jour(24), activiteLe: jour(24), nbReponses: 0, numDerniere: 0, nbReponsesAutrui: 0 },
  'essai-msg-4': { ...base, a: 0, anonyme: false, auteurUid: uids[2], auteurNom: 'Modo Essai', objet: '[Essai] Rencontre de lecture à Montréal ?',
    texte: "[Texte d'essai] Y a-t-il des membres intéressés par une rencontre mensuelle ?",
    creeLe: jour(25), activiteLe: jour(25), nbReponses: 0, numDerniere: 0, nbReponsesAutrui: 0, nbSignalements: 1 },
};
for (const [id, m] of Object.entries(MESSAGES)) {
  await db.recursiveDelete(db.doc(`messages/${id}`));
  await db.doc(`messages/${id}`).set(m);
}
await db.doc('messages/essai-msg-1/reponsesMessage/1').set({ auteurUid: uids[2], auteurNom: 'Modo Essai', anonyme: false, parAuteur: false,
  texte: "[Texte d'essai] Bonne remarque ; je l'ajoute au lexique de la racine.", creeLe: jour(26), modifieLe: null, masque: null });
await db.doc(`messages/essai-msg-2/auteurMessage/${uids[1]}`).set({ uid: uids[1], nom: 'Membre Essai' });
await db.doc(`messages/essai-msg-4/signalements/${uids[1]}`).set({ cible: 'message', motif: '[Essai] Hors sujet ?', le: jour(26) });
for (const n of [1, 2, 3]) await db.doc(`lus/${uids[n]}`).set({ depuis: jour(20), vus: {} });
console.log('Messagerie Contact d\'essai prête : 4 messages (1 anonyme du membre, 1 réponse, 1 signalement), non lus depuis le 20 nov.');
// Les vrais témoignages de l'ancienne application (lecture publique, jamais modifiée), écrits dans les émulateurs seulement.
try {
  execFileSync(process.execPath, [fileURLToPath(new URL('./importer-temoignages.mjs', import.meta.url)), '--ecrire'], { stdio: 'inherit', env: process.env });
} catch { console.log('Import des témoignages de l\'ancienne application impossible (connexion ?) : seuls les témoignages d\'essai sont là.'); }
// Comptes créés pendant les essais précédents (sans revendication « nom ») : nom posé comme en production
// (scripts/migrer-noms.mjs), sinon ils ne pourraient plus publier.
execFileSync(process.execPath, [fileURLToPath(new URL('./migrer-noms.mjs', import.meta.url)), '--ecrire'], { stdio: 'inherit', env: process.env });
// Profil public « Qui suis-je » (profils/{uid}, créé par la migration ci-dessus) : présentation d'essai du membre.
await db.doc(`profils/${uids[1]}`).set({
  presentation: "[Texte d'essai] Je lis le Coran par le Coran depuis quelques années. Sujets : r:بشر, 2:155. Merci à @Admin Essai.",
  majLe: jour(24), efface: null,
}, { merge: true });
console.log(`Profil public d'essai : présentation de Membre Essai (#/profil/${uids[1]}).`);
