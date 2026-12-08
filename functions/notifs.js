// Notifications (maquette docs/maquettes/notifications.html, validée le 8 déc. 2026) : déclencheurs Firestore.
//   - Mention « @Nom » (nouvelle) dans un commentaire, une interprétation, un fil ou une réponse du forum, un message ou
//     une réponse de Contact, un témoignage, un article publié, une présentation « Qui suis-je ».
//   - Réponse à son fil du forum, à son message de Contact (ou à un message auquel on a répondu) : regroupées tant
//     qu'elles ne sont pas lues (« 3 nouvelles réponses »).
//   - Commentaire sur son article, ou sur une entrée du lexique qu'on a interprétée.
//   - Facultatif : interprétation d'un verset qu'on a aussi interprété.
// Garde-fous : jamais à soi-même ; seulement à qui peut lire ; anonymat gardé ; 10 mentions par texte ; 30
// notifications par auteur et par heure ; contenu masqué, retiré ou supprimé = notification retirée.
// Écrit notifications/{uid}/recues/{id} (lu par le membre seul, firestore.rules) et envoie la notification aux appareils
// inscrits (Web Push, clé VAPID dans Secret Manager : secret « VAPID » = JSON { publique, privee }).
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import webpush from 'web-push';
import {
  nouvellesMentions, extrait, voulu, limiteAuteur, cleChemin, phrase, corpsPush, texteSansBalises,
} from './notifs-outils.js';

const VAPID = defineSecret('VAPID');
const db = () => getFirestore();
const GARDE_JOURS = 30;

// ---------- Annuaire (profils : uid → nom), gardé 5 minutes ----------
let annuaire = null;
let annuaireLe = 0;
async function lireAnnuaire(forcer = false) {
  if (!forcer && annuaire && Date.now() - annuaireLe < 5 * 60e3) return annuaire;
  const snap = await db().collection('profils').get();
  annuaire = snap.docs.map((d) => [d.id, d.data().nom]).filter(([, n]) => typeof n === 'string' && n);
  annuaireLe = Date.now();
  return annuaire;
}
const nomDe = async (uid) => (await lireAnnuaire()).find(([u]) => u === uid)?.[1] || '';

// Niveau d'un compte (comme firestore.rules) : 0 sans courriel vérifié.
async function niveauDe(uid) {
  const u = await getAuth().getUser(uid).catch(() => null);
  if (!u || !u.emailVerified) return 0;
  const n = u.customClaims?.niveau;
  return Number.isInteger(n) ? n : 1;
}

// ---------- Écriture d'une notification ----------
// n = { type, deUid, deNom, ou, extrait, lien, source, prive, groupe } ; groupe : réponses regroupées (fil, message).
async function notifier(dest, n) {
  if (!dest || dest === n.deUid) return false;
  const reglages = (await db().doc(`reglagesNotifs/${dest}`).get()).data();
  if (!voulu(reglages, n.type)) return false;
  const items = db().collection(`notifications/${dest}/recues`);
  const id = n.groupe ? `reponse~${cleChemin(n.groupe)}` : `${n.type}~${cleChemin(n.source)}`;
  const ref = items.doc(id);
  const ecrit = await db().runTransaction(async (t) => {
    const ancien = (await t.get(ref)).data();
    const nb = n.groupe && ancien && !ancien.lu ? (ancien.nb || 1) + 1 : 1;
    const doc = {
      type: n.type, deUid: nb > 1 ? null : n.deUid ?? null, deNom: nb > 1 ? '' : n.deNom || 'Un membre',
      phrase: phrase(n.type, n.ou, nb), extrait: n.extrait || '', lien: n.lien, source: n.source,
      prive: !!n.prive, nb, lu: false, creeLe: FieldValue.serverTimestamp(),
    };
    t.set(ref, doc);
    return doc;
  });
  await pousser(dest, id, ecrit).catch((e) => logger.warn('notifications : envoi à l\'appareil impossible', e.message));
  return true;
}

