// Cloud Functions d'Alfamous1 : gestion des niveaux des membres par l'onglet « Membres » (admins seulement).
// Région des données : northamerica-northeast1 (Montréal). Maquette : docs/maquettes/membres.html.
//   membres       → liste des inscrits (nom, courriel, vérifié, dates, niveau, nombres de contributions) + journal
//   changerNiveau → pose la revendication « niveau » d'un compte et l'inscrit au journal (journalNiveaux)
//   changerEveryayah → coche ou décoche « Lire la récitation depuis EveryAyah » (revendication « everyayah »),
//                   inscrit au même journal (docs/maquettes/recitation.html, 7 déc. 2026)
// Noms affichés (maquette docs/maquettes/mon-compte.html, validée le 29 nov. 2026) :
//   nomLibre      → le nom est-il libre ? (formulaire d'inscription, avant la création du compte)
//   changerNom    → choisit (inscription) ou change (Mon compte) son nom : unique, un changement tous les 30 jours ;
//                   pose la revendication « nom » (signature lue par les règles), nomsMembres, nomsHistorique
//                   et le nom du profil public profils/{uid} (« Qui suis-je », lisible par tous).
// Le niveau de l'appelant est lu dans son jeton : seul un admin (niveau 3, courriel vérifié) est servi.
// La collection journalNiveaux reste fermée aux clients (firestore.rules) : seules ces fonctions la lisent et l'écrivent.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { ErreurMembres, verifierAdmin, validerChangement, niveauDe, revendications, resumeMembre, validerPermission, revendicationsEveryayah } from './membres-outils.js';
import { validerNom, cleNom, verifierChangement, revendicationsNom, journalDesNoms, profilInitial } from './noms-outils.js';
import { validerDemande, comptable, recherchePubliable, SEUIL_RECHERCHE_PALMARES } from './clics-outils.js';

initializeApp();
setGlobalOptions({ region: 'northamerica-northeast1', maxInstances: 2 });

// Erreurs « métier » → erreurs lisibles côté navigateur (message en français).
const enveloppe = (f) => async (req) => {
  try { return await f(req); } catch (e) {
    if (e instanceof ErreurMembres) throw new HttpsError(e.code, e.message);
    throw e;
  }
};

const compter = (q) => q.count().get().then((s) => s.data().count).catch(() => null);

export const membres = onCall(enveloppe(async (req) => {
  verifierAdmin(req.auth);
  const auth = getAuth();
  const db = getFirestore();
  const comptes = [];
  let page;
  do {
    page = await auth.listUsers(1000, page?.pageToken);
    comptes.push(...page.users);
  } while (page.pageToken);

  const liste = await Promise.all(comptes.map(async (u) => {
    const [commentaires, definitions, fils, reponses] = await Promise.all([
      compter(db.collection('commentaires').where('auteurUid', '==', u.uid).where('type', '==', 'verset')),
      compter(db.collection('commentaires').where('auteurUid', '==', u.uid).where('type', '==', 'lexique')),
      compter(db.collection('notes').where('auteurUid', '==', u.uid).where('publie', '==', true)),
      compter(db.collectionGroup('reponses').where('auteurUid', '==', u.uid)),
    ]);
    return resumeMembre(u, { commentaires, definitions, fils, reponses });
  }));
  liste.sort((a, b) => (b.creeLe || 0) - (a.creeLe || 0)); // plus récents en premier

  // Noms précédents de chaque membre (nomsHistorique, fermé aux pages sauf pour soi et les admins).
  const ms = (t) => t?.toMillis?.() ?? null;
  const historiques = (await db.collection('nomsHistorique').get()).docs.map((d) => {
    const h = d.data();
    return { uid: d.id, nom: h.nom, anciens: (h.anciens || []).map((a) => ({ nom: a.nom, jusqua: ms(a.jusqua) })) };
  });
  const parUid = new Map(historiques.map((h) => [h.uid, h.anciens]));
  for (const m of liste) m.anciens = [...(parUid.get(m.uid) || [])].sort((a, b) => (b.jusqua || 0) - (a.jusqua || 0));

  const journal = (await db.collection('journalNiveaux').orderBy('le', 'desc').limit(50).get()).docs.map((d) => {
    const j = d.data();
    return { le: j.le?.toMillis?.() ?? null, parNom: j.parNom, cibleNom: j.cibleNom, avant: j.avant, apres: j.apres, permission: j.permission || null };
  });
  return { membres: liste, journal, journalNoms: journalDesNoms(historiques) };
}));

