// Onglet « Biblio » : ressources gratuites utiles à la recherche coranique (maquette validée le 28 nov. 2026 :
// docs/maquettes/biblio.html). Un membre propose, un modérateur publie ; résumé de 300 caractères au moins.
//   #/biblio                  liste des fiches publiées (filtre texte, type, langue) ; mes propositions
//   #/biblio/<id>[?q=…]       fiche ; Modifier, Historique, Signaler un lien mort ; décisions des modérateurs
//   #/biblio/proposer         proposer une ressource (niveau ≥ 1)
//   #/biblio/<id>/modifier    modifier (la personne qui propose tant que non publiée ; modérateurs toujours)
//   #/biblio/valider          file des modérateurs : propositions, liens signalés morts, fiches masquées
// Règles : firestore.rules (collection biblio) ; modèle : docs/MODELE-DONNEES.md.
import { avis } from './avis.js';
import { firebase, avecDelai } from './firebase.js';
import { compter, compteurHtml } from './clics.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { ajouterLimite } from './limite.js';
import { plages, surlignerDans, allerAuPassage, extrait, avecTerme } from './surligner.js';
import { texteEnParagraphes } from './temoignages-outils.js';
import { signatureHtml } from './profil-outils.js';
import {
  TYPES_BIBLIO, LANGUES_BIBLIO, LIMITES_BIBLIO, STATUTS_BIBLIO,
  analyserLiens, liensEnTexte, cibleLien, verifierRessource, contenuDe, memeContenu, domaine,
} from './biblio-outils.js';
import { ampouleTitre } from './aides-outils.js';

const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const parDate = (a, b) => (b.creeLe?.toMillis?.() ?? 0) - (a.creeLe?.toMillis?.() ?? 0);
// Filtres de la liste, gardés pendant la visite (retour à la liste).
let filtreTexte = '';
let filtreType = '';
let filtreLangue = '';

export async function routeBiblio(contenu) {
  const [chemin, qs] = location.hash.split('?');
  const q = new URLSearchParams(qs || '').get('q') || '';
  if (chemin === '#/biblio') { document.title = 'Biblio — Alfamous'; await vueListe(contenu); return true; }
  if (chemin === '#/biblio/proposer') { document.title = 'Proposer une ressource — Alfamous'; await vueEditeur(contenu, null); return true; }
  if (chemin === '#/biblio/valider') { document.title = 'Biblio à valider — Alfamous'; await vueValider(contenu); return true; }
  let m = chemin.match(/^#\/biblio\/([\w-]+)\/modifier$/);
  if (m) { document.title = 'Modifier une ressource — Alfamous'; await vueEditeur(contenu, m[1]); return true; }
  m = chemin.match(/^#\/biblio\/([\w-]+)$/);
  if (m) { await vueFiche(contenu, m[1], q); return true; }
  return false;
}

// ---------- Lecture des données ----------
const avecId = (d) => ({ id: d.id, ...d.data() });
async function publiees() {
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'biblio'), F.where('statut', '==', 'publiee'), F.limit(1000))));
  return snap.docs.map(avecId).sort(parDate);
}
async function mesPropositions() {
  if (!session.utilisateur) return [];
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'biblio'), F.where('proposeParUid', '==', session.utilisateur.uid))));
  return snap.docs.map(avecId).filter((r) => r.statut !== 'publiee').sort(parDate);
}
async function lire(id) {
  const { db, F } = await firebase();
  const d = await avecDelai(F.getDocFromServer(F.doc(db, `biblio/${id}`)));
  return d.exists() ? avecId(d) : null;
}
// La personne qui a proposé peut encore modifier ou retirer (règle proposantLibre).
const proposantLibre = (r) => !!(session.utilisateur && session.niveau >= 1 && r.proposeParUid === session.utilisateur.uid
  && ['proposee', 'refusee'].includes(r.statut));
const peutModifier = (r) => session.niveau >= 2 || proposantLibre(r);