// Limite de fréquence de l'auteur : combien de notifications il peut encore déclencher (fenêtre d'une heure).
async function permisPour(auteurUid, combien) {
  if (!auteurUid || combien <= 0) return combien;
  const ref = db().doc(`limitesNotifs/${auteurUid}`);
  return db().runTransaction(async (t) => {
    const { permis, etat } = limiteAuteur((await t.get(ref)).data(), combien);
    t.set(ref, etat);
    return permis;
  });
}

// Envoie une liste [{ dest, n }] en respectant la limite de l'auteur ; une personne une seule fois par écriture.
async function envoyer(auteurUid, liste) {
  const vus = new Set();
  const uniques = liste.filter(({ dest }) => dest && dest !== auteurUid && !vus.has(dest) && vus.add(dest));
  const permis = await permisPour(auteurUid, uniques.length);
  for (const { dest, n } of uniques.slice(0, permis)) await notifier(dest, n);
}

// Contenu masqué, retiré ou supprimé : ses notifications disparaissent.
async function retirer(source) {
  const snap = await db().collectionGroup('recues').where('source', '==', source).get();
  await Promise.all(snap.docs.map((d) => d.ref.delete()));
}

// ---------- Web Push ----------
function cles() {
  try {
    const v = JSON.parse(VAPID.value() || 'null');
    return v?.publique && v?.privee ? v : null;
  } catch { return null; }
}
async function pousser(dest, id, n) {
  const v = cles();
  if (!v) return;
  const appareils = await db().collection(`notifications/${dest}/appareils`).get();
  if (appareils.empty) return;
  const nb = (await db().collection(`notifications/${dest}/recues`).where('lu', '==', false).count().get()).data().count;
  const charge = JSON.stringify({ titre: 'Alfamous', corps: corpsPush(n), lien: n.lien, tag: id, nb });
  await Promise.all(appareils.docs.map(async (a) => {
    const { endpoint, cles: keys } = a.data();
    try {
      await webpush.sendNotification({ endpoint, keys }, charge, {
        TTL: 24 * 3600, vapidDetails: { subject: 'https://atelier.alfamous.ca', publicKey: v.publique, privateKey: v.privee },
      });
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await a.ref.delete(); // abonnement périmé (application supprimée…)
      else throw e;
    }
  }));
}

// ---------- Outils des déclencheurs ----------
// Région écrite ici : ce module est évalué avant setGlobalOptions d'index.js (imports d'abord).
const REGION = 'northamerica-northeast1';
const options = (document) => ({ document, region: REGION, secrets: [VAPID], retry: false, maxInstances: 2 });
const donnees = (e) => ({ avant: e.data?.before?.exists ? e.data.before.data() : null, apres: e.data?.after?.exists ? e.data.after.data() : null });
const titreCourt = (t) => { const s = String(t || '').trim(); return s.length > 60 ? `${s.slice(0, 59)}…` : s; };
// Mentions nouvelles d'une écriture, en notifications [{ dest, n }] ; peutLire(uid) filtre les destinataires.
async function mentions({ avantTexte, apresTexte, auteurUid, base, peutLire = async () => true }) {
  let an = await lireAnnuaire();
  let uids = nouvellesMentions(avantTexte, apresTexte, an, auteurUid);
  // « @ » sans nom reconnu : peut-être un membre inscrit depuis la dernière lecture de l'annuaire (gardé 5 min).
  if (!uids.length && String(apresTexte || '').includes('@')) {
    an = await lireAnnuaire(true);
    uids = nouvellesMentions(avantTexte, apresTexte, an, auteurUid);
  }
  const liste = [];
  for (const dest of uids) {
    if (!(await peutLire(dest))) continue;
    liste.push({ dest, n: { ...base, type: 'mention', extrait: base.prive ? '' : extrait(apresTexte, await nomDe(dest)) } });
  }
  return liste;
}
const estVisible = (d) => !!d && !d.masque;
const garde = (nom, f) => async (e) => {
  try { await f(e); } catch (err) { logger.error(`notifications (${nom})`, err); }
};

