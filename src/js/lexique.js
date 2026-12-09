// Lexique (phase 3, maquette acceptée le 23 nov. 2026 : docs/maquettes/lexique.html).
// Routes : #/lexique (liste) et #/lexique/<clé> (fiche d'une entrée).
//
// Une entrée n'est pas un document à part : ses définitions sont des commentaires de type « lexique »
// (clé = mot, racine ou expression, enregistrée sans voyelles). La liste est donc construite à partir
// de toutes les définitions, lues une fois par visite (environ 360 documents ; à revoir au-delà de
// quelques milliers). Publier, modifier, signaler, masquer : même code que les commentaires de versets.
import * as D from './donnees.js';
import { firebase, avecDelai, avecRelance } from './firebase.js';
import { compter, compteurHtml } from './clics.js';
import { session } from './compte.js';
import { echapper, messageErreur, dateCourte, TEXTE_MAX } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { ampouleTitre } from './aides-outils.js';
import { enLots } from './interpretations-outils.js';
import { compteFiltre } from './aides.js';
import { afficherCommentaires } from './commentaires.js';
import { blocArticlesLexique } from './articles-liens.js';
import {
  normaliserCle, estRacine, racinesProches, grouperEntrees, filtrerEntrees, auteursLexique, suggestionsCles, CLE_MAX,
  lireFichierLexique, planImportLexique, fichierLexique, nomFichierLexique,
} from './lexique-outils.js';
import { estArabe } from './arabe.js';
import { surlignerDans, allerAuPassage, extrait as extraitAutour, avecTerme, plier } from './surligner.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
export const lienEntree = (cle) => `#/lexique/${encodeURIComponent(cle)}`;
const pluriel = (n, mot) => `${n.toLocaleString('fr-CA')} ${mot}${n > 1 ? 's' : ''}`;
const arabeOuTexte = (t) => (estArabe(t) ? `<span class="ar" lang="ar">${echapper(t)}</span>` : `« ${echapper(t)} »`);

// ---------- Données ----------
let definitions = null; // Promise<[{ id, cle, texte, creeLe, masque }]>
const nombres = new Map(); // clé → nombre de définitions (requêtes de comptage)

export function toutesLesDefinitions() {
  if (!definitions) {
    definitions = (async () => {
      const { db, F } = await firebase();
      const q = F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'));
      const snap = await avecRelance(() => F.getDocsFromServer(q), 15000);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    })().catch((e) => { definitions = null; throw e; });
  }
  return definitions;
}

// Nombre de définitions d'une clé (encadré des résultats, fiche d'un mot) : une requête de comptage,
// sans charger tout le lexique.
export async function nombreDefinitions(cle) {
  if (definitions) {
    const liste = await definitions.catch(() => null);
    if (liste) return liste.filter((d) => d.cle === cle).length;
  }
  if (!nombres.has(cle)) {
    const { db, F } = await firebase();
    const q = F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', cle));
    nombres.set(cle, (await avecDelai(F.getCountFromServer(q))).data().count);
  }
  return nombres.get(cle);
}

// Clés du lexique (suggestions sous le champ de recherche).
export async function clesLexique() {
  return [...new Set((await toutesLesDefinitions()).map((d) => d.cle))];
}

document.addEventListener('commentaire-publie', (e) => {
  if (e.detail?.type !== 'lexique') return;
  definitions = null;
  nombres.delete(e.detail.cle);
});

// ---------- Liste (page standardisée sur Versets, 8 déc. 2026 : docs/maquettes/tafsir-standard.html) ----------
// Menu Auteur (« Mes entrées » par défaut pour un membre connecté), ordre alphabétique ou plus récentes, filtres par
// type, filtre texte avec compteur, « Afficher plus », puis Exporter et Importer au format « clé|texte ».
let filtre = 'toutes';
let saisie = '';
let ordre = 'alpha';
let choixAuteur = null; // 'moi', 'tous' ou uid ; null = par défaut
let plan = null; // aperçu d'import en cours : { nom, lu, plan }
const PAR_PAGE = 100;
const LOT_CREATIONS = 20; // chaque création fait lire 2 documents aux règles (limite, membre)
const LOT_MODIFICATIONS = 5; // chaque modification en fait lire 3 (interprétation avant/après, version)
// Un lot de 20 écritures peut dépasser les 8 s habituels (réseau lent, premier envoi) : sinon l'import se dirait
// interrompu alors que le lot finit par passer.
const DELAI_LOT = 30000;
const estListe = () => /^#\/lexique(\?|$)/.test(location.hash);

function auteurEffectif(uid) {
  if (choixAuteur === 'moi' && !uid) return 'tous';
  return choixAuteur ?? (uid ? 'moi' : 'tous');
}

const AMPOULE = `Pour interpréter un mot, une racine ou une expression : <b>+ Nouvelle entrée</b>, ou le bouton du lexique dans les
  résultats d'une recherche. Une interprétation par membre et par entrée : si vous en avez déjà une, vous la modifiez (l'ancienne
  version reste dans l'historique). Une interprétation vide marque l'entrée « à étudier ». Cliquez sur une entrée pour ouvrir sa
  fiche : ses interprétations, ses occurrences, les articles liés et les racines proches.`;

