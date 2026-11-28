// Cloud Functions de Contact et de l'infolettre (maquette validée le 28 nov. 2026 : docs/maquettes/contact.html).
//   envoyerMessage    formulaire Contact (visiteurs compris) : message + avis à contact@alfamous.ca (+ abonnement)
//   repondreMessage   réponse d'un modérateur ou de l'admin, envoyée par courriel et gardée dans le fil
//   monAbonnement     état / abonnement / désabonnement du compte connecté (case de l'inscription, « Mon compte »)
//   infolettreAdmin   admin : totaux, aperçu, envoi d'essai, envoi automatique actif ou non
//   infolettre        pages /infolettre/confirmer et /infolettre/desabonner (lien de chaque courriel, sans connexion)
//   infolettreAuto    chaque jour à 9 h (Montréal) : le lundi, nouvel envoi s'il y a de nouveaux articles ;
//                     les autres jours, suite d'un envoi interrompu par la limite de Gmail (~500 courriels par jour)
// Envoi par Gmail (SMTP). Secret CONFIG_COURRIEL (Secret Manager, jamais dans Git) :
//   { "utilisateur": "compte Gmail", "motDePasse": "mot de passe d'application", "adressePostale": "…" }
// Émulateurs : rien n'est envoyé ; chaque courriel est écrit dans la collection courrielsEssai (console :4000).
// Collections contact (lue par les niveaux 2–3), abonnes, infolettre, envoisInfolettre, limitesContact,
// courrielsEssai : écrites seulement ici (firestore.rules).
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import nodemailer from 'nodemailer';
import {
  ErreurContact, TEXTE_CASE, compteContact, validerMessage, validerReponse, compterEnvoi, normaliserCourriel, cleAbonne,
  empreinte, nouveauJeton, masquerCourriel, piedInfolettre, entetesDesabonnement, courrielConfirmation, courrielAvis,
  courrielReponse, courrielInfolettre, pageSimple, echapperHtml,
} from './contact-outils.js';

const CONFIG = defineSecret('CONFIG_COURRIEL');
// Options de chaque fonction (ce module est chargé avant le setGlobalOptions d'index.js) : région de Montréal.
const OPTS = { region: 'northamerica-northeast1', maxInstances: 2, secrets: [CONFIG] };
const CONTACT = 'contact@alfamous.ca';
const EXPEDITEUR = `"Alfamous" <${CONTACT}>`;
const EMULATEUR = process.env.FUNCTIONS_EMULATOR === 'true';
const PROJET = process.env.GCLOUD_PROJECT || '';
const PAR_JOUR = 450; // sous la limite de Gmail (~500 par jour), avis et réponses compris
const SITES = {
  'alfamous-atelier': { app: 'https://atelier.alfamous.ca', blog: 'https://blog.alfamous.ca' },
  'alfamous-essai': { app: 'https://alfamous-essai.web.app', blog: 'https://alfamous-essai.web.app' },
};
const site = SITES[PROJET] || { app: 'http://localhost:5050', blog: 'http://localhost:5050' };
// Liens des courriels vers la fonction « infolettre » : par Hosting (/infolettre/…) en ligne, directement en local.
const baseInfolettre = () => (EMULATEUR ? `http://127.0.0.1:5001/${PROJET}/northamerica-northeast1/infolettre` : `${site.app}/infolettre`);

const db = () => getFirestore();
const enveloppe = (f) => async (req) => {
  try { return await f(req); } catch (e) {
    if (e instanceof ErreurContact) throw new HttpsError(e.code, e.message);
    throw e;
  }
};
const niveau = (auth) => (auth?.token?.email_verified === true ? (Number.isInteger(auth.token.niveau) ? auth.token.niveau : 1) : 0);
const exiger = (auth, n, message) => { if (niveau(auth) < n) throw new ErreurContact('permission-denied', message); };