export const changerNiveau = onCall(enveloppe(async (req) => {
  const appelant = verifierAdmin(req.auth);
  const { uid, niveau } = validerChangement(req.data, appelant.uid);
  const auth = getAuth();
  const compte = await auth.getUser(uid).catch(() => { throw new ErreurMembres('not-found', 'Compte introuvable.'); });
  if (!compte.emailVerified) {
    throw new ErreurMembres('failed-precondition', 'Courriel non vérifié : le niveau sera modifiable après la vérification.');
  }
  const avant = niveauDe(compte);
  if (avant === niveau) return { avant, apres: niveau, inchange: true };
  await auth.setCustomUserClaims(uid, revendications(compte.customClaims, niveau));
  // Bloqué : ses sessions sont fermées ; à la reconnexion, son jeton porte le niveau 0.
  if (niveau === 0) await auth.revokeRefreshTokens(uid);
  await getFirestore().collection('journalNiveaux').add({
    le: FieldValue.serverTimestamp(),
    parUid: appelant.uid, parNom: appelant.token.name || appelant.token.email || '',
    cibleUid: uid, cibleNom: compte.displayName || compte.email || '', cibleCourriel: compte.email || '',
    avant, apres: niveau,
  });
  return { avant, apres: niveau };
}));

export const changerEveryayah = onCall(enveloppe(async (req) => {
  const appelant = verifierAdmin(req.auth);
  const { uid, oui } = validerPermission(req.data);
  const auth = getAuth();
  const compte = await auth.getUser(uid).catch(() => { throw new ErreurMembres('not-found', 'Compte introuvable.'); });
  if (!compte.emailVerified) throw new ErreurMembres('failed-precondition', 'Courriel non vérifié : la permission sera possible après la vérification.');
  const avant = compte.customClaims?.everyayah === true;
  if (avant === oui) return { avant, apres: oui, inchange: true };
  await auth.setCustomUserClaims(uid, revendicationsEveryayah(compte.customClaims, oui));
  await getFirestore().collection('journalNiveaux').add({
    le: FieldValue.serverTimestamp(),
    parUid: appelant.uid, parNom: appelant.token.nom || appelant.token.name || appelant.token.email || '',
    cibleUid: uid, cibleNom: compte.customClaims?.nom || compte.displayName || compte.email || '', cibleCourriel: compte.email || '',
    permission: 'everyayah', avant, apres: oui,
  });
  return { avant, apres: oui };
}));

// ---------- Noms affichés ----------
// Un autre compte porte-t-il déjà ce nom, ou l'a-t-il porté (même clé) ? Les anciens noms restent réservés à leur
// titulaire : personne ne peut se faire passer pour l'auteur des contenus signés de l'ancien nom.
async function nomPris(lecteur, cle, uid) {
  const noms = getFirestore().collection('nomsMembres');
  const [actuels, anciens] = await Promise.all([
    lecteur.get(noms.where('cle', '==', cle).limit(5)),
    lecteur.get(noms.where('anciennes', 'array-contains', cle).limit(5)),
  ]);
  return [...actuels.docs, ...anciens.docs].some((d) => d.id !== uid);
}

export const nomLibre = onCall(enveloppe(async (req) => {
  const nom = validerNom(req.data?.nom);
  const pris = await nomPris({ get: (q) => q.get() }, cleNom(nom), req.auth?.uid || '');
  return { nom, libre: !pris };
}));

export const changerNom = onCall(enveloppe(async (req) => {
  if (!req.auth) throw new ErreurMembres('unauthenticated', 'Connectez-vous.');
  const uid = req.auth.uid;
  const nom = validerNom(req.data?.nom);
  const cle = cleNom(nom);
  const auth = getAuth();
  const compte = await auth.getUser(uid);
  if (compte.emailVerified && compte.customClaims?.niveau === 0) throw new ErreurMembres('permission-denied', 'Compte bloqué.');
  const actuel = compte.customClaims?.nom || '';
  const db = getFirestore();
  const refHisto = db.doc(`nomsHistorique/${uid}`);
  const refProfil = db.doc(`profils/${uid}`);
  await db.runTransaction(async (tx) => {
    if (await nomPris(tx, cle, uid)) throw new ErreurMembres('already-exists', 'Ce nom est déjà utilisé par un autre membre : choisissez-en un autre.');
    const h = (await tx.get(refHisto)).data() || {};
    const profilExiste = (await tx.get(refProfil)).exists;
    verifierChangement({ actuel, nouveau: nom, depuisMs: h.depuis?.toMillis?.() ?? null });
    const maintenant = Timestamp.now();
    const anciennes = [...new Set([...(h.anciens || []).map((x) => cleNom(x.nom)), ...(actuel ? [cleNom(actuel)] : [])])].filter((k) => k !== cle);
    tx.set(db.doc(`nomsMembres/${uid}`), { nom, cle, anciennes });
    tx.set(refHisto, actuel
      ? { nom, depuis: maintenant, anciens: [...(h.anciens || []), { nom: actuel, jusqua: maintenant }] }
      : { nom, depuis: h.depuis || null, anciens: h.anciens || [] });
    // Profil public : le nom suit la signature ; la présentation (écrite par le membre) est gardée.
    tx.set(refProfil, profilExiste ? { nom, cle } : profilInitial({ nom, cle, inscritMs: Date.parse(compte.metadata.creationTime) }), { merge: true });
  });
  await auth.setCustomUserClaims(uid, revendicationsNom(compte.customClaims, nom));
  await auth.updateUser(uid, { displayName: nom });
  return { nom, avant: actuel };
}));