async function vueListe(contenu) {
  plan = null;
  contenu.innerHTML = '<p class="message">Chargement du lexique…</p>';
  const [defs, racines] = await Promise.all([toutesLesDefinitions(), D.racines()]);
  // Page quittée pendant le chargement (ex. Tafsir, voisin dans le second bandeau) : ne pas l'écraser.
  if (!estListe() || plan) return;
  const uid = session.utilisateur?.uid;
  const toutes = grouperEntrees(defs);
  const nbDefs = defs.filter((d) => !d.masque).length;
  const membres = auteursLexique(defs, uid);
  const autres = membres.filter((m) => m.uid !== uid);
  const choix = auteurEffectif(uid);
  const opt = (v, l) => `<option value="${echapper(v)}"${choix === v ? ' selected' : ''}>${echapper(l)}</option>`;
  const nouvelle = session.niveau >= 1 ? '<button type="button" class="btn principal" data-lex="nouvelle">+ Nouvelle entrée</button>'
    : session.utilisateur ? '' : '<button type="button" class="lien-bouton" data-compte="connexion">Se connecter pour ajouter une entrée</button>';

  const exporter = membres.length
    ? `<div class="tafsir-ligne"><label>Interprétations de <select id="lex-export-auteur">${membres.map((m) => `<option value="${echapper(m.uid)}">${echapper(m.nom)}${m.uid === uid ? ' (vous)' : ''}</option>`).join('')}</select></label>
        <button type="button" class="btn principal" data-lex="exporter">Télécharger le fichier</button></div>
      <p class="form-msg" id="lex-export-msg" role="status"></p>`
    : '<p class="aide">Le lexique est vide pour l\'instant.</p>';
  const importer = !session.utilisateur
    ? `<div class="ecrire connexion">Pour importer vos interprétations, connectez-vous avec un compte au courriel vérifié.<br>
        <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
        <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`
    : session.niveau < 1
      ? '<div class="ecrire connexion">Vérifiez votre courriel pour pouvoir importer. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></div>'
      : `<p>Choisissez un fichier texte (.txt) : une ligne par entrée, <code>clé|texte</code>, par exemple
          <code>شكر|Rendre visible le bien reçu</code>. Une ligne sans texte (<code>كفر|</code>) marque l'entrée « à étudier ».
          Les lignes vides et celles qui commencent par <code>#</code> sont ignorées ; les voyelles de la clé sont retirées.</p>
        <div class="tafsir-ligne"><input type="file" id="lex-fichier" accept=".txt,text/plain"></div>
        <p class="aide">Vous verrez d'abord un aperçu : rien n'est publié avant que vous cliquiez sur « Importer ». Une
          interprétation que vous avez déjà publiée sur la même entrée est remplacée par une nouvelle version ; l'ancienne reste
          dans son historique. Les interprétations importées sont signées « ${echapper(session.nom)} ».</p>
        <p class="form-msg" id="lex-import-msg" role="alert"></p>`;

  contenu.innerHTML = `<div class="titre"><h1>Lexique</h1>${ampouleTitre('Lexique', AMPOULE)}<span class="resume">${pluriel(toutes.length, 'entrée')} · ${pluriel(nbDefs, 'interprétation')} · racines et expressions</span></div>
    <div class="bloc tafsir-bloc tafsir-liste-bloc"><h2>Entrées interprétées <small id="lex-resume"></small></h2>
      <div class="tafsir-ligne">
        <label>Auteur <select id="lex-filtre-auteur">${uid ? opt('moi', 'Mes entrées') : ''}${opt('tous', 'Tous les auteurs')}
          ${autres.length ? `<optgroup label="Alfamous">${autres.map((m) => opt(m.uid, m.nom)).join('')}</optgroup>` : ''}</select></label>
        <span class="filtres tafsir-ordre">${[['alpha', 'Ordre alphabétique'], ['recent', 'Plus récentes']]
          .map(([k, l]) => `<button type="button" data-lex-ordre="${k}" class="${ordre === k ? 'actif' : ''}">${l}</button>`).join('')}</span>
        ${nouvelle}
      </div>
      <div class="tafsir-ligne"><div class="filtres">${[['toutes', 'Toutes'], ['racines', 'Racines du Coran'], ['autres', 'Expressions et autres'], ['etudier', 'À étudier']]
        .map(([k, l]) => `<button type="button" data-filtre-lex="${k}" class="${filtre === k ? 'actif' : ''}">${l}</button>`).join('')}</div></div>
      <div class="tafsir-ligne"><input id="filtre-lexique" class="filtre-lexique" type="search" dir="auto" autocomplete="off" spellcheck="false" data-aide="filtre-lexique"
        placeholder="Filtrer : racine, mot, auteur, texte…" value="${echapper(saisie)}" aria-label="Filtrer le lexique"></div>
      <div class="liste-lex tafsir-liste" id="liste-lex"></div>
    </div>
    <div class="bloc tafsir-bloc"><h2>Exporter <small>format : clé|texte</small></h2>${exporter}</div>
    <div class="bloc tafsir-bloc"><h2>Importer vos interprétations <small>même format</small></h2>${importer}</div>`;

  const champ = contenu.querySelector('#filtre-lexique');
  const zone = contenu.querySelector('#liste-lex');
  let affiches = PAR_PAGE;
  const dessiner = () => {
    const c = auteurEffectif(uid);
    const auteur = c === 'moi' ? uid : c === 'tous' ? null : c;
    const entrees = grouperEntrees(defs, { auteur, ordre });
    const nbInterp = entrees.reduce((n, e) => n + e.definitions, 0);
    contenu.querySelector('#lex-resume').textContent = `${pluriel(entrees.length, 'entrée')} · ${pluriel(nbInterp, 'interprétation')}`;
    let liste = filtrerEntrees(entrees, defs, saisie, { auteur });
    if (filtre === 'racines') liste = liste.filter((e) => estRacine(e.cle, racines));
    else if (filtre === 'autres') liste = liste.filter((e) => !estRacine(e.cle, racines));
    else if (filtre === 'etudier') liste = liste.filter((e) => e.aEtudier);
    compteFiltre(champ, liste.length, entrees.length);
    // Clé tapée dans le filtre sans entrée à ce nom : la proposer (9 déc. 2026).
    const cleFiltre = normaliserCle(saisie);
    // Clé présente seulement chez d'autres auteurs (liste « Mes entrées ») : l'ouvrir pour comparer et écrire la sienne.
    const ailleurs = cleFiltre && toutes.some((e) => e.cle === cleFiltre) && !liste.some((e) => e.cle === cleFiltre);
    const proposer = session.niveau >= 1 && cleFiltre && cleFiltre.length <= CLE_MAX && (ailleurs || !toutes.some((e) => e.cle === cleFiltre))
      ? `<a class="lex-ligne lex-proposer" href="${lienNouvelle(cleFiltre)}"><span class="lex-cle">${ailleurs ? '' : '+ Nouvelle entrée '}« <span dir="auto">${echapper(cleFiltre)}</span> »</span>
          <span class="lex-extrait">${ailleurs ? "Entrée interprétée par d'autres auteurs : ouvrez-la pour comparer et écrire la vôtre."
            : 'Aucune entrée ne porte exactement ce nom : créez-la (fiche avec la clé à saisir).'}</span></a>` : '';
    zone.innerHTML = proposer + liste.slice(0, affiches).map((e) => {
      const racine = estRacine(e.cle, racines);
      const texte = e.aEtudier ? '' : e.derniere ? extraitAutour(e.derniere.texte, 160, saisie) : 'Interprétation masquée par un modérateur.';
      const noms = auteur || !e.auteurs.length ? '' : `${e.auteurs.join(', ')}${texte ? ' — ' : ''}`;
      return `<a class="lex-ligne" href="${avecTerme(lienEntree(e.cle), saisie)}">
        <span class="lex-cle"><span class="${estArabe(e.cle) ? 'ar' : ''}" lang="${estArabe(e.cle) ? 'ar' : 'fr'}">${echapper(e.cle)}</span>${racine ? '' : '<span class="etiquette">expression</span>'}${e.aEtudier ? '<span class="etiquette a-etudier">à étudier</span>' : ''}</span>
        <span class="lex-droite">${auteur ? '' : `<b>${e.definitions}</b> interprétation${e.definitions > 1 ? 's' : ''}<br>`}${racine ? `${pluriel(racines[e.cle].length, 'occurrence')}<br>` : ''}${e.le ? dateCourte(new Date(e.le)) : ''} ${compteurHtml(`lexique:${e.cle}`)}</span>
        <span class="lex-extrait" dir="auto">${echapper(noms)}${echapper(texte)}</span></a>`;
    }).join('') || (proposer ? '' : vide(entrees.length, c));
    zone.querySelectorAll('.lex-cle, .lex-extrait').forEach((el) => surlignerDans(el, saisie));
    if (zone.nextElementSibling?.matches('.plus')) zone.nextElementSibling.remove();
    if (liste.length > affiches) {
      zone.insertAdjacentHTML('afterend', `<button type="button" class="plus">Afficher ${Math.min(PAR_PAGE, liste.length - affiches)} entrées de plus (${liste.length - affiches} restantes)</button>`);
      zone.nextElementSibling.onclick = () => { affiches += PAR_PAGE; dessiner(); };
    }
  };
  dessiner();
  champ.addEventListener('input', () => { saisie = champ.value; affiches = PAR_PAGE; dessiner(); });
  contenu.querySelector('#lex-filtre-auteur').addEventListener('change', (e) => { choixAuteur = e.target.value; affiches = PAR_PAGE; dessiner(); });
  contenu.querySelectorAll('[data-lex-ordre]').forEach((b) => b.addEventListener('click', () => {
    ordre = b.dataset.lexOrdre;
    contenu.querySelectorAll('[data-lex-ordre]').forEach((x) => x.classList.toggle('actif', x === b));
    affiches = PAR_PAGE; dessiner();
  }));
  contenu.querySelectorAll('[data-filtre-lex]').forEach((b) => b.addEventListener('click', () => {
    filtre = b.dataset.filtreLex;
    contenu.querySelectorAll('[data-filtre-lex]').forEach((x) => x.classList.toggle('actif', x === b));
    affiches = PAR_PAGE; dessiner();
  }));
}