// ---------- Envoi ----------
function config() {
  if (EMULATEUR) return { simulation: true, adressePostale: '[adresse postale — essai local]' };
  let c = {};
  try { c = JSON.parse(CONFIG.value() || '{}'); } catch { c = {}; }
  return c;
}
let transport = null;
async function envoyer({ a, sujet, texte, html, repondreA, entetes }) {
  const c = config();
  if (c.simulation) {
    await db().collection('courrielsEssai').add({ a, sujet, texte, repondreA: repondreA || null, entetes: entetes || null, le: FieldValue.serverTimestamp() });
    logger.info(`[essai] courriel « ${sujet} » pour ${masquerCourriel(a)} (collection courrielsEssai)`);
    return;
  }
  if (!c.utilisateur || !c.motDePasse) throw new ErreurContact('failed-precondition', 'Envoi de courriels pas encore configuré (secret CONFIG_COURRIEL).');
  // Serveur d'envoi : Gmail par défaut ; « hote » et « port » facultatifs (ex. le serveur de la boîte contact@alfamous.ca).
  const port = Number(c.port) || 465;
  transport ||= nodemailer.createTransport({ host: c.hote || 'smtp.gmail.com', port, secure: port === 465, auth: { user: c.utilisateur, pass: c.motDePasse } });
  await transport.sendMail({ from: EXPEDITEUR, to: a, subject: sujet, text: texte, html, replyTo: repondreA || CONTACT, headers: entetes });
}

// ---------- Abonnement ----------
// courriel ; source : 'contact' | 'inscription' | 'compte' ; verifie : courriel déjà prouvé (compte vérifié) → actif tout de suite.
// Inscription (compte pas encore vérifié) : en attente, sans courriel de confirmation ; la vérification du compte vaut
// confirmation (le navigateur rappelle monAbonnement une fois le compte vérifié).
async function abonner(courriel, { source, uid = null, verifie = false }) {
  const confirmerParCourriel = source !== 'inscription';
  const ref = db().doc(`abonnes/${cleAbonne(courriel)}`);
  const maintenant = Date.now();
  let aConfirmer = null;
  await db().runTransaction(async (t) => {
    const s = await t.get(ref);
    const a = s.exists ? s.data() : null;
    if (a?.statut === 'actif') return;
    const jeton = a?.jeton || nouveauJeton();
    const base = {
      courriel: normaliserCourriel(courriel), source, uid: uid || a?.uid || null, jeton,
      consentement: { le: Timestamp.fromMillis(maintenant), texte: TEXTE_CASE, source },
      creeLe: a?.creeLe || Timestamp.fromMillis(maintenant), desabonneLe: null,
    };
    if (verifie) { t.set(ref, { ...base, statut: 'actif', confirmeLe: Timestamp.fromMillis(maintenant), confirmationEnvoyeeLe: a?.confirmationEnvoyeeLe || null }); return; }
    // Une confirmation par heure au plus pour une même adresse (pas de courriels en rafale vers un tiers).
    const dernier = a?.confirmationEnvoyeeLe?.toMillis?.() || 0;
    const envoyerMaintenant = confirmerParCourriel && maintenant - dernier > 3600e3;
    t.set(ref, { ...base, statut: 'en_attente', confirmeLe: null, confirmationEnvoyeeLe: envoyerMaintenant ? Timestamp.fromMillis(maintenant) : a?.confirmationEnvoyeeLe || null });
    if (envoyerMaintenant) aConfirmer = jeton;
  });
  if (aConfirmer) {
    const c = courrielConfirmation({ lienConfirmation: `${baseInfolettre()}/confirmer?j=${aConfirmer}` });
    await envoyer({ a: courriel, sujet: c.sujet, texte: c.texte, html: c.html });
  }
  return (await ref.get()).data().statut;
}
async function desabonner(ref) {
  await ref.update({ statut: 'desabonne', desabonneLe: FieldValue.serverTimestamp() });
}
const abonneParJeton = async (j) => {
  if (!/^[a-f0-9]{48}$/.test(String(j || ''))) return null;
  const s = await db().collection('abonnes').where('jeton', '==', j).limit(1).get();
  return s.empty ? null : s.docs[0];
};