// ---------- Commentaires (versets, lexique, articles, sons) ----------
export const notifCommentaire = onDocumentWritten(options('commentaires/{id}'), garde('commentaire', async (e) => {
  const source = `commentaires/${e.params.id}`;
  const { avant, apres } = donnees(e);
  if (!estVisible(apres)) { if (avant) await retirer(source); return; }
  const auteurUid = apres.auteurUid;
  if (!auteurUid) return;
  const cle = apres.cle;
  let ou;
  let lien;
  let article = null;
  if (apres.type === 'verset') { ou = `dans un commentaire sur ${cle}`; lien = `#/tafsir/${cle}`; }
  else if (apres.type === 'lexique') { ou = `dans le lexique « ${titreCourt(cle)} »`; lien = `#/lexique/${encodeURIComponent(cle)}`; }
  else if (apres.type === 'son') { ou = `dans un commentaire sur le son ${cle}`; lien = `#/sons/${encodeURIComponent(cle)}`; }
  else if (apres.type === 'article') {
    article = (await db().doc(`articles/${cle}`).get()).data() || {};
    ou = `dans un commentaire sur l'article « ${titreCourt(article.titre)} »`;
    lien = `#/article/${encodeURIComponent(article.slug || cle)}`;
  } else return;
  const base = { deUid: auteurUid, deNom: apres.auteurNom, ou, lien, source };
  const liste = await mentions({ avantTexte: estVisible(avant) ? avant.texte : '', apresTexte: apres.texte, auteurUid, base });
  if (!avant) {
    const ex = extrait(apres.texte);
    if (article?.auteurUid) liste.push({ dest: article.auteurUid, n: { ...base, type: 'commentaire', ou: `votre article « ${titreCourt(article.titre)} »`, extrait: ex } });
    if (apres.type === 'lexique') {
      const autres = await db().collection('commentaires').where('type', '==', 'lexique').where('cle', '==', cle).get();
      for (const d of autres.docs) {
        const u = d.data().auteurUid;
        if (u && !d.data().masque) liste.push({ dest: u, n: { ...base, type: 'commentaire', ou: `l'entrée du lexique « ${titreCourt(cle)} » que vous avez interprétée`, extrait: ex } });
      }
    }
  }
  await envoyer(auteurUid, liste);
}));

// ---------- Interprétations de versets ----------
export const notifInterpretation = onDocumentWritten(options('interpretations/{id}'), garde('interpretation', async (e) => {
  const source = `interpretations/${e.params.id}`;
  const { avant, apres } = donnees(e);
  if (!estVisible(apres)) { if (avant) await retirer(source); return; }
  const { auteurUid, cle } = apres;
  if (!auteurUid) return;
  const base = { deUid: auteurUid, deNom: apres.auteurNom, ou: `dans son interprétation de ${cle}`, lien: `#/tafsir/${cle}`, source };
  const liste = await mentions({ avantTexte: estVisible(avant) ? avant.texte : '', apresTexte: apres.texte, auteurUid, base });
  if (!avant) {
    const autres = await db().collection('interpretations').where('cle', '==', cle).get();
    for (const d of autres.docs) {
      const u = d.data().auteurUid;
      if (u && !d.data().masque) liste.push({ dest: u, n: { ...base, type: 'interpretation', ou: cle, extrait: extrait(apres.texte) } });
    }
  }
  await envoyer(auteurUid, liste);
}));

// ---------- Forum : fils publiés et réponses ----------
const filVisible = (d) => estVisible(d) && d.publie === true;
export const notifFil = onDocumentWritten(options('notes/{id}'), garde('fil', async (e) => {
  const source = `notes/${e.params.id}`;
  const { avant, apres } = donnees(e);
  if (!filVisible(apres)) { if (filVisible(avant)) await retirer(source); return; }
  const texte = (d) => (filVisible(d) ? `${d.titre}\n${d.texte}` : '');
  const base = { deUid: apres.auteurUid, deNom: apres.auteurNom, ou: `dans le fil « ${titreCourt(apres.titre)} »`, lien: `#/fil/${e.params.id}`, source };
  await envoyer(apres.auteurUid, await mentions({ avantTexte: texte(avant), apresTexte: texte(apres), auteurUid: apres.auteurUid, base }));
}));