function vide(nbEntrees, choix) {
  if (nbEntrees) return '<p class="vide">Aucune entrée ne correspond.</p>';
  if (choix === 'moi') {
    return `<p class="vide">Vous n'avez encore interprété aucune entrée. <b>+ Nouvelle entrée</b>, ou importez un fichier
      ci-dessous. <button type="button" class="lien-bouton" data-lex="tous">Voir tous les auteurs</button></p>`;
  }
  return '<p class="vide">Le lexique est vide pour l\'instant.</p>';
}

// ---------- Exporter ----------
function telecharger(nomFichier, texte) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nomFichier });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exporterLexique(bouton) {
  const select = document.querySelector('#lex-export-auteur');
  const msg = document.querySelector('#lex-export-msg');
  const uid = select.value;
  const nom = select.selectedOptions[0].textContent.replace(/ \(vous\)$/, '');
  bouton.disabled = true; msg.textContent = 'Préparation…';
  try {
    definitions = null; // relu depuis le serveur : l'export reflète l'état publié
    const docs = (await toutesLesDefinitions()).filter((d) => d.auteurUid === uid);
    const texte = fichierLexique(docs, { nom, date: new Date().toLocaleDateString('fr-CA') });
    const n = new Set(docs.filter((d) => !d.masque).map((d) => d.cle)).size;
    if (!n) { msg.textContent = `${nom} n'a aucune interprétation visible à exporter.`; return; }
    telecharger(nomFichierLexique(nom), texte);
    msg.textContent = `Fichier ${nomFichierLexique(nom)} : ${pluriel(n, 'entrée')}.`;
  } catch (e) { msg.textContent = messageErreur(e); } finally { bouton.disabled = false; }
}