// ---------- Morceaux d'affichage ----------
const puceType = (t) => `<span class="bib-type">${echapper(TYPES_BIBLIO[t] || t)}</span>`;
const puceStatut = (r) => (r.statut === 'publiee' ? '' : `<span class="etat ${r.statut === 'refusee' || r.statut === 'masquee' ? 'retire' : 'brouillon'}">${STATUTS_BIBLIO[r.statut] || r.statut}</span>`);
function puceLiens(liens = [], cliquable = true) {
  return liens.map((l) => {
    const c = cibleLien(l);
    const cle = c.arabe ? `<span class="ar" lang="ar">${echapper(c.cle)}</span>` : echapper(c.cle);
    return cliquable ? `<a class="lien-cible" href="${c.href}">${c.libelle} ${cle}</a>` : `<span class="lien-cible">${c.libelle} ${cle}</span>`;
  }).join('');
}
const metaRessource = (r) => [r.auteurs, r.annee, LANGUES_BIBLIO[r.langue]].filter(Boolean).map((x) => `<span>${echapper(x)}</span>`).join('');

// sup : complément affiché sous la ligne (file des modérateurs).
function ligne(r, t = '', sup = '') {
  return `<a class="art-ligne bib-ligne" href="${avecTerme(`#/biblio/${r.id}`, t)}">
      <span class="vignette bib-vignette">${echapper(TYPES_BIBLIO[r.type] || r.type)}</span>
      <span class="art-centre"><span class="art-titre" dir="auto">${echapper(r.titre)}</span>
        <span class="art-resume" dir="auto">${echapper(extrait(r.resume, 200, t))}</span>
        <span class="art-meta">${metaRessource(r)}${puceLiens(r.liens, false)}${puceStatut(r)}${r.statut === 'publiee' ? compteurHtml(`biblio:${r.id}`) : ''}</span>${sup}</span>
      <span class="art-droite">${dateCourte(r.valideLe || r.creeLe)}</span>
    </a>`;
}

// ---------- Liste ----------
async function vueListe(contenu) {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let liste; let miennes = []; let attente = 0;
  try {
    [liste, miennes] = await Promise.all([publiees(), mesPropositions().catch(() => { avis('Vos propositions n’ont pas pu être lues (réseau ?) : rechargez la page pour les voir.'); return []; })]);
    if (session.niveau >= 2) {
      const { db, F } = await firebase();
      attente = (await F.getCountFromServer(F.query(F.collection(db, 'biblio'), F.where('statut', '==', 'proposee')))).data().count;
    }
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }

  // Filtre texte : titre, auteurs, résumé, utilité, liens (versets, racines, lexique) ; sans majuscules, accents ni voyelles.
  const trouve = (r, t) => !t || plages(`${r.titre} ${r.auteurs} ${r.resume} ${r.utilite} ${r.liens.map((l) => cibleLien(l).cle).join(' ')}`, t).length > 0;
  const dessinerListe = () => {
    const t = filtreTexte.trim();
    const vus = liste.filter((r) => (!filtreType || r.type === filtreType) && (!filtreLangue || r.langue === filtreLangue) && trouve(r, t));
    contenu.querySelector('.titre .resume').textContent = `${pluriel(liste.length, 'ressource')} gratuite${liste.length > 1 ? 's' : ''} · plus récentes d'abord`;
    compteFiltre(contenu.querySelector('.filtre-biblio'), vus.length, liste.length);
    const zone = contenu.querySelector('.liste-fils');
    zone.innerHTML = vus.map((r) => ligne(r, t)).join('')
      || `<p class="vide">${liste.length ? 'Aucune ressource ne correspond.' : 'Aucune ressource pour l\'instant : proposez la première !'}</p>`;
    zone.querySelectorAll('.art-titre, .art-resume, .art-meta').forEach((el) => surlignerDans(el, t));
  };
  const types = [['', 'Tout'], ...Object.entries(TYPES_BIBLIO).map(([k, l]) => [k, `${l}s`.replace('Audios', 'Audio')])];
  contenu.innerHTML = `<div class="titre"><h1>Biblio</h1>${ampouleTitre('Biblio', `Ressources gratuites et légales pour la recherche coranique : articles, livres, audio, vidéos, sites. Chacune est résumée et validée par un modérateur.`)}<span class="resume"></span></div>
    ${attente ? `<p class="bib-attente">Modération : <b>${pluriel(attente, 'proposition')}</b> en attente — <a href="#/biblio/valider">voir la file</a></p>`
      : session.niveau >= 2 ? '<p class="aide"><a href="#/biblio/valider">File de validation</a> (aucune proposition en attente).</p>' : ''}
    <div class="barre-outils">
      <div class="filtres">${types.map(([k, l]) => `<button type="button" data-type="${k}" class="${filtreType === k ? 'actif' : ''}">${l}</button>`).join('')}</div>
      ${session.niveau >= 1 ? '<a class="btn principal" href="#/biblio/proposer">+ Proposer une ressource</a>'
        : session.utilisateur ? '<span class="aide">Vérifiez votre courriel pour proposer.</span>'
          : '<button class="lien-bouton" type="button" data-compte="connexion">Se connecter pour proposer</button>'}
    </div>
    <div class="barre-outils">
      <input class="art-recherche filtre-biblio" type="search" dir="auto" autocomplete="off" spellcheck="false"
        data-aide="filtre-biblio" placeholder="Filtrer la biblio…" value="${echapper(filtreTexte)}" aria-label="Filtrer la biblio">
      <select class="choix-langue" aria-label="Langue"><option value="">Toutes langues</option>
        ${Object.entries(LANGUES_BIBLIO).map(([k, l]) => `<option value="${k}"${filtreLangue === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    <div class="liste-fils"></div>
    ${miennes.length ? `<section class="bib-miennes"><h2>Mes propositions non publiées</h2>
      <div class="liste-fils">${miennes.map((r) => ligne(r)).join('')}</div></section>` : ''}`;
  contenu.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => {
    filtreType = b.dataset.type;
    contenu.querySelectorAll('[data-type]').forEach((x) => x.classList.toggle('actif', x === b));
    dessinerListe();
  }));
  contenu.querySelector('.choix-langue').addEventListener('change', (e) => { filtreLangue = e.target.value; dessinerListe(); });
  contenu.querySelector('.filtre-biblio').addEventListener('input', (e) => { filtreTexte = e.target.value; dessinerListe(); });
  dessinerListe();
}

// ---------- Fiche ----------
async function vueFiche(contenu, id, q = '') {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let r; let monSignal = false; let nbSignaux = 0;
  try {
    r = await lire(id);
    if (r && r.statut === 'publiee' && session.utilisateur) {
      const { db, F } = await firebase();
      if (session.niveau >= 2) nbSignaux = (await F.getCountFromServer(F.collection(db, `biblio/${id}/signalements`))).data().count;
      monSignal = (await F.getDocFromServer(F.doc(db, `biblio/${id}/signalements/${session.utilisateur.uid}`)).catch(() => null))?.exists() || false;
    }
  } catch (e) {
    contenu.innerHTML = e?.code === 'permission-denied' ? '<p class="message">Ressource introuvable ou pas encore publiée. <a href="#/biblio">Biblio</a></p>' : erreurHtml(e);
    return;
  }
  if (!r) { contenu.innerHTML = '<p class="message">Ressource introuvable. <a href="#/biblio">Biblio</a></p>'; return; }
  document.title = `${r.titre} — Biblio — Alfamous`;
  const n = session.niveau;
  const actions = [];
  if (n >= 1 && r.statut === 'publiee') actions.push(monSignal ? '<span class="aide">Lien mort signalé : merci.</span>' : '<button class="btn" type="button" data-bib="signaler">Signaler un lien mort</button>');
  if (peutModifier(r)) actions.push(`<a class="btn" href="#/biblio/${r.id}/modifier">Modifier</a>`);
  if (r.nbVersions > 1) actions.push(`<button class="btn" type="button" data-bib="historique">Historique (${r.nbVersions} versions)</button>`);
  if (n >= 2 && ['proposee', 'masquee'].includes(r.statut)) actions.push(`<button class="btn principal" type="button" data-bib="publier">${r.statut === 'masquee' ? 'Republier' : 'Publier'}</button>`);
  if (n >= 2 && r.statut === 'proposee') actions.push('<button class="btn" type="button" data-bib="refuser">Refuser…</button>');
  if (n >= 2 && r.statut === 'publiee') actions.push('<button class="btn" type="button" data-bib="masquer">Masquer…</button>');
  if (n >= 3) actions.push('<button class="btn danger" type="button" data-bib="supprimer">Supprimer définitivement</button>');
  else if (proposantLibre(r)) actions.push('<button class="btn danger" type="button" data-bib="retirer">Retirer ma proposition</button>');
  const etat = {
    proposee: 'Proposition en attente de validation par un modérateur : visible seulement par vous et les modérateurs.',
    refusee: `Proposition refusée${r.valideParNom ? ` par ${echapper(r.valideParNom)}` : ''}. Motif : « ${echapper(r.motifRefus)} ». Vous pouvez la corriger : elle redeviendra une proposition.`,
    masquee: `Fiche masquée${r.valideParNom ? ` par ${echapper(r.valideParNom)}` : ''}${r.motifRefus ? ` : « ${echapper(r.motifRefus)} »` : ''}.`,
  }[r.statut];
  contenu.innerHTML = `
    <article class="art-page bib-fiche">
      <div class="art-meta">${puceType(r.type)}${puceStatut(r)}${r.statut === 'publiee' ? compteurHtml(`biblio:${r.id}`) : ''}</div>
      <h1 dir="auto">${echapper(r.titre)}</h1>
      <div class="art-meta">${metaRessource(r)}</div>
      ${etat ? `<p class="bib-attente">${etat}</p>` : ''}
      <p><a class="bib-lien" href="${echapper(r.url)}" target="_blank" rel="noopener noreferrer">Ouvrir la ressource ↗</a>
        <span class="aide">${echapper(domaine(r.url))} · accès gratuit et légal (attesté par la personne qui l'a proposée)</span></p>
      <div class="bloc"><h2>Résumé</h2><div class="corps-art bib-resume" dir="auto">${texteEnParagraphes(r.resume)}</div></div>
      ${r.utilite ? `<div class="bloc"><h2>Utile pour la recherche coranique</h2><div class="corps-art bib-utilite" dir="auto">${texteEnParagraphes(r.utilite)}</div></div>` : ''}
      ${r.liens.length ? `<div class="bloc"><h2>Lié à</h2><p class="art-meta">${puceLiens(r.liens)}</p></div>` : ''}
      <p class="aide">Proposée par ${signatureHtml(r.proposeParNom, r.proposeParUid)} le ${dateCourte(r.creeLe)}${r.statut === 'publiee' && r.valideParNom ? ` · publiée par ${echapper(r.valideParNom)} le ${dateCourte(r.valideLe)}` : ''}${r.modifieLe ? ` · modifiée le ${dateCourte(r.modifieLe)}` : ''}</p>
      ${nbSignaux ? `<p class="bib-attente">Modération : ${pluriel(nbSignaux, 'signalement')} de lien mort. <button type="button" class="lien-bouton" data-bib="signaux">Voir et effacer</button></p>` : ''}
      ${actions.length ? `<p class="actions-art">${actions.join(' ')}</p>` : ''}
      <p class="form-msg" role="alert"></p>
    </article>`;
  const premierTitre = surlignerDans(contenu.querySelector('.bib-fiche h1'), q);
  let premier = null;
  contenu.querySelectorAll('.bib-resume, .bib-utilite').forEach((el) => { premier = premier || surlignerDans(el, q); });
  if (!premierTitre) allerAuPassage(premier);
  const msg = contenu.querySelector('.form-msg');
  if (r.statut === 'publiee') compter(`biblio:${r.id}`); // journal des clics : une consultation par session
  contenu.querySelectorAll('[data-bib]').forEach((b) => b.addEventListener('click', async () => {
    msg.textContent = '';
    try { await agir(contenu, r, b.dataset.bib); } catch (e) { msg.textContent = messageErreur(e); }
  }));
}

// Décision d'un modérateur : statut, motif, nom et date.
async function decider(r, statut, motifRefus = '') {
  const { db, F } = await firebase();
  await avecDelai(F.updateDoc(F.doc(db, `biblio/${r.id}`), { statut, motifRefus, valideParNom: session.nom, valideLe: F.serverTimestamp() }));
}

// Fenêtre de motif (refus, masquage) ; appelle faire(motif) puis ferme.
function fenetreMotif(titre, aide, obligatoire, faire) {
  ouvrirFenetre(`<h2>${titre}</h2><p class="aide">${aide}</p>
    <textarea data-motif maxlength="${LIMITES_BIBLIO.motif}" rows="3" placeholder="Ex. : résumé insuffisant ; copie non autorisée ; lien mort"></textarea>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button type="button" class="btn principal" data-ok>Confirmer</button></div>`);
  const f = document.querySelector('#fenetre');
  f.querySelector('[data-ok]').addEventListener('click', async (e) => {
    const motif = f.querySelector('[data-motif]').value.trim();
    if (obligatoire && !motif) { f.querySelector('.form-msg').textContent = 'Le motif est nécessaire.'; return; }
    e.target.disabled = true;
    try { await faire(motif); fermerFenetre(); } catch (err) { f.querySelector('.form-msg').textContent = messageErreur(err); e.target.disabled = false; }
  });
}

async function agir(contenu, r, action) {
  const { db, F } = await firebase();
  const recharger = () => vueFiche(contenu, r.id);
  if (action === 'historique') { await fenetreHistorique(r); return; }
  if (action === 'publier') { await decider(r, 'publiee'); await recharger(); return; }
  if (action === 'refuser') {
    fenetreMotif('Refuser la proposition', `Le motif est montré à ${echapper(r.proposeParNom)}, qui pourra corriger et reproposer.`, true,
      async (motif) => { await decider(r, 'refusee', motif); await recharger(); });
    return;
  }
  if (action === 'masquer') {
    fenetreMotif('Masquer la fiche', 'Elle disparaît de la Biblio ; un modérateur peut la republier. Motif facultatif.', false,
      async (motif) => { await decider(r, 'masquee', motif); await recharger(); });
    return;
  }
  if (action === 'signaler') {
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `biblio/${r.id}/signalements/${session.utilisateur.uid}`), { nom: session.nom, le: F.serverTimestamp() });
    await ajouterLimite(lot, db, F, session);
    await avecDelai(lot.commit());
    await recharger();
    return;
  }
  if (action === 'signaux') {
    const snap = await avecDelai(F.getDocsFromServer(F.collection(db, `biblio/${r.id}/signalements`)));
    ouvrirFenetre(`<h2>Liens morts signalés</h2>
      <ul>${snap.docs.map((d) => `<li>${echapper(d.data().nom)} · ${dateCourte(d.data().le)}</li>`).join('')}</ul>
      <p class="aide">Après avoir corrigé le lien (Modifier) ou vérifié qu'il marche, effacez les signalements.</p>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button><button type="button" class="btn principal" data-effacer>Effacer les signalements</button></div>`);
    const f = document.querySelector('#fenetre');
    f.querySelector('[data-effacer]').addEventListener('click', async () => {
      try {
        const lot = F.writeBatch(db);
        snap.docs.forEach((d) => lot.delete(d.ref));
        await avecDelai(lot.commit());
        fermerFenetre(); await recharger();
      } catch (e) { f.querySelector('.form-msg').textContent = messageErreur(e); }
    });
    return;
  }
  if (action === 'supprimer' || action === 'retirer') {
    const parProposant = action === 'retirer';
    ouvrirFenetre(`<h2>${parProposant ? 'Retirer votre proposition ?' : 'Supprimer cette fiche ?'}</h2>
      <p>La fiche et son historique sont effacés définitivement.</p><p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-confirmer>${parProposant ? 'Retirer' : 'Supprimer'}</button></div>`);
    const f = document.querySelector('#fenetre');
    f.querySelector('[data-confirmer]').addEventListener('click', async () => {
      try {
        const lot = F.writeBatch(db);
        (await F.getDocs(F.collection(db, `biblio/${r.id}/versions`))).docs.forEach((d) => lot.delete(d.ref));
        if (!parProposant) (await F.getDocs(F.collection(db, `biblio/${r.id}/signalements`))).docs.forEach((d) => lot.delete(d.ref));
        lot.delete(F.doc(db, `biblio/${r.id}`));
        await avecDelai(lot.commit());
        fermerFenetre();
        location.hash = '#/biblio';
      } catch (e) { f.querySelector('.form-msg').textContent = messageErreur(e); }
    });
  }
}