// ---------- Contact ----------
export const envoyerMessage = onCall(OPTS, enveloppe(async (req) => {
  const compte = compteContact(req.auth); // compte au courriel vérifié obligatoire
  const m = validerMessage(req.data, compte);
  // Limite : 3 messages par heure, par adresse IP et par courriel (empreintes, jamais en clair).
  const cles = [`ip-${empreinte(req.rawRequest?.ip || 'inconnue')}`, `c-${empreinte(m.courriel)}`];
  await db().runTransaction(async (t) => {
    const refs = cles.map((k) => db().doc(`limitesContact/${k}`));
    const etats = await Promise.all(refs.map((r) => t.get(r)));
    const nouveaux = etats.map((s) => compterEnvoi(s.exists ? { debut: s.data().debut, n: s.data().n } : null, Date.now()));
    refs.forEach((r, i) => t.set(r, nouveaux[i]));
  });
  const ref = db().collection('contact').doc();
  await ref.set({
    nom: m.nom, courriel: m.courriel, sujet: m.sujet, message: m.message, uid: req.auth?.uid || null, compteVerifie: !!compte,
    infolettre: m.infolettre, creeLe: FieldValue.serverTimestamp(), activiteLe: FieldValue.serverTimestamp(), traite: false, nbReponses: 0,
  });
  const avis = courrielAvis({ ...m, lien: `${site.app}/#/contact/message/${ref.id}` });
  // L'avis ne doit pas faire échouer l'envoi : le message est déjà enregistré.
  await envoyer({ a: CONTACT, sujet: avis.sujet, texte: avis.texte, html: avis.html, repondreA: m.courriel })
    .catch((e) => logger.error('Avis de contact non envoyé', e.message));
  let abonnement = null;
  if (m.infolettre) abonnement = await abonner(m.courriel, { source: 'contact', uid: req.auth?.uid, verifie: !!compte }).catch((e) => { logger.error('Abonnement', e.message); return 'erreur'; });
  return { ok: true, abonnement };
}));

export const repondreMessage = onCall(OPTS, enveloppe(async (req) => {
  exiger(req.auth, 2, 'Réservé aux modérateurs.');
  const r = validerReponse(req.data);
  const ref = db().doc(`contact/${r.id}`);
  const s = await ref.get();
  if (!s.exists) throw new ErreurContact('not-found', 'Message introuvable.');
  const m = s.data();
  const parNom = req.auth.token.name || 'Alfamous';
  const c = courrielReponse({ sujet: m.sujet, texte: r.texte, parNom, message: m.message, nom: m.nom });
  await envoyer({ a: m.courriel, sujet: c.sujet, texte: c.texte, html: c.html });
  const lot = db().batch();
  lot.set(ref.collection('reponses').doc(), { texte: r.texte, parUid: req.auth.uid, parNom, le: FieldValue.serverTimestamp(), envoye: true });
  lot.update(ref, { nbReponses: FieldValue.increment(1), activiteLe: FieldValue.serverTimestamp(), traite: r.traite });
  await lot.commit();
  return { ok: true };
}));

// ---------- Abonnement du compte connecté ----------
export const monAbonnement = onCall(OPTS, enveloppe(async (req) => {
  if (!req.auth?.token?.email) throw new ErreurContact('unauthenticated', 'Connectez-vous.');
  const courriel = normaliserCourriel(req.auth.token.email);
  const ref = db().doc(`abonnes/${cleAbonne(courriel)}`);
  const action = req.data?.action;
  if (action === 'abonner') {
    const source = req.data?.source === 'inscription' ? 'inscription' : 'compte';
    return { statut: await abonner(courriel, { source, uid: req.auth.uid, verifie: req.auth.token.email_verified === true }) };
  }
  const s = await ref.get();
  if (action === 'desabonner' && s.exists && s.data().statut !== 'desabonne') await desabonner(ref);
  if (action !== 'etat' && action !== 'desabonner') throw new ErreurContact('invalid-argument', 'Action inconnue.');
  const a = (await ref.get()).data();
  return { statut: a?.statut || 'aucun', depuis: a?.confirmeLe?.toMillis?.() || null };
}));