// ---------- Importer : aperçu ----------
async function surFichier(e) {
  if (e.target.id !== 'lex-fichier') return;
  const fichier = e.target.files?.[0];
  const msg = document.querySelector('#lex-import-msg');
  if (!fichier) return;
  msg.textContent = '';
  if (fichier.size > 5e6) { msg.textContent = 'Fichier trop gros (5 Mo au plus).'; return; }
  try {
    const lu = lireFichierLexique(await fichier.text());
    if (!lu.entrees.length) {
      msg.textContent = `Aucune ligne utilisable dans ${fichier.name}${lu.erreurs.length ? ` (${lu.erreurs.length} en erreur, par exemple ligne ${lu.erreurs[0].ligne} : ${lu.erreurs[0].raison})` : ''}.`;
      return;
    }
    msg.textContent = 'Comparaison avec vos interprétations…';
    definitions = null;
    const miennes = (await toutesLesDefinitions()).filter((d) => d.auteurUid === session.utilisateur.uid);
    plan = { nom: fichier.name, lu, plan: planImportLexique(lu.entrees, miennes) };
    dessinerApercu(document.querySelector('#contenu'));
  } catch (err) { msg.textContent = messageErreur(err); }
}

const lienCle = (cle) => `<a href="${lienEntree(cle)}" target="_blank" rel="noopener"><span class="${estArabe(cle) ? 'ar' : ''}" dir="auto">${echapper(cle)}</span></a>`;
const abrege = (t, n = 160) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const texteOuEtudier = (t) => (t ? echapper(abrege(t)) : '<span class="etiquette a-etudier">à étudier</span>');

function dessinerApercu(contenu) {
  const { nom, lu, plan: p } = plan;
  const aEcrire = p.nouvelles.length + p.remplacees.length;
  const s = (n) => (n > 1 ? 's' : '');
  const liste = (titre, items, rendu, ouvert = false) => (items.length
    ? `<details class="tafsir-details"${ouvert ? ' open' : ''}><summary>${titre} (${items.length})</summary><ul>${items.map(rendu).join('')}</ul></details>` : '');
  contenu.innerHTML = `<div class="titre"><h1>Lexique</h1><span class="resume">aperçu de l'import</span></div>
    <div class="bloc tafsir-bloc">
      <h2>Aperçu : ${echapper(nom)} <small>rien n'est encore publié</small></h2>
      <div class="chiffres">
        <span><b>${p.nouvelles.length}</b> nouvelle${s(p.nouvelles.length)}</span>
        <span><b>${p.remplacees.length}</b> remplacée${s(p.remplacees.length)}</span>
        <span><b>${p.identiques.length}</b> identique${s(p.identiques.length)} (ignorée${s(p.identiques.length)})</span>
        ${p.masquees.length ? `<span><b>${p.masquees.length}</b> masquée${s(p.masquees.length)} (ignorée${s(p.masquees.length)})</span>` : ''}
        ${lu.erreurs.length ? `<span class="erreur"><b>${lu.erreurs.length}</b> ligne${s(lu.erreurs.length)} en erreur</span>` : ''}
      </div>
      ${p.remplacees.length ? '<p class="aide">Une interprétation remplacée garde son ancienne version dans son historique.</p>' : ''}
      ${liste('Lignes en erreur (ignorées)', lu.erreurs, (x) => `<li>Ligne ${x.ligne} : ${echapper(x.raison)} — <span class="discret" dir="auto">${echapper(x.extrait)}</span></li>`, true)}
      ${liste('Entrées en double (la dernière ligne l\'emporte)', lu.doublons, (x) => `<li>${lienCle(x.cle)} : lignes ${x.lignes.join(', ')}</li>`, true)}
      ${liste('Remplacées', p.remplacees, (x) => `<li>${lienCle(x.cle)}<div class="tafsir-avant"><span class="discret">Avant :</span> ${texteOuEtudier(x.avant.texte)}</div>
        <div class="tafsir-apres"><span class="discret">Après :</span> ${texteOuEtudier(x.texte)}</div></li>`, p.remplacees.length <= 20)}
      ${liste('Nouvelles', p.nouvelles, (x) => `<li>${lienCle(x.cle)} ${texteOuEtudier(x.texte)}</li>`)}
      ${liste('Identiques (ignorées)', p.identiques, (x) => `<li>${lienCle(x.cle)}</li>`)}
      ${liste('Masquées par un modérateur (ignorées : vous ne pouvez pas les modifier)', p.masquees, (x) => `<li>${lienCle(x.cle)}</li>`)}
      <p class="form-msg" id="lex-import-msg" role="alert"></p>
      <div class="fenetre-bas">
        <button type="button" class="btn" data-lex="annuler">Annuler</button>
        ${aEcrire ? `<button type="button" class="btn principal" data-lex="importer">Importer ${aEcrire} interprétation${s(aEcrire)}</button>` : ''}
      </div>
      ${aEcrire ? '' : '<p class="aide">Rien à importer : toutes les lignes valides sont déjà publiées à l\'identique.</p>'}
    </div>`;
  window.scrollTo(0, 0);
}