async function fenetreHistorique(r) {
  ouvrirFenetre('<h2>Historique</h2><p class="aide">Chargement…</p>');
  let versions;
  try {
    const { db, F } = await firebase();
    const snap = await avecDelai(F.getDocsFromServer(F.collection(db, `biblio/${r.id}/versions`)));
    versions = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((x, y) => y.n - x.n);
  } catch (e) { ouvrirFenetre(`<h2>Historique</h2>${erreurHtml(e)}`); return; }
  const montrer = (v) => {
    ouvrirFenetre(`<h2>Historique des versions</h2>
      <div class="versions"><div class="v-liste">${versions.map((x) => `<button type="button" class="${x.n === v.n ? 'actif' : ''}" data-v="${x.n}">Version ${x.n}<br><small>${dateCourte(x.le)}</small></button>`).join('')}</div>
      <div><h3 class="v-titre" dir="auto">${echapper(v.titre)}</h3>
        <p class="aide">${echapper(TYPES_BIBLIO[v.type] || v.type)} · ${echapper([v.auteurs, v.annee, LANGUES_BIBLIO[v.langue]].filter(Boolean).join(' · '))} · ${echapper(v.url)}</p>
        <div class="corps-art apercu-version" dir="auto">${texteEnParagraphes(v.resume)}${v.utilite ? texteEnParagraphes(v.utilite) : ''}</div>
        ${v.liens?.length ? `<p class="aide">Liens : ${echapper(liensEnTexte(v.liens))}</p>` : ''}</div></div>
      <div class="fenetre-bas"><button class="btn" type="button" data-fermer>Fermer</button></div>`);
    const f = document.querySelector('#fenetre');
    f.classList.add('large');
    f.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => montrer(versions.find((x) => x.n === Number(b.dataset.v)))));
  };
  if (versions.length) montrer(versions[0]);
  else ouvrirFenetre('<h2>Historique</h2><p>Aucune version enregistrée.</p><div class="fenetre-bas"><button class="btn" data-fermer>Fermer</button></div>');
}