export const notifReponseFil = onDocumentWritten(options('notes/{id}/reponses/{rid}'), garde('réponse du forum', async (e) => {
  const source = `notes/${e.params.id}/reponses/${e.params.rid}`;
  const { avant, apres } = donnees(e);
  if (!estVisible(apres)) { if (avant) await retirer(source); return; }
  const fil = (await db().doc(`notes/${e.params.id}`).get()).data();
  if (!filVisible(fil) || !apres.auteurUid) return;
  const base = { deUid: apres.auteurUid, deNom: apres.auteurNom, ou: `dans une réponse au fil « ${titreCourt(fil.titre)} »`, lien: `#/fil/${e.params.id}`, source };
  const liste = await mentions({ avantTexte: estVisible(avant) ? avant.texte : '', apresTexte: apres.texte, auteurUid: apres.auteurUid, base });
  if (!avant) liste.push({ dest: fil.auteurUid, n: { ...base, type: 'reponse', ou: `à votre fil « ${titreCourt(fil.titre)} »`, extrait: extrait(apres.texte), groupe: `notes/${e.params.id}` } });
  await envoyer(apres.auteurUid, liste);
}));

// ---------- Contact : messages et réponses (public restreint : « a » = niveau minimal pour lire) ----------
async function auteurReelMessage(id, m) {
  if (m.auteurUid) return m.auteurUid;
  const s = await db().collection(`messages/${id}/auteurMessage`).limit(1).get();
  return s.docs[0]?.data().uid || null;
}
const peutLireMessage = (m) => async (uid) => (await niveauDe(uid)) >= (m.a || 0);

export const notifMessage = onDocumentWritten(options('messages/{id}'), garde('message', async (e) => {
  const source = `messages/${e.params.id}`;
  const { avant, apres } = donnees(e);
  if (!estVisible(apres)) { if (avant) await retirer(source); return; }
  const auteurUid = await auteurReelMessage(e.params.id, apres);
  const base = {
    deUid: auteurUid, deNom: apres.anonyme ? 'Un membre' : apres.auteurNom, ou: `dans le message « ${titreCourt(apres.objet)} »`,
    lien: `#/contact/message/${e.params.id}`, source, prive: (apres.a || 0) >= 2,
  };
  const texte = (d) => (estVisible(d) ? `${d.objet}\n${d.texte}` : '');
  await envoyer(auteurUid, await mentions({ avantTexte: texte(avant), apresTexte: texte(apres), auteurUid, base, peutLire: peutLireMessage(apres) }));
}));

export const notifReponseMessage = onDocumentWritten(options('messages/{id}/reponsesMessage/{rid}'), garde('réponse de Contact', async (e) => {
  const source = `messages/${e.params.id}/reponsesMessage/${e.params.rid}`;
  const { avant, apres } = donnees(e);
  if (!estVisible(apres)) { if (avant) await retirer(source); return; }
  const message = (await db().doc(`messages/${e.params.id}`).get()).data();
  if (!estVisible(message)) return;
  const auteurMessage = await auteurReelMessage(e.params.id, message);
  const auteurUid = apres.auteurUid || (apres.anonyme ? auteurMessage : null);
  if (!auteurUid) return;
  const peutLire = peutLireMessage(message);
  const base = {
    deUid: auteurUid, deNom: apres.anonyme ? 'L\'auteur du message' : apres.auteurNom, ou: `dans une réponse au message « ${titreCourt(message.objet)} »`,
    lien: `#/contact/message/${e.params.id}`, source, prive: (message.a || 0) >= 2,
  };
  const liste = await mentions({ avantTexte: estVisible(avant) ? avant.texte : '', apresTexte: apres.texte, auteurUid, base, peutLire });
  if (!avant) {
    const n = { ...base, type: 'reponse', ou: `au message « ${titreCourt(message.objet)} »`, extrait: base.prive ? '' : extrait(apres.texte), groupe: `messages/${e.params.id}` };
    const dest = new Set([auteurMessage]);
    const reps = await db().collection(`messages/${e.params.id}/reponsesMessage`).get();
    for (const d of reps.docs) if (d.data().auteurUid) dest.add(d.data().auteurUid);
    for (const u of dest) if (u && (await peutLire(u))) liste.push({ dest: u, n });
  }
  await envoyer(auteurUid, liste);
}));