// ---------- Importer : écriture ----------
// Créations : même document qu'une interprétation publiée depuis la fiche (commentaire de type « lexique »), avec la
// limite de fréquence (une publication par lot, comme l'import des versets). Remplacements : version précédente +
// nouveau texte, comme « Modifier ».
async function importerLexique(bouton) {
  const { plan: p } = plan;
  const msg = document.querySelector('#lex-import-msg');
  const annuler = document.querySelector('[data-lex="annuler"]');
  if (navigator.onLine === false) { msg.textContent = 'Hors connexion : l\'import demande le réseau. Réessayez une fois connecté.'; return; }
  bouton.disabled = true; if (annuler) annuler.disabled = true;
  const uid = session.utilisateur.uid;
  const total = p.nouvelles.length + p.remplacees.length;
  let creees = 0; let remplacees = 0;
  const avancer = () => { msg.textContent = `Import en cours : ${creees + remplacees} / ${total}…`; };
  avancer();
  try {
    const { db, F } = await firebase();
    for (const lot of enLots(p.nouvelles, LOT_CREATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        b.set(F.doc(F.collection(db, 'commentaires')), {
          type: 'lexique', cle: e.cle, auteurUid: uid, auteurNom: session.nom, texte: e.texte,
          creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
        });
      }
      await ajouterLimite(b, db, F, session);
      await avecDelai(b.commit(), DELAI_LOT);
      creees += lot.length; avancer();
    }
    for (const lot of enLots(p.remplacees, LOT_MODIFICATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        const c = e.avant;
        b.set(F.doc(db, `commentaires/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
        b.update(F.doc(db, `commentaires/${c.id}`), { texte: e.texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1 });
      }
      await avecDelai(b.commit(), DELAI_LOT);
      remplacees += lot.length; avancer();
    }
    definitions = null; nombres.clear();
    resultat(creees, remplacees);
  } catch (e) {
    // Import partiel : ce qui est écrit le reste ; un nouvel import du même fichier ne refait que le reste.
    definitions = null; nombres.clear();
    const n = creees + remplacees;
    msg.textContent = `Import interrompu après ${n} interprétation${n > 1 ? 's' : ''} (${creees} nouvelles, ${remplacees} remplacées) : ${messageErreur(e)} Réimportez le même fichier pour terminer : ce qui est déjà publié sera reconnu comme identique.`;
    if (annuler) { annuler.disabled = false; annuler.textContent = 'Retour'; }
  }
}

function resultat(creees, remplacees) {
  const contenu = document.querySelector('#contenu');
  const { nom } = plan;
  contenu.innerHTML = `<div class="titre"><h1>Lexique</h1><span class="resume">import terminé</span></div>
    <div class="bloc tafsir-bloc"><h2>Import terminé : ${echapper(nom)}</h2>
      <p>${creees} nouvelle${creees > 1 ? 's' : ''} interprétation${creees > 1 ? 's' : ''} publiée${creees > 1 ? 's' : ''},
        ${remplacees} remplacée${remplacees > 1 ? 's' : ''} (ancienne version dans l'historique).</p>
      <div class="fenetre-bas"><button type="button" class="btn principal" data-lex="annuler">Retour au lexique</button></div></div>`;
  window.scrollTo(0, 0);
}

// ---------- Fiche d'une entrée ----------
let inverse = false;

// Fiche d'une entrée : chiffres et liens (racine du Coran) ou recherche (expression).
function teteEntree(cle, racines) {
  if (estRacine(cle, racines)) {
    const occ = racines[cle];
    const versets = new Set(occ.map((o) => o.split(':').slice(0, 2).join(':')));
    const sourates = new Set([...versets].map((v) => v.split(':')[0]));
    return `<div class="chiffres"><span><b>${occ.length.toLocaleString('fr-CA')}</b> occurrence${occ.length > 1 ? 's' : ''}</span>
        <span><b>${versets.size.toLocaleString('fr-CA')}</b> verset${versets.size > 1 ? 's' : ''}</span><span><b>${sourates.size}</b> sourate${sourates.size > 1 ? 's' : ''}</span></div>
      <div class="liens-entree"><a href="${lienRequete(`r:${cle}`)}">Voir les versets, les amis et les déclinaisons</a>
        <a href="${lienRequete(`m:${cle}`)}">Chercher comme mot</a></div>`;
  }
  return `<div class="liens-entree">${estArabe(cle) ? `<a href="${lienRequete(cle)}">Chercher dans le Coran</a>` : ''}</div>`;
}
const avecProches = (cle, racines) => estRacine(cle, racines) || (estArabe(cle) && !/\s/.test(cle));
const corpsEntree = (cle, racines) => `
    <div class="lexique bloc"><section class="commentaires" data-com-type="lexique" data-com-cle="${echapper(cle)}"><p class="aide">Chargement…</p></section></div>
    <section class="bloc articles-entree"></section>
    ${avecProches(cle, racines) ? '<section class="bloc proches-entree"></section>' : ''}`;
// Interprétations (avec le formulaire : écrire, ou modifier la sienne), articles liés, racines proches.
const remplirEntree = (zone, cle, racines) => Promise.all([
  afficherCommentaires(zone.querySelector('.commentaires')),
  avecProches(cle, racines) ? dessinerProches(zone.querySelector('.proches-entree'), cle, racines) : null,
  blocArticlesLexique(zone.querySelector('.articles-entree'), cle, estRacine(cle, racines)),
]);

// ---------- Fiche d'une entrée = page unique (9 déc. 2026, demandes de l'auteur) ----------
// #/lexique/<clé> : pour un membre (courriel vérifié), la clé est un champ ; à chaque changement (vérifié, voyelles
// retirées) la fiche de cette clé s'affiche dessous : interprétations de tous les auteurs, la vôtre à modifier ou le champ
// pour écrire, articles, racines proches ; des suggestions (clés de tous les auteurs) s'ouvrent sous le champ. Sans clé
// (#/lexique/?saisir, bouton « + Nouvelle entrée »), rien ne s'écrit. Le brouillon de chaque clé est gardé
// (commentaires.js). Visiteur : la clé en titre, comme avant.
export const lienNouvelle = (cle = '') => (cle ? lienEntree(cle) : '#/lexique/?saisir');

function etatCle(cle, racines, defs) {
  const deCle = defs.filter((d) => d.cle === cle && !d.masque);
  const uid = session.utilisateur?.uid;
  const sienne = deCle.some((d) => uid && d.auteurUid === uid);
  return `${estRacine(cle, racines) ? 'Racine du Coran' : 'Entrée du lexique'} · ${deCle.length
    ? `${pluriel(deCle.length, 'interprétation')}${sienne ? ', dont la vôtre (« Modifier la vôtre » ci-dessous)' : ''}`
    : 'nouvelle entrée : écrivez la première interprétation'} ${compteurHtml(`lexique:${cle}`)}`;
}

async function vueEntree(contenu, cleBrute, q = '') {
  const cle = normaliserCle(cleBrute);
  const saisir = session.niveau >= 1;
  if (!cle && !saisir) { location.hash = '#/lexique'; return; }
  if (cle !== cleBrute) { location.replace(cle ? avecTerme(lienEntree(cle), q) : '#/lexique/?saisir'); return; } // voyelles → forme enregistrée
  document.title = cle ? `${cle} — Lexique — Alfamous` : 'Nouvelle entrée — Lexique — Alfamous';
  const racines = await D.racines();
  const titre = saisir
    ? `<label class="lex-cle-saisie">Clé : mot, racine ou expression
        <input id="lex-cle" maxlength="${CLE_MAX}" dir="auto" value="${echapper(cle)}" placeholder="بشر" autocomplete="off" spellcheck="false"
          data-aide="lexique-nouvelle" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="lex-suggestions"></label>
        <div id="lex-suggestions" class="historique lex-suggestions" role="listbox" hidden></div>`
    : `<h1 class="entree-cle" dir="auto"><span class="${estArabe(cle) ? 'ar' : ''}" lang="${estArabe(cle) ? 'ar' : 'fr'}">${echapper(cle)}</span></h1>`;
  contenu.innerHTML = `
    <section class="entree-tete">
      <div class="entree-haut">
        <div class="lex-titre">${titre}<p class="aide lex-cle-etat" data-cle-etat role="status"></p></div>
        <button type="button" class="btn" data-lex="copier-lien"${cle ? '' : ' hidden'}>Copier le lien</button>
      </div>
      <div class="lex-tete"></div>
      <p class="rappel">Le sens d'un mot se déduit de ses occurrences dans le Coran ; les interprétations ci-dessous sont celles des membres.</p>
    </section>
    <div class="lex-fiche-saisie"></div>`;
  const etat = contenu.querySelector('[data-cle-etat]');
  const tete = contenu.querySelector('.lex-tete');
  const fiche = contenu.querySelector('.lex-fiche-saisie');
  let tour = 0;
  const montrer = async (k) => {
    const mien = ++tour;
    if (!k) {
      tete.innerHTML = ''; fiche.innerHTML = '';
      contenu.querySelector('[data-lex="copier-lien"]').hidden = true;
      etat.textContent = 'Indiquez d\'abord la clé : la fiche de l\'entrée s\'affiche dessous, avec le champ pour écrire.';
      return;
    }
    let defs = [];
    try { defs = await toutesLesDefinitions(); } catch { /* la fiche dira si les interprétations sont indisponibles */ }
    if (mien !== tour) return; // la clé a changé entre-temps
    etat.innerHTML = etatCle(k, racines, defs);
    contenu.querySelector('[data-lex="copier-lien"]').hidden = false;
    tete.innerHTML = teteEntree(k, racines);
    fiche.innerHTML = corpsEntree(k, racines);
    await remplirEntree(fiche, k, racines);
  };
  if (cle) compter(`lexique:${cle}`); // journal des clics : une consultation par session (entrée sans interprétation : refusée par le serveur)
  await montrer(cle);
  if (saisir) installerSaisie(contenu, (k) => {
    ++tour;
    history.replaceState(history.state, '', lienNouvelle(k));
    document.title = k ? `${k} — Lexique — Alfamous` : 'Nouvelle entrée — Lexique — Alfamous';
    return montrer(k);
  });
  // Terme venu du filtre de la liste : surligné dans la clé et les définitions.
  const premierCle = saisir ? null : surlignerDans(contenu.querySelector('.entree-cle'), q);
  const premierDef = surlignerDans(fiche.querySelector('.commentaires'), q);
  if (!premierCle) allerAuPassage(premierDef);
  if (saisir && !cle) contenu.querySelector('#lex-cle').focus();
}

// Champ « Clé » : vérification à chaque changement (après une courte pause) et suggestions sous le champ.
function installerSaisie(contenu, changer) {
  const champ = contenu.querySelector('#lex-cle');
  const zone = contenu.querySelector('#lex-suggestions');
  const fiche = contenu.querySelector('.lex-fiche-saisie');
  // Pendant la frappe, la fiche affichée est celle de l'ancienne clé : grisée et inerte jusqu'à la vérification.
  const attente = (oui) => { fiche.inert = oui; fiche.classList.toggle('en-attente', oui); };
  let minuterie = null;
  let actif = -1;
  let choix = [];
  let derniere = normaliserCle(champ.value);
  const fermer = () => { zone.hidden = true; zone.innerHTML = ''; actif = -1; champ.setAttribute('aria-expanded', 'false'); };
  const appliquer = async (k) => {
    clearTimeout(minuterie);
    if (k === derniere) { attente(false); return; }
    derniere = k;
    try { await changer(k); } finally { if (derniere === k) attente(false); }
  };
  const suggerer = async () => {
    const saisie = champ.value;
    let entrees = [];
    try { entrees = grouperEntrees(await toutesLesDefinitions()); } catch { /* lexique indisponible : pas de suggestions */ }
    if (champ.value !== saisie || document.activeElement !== champ) return;
    choix = suggestionsCles(entrees, saisie, { plier, max: 30 });
    actif = -1;
    if (!choix.length) { fermer(); return; }
    zone.innerHTML = `<h4>Lexique · tous les auteurs</h4>${choix.map((e, i) => `<div class="historique-ligne"><a href="${lienEntree(e.cle)}" role="option" data-i="${i}">
      <span dir="auto" class="${estArabe(e.cle) ? 'police-ar' : ''}">${echapper(e.cle)}</span>
      <small>${pluriel(e.definitions, 'interprétation')}${e.auteurs.length ? ` · ${echapper(e.auteurs.slice(0, 3).join(', '))}${e.auteurs.length > 3 ? '…' : ''}` : ''}</small></a></div>`).join('')}`;
    zone.hidden = false;
    champ.setAttribute('aria-expanded', 'true');
  };
  const choisir = (i) => {
    const e = choix[i];
    if (!e) return;
    champ.value = e.cle;
    fermer();
    appliquer(e.cle);
  };
  champ.addEventListener('input', () => {
    attente(true);
    suggerer();
    clearTimeout(minuterie);
    minuterie = setTimeout(() => appliquer(normaliserCle(champ.value)), 450);
  });
  champ.addEventListener('focus', () => { if (champ.value) suggerer(); });
  champ.addEventListener('blur', () => setTimeout(fermer, 150));
  champ.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (zone.hidden || !choix.length) return;
      e.preventDefault();
      actif = (actif + (e.key === 'ArrowDown' ? 1 : choix.length - 1)) % choix.length;
      zone.querySelectorAll('a').forEach((a, i) => a.classList.toggle('actif', i === actif));
      zone.querySelectorAll('a')[actif]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!zone.hidden && actif >= 0) choisir(actif);
      else { fermer(); appliquer(normaliserCle(champ.value)); }
    } else if (e.key === 'Escape' && !zone.hidden) {
      e.preventDefault(); e.stopPropagation(); fermer();
    }
  });
  zone.addEventListener('mousedown', (e) => e.preventDefault()); // garde le champ actif
  zone.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-i]');
    if (!a) return;
    e.preventDefault();
    choisir(Number(a.dataset.i));
  });
}

async function dessinerProches(zone, cle, racines) {
  const liste = racinesProches(cle, racines, { inverse });
  let avecEntree = new Set();
  try { avecEntree = new Set(await clesLexique()); } catch { /* lexique indisponible : pas de marque */ }
  const lettres = [...new Set([...cle])];
  const suites = inverse ? lettres.slice().reverse().join('') : lettres.join('');
  zone.innerHTML = `<h2>Racines proches (lettres communes) <small>${pluriel(liste.length, 'racine')}</small></h2>
    <div class="proches-opt"><span>Racines qui contiennent au moins deux lettres qui se suivent dans <span class="ar" lang="ar">${echapper(suites)}</span></span>
      <label><input type="checkbox" data-lex="inverse" ${inverse ? 'checked' : ''}> Sens inverse</label></div>
    ${liste.length ? `<div class="puces">${liste.map((r) => {
      const entree = avecEntree.has(r.racine);
      return `<a class="puce${entree ? ' avec-lex' : ''}" href="${entree ? lienEntree(r.racine) : lienRequete(`r:${r.racine}`)}"
        title="${entree ? 'Entrée du lexique' : 'Versets de la racine'}">${echapper(r.racine)}<small>${r.n}</small>${entree ? '<small class="pt">●</small>' : ''}</a>`;
    }).join('')}</div>` : '<p class="aide">Aucune racine proche.</p>'}
    <p class="legende">Le chiffre = occurrences dans le Coran · <span class="pt">●</span> = a une entrée au lexique (le clic ouvre l'entrée ; sinon, les versets).
      Rapprochement par les lettres seulement, pas par le sens.</p>`;
  zone.querySelector('[data-lex="inverse"]').addEventListener('change', (e) => { inverse = e.target.checked; dessinerProches(zone, cle, racines); });
}

// Nombre de racines proches (encadré des résultats).
export async function nombreProches(cle) {
  return racinesProches(cle, await D.racines()).length;
}

// ---------- Routage ----------
export async function routeLexique(contenu) {
  const [chemin, qs] = location.hash.split('?');
  const q = new URLSearchParams(qs || '').get('q') || '';
  const m = chemin.match(/^#\/lexique(?:\/(.*))?$/);
  if (!m) return false;
  try {
    const saisir = new URLSearchParams(qs || '').has('saisir');
    if (m[1] && saisir) location.replace(lienEntree(normaliserCle(decodeURIComponent(m[1]))));
    else if (m[1] || saisir) await vueEntree(contenu, decodeURIComponent(m[1] || ''), q);
    else { document.title = 'Lexique — Alfamous'; await vueListe(contenu); }
  } catch (e) {
    contenu.innerHTML = `<p class="message erreur">Lexique indisponible : ${echapper(messageErreur(e))}</p>`;
  }
  return true;
}

export function initLexique() {
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-lex]');
    if (!b || b.dataset.lex === 'inverse') return;
    if (b.dataset.lex === 'nouvelle') location.hash = lienNouvelle(saisie && !/[a-zà-ÿ]/i.test(saisie) ? normaliserCle(saisie) : '');
    if (estListe()) {
      const contenu = document.querySelector('#contenu');
      if (b.dataset.lex === 'exporter') exporterLexique(b);
      else if (b.dataset.lex === 'importer' && plan) importerLexique(b);
      else if (b.dataset.lex === 'annuler') { plan = null; vueListe(contenu); }
      else if (b.dataset.lex === 'tous') { choixAuteur = 'tous'; vueListe(contenu); }
    }
    if (b.dataset.lex === 'copier-lien') {
      try { await navigator.clipboard.writeText(location.href); b.textContent = 'Lien copié'; } catch { b.textContent = 'Copie impossible'; }
      setTimeout(() => { b.textContent = 'Copier le lien'; }, 1500);
    }
  });
  document.addEventListener('change', surFichier);
}

// ---------- Encadré « Lexique » (résultats d'une racine, fiche d'un mot) ----------
export async function encadreLexique(zone, cle, { court = false } = {}) {
  if (!zone || !cle) return;
  try {
    const n = await nombreDefinitions(cle);
    const ar = arabeOuTexte(cle);
    if (n) {
      const proches = court ? 0 : await nombreProches(cle);
      zone.innerHTML = `<b>Lexique</b> : ${pluriel(n, 'interprétation')}${court ? '' : ` pour ${ar}`} · <a href="${lienEntree(cle)}">Ouvrir l'entrée</a>${proches ? ` · ${pluriel(proches, 'racine')} proche${proches > 1 ? 's' : ''}` : ''}`;
    } else {
      zone.innerHTML = `<b>Lexique</b> : pas encore d'entrée${court ? '' : ` pour ${ar}`}${session.niveau >= 1 ? ` · <a href="${lienEntree(cle)}">Proposer une interprétation</a>` : ` · <a href="${lienEntree(cle)}">Voir</a>`}`;
    }
    zone.hidden = false;
  } catch { zone.hidden = true; } // Firebase injoignable : pas d'encadré
}