// ---------- File des modérateurs ----------
async function vueValider(contenu) {
  if (session.niveau < 2) { contenu.innerHTML = '<p class="message">Réservé aux modérateurs.</p>'; return; }
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let attente; let masquees; let signalees = [];
  try {
    const { db, F } = await firebase();
    const par = async (statut) => (await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'biblio'), F.where('statut', '==', statut))))).docs.map(avecId);
    [attente, masquees] = await Promise.all([par('proposee'), par('masquee')]);
    attente.sort((a, b) => -parDate(a, b)); // plus anciennes d'abord
    // Liens signalés morts : compte par fiche publiée (la Biblio reste de taille modeste).
    const pub = await publiees();
    const comptes = await Promise.all(pub.map((r) => F.getCountFromServer(F.collection(db, `biblio/${r.id}/signalements`)).then((s) => s.data().count).catch(() => 0)));
    signalees = pub.map((r, i) => ({ ...r, nbSignaux: comptes[i] })).filter((r) => r.nbSignaux);
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  const bloc = (titre, liste, vide, sup = () => '') => `<section class="bib-file"><h2>${titre} <small>${liste.length}</small></h2>
    <div class="liste-fils">${liste.map((r) => ligne(r, '', sup(r))).join('') || `<p class="vide">${vide}</p>`}</div></section>`;
  contenu.innerHTML = `
    <div class="titre"><h1>Biblio à valider</h1><span class="resume">ouvrez une fiche pour la publier, la modifier ou la refuser (avec motif)</span></div>
    ${bloc('Propositions en attente', attente, 'Aucune proposition en attente.', (r) => `<span class="art-meta"><span>proposée par ${echapper(r.proposeParNom)}</span></span>`)}
    ${bloc('Liens signalés morts', signalees, 'Aucun lien signalé.', (r) => `<span class="art-meta"><span class="etat brouillon">${pluriel(r.nbSignaux, 'signalement')}</span></span>`)}
    ${bloc('Fiches masquées', masquees, 'Aucune fiche masquée.')}`;
}

