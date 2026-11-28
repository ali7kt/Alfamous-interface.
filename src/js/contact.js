// Onglet « Contact » et infolettre (maquette validée le 28 nov. 2026 : docs/maquettes/contact.html).
//   #/contact                 formulaire (visiteurs compris) ; case infolettre jamais précochée
//   #/contact/messages        messages reçus (modérateurs et admin) : À traiter / Traités / Tous, filtre (réponses comprises)
//   #/contact/message/<id>    un message, ses réponses ; répondre (envoyé par courriel), traité, supprimer (admin)
//   #/contact/infolettre      admin : abonnés (totaux), envoi automatique, aperçu, envoi d'essai, envois passés
// Écritures par les Cloud Functions (functions/contact.js) ; lecture des messages : firestore.rules (niveau ≥ 2).
import { firebase, avecDelai } from './firebase.js';
import { session } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { plages, surlignerDans, extrait } from './surligner.js';
import { texteEnParagraphes } from './temoignages-outils.js';
import { ENVOI_COURRIEL, INFOLETTRE, lienReponseGmail, texteInfolettreManuelle } from './courriel-config.js';

const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export const TEXTE_CASE_INFOLETTRE = 'Je veux recevoir l\'infolettre d\'Alfamous (nouveaux articles, une fois par semaine au plus). Désabonnement à tout moment.';
let filtreEtat = 'atraiter';
let filtreTexte = '';
const reponsesLues = new Map(); // id du message → { nb, reps } (gardées pendant la visite, pour le filtre)

export async function appeler(nom, data) {
  const { fonctions, Fn } = await firebase();
  return (await Fn.httpsCallable(fonctions, nom, { timeout: 60000 })(data)).data;
}