// ---------- Infolettre : nouveaux articles ----------
async function nouveauxArticles(depuis) {
  let q = db().collection('articles').where('statut', '==', 'publie');
  if (depuis) q = q.where('publieLe', '>', depuis);
  const s = await q.orderBy('publieLe', 'desc').limit(20).get();
  return s.docs.map((d) => d.data()).reverse()
    .map((a) => ({ titre: a.titre || 'Sans titre', resume: a.resume || '', url: `${site.blog}/articles/${a.slug}/` }));
}
const dateFr = (ms) => (ms ? new Date(ms).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Toronto' }) : '');
function courrielPour(abonne, articles, adressePostale) {
  const lien = `${baseInfolettre()}/desabonner?j=${abonne.jeton}`;
  const pied = piedInfolettre({ adressePostale, contact: CONTACT, lienDesabonnement: lien, abonneLe: dateFr(abonne.confirmeLe?.toMillis?.()) });
  return { ...courrielInfolettre({ articles, pied }), entetes: entetesDesabonnement(lien, CONTACT) };
}

// Suite d'un envoi : abonnés actifs qui ne l'ont pas encore reçu, PAR_JOUR au plus.
async function poursuivreEnvoi(idEnvoi, adressePostale) {
  const refEnvoi = db().doc(`envoisInfolettre/${idEnvoi}`);
  const envoi = (await refEnvoi.get()).data();
  const actifs = (await db().collection('abonnes').where('statut', '==', 'actif').get()).docs.filter((d) => d.data().derniereInfolettre !== idEnvoi);
  let envoyes = 0; let erreurs = 0;
  for (const d of actifs.slice(0, PAR_JOUR)) {
    const c = courrielPour(d.data(), envoi.articles, adressePostale);
    try {
      await envoyer({ a: d.data().courriel, sujet: c.sujet, texte: c.texte, html: c.html, entetes: c.entetes });
      envoyes += 1;
    } catch (e) { erreurs += 1; logger.warn(`Infolettre non remise à ${masquerCourriel(d.data().courriel)} : ${e.message}`); }
    await d.ref.update({ derniereInfolettre: idEnvoi });
  }
  const termine = actifs.length <= PAR_JOUR;
  await refEnvoi.update({ nbEnvoyes: FieldValue.increment(envoyes), nbErreurs: FieldValue.increment(erreurs), statut: termine ? 'termine' : 'en_cours', majLe: FieldValue.serverTimestamp() });
  if (termine) await db().doc('infolettre/etat').set({ enCours: null }, { merge: true });
  return { envoyes, erreurs, restants: Math.max(0, actifs.length - PAR_JOUR) };
}

// Tâche du jour. lundi : vrai le lundi (heure de Montréal).
export async function tacheInfolettre({ lundi }) {
  const c = config();
  const refEtat = db().doc('infolettre/etat');
  const etat = (await refEtat.get()).data() || {};
  // Envoi pas configuré (solution provisoire : infolettre envoyée à la main depuis Gmail) : rien à faire.
  if (!c.simulation && !(c.utilisateur && c.motDePasse)) return { raison: 'manuel' };
  if (!c.adressePostale) { logger.error('Infolettre non envoyée : adresse postale manquante (secret CONFIG_COURRIEL, LCAP).'); return { raison: 'adresse' }; }
  if (etat.enCours) return poursuivreEnvoi(etat.enCours, c.adressePostale);
  if (!lundi || etat.auto === false) return { raison: lundi ? 'arret' : 'jour' };
  // Premier passage : point de départ, sans renvoyer tous les anciens articles.
  if (!etat.dernierEnvoiLe) { await refEtat.set({ dernierEnvoiLe: FieldValue.serverTimestamp(), auto: etat.auto !== false }, { merge: true }); return { raison: 'depart' }; }
  const articles = await nouveauxArticles(etat.dernierEnvoiLe);
  if (!articles.length) return { raison: 'rien' };
  const ref = db().collection('envoisInfolettre').doc();
  await ref.set({ creeLe: FieldValue.serverTimestamp(), articles, nbEnvoyes: 0, nbErreurs: 0, statut: 'en_cours' });
  await refEtat.set({ enCours: ref.id, dernierEnvoiLe: FieldValue.serverTimestamp() }, { merge: true });
  return poursuivreEnvoi(ref.id, c.adressePostale);
}

export const infolettreAuto = onSchedule({ ...OPTS, schedule: 'every day 09:00', timeZone: 'America/Toronto' }, async () => {
  const jour = new Date().toLocaleDateString('en-CA', { weekday: 'long', timeZone: 'America/Toronto' });
  const r = await tacheInfolettre({ lundi: jour === 'Monday' });
  logger.info('Infolettre automatique', r);
});

// ---------- Admin ----------
export const infolettreAdmin = onCall(OPTS, enveloppe(async (req) => {
  exiger(req.auth, 3, 'Réservé aux admins.');
  const refEtat = db().doc('infolettre/etat');
  const action = req.data?.action;
  if (action === 'auto') { await refEtat.set({ auto: req.data?.valeur === true }, { merge: true }); }
  const etat = (await refEtat.get()).data() || {};
  const c = config();
  // Nouveaux articles depuis le dernier envoi ; avant tout envoi : les 3 derniers publiés.
  const apercu = etat.dernierEnvoiLe ? await nouveauxArticles(etat.dernierEnvoiLe) : await nouveauxArticles(null).then((l) => l.slice(-3));
  if (action === 'essai') {
    const articles = apercu.length ? apercu : await nouveauxArticles(null).then((l) => l.slice(-3));
    if (!articles.length) throw new ErreurContact('failed-precondition', 'Aucun article publié à montrer.');
    const faux = { jeton: '0'.repeat(48), confirmeLe: Timestamp.now() };
    const m = courrielPour(faux, articles, c.adressePostale || '[adresse postale à fournir]');
    await envoyer({ a: req.auth.token.email, sujet: `[Essai] ${m.sujet}`, texte: m.texte, html: m.html, entetes: m.entetes });
    return { ok: true, a: req.auth.token.email };
  }
  if (action === 'tache' && EMULATEUR) return tacheInfolettre({ lundi: req.data?.lundi === true }); // essai local seulement
  // Envoi à la main depuis Gmail (tant que l'application n'envoie pas) : adresses à coller en Cci (admin seulement),
  // puis « Marquer comme envoyée » : trace de l'envoi et point de départ des « nouveaux articles » suivants.
  if (action === 'liste') {
    const s = await db().collection('abonnes').where('statut', '==', 'actif').get();
    return { adresses: s.docs.map((d) => d.data().courriel).sort() };
  }
  if (action === 'envoiManuel') {
    const articles = (Array.isArray(req.data?.articles) ? req.data.articles : []).slice(0, 20)
      .map((a) => ({ titre: String(a?.titre || '').slice(0, 200), resume: String(a?.resume || '').slice(0, 500), url: String(a?.url || '').slice(0, 500) }));
    const nb = Number.isInteger(req.data?.nbEnvoyes) ? req.data.nbEnvoyes : 0;
    await db().collection('envoisInfolettre').add({ creeLe: FieldValue.serverTimestamp(), articles, nbEnvoyes: nb, nbErreurs: 0, statut: 'termine', manuel: true, parNom: req.auth.token.name || '' });
    await refEtat.set({ dernierEnvoiLe: FieldValue.serverTimestamp() }, { merge: true });
    return { ok: true };
  }
  const compte = (statut) => db().collection('abonnes').where('statut', '==', statut).count().get().then((s) => s.data().count);
  const [actifs, attente, desabonnes] = await Promise.all([compte('actif'), compte('en_attente'), compte('desabonne')]);
  const envois = (await db().collection('envoisInfolettre').orderBy('creeLe', 'desc').limit(10).get()).docs.map((d) => {
    const e = d.data();
    return { le: e.creeLe?.toMillis?.() || null, nbArticles: e.articles?.length || 0, nbEnvoyes: e.nbEnvoyes || 0, nbErreurs: e.nbErreurs || 0, statut: e.statut };
  });
  return {
    actifs, attente, desabonnes, auto: etat.auto !== false, dernierEnvoiLe: etat.dernierEnvoiLe?.toMillis?.() || null,
    apercu, envois, adresseManquante: !c.adressePostale, simulation: !!c.simulation, configure: !!(c.simulation || (c.utilisateur && c.motDePasse)),
    lienDesabonnement: `${baseInfolettre()}/desabonner`,
  };
}));

// ---------- Pages des liens : /infolettre/confirmer et /infolettre/desabonner ----------
// GET montre un bouton (les robots qui ouvrent les liens ne confirment ni ne désabonnent rien) ;
// POST agit. Le POST « List-Unsubscribe=One-Click » des messageries désabonne directement.
export const infolettre = onRequest({ region: OPTS.region, maxInstances: 2 }, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const j = String(req.query.j || req.body?.j || '');
  const page = (code, titre, corps) => res.status(code).type('html').send(pageSimple(titre, corps));
  const confirmer = /\/confirmer\/?$/.test(req.path);
  const desabo = /\/desabonner\/?$/.test(req.path);
  if (!confirmer && !desabo) return page(404, 'Page introuvable', '<p>Ce lien n\'existe pas.</p>');
  // Désabonnement sans lien personnel (infolettre envoyée à la main en Cci) : on tape son adresse. Même réponse que
  // l'adresse soit abonnée ou non (la page ne dit pas qui est abonné).
  if (desabo && !j) {
    const courriel = normaliserCourriel(req.body?.courriel);
    if (req.method === 'POST' && courriel) {
      const ref = db().doc(`abonnes/${cleAbonne(courriel)}`);
      const s = await ref.get();
      if (s.exists && s.data().statut !== 'desabonne') await desabonner(ref);
      return page(200, 'Désabonnement enregistré', `<p>Si l'adresse <b>${echapperHtml(masquerCourriel(courriel))}</b> était abonnée, elle ne recevra plus l'infolettre d'Alfamous.</p>`);
    }
    return page(200, 'Se désabonner de l\'infolettre', `<p>Tapez l'adresse qui reçoit l'infolettre d'Alfamous :</p>
<form method="post"><p><input type="email" name="courriel" required autocomplete="email" style="font:inherit;padding:8px;width:100%;max-width:320px;box-sizing:border-box"></p><button type="submit">Me désabonner</button></form>
<p style="font-size:14px">Membre connecté : la case « Recevoir l'infolettre » de « Mon compte » (votre nom, en haut à droite) fait la même chose.</p>`);
  }
  const doc = await abonneParJeton(j).catch(() => null);
  if (!doc) return page(404, 'Lien invalide', '<p>Ce lien n\'est pas (ou plus) valable.</p>');
  const a = doc.data();
  const qui = `<b>${echapperHtml(masquerCourriel(a.courriel))}</b>`;
  const bouton = (texte) => `<form method="post"><input type="hidden" name="j" value="${echapperHtml(j)}"><button type="submit">${texte}</button></form>`;
  if (req.method === 'POST') {
    if (desabo) {
      if (a.statut !== 'desabonne') await desabonner(doc.ref);
      return page(200, 'Désabonnement confirmé', `<p>L'adresse ${qui} ne recevra plus l'infolettre d'Alfamous.</p>`);
    }
    if (a.statut !== 'actif') await doc.ref.update({ statut: 'actif', confirmeLe: FieldValue.serverTimestamp(), desabonneLe: null });
    return page(200, 'Abonnement confirmé', `<p>Merci : ${qui} recevra l'infolettre d'Alfamous (nouveaux articles). Chaque envoi contient un lien de désabonnement.</p>`);
  }
  if (desabo) {
    return a.statut === 'desabonne'
      ? page(200, 'Déjà désabonné', `<p>L'adresse ${qui} ne reçoit plus l'infolettre.</p>`)
      : page(200, 'Se désabonner', `<p>Ne plus envoyer l'infolettre d'Alfamous à ${qui} ?</p>${bouton('Me désabonner')}`);
  }
  return a.statut === 'actif'
    ? page(200, 'Déjà abonné', `<p>L'adresse ${qui} reçoit déjà l'infolettre.</p>`)
    : page(200, 'Confirmer l\'abonnement', `<p>Recevoir l'infolettre d'Alfamous (nouveaux articles) à ${qui} ?</p>${bouton('Confirmer mon abonnement')}`);
});