// ---------- Proposer / modifier ----------
async function vueEditeur(contenu, id) {
  if (!session.utilisateur) {
    contenu.innerHTML = `<p class="message">Connectez-vous pour proposer une ressource.<br>
      <button class="btn principal" data-compte="connexion">Se connecter</button>
      <button class="btn" data-compte="inscription">Créer un compte</button></p>`;
    return;
  }
  if (session.niveau < 1) {
    contenu.innerHTML = '<p class="message">Vérifiez votre courriel pour proposer une ressource. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>';
    return;
  }
  let r = { titre: '', type: '', auteurs: '', langue: 'fr', annee: '', url: '', resume: '', utilite: '', liens: [], nbVersions: 0 };
  if (id) {
    contenu.innerHTML = '<p class="message">Chargement…</p>';
    try { r = await lire(id); } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
    if (!r) { contenu.innerHTML = '<p class="message">Ressource introuvable. <a href="#/biblio">Biblio</a></p>'; return; }
    if (!peutModifier(r)) { contenu.innerHTML = `<p class="message">Une fiche publiée n'est modifiée que par les modérateurs. <a href="#/biblio/${id}">Retour</a></p>`; return; }
  }
  const L = LIMITES_BIBLIO;
  const retour = id ? `#/biblio/${id}` : '#/biblio';
  const options = (o, v, vide) => `${vide ? `<option value="">${vide}</option>` : ''}${Object.entries(o).map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('')}`;
  contenu.innerHTML = `
    <div class="titre"><h1>${id ? 'Modifier la ressource' : 'Proposer une ressource'}</h1>
      <span class="resume">${id && r.statut === 'publiee' ? 'fiche publiée : modification de modérateur' : 'publiée après validation par un modérateur'}</span></div>
    <form class="editeur bib-editeur" id="editeur-bib" novalidate>
      <label>Lien (https)<input type="url" name="url" maxlength="${L.url}" required value="${echapper(r.url)}" placeholder="https://…"></label>
      <label>Titre<input type="text" name="titre" maxlength="${L.titre}" required value="${echapper(r.titre)}" dir="auto"></label>
      <div class="grille2">
        <label>Type<select name="type" required>${options(TYPES_BIBLIO, r.type, 'Choisir…')}</select></label>
        <label>Langue<select name="langue" required>${options(LANGUES_BIBLIO, r.langue)}</select></label>
        <label>Auteur(s) <small>(facultatif)</small><input type="text" name="auteurs" maxlength="${L.auteurs}" value="${echapper(r.auteurs)}" dir="auto"></label>
        <label>Année <small>(facultatif)</small><input type="text" name="annee" maxlength="${L.annee}" value="${echapper(r.annee)}"></label>
      </div>
      <label>Résumé
        <textarea name="resume" data-aide="biblio-resume" maxlength="${L.resumeMax}" required dir="auto" rows="7">${echapper(r.resume)}</textarea></label>
      <div class="compteur" data-compteur></div>
      <label>Pourquoi c'est utile à la recherche coranique <small>(facultatif)</small>
        <textarea name="utilite" maxlength="${L.utilite}" dir="auto" rows="2">${echapper(r.utilite)}</textarea></label>
      <label>Versets, racines ou entrées du lexique liés <small>(facultatif)</small>
        <input type="text" name="liens" data-aide="biblio-liens" dir="auto" value="${echapper(liensEnTexte(r.liens))}" placeholder="2:153 · صبر · lexique:patience"></label>
      <label class="case-anonyme"><input type="checkbox" name="gratuit"${id ? ' checked' : ''}> J'atteste que cette ressource est accessible gratuitement et légalement (pas de copie piratée).</label>
      <div class="editeur-bas">
        <div class="gauche"><button class="btn principal" type="submit">${id ? 'Enregistrer' : 'Proposer'}</button>
          <a class="btn" href="${retour}">Annuler</a></div>
        <span class="aide">${id ? (r.statut === 'refusee' ? 'Enregistrer en fait de nouveau une proposition.' : '') : ''}</span>
      </div>
      <p class="form-msg" role="alert"></p>
    </form>`;
  const form = contenu.querySelector('#editeur-bib');
  const msg = form.querySelector('.form-msg');
  const compteur = form.querySelector('[data-compteur]');
  const majCompteur = () => {
    const nb = form.resume.value.trim().length;
    compteur.textContent = `${nb} / ${L.resumeMin} caractères au moins`;
    compteur.classList.toggle('court', nb < L.resumeMin);
  };
  form.resume.addEventListener('input', majCompteur);
  majCompteur();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const d = {
      url: form.url.value.trim(), titre: form.titre.value.trim(), type: form.type.value, langue: form.langue.value,
      auteurs: form.auteurs.value.trim(), annee: form.annee.value.trim(), resume: form.resume.value.trim(),
      utilite: form.utilite.value.trim(), liens: analyserLiens(form.liens.value),
    };
    const err = verifierRessource(d) || (form.gratuit.checked ? '' : 'Cochez l\'attestation : accès gratuit et légal.');
    if (err) { msg.textContent = err; return; }
    const bouton = form.querySelector('[type=submit]');
    bouton.disabled = true;
    try {
      const { db, F } = await firebase();
      const lot = F.writeBatch(db);
      if (!id) {
        const ref = F.doc(F.collection(db, 'biblio'));
        lot.set(ref, {
          ...d, gratuit: true, statut: 'proposee', motifRefus: '', proposeParUid: session.utilisateur.uid, proposeParNom: session.nom,
          valideParNom: '', valideLe: null, creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1,
        });
        await ajouterLimite(lot, db, F, session);
        await avecDelai(lot.commit());
        location.hash = `#/biblio/${ref.id}`;
        return;
      }
      // Sans changement : refusé, sauf pour reproposer telle quelle une fiche refusée.
      const reproposer = session.niveau < 2 && r.statut === 'refusee';
      if (memeContenu(d, r) && !reproposer) { msg.textContent = 'Aucun changement.'; bouton.disabled = false; return; }
      lot.set(F.doc(db, `biblio/${id}/versions/${r.nbVersions}`), { ...contenuDe(r), le: r.modifieLe ?? r.creeLe });
      const maj = { ...d, modifieLe: F.serverTimestamp(), nbVersions: r.nbVersions + 1 };
      // La personne qui propose (non modératrice) : une fiche refusée redevient une proposition.
      if (session.niveau < 2) Object.assign(maj, { statut: 'proposee', motifRefus: '' });
      lot.update(F.doc(db, `biblio/${id}`), maj);
      await avecDelai(lot.commit());
      compter(`biblio:${id}`, { force: true }); // modification enregistrée : +1 si la ressource est publiée
      location.hash = `#/biblio/${id}`;
    } catch (err2) { msg.textContent = messageErreur(err2); bouton.disabled = false; }
  });
}

// ---------- Pour le panneau Contexte des articles ----------
// Fiches publiées (titre, lien, résumé) proposées au choix dans « + Depuis Biblio ».
export async function ressourcesPourContexte() {
  return (await publiees()).map((r) => ({ id: r.id, titre: r.titre, url: r.url, resume: r.resume, info: `${TYPES_BIBLIO[r.type] || r.type} · ${[r.auteurs, r.annee].filter(Boolean).join(', ')}` }));
}