export async function routeContact(contenu) {
  const h = location.hash.split('?')[0];
  if (h === '#/contact') { document.title = 'Contact — Alfamous'; vueFormulaire(contenu); return true; }
  if (h === '#/contact/messages') { document.title = 'Messages reçus — Alfamous'; await vueMessages(contenu); return true; }
  if (h === '#/contact/infolettre' && !INFOLETTRE) { contenu.innerHTML = '<p class="message">Infolettre pas encore activée.</p>'; return true; }
  if (h === '#/contact/infolettre') { document.title = 'Infolettre — Alfamous'; await vueInfolettre(contenu); return true; }
  const m = h.match(/^#\/contact\/message\/([\w-]+)$/);
  if (m) { document.title = 'Message — Alfamous'; await vueMessage(contenu, m[1]); return true; }
  return false;
}

const liensModeration = () => (session.niveau >= 2 ? `<p class="actions-art"><a class="btn" href="#/contact/messages">Messages reçus</a>
  ${session.niveau >= 3 && INFOLETTRE ? '<a class="btn" href="#/contact/infolettre">Infolettre</a>' : ''}</p>` : '');

// ---------- Formulaire ----------
// Règle (décision de l'auteur, 28 nov. 2026) : pour écrire, un compte au courriel vérifié (vérifié aussi par le serveur).
// Nom et courriel sont ceux du compte : personne n'écrit au nom d'une adresse qui n'est pas la sienne.
function vueFormulaire(contenu) {
  const entete = `<div class="titre"><h1>Contact</h1><span class="resume">une question, une remarque, une correction ?</span></div>
    ${liensModeration()}`;
  if (!session.utilisateur) {
    contenu.innerHTML = `${entete}<p class="message">Pour écrire à l'équipe d'Alfamous, connectez-vous : la réponse arrivera à
      l'adresse de votre compte.<br><button class="btn principal" data-compte="connexion">Se connecter</button>
      <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return;
  }
  if (!session.verifie) {
    contenu.innerHTML = `${entete}<p class="message">Vérifiez d'abord le courriel de votre compte pour écrire.
      <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>`;
    return;
  }
  contenu.innerHTML = `${entete}
    <form class="editeur contact-form" id="form-contact" novalidate>
      <p class="aide">De : <b>${echapper(session.nom)}</b> · ${echapper(session.utilisateur.email)} (votre compte ; la réponse arrivera à cette adresse)</p>
      <label class="piege" aria-hidden="true">Site web (laisser vide)<input type="text" name="site" tabindex="-1" autocomplete="off"></label>
      <label>Sujet<input type="text" name="sujet" maxlength="150" required></label>
      <label>Message<textarea name="message" maxlength="5000" required dir="auto"></textarea></label>
      ${INFOLETTRE ? `<label class="case-anonyme"><input type="checkbox" name="infolettre"> ${TEXTE_CASE_INFOLETTRE}</label>
      <p class="aide">Case facultative ; cochée, elle vous abonne tout de suite (courriel de votre compte déjà vérifié).</p>` : ''}
      <div class="editeur-bas"><span class="aide">Votre courriel ne sert qu'à vous répondre.</span>
        <button class="btn principal" type="submit">Envoyer</button></div>
      <p class="form-msg" role="alert"></p>
    </form>`;
  const form = contenu.querySelector('#form-contact');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = form.querySelector('.form-msg');
    const bouton = form.querySelector('[type=submit]');
    msg.textContent = ''; bouton.disabled = true;
    const d = { ...Object.fromEntries(['site', 'sujet', 'message'].map((k) => [k, form[k].value.trim()])), courriel: session.utilisateur.email };
    try {
      const r = await appeler('envoyerMessage', { ...d, infolettre: INFOLETTRE && form.infolettre?.checked === true });
      const abo = { en_attente: ' Un courriel vous demande de confirmer l\'abonnement à l\'infolettre.', actif: ' Vous êtes abonné(e) à l\'infolettre.' }[r.abonnement] || '';
      contenu.innerHTML = `<div class="titre"><h1>Message envoyé</h1></div>
        <p class="message">Merci ! Nous vous répondrons à <b>${echapper(d.courriel)}</b>.${abo}</p>
        <p><a href="#/">Retour à la lecture</a></p>`;
    } catch (err) { msg.textContent = messageErreur(err); bouton.disabled = false; }
  });
}

// ---------- Messages reçus ----------
const avecId = (d) => ({ id: d.id, ...d.data() });
async function vueMessages(contenu) {
  if (session.niveau < 2) { contenu.innerHTML = '<p class="message">Réservé aux modérateurs.</p>'; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let messages;
  const { db, F } = await firebase();
  try {
    messages = (await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'contact'), F.orderBy('activiteLe', 'desc'), F.limit(500))))).docs.map(avecId);
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  // Réponses lues au premier terme tapé (filtre), puis gardées pendant la visite.
  let chargement = null;
  const chargerReponses = () => {
    chargement ||= Promise.all(messages.filter((m) => m.nbReponses).map(async (m) => {
      const memo = reponsesLues.get(m.id);
      if (memo && memo.nb === m.nbReponses) return;
      const s = await F.getDocs(F.collection(db, `contact/${m.id}/reponses`)).catch(() => null);
      reponsesLues.set(m.id, { nb: m.nbReponses, reps: s ? s.docs.map((d) => d.data()) : [] });
    }));
    return chargement;
  };
  const reps = (m) => reponsesLues.get(m.id)?.reps || [];
  const trouve = (m, t) => !t || plages(`${m.nom} ${m.courriel} ${m.sujet} ${m.message}`, t).length > 0
    || reps(m).some((r) => plages(`${r.parNom} ${r.texte}`, t).length > 0);
  const dessinerListe = () => {
    const t = filtreTexte.trim();
    if (t && !chargement) chargerReponses().then(() => { if (contenu.querySelector('.filtre-contact')) dessinerListe(); });
    const vus = messages.filter((m) => (filtreEtat === 'tous' || (filtreEtat === 'traites') === !!m.traite) && trouve(m, t));
    const aTraiter = messages.filter((m) => !m.traite).length;
    contenu.querySelector('.titre .resume').textContent = `${pluriel(messages.length, 'message')} · ${aTraiter} à traiter${vus.length !== messages.length ? ` · ${vus.length} affiché${vus.length > 1 ? 's' : ''}` : ''}`;
    const zone = contenu.querySelector('.liste-fils');
    zone.innerHTML = vus.map((m) => {
      let ext = extrait(m.message, 160, t);
      if (t && !plages(`${m.sujet} ${m.message}`, t).length) {
        const r = reps(m).find((x) => plages(`${x.parNom} ${x.texte}`, t).length);
        if (r) ext = `↪ ${r.parNom} : ${extrait(r.texte, 140, t)}`;
      }
      return `<a class="msg-ligne${m.traite ? '' : ' non-traite'}" href="#/contact/message/${m.id}">
        <span class="msg-sujet" dir="auto">${echapper(m.sujet)}</span><span class="msg-meta">${dateCourte(m.creeLe)}</span>
        <span class="msg-meta">${echapper(m.nom)} · ${echapper(m.courriel)} · <span class="etat ${m.traite ? 'publie' : 'brouillon'}">${m.traite ? 'traité' : 'à traiter'}</span>${m.nbReponses ? ` · ${pluriel(m.nbReponses, 'réponse')}` : ''}${m.infolettre ? ' · infolettre demandée' : ''}</span><span></span>
        <span class="msg-extrait" dir="auto">${echapper(ext)}</span></a>`;
    }).join('') || `<p class="vide">${t ? 'Aucun message ne correspond.' : 'Aucun message.'}</p>`;
    zone.querySelectorAll('.msg-sujet, .msg-meta, .msg-extrait').forEach((el) => surlignerDans(el, t));
  };
  contenu.innerHTML = `<a class="retour" href="#/contact">← Contact</a>
    <div class="titre"><h1>Messages reçus</h1><span class="resume"></span></div>
    <div class="barre-outils"><div class="filtres">${[['atraiter', 'À traiter'], ['traites', 'Traités'], ['tous', 'Tous']]
      .map(([k, l]) => `<button type="button" data-etat="${k}" class="${filtreEtat === k ? 'actif' : ''}">${l}</button>`).join('')}</div>
      ${session.niveau >= 3 && INFOLETTRE ? '<a class="btn" href="#/contact/infolettre">Infolettre</a>' : ''}</div>
    <div class="barre-outils"><input class="art-recherche filtre-contact" type="search" dir="auto" autocomplete="off" spellcheck="false"
      placeholder="Filtrer : nom, courriel, sujet, message, réponses…" value="${echapper(filtreTexte)}" aria-label="Filtrer les messages"></div>
    <div class="liste-fils liste-messages"></div>`;
  contenu.querySelectorAll('[data-etat]').forEach((b) => b.addEventListener('click', () => {
    filtreEtat = b.dataset.etat;
    contenu.querySelectorAll('[data-etat]').forEach((x) => x.classList.toggle('actif', x === b));
    dessinerListe();
  }));
  contenu.querySelector('.filtre-contact').addEventListener('input', (e) => { filtreTexte = e.target.value; dessinerListe(); });
  dessinerListe();
}

// ---------- Un message ----------
// Sans envoi par l'application (ENVOI_COURRIEL = false) : répondre dans Gmail, destinataire, sujet et citation remplis,
// depuis la boîte choisie (liste et dernier choix gardés dans ce navigateur seulement : aucune adresse dans le code).
const CLE_BOITES = 'contactBoites';
const CLE_BOITE = 'contactBoite';
const lireStockage = (k, defaut) => { try { return JSON.parse(localStorage.getItem(k)) ?? defaut; } catch { return defaut; } };
const ecrireStockage = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };
// Boîtes ajoutées par l'admin (contact@alfamous.ca n'est pas un compte : pas proposée d'office).
const boitesReponse = () => [...new Set(lireStockage(CLE_BOITES, []))];

function panneauGmail(m) {
  const choisie = lireStockage(CLE_BOITE, '');
  const options = [['', 'Compte Gmail connecté par défaut'], ...boitesReponse().map((b) => [b, b])]
    .map(([v, l]) => `<option value="${echapper(v)}"${v === choisie ? ' selected' : ''}>${echapper(l)}</option>`).join('');
  return `<div class="panneau repondre-gmail">
    <label class="choix-boite">Répondre depuis <select data-boite>${options}<option value="+">+ Ajouter une boîte…</option></select></label>
    <p class="actions-art"><a class="btn principal" data-repondre="gmail" href="#" target="_blank" rel="noopener noreferrer">Répondre dans Gmail ↗</a>
      <a class="btn" data-repondre="mailto" href="#">Autre messagerie</a></p>
    <p class="aide">Gmail s'ouvre dans la boîte choisie (elle doit être connectée dans ce navigateur), avec le destinataire, le sujet
      et le message cité déjà remplis. La réponse n'est pas gardée ici : après l'envoi, marquez le message « traité » (bouton plus bas).</p></div>`;
}
// « + Ajouter une boîte… » choisi dans une liste : demande l'adresse, la garde dans ce navigateur et la sélectionne.
function ajouterBoiteSiDemande(select) {
  if (select.value !== '+') return;
  const a = (prompt('Adresse de la boîte Gmail (ou Google Workspace) à utiliser :') || '').trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a)) {
    ecrireStockage(CLE_BOITES, [...new Set([...lireStockage(CLE_BOITES, []), a])]);
    if (![...select.options].some((o) => o.value === a)) {
      const o = document.createElement('option'); o.value = a; o.textContent = a;
      select.insertBefore(o, select.querySelector('option[value="+"]'));
    }
    select.value = a;
  } else select.value = lireStockage(CLE_BOITE, '');
}
// Liens selon la boîte choisie ; « + Ajouter une boîte… » demande l'adresse et la garde dans ce navigateur.
function brancherPanneauGmail(contenu, m) {
  const zone = contenu.querySelector('.repondre-gmail');
  if (!zone) return;
  const select = zone.querySelector('[data-boite]');
  const maj = () => {
    const l = lienReponseGmail({ courriel: m.courriel, sujet: m.sujet, nom: m.nom, message: m.message, le: dateCourte(m.creeLe), boite: select.value });
    zone.querySelector('[data-repondre="gmail"]').href = l.gmail;
    zone.querySelector('[data-repondre="mailto"]').href = l.mailto;
  };
  select.addEventListener('change', () => {
    ajouterBoiteSiDemande(select);
    ecrireStockage(CLE_BOITE, select.value);
    maj();
  });
  maj();
}
async function vueMessage(contenu, id) {
  if (session.niveau < 2) { contenu.innerHTML = '<p class="message">Réservé aux modérateurs.</p>'; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  const { db, F } = await firebase();
  let m; let reponses;
  try {
    const s = await avecDelai(F.getDocFromServer(F.doc(db, `contact/${id}`)));
    if (!s.exists()) { contenu.innerHTML = '<p class="message">Message introuvable. <a href="#/contact/messages">Messages reçus</a></p>'; return; }
    m = avecId(s);
    reponses = (await avecDelai(F.getDocsFromServer(F.query(F.collection(db, `contact/${id}/reponses`), F.orderBy('le', 'asc'))))).docs.map((d) => d.data());
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  const t = filtreTexte.trim();
  contenu.innerHTML = `<a class="retour" href="#/contact/messages">← Messages reçus</a>
    <div class="titre"><h1 dir="auto">${echapper(m.sujet)}</h1><span class="resume"><span class="etat ${m.traite ? 'publie' : 'brouillon'}">${m.traite ? 'traité' : 'à traiter'}</span></span></div>
    <div class="bulle"><div class="msg-meta"><b>${echapper(m.nom)}</b> · ${echapper(m.courriel)} · ${dateCourte(m.creeLe)}
      · ${m.uid ? (m.compteVerifie ? 'membre (compte vérifié)' : 'compte non vérifié') : 'sans compte'}${m.infolettre ? ' · a demandé l\'infolettre' : ''}</div>
      <div class="corps-art" dir="auto">${texteEnParagraphes(m.message)}</div></div>
    ${reponses.map((r) => `<div class="bulle reponse"><div class="msg-meta"><b>${echapper(r.parNom)}</b> · ${dateCourte(r.le)} · envoyée par courriel ✓</div>
      <div class="corps-art" dir="auto">${texteEnParagraphes(r.texte)}</div></div>`).join('')}
    ${ENVOI_COURRIEL ? '' : panneauGmail(m)}
    <form class="editeur" id="form-reponse"${ENVOI_COURRIEL ? '' : ' hidden'}>
      <label>Répondre (envoyé à ${echapper(m.courriel)}, signé « ${echapper(session.nom)} — Alfamous »)
        <textarea name="texte" maxlength="10000" required dir="auto" rows="6"></textarea></label>
      <div class="editeur-bas"><label class="case-anonyme" style="margin:0"><input type="checkbox" name="traite" checked> Marquer comme traité</label>
        <button class="btn principal" type="submit">Envoyer la réponse</button></div>
      <p class="form-msg" role="alert"></p>
    </form>
    <p class="actions-art"><button type="button" class="btn" data-msg="traite">${m.traite ? 'Marquer « à traiter »' : 'Marquer « traité »'}</button>
      ${session.niveau >= 3 ? '<button type="button" class="btn danger" data-msg="supprimer">Supprimer</button>' : ''}</p>`;
  contenu.querySelectorAll('.bulle .corps-art, .titre h1').forEach((el) => surlignerDans(el, t));
  brancherPanneauGmail(contenu, m);
  const form = contenu.querySelector('#form-reponse');
  const msg = form.querySelector('.form-msg');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bouton = form.querySelector('[type=submit]');
    msg.textContent = ''; bouton.disabled = true;
    try {
      await appeler('repondreMessage', { id, texte: form.texte.value.trim(), traite: form.traite.checked });
      reponsesLues.delete(id);
      await vueMessage(contenu, id);
    } catch (err) { msg.textContent = messageErreur(err); bouton.disabled = false; }
  });
  contenu.querySelector('[data-msg="traite"]').addEventListener('click', async () => {
    try { await avecDelai(F.updateDoc(F.doc(db, `contact/${id}`), { traite: !m.traite })); await vueMessage(contenu, id); } catch (err) { msg.textContent = messageErreur(err); }
  });
  contenu.querySelector('[data-msg="supprimer"]')?.addEventListener('click', async () => {
    if (!confirm('Supprimer définitivement ce message et ses réponses ?')) return;
    try {
      const lot = F.writeBatch(db);
      (await F.getDocs(F.collection(db, `contact/${id}/reponses`))).docs.forEach((d) => lot.delete(d.ref));
      lot.delete(F.doc(db, `contact/${id}`));
      await avecDelai(lot.commit());
      location.hash = '#/contact/messages';
    } catch (err) { msg.textContent = messageErreur(err); }
  });
}

// ---------- Infolettre (admin) ----------
async function vueInfolettre(contenu, info = '') {
  if (session.niveau < 3) { contenu.innerHTML = '<p class="message">Réservé aux admins.</p>'; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let e;
  try { e = await appeler('infolettreAdmin', { action: 'etat' }); } catch (err) { contenu.innerHTML = erreurHtml(err); return; }
  if (!ENVOI_COURRIEL) { vueInfolettreManuelle(contenu, e, info); return; }
  const date = (ms) => (ms ? new Date(ms).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  contenu.innerHTML = `<a class="retour" href="#/contact/messages">← Messages reçus</a>
    <div class="titre"><h1>Infolettre</h1><span class="resume">admin · nouveaux articles, envoi automatique</span></div>
    ${e.simulation ? '<p class="bib-attente">Essai local : aucun courriel ne part ; ils sont écrits dans la collection <code>courrielsEssai</code> (console des émulateurs, http://localhost:4000).</p>' : ''}
    ${!e.configure ? '<p class="bib-attente">Envoi pas encore configuré : secret <code>CONFIG_COURRIEL</code> (compte Gmail et mot de passe d\'application).</p>' : ''}
    ${e.adresseManquante ? '<p class="bib-attente">Adresse postale manquante (exigée par la loi anti-pourriel) : l\'envoi automatique est suspendu.</p>' : ''}
    <div class="chiffres"><div><b>${e.actifs}</b>abonnés actifs</div><div><b>${e.attente}</b>en attente de confirmation</div><div><b>${e.desabonnes}</b>désabonnés</div></div>
    <section class="panneau"><h2>Envoi automatique</h2>
      <p>Chaque <b>lundi à 9 h</b> (heure de Montréal), seulement s'il y a des articles publiés depuis le dernier envoi
        (${e.dernierEnvoiLe ? `dernier point de départ : ${date(e.dernierEnvoiLe)}` : 'le premier lundi fixe le point de départ, sans renvoyer les anciens articles'}).</p>
      <p><label class="case-anonyme"><input type="checkbox" data-auto ${e.auto ? 'checked' : ''}> Envoi automatique actif</label></p>
      <p>${e.apercu.length ? `Prochain envoi : <b>${pluriel(e.apercu.length, 'nouvel article')}</b> — ${e.apercu.map((a) => echapper(a.titre)).join(' · ')}` : 'Aucun nouvel article depuis le dernier envoi.'}</p>
      <p><button type="button" class="btn" data-essai>M'envoyer un essai</button> <span class="aide">à ${echapper(session.utilisateur.email)}</span></p>
      <p class="aide">Limite de Gmail : environ 500 courriels par jour ; au-delà, l'envoi reprend le lendemain à 9 h.</p>
      <p class="form-msg" role="alert">${echapper(info)}</p></section>
    <section class="panneau"><h2>Envois passés</h2>
      ${e.envois.length ? e.envois.map((x) => `<p>${date(x.le)} · ${pluriel(x.nbArticles, 'article')} · ${x.nbEnvoyes} envoyé${x.nbEnvoyes > 1 ? 's' : ''}, ${pluriel(x.nbErreurs, 'erreur')}${x.statut === 'en_cours' ? ' · <span class="etat brouillon">en cours</span>' : ''}</p>`).join('') : '<p class="aide">Aucun envoi pour l\'instant.</p>'}</section>
    ${e.simulation ? '<p class="actions-art"><button type="button" class="btn" data-tache="lundi">Essai local : lancer la tâche du lundi</button></p>' : ''}`;
  const msg = contenu.querySelector('.form-msg');
  contenu.querySelector('[data-auto]').addEventListener('change', async (ev) => {
    try { await appeler('infolettreAdmin', { action: 'auto', valeur: ev.target.checked }); msg.textContent = ev.target.checked ? 'Envoi automatique activé.' : 'Envoi automatique arrêté.'; } catch (err) { msg.textContent = messageErreur(err); }
  });
  contenu.querySelector('[data-essai]').addEventListener('click', async (ev) => {
    ev.target.disabled = true;
    try { const r = await appeler('infolettreAdmin', { action: 'essai' }); msg.textContent = `Essai envoyé à ${r.a}.`; } catch (err) { msg.textContent = messageErreur(err); }
    ev.target.disabled = false;
  });
  contenu.querySelector('[data-tache]')?.addEventListener('click', async () => {
    try { const r = await appeler('infolettreAdmin', { action: 'tache', lundi: true }); await vueInfolettre(contenu, `Tâche : ${JSON.stringify(r)}`); } catch (err) { msg.textContent = messageErreur(err); }
  });
}

// ---------- Infolettre envoyée à la main depuis Gmail (ENVOI_COURRIEL = false) ----------
// 1. copier les adresses des abonnés (Cci) ; 2. ouvrir Gmail (boîte choisie) avec sujet et texte prêts ;
// 3. après l'envoi, « Marquer comme envoyée » (point de départ des nouveaux articles suivants).
const CLE_ADRESSE = 'infolettreAdressePostale';
function vueInfolettreManuelle(contenu, e, info = '') {
  const date = (ms) => (ms ? new Date(ms).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const choisie = lireStockage(CLE_BOITE, '');
  const boites = [['', 'Compte Gmail connecté par défaut'], ...boitesReponse().map((b) => [b, b])]
    .map(([v, l]) => `<option value="${echapper(v)}"${v === choisie ? ' selected' : ''}>${echapper(l)}</option>`).join('');
  contenu.innerHTML = `<a class="retour" href="#/contact/messages">← Messages reçus</a>
    <div class="titre"><h1>Infolettre</h1><span class="resume">admin · envoi à la main depuis Gmail</span></div>
    <div class="chiffres"><div><b>${e.actifs}</b>abonnés actifs</div><div><b>${e.attente}</b>en attente (compte à vérifier)</div><div><b>${e.desabonnes}</b>désabonnés</div></div>
    <section class="panneau infolettre-manuelle"><h2>Préparer l'envoi</h2>
      <p class="aide">${e.dernierEnvoiLe ? `Articles publiés depuis le dernier envoi (${date(e.dernierEnvoiLe)})` : 'Premier envoi : les 3 derniers articles publiés'} ; décochez ceux à ne pas annoncer.</p>
      <div class="liste-articles">${e.apercu.map((a, i) => `<label class="case-anonyme"><input type="checkbox" data-art="${i}" checked> ${echapper(a.titre)}</label>`).join('') || '<p class="vide">Aucun nouvel article depuis le dernier envoi.</p>'}</div>
      <label>Adresse postale (obligatoire, en bas de l'infolettre ; gardée dans ce navigateur seulement)
        <input type="text" data-adresse value="${echapper(lireStockage(CLE_ADRESSE, ''))}" placeholder="123, rue Exemple, Ville (Québec) H1A 1A1"></label>
      <label>Sujet<input type="text" data-sujet></label>
      <label>Texte (modifiable)<textarea data-texte rows="14"></textarea></label>
      <label class="choix-boite">Envoyer depuis <select data-boite-info>${boites}<option value="+">+ Ajouter une boîte…</option></select></label>
      <ol class="etapes-envoi">
        <li><button type="button" class="btn" data-copier>Copier les ${pluriel(e.actifs, 'adresse')} (Cci)</button> <span class="aide" data-copie></span></li>
        <li><a class="btn principal" data-gmail href="#" target="_blank" rel="noopener noreferrer">Ouvrir Gmail ↗</a>
          <span class="aide">collez les adresses dans <b>Cci</b> (jamais dans « À » : les abonnés ne doivent pas voir les autres adresses), relisez, envoyez.</span></li>
        <li><button type="button" class="btn" data-envoye>Marquer comme envoyée</button></li>
      </ol>
      <p class="form-msg" role="alert">${echapper(info)}</p></section>
    <section class="panneau"><h2>Envois passés</h2>
      ${e.envois.length ? e.envois.map((x) => `<p>${date(x.le)} · ${pluriel(x.nbArticles, 'article')} · ${pluriel(x.nbEnvoyes, 'abonné')}</p>`).join('') : '<p class="aide">Aucun envoi pour l\'instant.</p>'}</section>`;
  const z = (s) => contenu.querySelector(s);
  const msg = z('.form-msg');
  const choisis = () => e.apercu.filter((a, i) => z(`[data-art="${i}"]`)?.checked);
  const regenerer = () => {
    const t = texteInfolettreManuelle({ articles: choisis(), adressePostale: z('[data-adresse]').value.trim(), lienDesabonnement: e.lienDesabonnement, contact: z('[data-boite-info]').value });
    z('[data-sujet]').value = t.sujet;
    z('[data-texte]').value = t.texte;
    majGmail();
  };
  const majGmail = () => {
    const p = new URLSearchParams({ ...(z('[data-boite-info]').value ? { authuser: z('[data-boite-info]').value } : {}), view: 'cm', fs: '1', su: z('[data-sujet]').value, body: z('[data-texte]').value });
    z('[data-gmail]').href = `https://mail.google.com/mail/?${p}`;
  };
  contenu.querySelectorAll('[data-art]').forEach((c) => c.addEventListener('change', regenerer));
  z('[data-adresse]').addEventListener('input', (ev) => { ecrireStockage(CLE_ADRESSE, ev.target.value.trim()); regenerer(); });
  z('[data-boite-info]').addEventListener('change', (ev) => { ajouterBoiteSiDemande(ev.target); ecrireStockage(CLE_BOITE, ev.target.value); regenerer(); });
  z('[data-sujet]').addEventListener('input', majGmail);
  z('[data-texte]').addEventListener('input', majGmail);
  z('[data-gmail]').addEventListener('click', (ev) => {
    if (!z('[data-adresse]').value.trim()) { ev.preventDefault(); msg.textContent = 'Indiquez l’adresse postale (exigée par la loi anti-pourriel).'; return; }
    if (!z('[data-boite-info]').value) { ev.preventDefault(); msg.textContent = 'Choisissez la boîte d’envoi (« + Ajouter une boîte… ») : son adresse figure en bas de l’infolettre comme contact.'; }
  });
  z('[data-copier]').addEventListener('click', async () => {
    try {
      const { adresses } = await appeler('infolettreAdmin', { action: 'liste' });
      const texte = adresses.join(', ');
      try { await navigator.clipboard.writeText(texte); z('[data-copie]').textContent = `${pluriel(adresses.length, 'adresse')} copiée${adresses.length > 1 ? 's' : ''} : collez-les dans Cci.`; } catch {
        z('[data-copie]').innerHTML = `<textarea rows="3" readonly>${echapper(texte)}</textarea> sélectionnez et copiez.`;
      }
    } catch (err) { msg.textContent = messageErreur(err); }
  });
  z('[data-envoye]').addEventListener('click', async (ev) => {
    if (!confirm('L’infolettre est-elle partie ? Les articles annoncés ne seront plus proposés au prochain envoi.')) return;
    ev.target.disabled = true;
    try {
      await appeler('infolettreAdmin', { action: 'envoiManuel', articles: choisis(), nbEnvoyes: e.actifs });
      await vueInfolettre(contenu, 'Envoi noté.');
    } catch (err) { msg.textContent = messageErreur(err); ev.target.disabled = false; }
  });
  regenerer();
}