// ---------- Témoignages (anonymat : l'auteur réel est dans prive/auteur) ----------
export const notifTemoignage = onDocumentWritten(options('temoignages/{id}'), garde('témoignage', async (e) => {
  const source = `temoignages/${e.params.id}`;
  const { avant, apres } = donnees(e);
  if (!estVisible(apres)) { if (avant) await retirer(source); return; }
  const auteurUid = apres.auteurUid || (await db().doc(`temoignages/${e.params.id}/prive/auteur`).get()).data()?.auteurUid || null;
  const base = { deUid: auteurUid, deNom: apres.anonyme ? 'Un membre' : apres.auteurNom, ou: `dans le témoignage « ${titreCourt(apres.titre)} »`, lien: `#/temoignage/${e.params.id}`, source };
  const texte = (d) => (estVisible(d) ? `${d.titre}\n${d.texte}` : '');
  await envoyer(auteurUid, await mentions({ avantTexte: texte(avant), apresTexte: texte(apres), auteurUid, base }));
}));

// ---------- Articles publiés ----------
const articlePublie = (d) => !!d && d.statut === 'publie';
export const notifArticle = onDocumentWritten(options('articles/{id}'), garde('article', async (e) => {
  const source = `articles/${e.params.id}`;
  const { avant, apres } = donnees(e);
  if (!articlePublie(apres)) { if (articlePublie(avant)) await retirer(source); return; }
  const texte = (d) => (articlePublie(d) ? `${d.titre}\n${d.resume || ''}\n${texteSansBalises(d.corps)}` : '');
  const base = { deUid: apres.auteurUid, deNom: apres.auteurNom, ou: `dans l'article « ${titreCourt(apres.titre)} »`, lien: `#/article/${encodeURIComponent(apres.slug || e.params.id)}`, source };
  await envoyer(apres.auteurUid, await mentions({ avantTexte: texte(avant), apresTexte: texte(apres), auteurUid: apres.auteurUid, base }));
}));

// ---------- Présentation « Qui suis-je » ----------
export const notifProfil = onDocumentWritten(options('profils/{uid}'), garde('profil', async (e) => {
  const source = `profils/${e.params.uid}`;
  const { avant, apres } = donnees(e);
  const texte = (d) => (d && !d.efface ? d.presentation || '' : '');
  if (!apres || apres.efface) { if (avant) await retirer(source); return; }
  if (texte(avant) === texte(apres)) return; // nom changé par le serveur, etc.
  const base = { deUid: e.params.uid, deNom: apres.nom, ou: 'dans sa présentation « Qui suis-je »', lien: `#/profil/${e.params.uid}`, source };
  await envoyer(e.params.uid, await mentions({ avantTexte: texte(avant), apresTexte: texte(apres), auteurUid: e.params.uid, base }));
}));

// ---------- Ménage : notifications de plus de 30 jours ----------
export const menageNotifs = onSchedule({ schedule: 'every day 04:00', timeZone: 'America/Toronto', region: REGION }, async () => {
  const limite = Timestamp.fromMillis(Date.now() - GARDE_JOURS * 24 * 3600e3);
  for (;;) {
    const snap = await db().collectionGroup('recues').where('creeLe', '<', limite).limit(400).get();
    if (snap.empty) break;
    const lot = db().batch();
    snap.docs.forEach((d) => lot.delete(d.ref));
    await lot.commit();
  }
});