// ---------- Journal des clics (chantier 3, functions/clics-outils.js) ----------
// Ouvert à tous, visiteurs anonymes compris (décision de l'auteur). Compte les clés demandées (contenus publics
// seulement ; l'auteur compte aussi, décision de l'auteur) puis renvoie les totaux des clés comptées et lues.
// Les compteurs restent fermés au navigateur (firestore.rules) : seul ce serveur les écrit et les lit.
export const clics = onCall(enveloppe(async (req) => {
  const { compter, lire } = validerDemande(req.data);
  const db = getFirestore();
  const SOURCE = { article: 'articles', fil: 'notes', profil: 'profils', temoignage: 'temoignages', biblio: 'biblio', commentaire: 'commentaires' };
  // Contenu à vérifier (article, fil, profil, témoignage, ressource, commentaire) : lu avant de compter.
  const aVerifier = compter.filter((k) => SOURCE[k.type]);
  const sources = aVerifier.length
    ? await db.getAll(...aVerifier.map((k) => db.doc(`${SOURCE[k.type]}/${k.cle.slice(k.type.length + 1)}`))) : [];
  const docs = new Map(aVerifier.map((k, i) => [k.cle, sources[i].exists ? sources[i].data() : undefined]));
  // Entrée du lexique : existe si au moins une interprétation porte cette clé (pas de collection à part).
  for (const k of compter.filter((x) => x.type === 'lexique')) {
    const s = await db.collection('commentaires').where('type', '==', 'lexique').where('cle', '==', k.cle.slice(8)).limit(1).get();
    docs.set(k.cle, s.empty ? undefined : { existe: true });
  }
  const retenues = compter.filter((k) => comptable(k.type, docs.get(k.cle)));
  if (retenues.length) {
    const lot = db.batch();
    for (const k of retenues) {
      lot.set(db.doc(`compteurs/${k.id}`), { type: k.type, cle: k.cle, n: FieldValue.increment(1), maj: FieldValue.serverTimestamp() }, { merge: true });
    }
    await lot.commit();
  }
  const toutes = [...compter, ...lire];
  const lus = toutes.length ? await db.getAll(...toutes.map((k) => db.doc(`compteurs/${k.id}`))) : [];
  const comptes = {};
  toutes.forEach((k, i) => { comptes[k.cle] = lus[i].exists ? lus[i].get('n') || 0 : 0; });
  return { comptes, comptees: retenues.map((k) => k.cle) };
}));

// Palmarès « Les plus consultés » (page Statistiques) : 10 versets, recherches, entrées du lexique, articles et fils du forum.
// Les recherches ne sont montrées qu'à partir de SEUIL_RECHERCHE_PALMARES sessions et sans adresse ni numéro ;
// un article retiré ou un fil dépublié ou masqué n'apparaît pas.
export const palmares = onCall(enveloppe(async () => {
  const db = getFirestore();
  const haut = (type, n) => db.collection('compteurs').where('type', '==', type).orderBy('n', 'desc').limit(n).get()
    .then((s) => s.docs.map((d) => d.data()));
  const [versets, recherches, articles, fils, lexique] = await Promise.all([haut('verset', 10), haut('recherche', 30), haut('article', 20), haut('fil', 20), haut('lexique', 15)]);
  const titres = async (liste, collection, garder, titre) => {
    if (!liste.length) return [];
    const snaps = await db.getAll(...liste.map((x) => db.doc(`${collection}/${x.cle.split(':')[1]}`)));
    return liste.map((x, i) => ({ x, d: snaps[i].exists ? snaps[i].data() : null }))
      .filter(({ d }) => d && garder(d)).slice(0, 10)
      .map(({ x, d }) => ({ cle: x.cle, n: x.n, titre: titre(d), adresse: d.slug || x.cle.split(':')[1] }));
  };
  return {
    versets: versets.map((x) => ({ cle: x.cle, n: x.n })),
    recherches: recherches.filter((x) => x.n >= SEUIL_RECHERCHE_PALMARES && recherchePubliable(x.cle.slice(10)))
      .slice(0, 10).map((x) => ({ cle: x.cle, n: x.n })),
    articles: await titres(articles, 'articles', (d) => d.statut === 'publie', (d) => d.titre || 'Sans titre'),
    fils: await titres(fils, 'notes', (d) => d.publie === true && !d.masque, (d) => d.titre || 'Sans titre'),
    // Entrées du lexique : seulement celles qui ont encore au moins une interprétation.
    lexique: (await Promise.all(lexique.map(async (x) => {
      const s = await db.collection('commentaires').where('type', '==', 'lexique').where('cle', '==', x.cle.slice(8)).limit(1).get();
      return s.empty ? null : { cle: x.cle, n: x.n };
    }))).filter(Boolean).slice(0, 10),
  };
}));

// Notifications : mentions, réponses, commentaires (maquette docs/maquettes/notifications.html, 8 déc. 2026).
export {
  notifCommentaire, notifInterpretation, notifFil, notifReponseFil, notifMessage, notifReponseMessage,
  notifTemoignage, notifArticle, notifProfil, menageNotifs,
} from './notifs.js';
