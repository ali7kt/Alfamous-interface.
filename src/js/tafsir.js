// Page Versets du groupe Tafsir (#/tafsir/versets ; l'ancienne #/tafsir y renvoie, 7 déc. 2026) : liste des versets
// interprétés (chantier Tafsir 4), import et export des interprétations au
// format tanzil (chantier Tafsir 3, 4 déc. 2026) ; fiche d'un verset (#/tafsir/2:255, chantier Tafsir 4).
// - Liste : « Mes versets » par défaut pour un membre connecté (décision de l'auteur), sinon tous les auteurs ; filtre
//   par auteur, filtre texte (sourate, verset, nom, mot), ordre du Coran ou plus récentes. Chaque ligne ouvre la fiche.
// - Fiche du verset : le verset (même carte que dans Lecture), ses interprétations (Alfamous dépliées, Tanzil repliées),
//   ses commentaires et les racines du verset avec leurs interprétations du lexique (racines-verset.js) ; verset
//   précédent et suivant, retour à la liste, lien vers la lecture de la sourate.
// - Exporter : les interprétations d'un membre (vous par défaut) dans un fichier « sourate|verset|texte », le format
//   des fichiers de tanzil.net. Ouvert à tous : les interprétations sont publiques.
// - Importer (membre au courriel vérifié) : vos interprétations depuis un tel fichier. Import partiel accepté ; un
//   aperçu montre d'abord les nouvelles, les remplacées (nouvelle version, l'ancienne reste dans l'historique), les
//   identiques et les lignes en erreur ; rien n'est écrit avant « Importer ».
// Règles : firestore.rules (interpretations, interpretes, limites) ; fonctions pures : interpretations-outils.js.
import { firebase, avecDelai, avecRelance } from './firebase.js';
import { session, surChangement } from './compte.js';
import { echapper, messageErreur, dateCourte } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { sourates } from './donnees.js';
import { NOMS_SOURATES } from './sourates.js';
import { afficherRacinesVerset } from './racines-verset.js';
import { compteFiltre } from './aides.js';
import { plier, extrait, surlignerDans } from './surligner.js';
import {
  idInterpretation, lireFichierTanzil, planImport, fichierTanzil, nomFichierTanzil, enLots, uneLigne,
  cleFiche, lienFiche, LISTE_VERSETS, versetsInterpretes, filtrerVersetsTafsir, versetAInterpreter,
} from './interpretations-outils.js';
import { ampouleTitre } from './aides-outils.js';

// Taille des lots : chaque modification fait lire 3 documents aux règles (interprétation avant/après, version) ;
// Firestore en accepte 20 par requête. Les créations n'en lisent que 2 en tout (limite, interprète).
const LOT_CREATIONS = 20;
const LOT_MODIFICATIONS = 5;
// Un lot peut dépasser les 8 s habituels (réseau lent, premier envoi) : sinon l'import se dirait interrompu à tort.
const DELAI_LOT = 30000;

const PAR_PAGE = 100; // lignes de la liste affichées d'un coup (« Afficher plus »)

let plan = null; // aperçu en cours : { nom, lu, plan }
let ecouteInstallee = false;
// Liste : auteur choisi ('moi', 'tous' ou uid ; null = par défaut), filtre texte, ordre ('coran' ou 'recent').
let choixAuteur = null;
let saisie = '';
let ordre = 'coran';

const estListe = () => /^#\/tafsir\/versets\/?$/.test(location.hash);
const abrege = (t, n = 160) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);
const nomSourate = (s) => NOMS_SOURATES[s - 1]?.[1] || '';
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Carte d'un verset fournie par app.js (la même que dans Lecture) : (s, v) → HTML.
let renduVerset = async () => '';
export function definirRenduVerset(f) { renduVerset = f; }

export async function routeTafsir(contenu) {
  plan = null;
  if (!ecouteInstallee) {
    ecouteInstallee = true;
    // Connexion ou déconnexion : la liste est redessinée (« Mes versets », bloc Importer, choix « vous » de l'export).
    // La fiche n'a rien à redessiner : ses interprétations et commentaires suivent la connexion d'eux-mêmes.
    surChangement(() => { if (estListe() && !plan) dessiner(document.querySelector('#contenu')); });
    document.addEventListener('click', surClic);
    document.addEventListener('change', surChangementFichier);
  }
  // Ancienne adresse de la liste (avant le 7 déc. 2026) : renvoi, sans entrée de plus dans l'historique.
  if (/^#\/tafsir\/?$/.test(location.hash)) { location.replace(LISTE_VERSETS); return; }
  if (!estListe()) { await vueFiche(contenu, cleFiche(location.hash)); return; }
  document.title = 'Versets — Tafsir — Alfamous';
  await dessiner(contenu);
}

async function interpretes() {
  const { db, F } = await firebase();
  const snap = await avecRelance(() => F.getDocsFromServer(F.collection(db, 'interpretes')));
  return snap.docs.map((d) => ({ uid: d.id, nom: d.data().nom })).filter((m) => m.nom);
}

async function interpretationsDe(uid) {
  const { db, F } = await firebase();
  const snap = await avecRelance(() => F.getDocsFromServer(F.query(F.collection(db, 'interpretations'), F.where('auteurUid', '==', uid))));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function dessiner(contenu) {
  if (!contenu) return;
  const uid = session.utilisateur?.uid;
  let membres = [];
  let erreurMembres = '';
  try { membres = await interpretes(); } catch (e) { erreurMembres = messageErreur(e); }
  if (!estListe() || plan) return; // l'utilisateur a changé de page (ou ouvert un aperçu) entre-temps
  membres.sort((a, b) => (b.uid === uid) - (a.uid === uid) || a.nom.localeCompare(b.nom, 'fr'));
  const options = membres.map((m) => `<option value="${echapper(m.uid)}">${echapper(m.nom)}${m.uid === uid ? ' (vous)' : ''}</option>`).join('');

  const exporter = erreurMembres
    ? `<p class="aide erreur">Liste des interprètes indisponible : ${echapper(erreurMembres)}</p>`
    : membres.length
      ? `<div class="tafsir-ligne"><label>Interprétations de <select id="tafsir-auteur">${options}</select></label>
          <button type="button" class="btn principal" data-tafsir="exporter">Télécharger le fichier</button></div>
        <p class="form-msg" id="tafsir-export-msg" role="status"></p>`
      : '<p class="aide">Aucun membre n\'a encore interprété de verset.</p>';

  const importer = !session.utilisateur
    ? `<div class="ecrire connexion">Pour importer vos interprétations, connectez-vous avec un compte au courriel vérifié.<br>
        <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
        <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`
    : session.niveau < 1
      ? '<div class="ecrire connexion">Vérifiez votre courriel pour pouvoir importer. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></div>'
      : `<p>Choisissez un fichier texte (.txt) : une ligne par verset, <code>sourate|verset|texte</code>, par exemple
          <code>112|1|Dis : « Il est Allah, unique. »</code>. Les lignes vides et celles qui commencent par <code>#</code> sont
          ignorées. Le fichier peut ne couvrir que quelques versets.</p>
        <div class="tafsir-ligne"><input type="file" id="tafsir-fichier" accept=".txt,text/plain"></div>
        <p class="aide">Vous verrez d'abord un aperçu : rien n'est publié avant que vous cliquiez sur « Importer ». Une
          interprétation que vous avez déjà publiée est remplacée par une nouvelle version ; l'ancienne reste dans son historique.
          Les interprétations importées sont signées « ${echapper(session.nom)} ».</p>
        <p class="form-msg" id="tafsir-import-msg" role="alert"></p>`;

  contenu.innerHTML = `<div class="titre"><h1>Versets</h1>${ampouleTitre('Versets', `Pour interpréter un verset : bouton <b>Interprétations</b> sous chaque verset. Une interprétation par membre et par verset, elle couvre tout le verset : si vous en avez déjà une, vous la modifiez (l'ancienne version reste dans l'historique). Cliquez sur un verset de la liste pour ouvrir sa fiche : ses interprétations, ses commentaires et ses racines avec leurs interprétations du lexique.`)}<span class="resume">interprétations de versets</span></div>
    ${blocListe(membres, uid)}
    <div class="bloc tafsir-bloc"><h2>Exporter <small>format tanzil : sourate|verset|texte</small></h2>${exporter}</div>
    <div class="bloc tafsir-bloc"><h2>Importer vos interprétations <small>même format</small></h2>${importer}</div>`;
  installerListe(contenu);
}

// ---------- Liste des versets interprétés ----------
// Auteur par défaut : « Mes versets » pour un membre connecté, sinon tous ; un choix « Mes versets » sans connexion
// (déconnexion) revient à tous.
function auteurEffectif(uid) {
  if (choixAuteur === 'moi' && !uid) return 'tous';
  return choixAuteur ?? (uid ? 'moi' : 'tous');
}

function blocListe(membres, uid) {
  const choix = auteurEffectif(uid);
  const autres = membres.filter((m) => m.uid !== uid);
  const opt = (v, l) => `<option value="${echapper(v)}"${choix === v ? ' selected' : ''}>${echapper(l)}</option>`;
  return `<div class="bloc tafsir-bloc tafsir-liste-bloc"><h2>Versets interprétés <small id="tafsir-resume"></small></h2>
    <div class="tafsir-ligne">
      <label>Auteur <select id="tafsir-filtre-auteur">${uid ? opt('moi', 'Mes versets') : ''}${opt('tous', 'Tous les auteurs')}
        ${autres.length ? `<optgroup label="Alfamous">${autres.map((m) => opt(m.uid, m.nom)).join('')}</optgroup>` : ''}</select></label>
      <span class="filtres tafsir-ordre">${[['coran', 'Ordre du Coran'], ['recent', 'Plus récentes']]
        .map(([k, l]) => `<button type="button" data-tafsir-ordre="${k}" class="${ordre === k ? 'actif' : ''}">${l}</button>`).join('')}</span>
    </div>
    <div class="tafsir-ligne"><input id="filtre-tafsir" class="filtre-lexique" type="search" autocomplete="off" spellcheck="false"
      data-aide="filtre-tafsir" placeholder="Filtrer : 2, 2:255, sourate, auteur, mot…" value="${echapper(saisie)}" aria-label="Filtrer les versets interprétés"></div>
    <div class="liste-lex tafsir-liste" id="tafsir-liste"><p class="aide">Chargement…</p></div></div>`;
}

async function chargerListe(choix, uid) {
  const { db, F } = await firebase();
  const col = F.collection(db, 'interpretations');
  const auteur = choix === 'moi' ? uid : choix === 'tous' ? null : choix;
  const snap = await avecRelance(() => F.getDocsFromServer(auteur ? F.query(col, F.where('auteurUid', '==', auteur)) : col));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

let jeton = 0; // dernier chargement de la liste demandé (un chargement plus ancien qui finit après est ignoré)

async function installerListe(contenu) {
  const mien = ++jeton;
  const zone = contenu.querySelector('#tafsir-liste');
  if (!zone) return;
  const uid = session.utilisateur?.uid;
  const choix = auteurEffectif(uid);
  const unAuteur = choix !== 'tous';
  let lignes;
  zone.innerHTML = '<p class="aide">Chargement…</p>';
  try {
    lignes = versetsInterpretes(await chargerListe(choix, uid), { voirMasquees: session.niveau >= 2, ordre });
  } catch (e) { zone.innerHTML = `<p class="aide erreur">Liste indisponible : ${echapper(messageErreur(e))}</p>`; return; }
  if (mien !== jeton || !estListe() || plan || !zone.isConnected) return;
  const champ = contenu.querySelector('#filtre-tafsir');
  const nbInterp = lignes.reduce((n, l) => n + l.auteurs.length, 0);
  contenu.querySelector('#tafsir-resume').textContent = `${pluriel(lignes.length, 'verset')} · ${pluriel(nbInterp, 'interprétation')}`;
  let affiches = PAR_PAGE;

  const ligne = (l) => {
    const a = l.auteurs[0];
    const texte = a.masque ? 'Interprétation masquée par un modérateur.' : extrait(a.texte, 170, saisie);
    const noms = unAuteur ? '' : `${l.auteurs.map((x) => x.nom).join(', ')} — `;
    return `<a class="lex-ligne" href="${lienFiche(l.cle)}" data-cle="${l.cle}">
      <span class="lex-cle">${l.cle} <span class="discret tafsir-sourate">${echapper(nomSourate(l.s))}</span></span>
      <span class="lex-droite">${unAuteur ? '' : `<b>${l.auteurs.length}</b> interprétation${l.auteurs.length > 1 ? 's' : ''}<br>`}${dateCourte(new Date(l.le))}</span>
      <span class="lex-extrait" dir="auto">${echapper(noms)}${echapper(texte)}</span></a>`;
  };

  const vide = () => {
    if (lignes.length) return '<p class="vide">Aucun verset ne correspond.</p>';
    if (choix === 'moi') {
      return `<p class="vide">Vous n'avez encore interprété aucun verset. Bouton <b>Interprétations</b> sous un verset, ou
        importez un fichier ci-dessous. <button type="button" class="lien-bouton" data-tafsir="tous">Voir tous les auteurs</button></p>`;
    }
    return '<p class="vide">Aucun verset interprété pour l\'instant.</p>';
  };

  // Filtre sur un verset absent de la liste (« 3:5 ») : lien vers sa fiche pour l'interpréter (demande de l'auteur, 9 déc. 2026).
  let nb = () => 0;
  try { const m = new Map((await sourates()).map((x) => [x.n, x.versets])); nb = (s) => m.get(s) || 0; } catch { /* sans lien */ }
  if (mien !== jeton || !zone.isConnected) return;
  const proposer = (cle) => {
    const ecrire = session.niveau >= 1;
    return `<p class="tafsir-proposer"><span>${choix === 'tous' ? `Le verset <b>${cle}</b> n'est encore interprété par personne.` : `Aucune interprétation de <b>${cle}</b> dans cette liste.`}</span>
      <a class="btn${ecrire ? ' principal' : ''}" href="${lienFiche(cle)}" data-cle="${cle}">${ecrire ? `+ Interpréter ${cle}` : `Voir le verset ${cle}`}</a></p>`;
  };

  const afficher = () => {
    const liste = filtrerVersetsTafsir(lignes, saisie, { nomSourate, plier });
    compteFiltre(champ, liste.length, lignes.length);
    const aProposer = versetAInterpreter(saisie, liste, nb);
    zone.innerHTML = liste.slice(0, affiches).map(ligne).join('') || (aProposer ? proposer(aProposer) : vide());
    zone.querySelectorAll('.lex-cle, .lex-extrait').forEach((el) => surlignerDans(el, saisie));
    zone.nextElementSibling?.matches('.plus') && zone.nextElementSibling.remove();
    if (liste.length > affiches) {
      zone.insertAdjacentHTML('afterend', `<button type="button" class="plus">Afficher ${Math.min(PAR_PAGE, liste.length - affiches)} versets de plus (${liste.length - affiches} restants)</button>`);
      zone.nextElementSibling.onclick = () => { affiches += PAR_PAGE; afficher(); };
    }
  };
  afficher();
  champ.oninput = () => { saisie = champ.value; affiches = PAR_PAGE; afficher(); };
}

// ---------- Fiche du verset (#/tafsir/2:255) ----------
async function vueFiche(contenu, cle) {
  const nb = new Map((await sourates()).map((x) => [x.n, x.versets]));
  const [s, v] = (cle || '').split(':').map(Number);
  if (!cle || !(v >= 1 && v <= (nb.get(s) || 0))) {
    document.title = 'Tafsir — Alfamous';
    contenu.innerHTML = `<p class="message">Verset introuvable. <a href="${LISTE_VERSETS}">Liste des versets</a></p>`;
    return;
  }
  document.title = `Tafsir ${cle} — Alfamous`;
  const avant = v > 1 ? `${s}:${v - 1}` : s > 1 ? `${s - 1}:${nb.get(s - 1)}` : null;
  const apres = v < nb.get(s) ? `${s}:${v + 1}` : nb.has(s + 1) ? `${s + 1}:1` : null;
  const nav = `<nav class="nav tafsir-nav">${avant ? `<a href="${lienFiche(avant)}" title="Fiche du verset précédent">← ${avant}</a>` : '<span></span>'}
    <a href="${LISTE_VERSETS}">Liste des versets</a><a href="#/q/${encodeURIComponent(`${s}:${v}`)}" title="Lire ce verset dans Lecture">Lecture</a>
    ${apres ? `<a href="${lienFiche(apres)}" title="Fiche du verset suivant">${apres} →</a>` : '<span></span>'}</nav>`;
  const carte = await renduVerset(s, v);
  if (cleFiche(location.hash) !== cle) return; // page quittée pendant le chargement
  contenu.innerHTML = `<div class="titre"><h1>Tafsir ${cle}</h1><span class="resume">${echapper(nomSourate(s))} · verset ${v} sur ${nb.get(s)}</span></div>
    ${nav}<div class="fiche-tafsir">${carte}</div>
    <section class="bloc racines-verset" data-cle="${cle}"><h2>Racines du verset</h2><p class="aide">Chargement…</p></section>${nav}`;
  // Fiche complète : interprétations et commentaires ouverts d'office, puis les racines du verset.
  contenu.querySelector('.fiche-tafsir .bouton-int')?.click();
  contenu.querySelector('.fiche-tafsir .bouton-com')?.click();
  afficherRacinesVerset(contenu.querySelector('.racines-verset'));
}

// ---------- Exporter ----------
function telecharger(nomFichier, texte) {
  const url = URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nomFichier });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exporter(bouton) {
  const select = document.querySelector('#tafsir-auteur');
  const msg = document.querySelector('#tafsir-export-msg');
  const uid = select.value;
  const nom = select.selectedOptions[0].textContent.replace(/ \(vous\)$/, '');
  bouton.disabled = true; msg.textContent = 'Préparation…';
  try {
    const docs = await interpretationsDe(uid);
    const texte = fichierTanzil(docs, { nom, date: new Date().toLocaleDateString('fr-CA') });
    const n = texte.split('\n').filter((l) => /^\d/.test(l)).length;
    if (!n) { msg.textContent = `${nom} n'a aucune interprétation visible à exporter.`; return; }
    telecharger(nomFichierTanzil(nom), texte);
    msg.textContent = `Fichier ${nomFichierTanzil(nom)} : ${n} verset${n > 1 ? 's' : ''}.`;
  } catch (e) { msg.textContent = messageErreur(e); } finally { bouton.disabled = false; }
}

// ---------- Importer : aperçu ----------
async function surChangementFichier(e) {
  if (e.target.id !== 'tafsir-fichier') return;
  const fichier = e.target.files?.[0];
  const msg = document.querySelector('#tafsir-import-msg');
  if (!fichier) return;
  msg.textContent = '';
  if (fichier.size > 5e6) { msg.textContent = 'Fichier trop gros (5 Mo au plus).'; return; }
  try {
    const [texte, liste] = await Promise.all([fichier.text(), sourates()]);
    const nb = new Map(liste.map((s) => [s.n, s.versets]));
    const lu = lireFichierTanzil(texte, (s) => nb.get(s) || 0);
    if (!lu.entrees.length) {
      msg.textContent = `Aucune ligne utilisable dans ${fichier.name}${lu.erreurs.length ? ` (${lu.erreurs.length} en erreur, par exemple ligne ${lu.erreurs[0].ligne} : ${lu.erreurs[0].raison})` : ''}.`;
      return;
    }
    msg.textContent = 'Comparaison avec vos interprétations…';
    const existantes = await interpretationsDe(session.utilisateur.uid);
    plan = { nom: fichier.name, lu, plan: planImport(lu.entrees, existantes) };
    dessinerApercu(document.querySelector('#contenu'));
  } catch (err) { msg.textContent = messageErreur(err); }
}

const lienVerset = (cle) => `<a href="#/q/${encodeURIComponent(cle)}" target="_blank" rel="noopener">${cle}</a>`;

function dessinerApercu(contenu) {
  const { nom, lu, plan: p } = plan;
  const aEcrire = p.nouvelles.length + p.remplacees.length;
  const liste = (titre, items, rendu, ouvert = false) => (items.length
    ? `<details class="tafsir-details"${ouvert ? ' open' : ''}><summary>${titre} (${items.length})</summary><ul>${items.map(rendu).join('')}</ul></details>` : '');
  contenu.innerHTML = `<div class="titre"><h1>Tafsir</h1><span class="resume">aperçu de l'import</span></div>
    <div class="bloc tafsir-bloc">
      <h2>Aperçu : ${echapper(nom)} <small>rien n'est encore publié</small></h2>
      <div class="chiffres">
        <span><b>${p.nouvelles.length}</b> nouvelle${p.nouvelles.length > 1 ? 's' : ''}</span>
        <span><b>${p.remplacees.length}</b> remplacée${p.remplacees.length > 1 ? 's' : ''}</span>
        <span><b>${p.identiques.length}</b> identique${p.identiques.length > 1 ? 's' : ''} (ignorée${p.identiques.length > 1 ? 's' : ''})</span>
        ${p.masquees.length ? `<span><b>${p.masquees.length}</b> masquée${p.masquees.length > 1 ? 's' : ''} (ignorée${p.masquees.length > 1 ? 's' : ''})</span>` : ''}
        ${lu.erreurs.length ? `<span class="erreur"><b>${lu.erreurs.length}</b> ligne${lu.erreurs.length > 1 ? 's' : ''} en erreur</span>` : ''}
      </div>
      ${p.remplacees.length ? '<p class="aide">Une interprétation remplacée garde son ancienne version dans son historique.</p>' : ''}
      ${liste('Lignes en erreur (ignorées)', lu.erreurs, (x) => `<li>Ligne ${x.ligne} : ${echapper(x.raison)} — <span class="discret">${echapper(x.extrait)}</span></li>`, true)}
      ${liste('Versets en double (la dernière ligne l\'emporte)', lu.doublons, (x) => `<li>${lienVerset(x.cle)} : lignes ${x.lignes.join(', ')}</li>`, true)}
      ${liste('Remplacées', p.remplacees, (x) => `<li>${lienVerset(x.cle)}<div class="tafsir-avant"><span class="discret">Avant :</span> ${echapper(abrege(uneLigne(x.avant.texte)))}</div>
        <div class="tafsir-apres"><span class="discret">Après :</span> ${echapper(abrege(x.texte))}</div></li>`, p.remplacees.length <= 20)}
      ${liste('Nouvelles', p.nouvelles, (x) => `<li>${lienVerset(x.cle)} ${echapper(abrege(x.texte))}</li>`)}
      ${liste('Identiques (ignorées)', p.identiques, (x) => `<li>${lienVerset(x.cle)}</li>`)}
      ${liste('Masquées par un modérateur (ignorées : vous ne pouvez pas les modifier)', p.masquees, (x) => `<li>${lienVerset(x.cle)}</li>`)}
      <p class="form-msg" id="tafsir-import-msg" role="alert"></p>
      <div class="fenetre-bas">
        <button type="button" class="btn" data-tafsir="annuler">Annuler</button>
        ${aEcrire ? `<button type="button" class="btn principal" data-tafsir="importer">Importer ${aEcrire} interprétation${aEcrire > 1 ? 's' : ''}</button>` : ''}
      </div>
      ${aEcrire ? '' : '<p class="aide">Rien à importer : toutes les lignes valides sont déjà publiées à l\'identique.</p>'}
    </div>`;
  window.scrollTo(0, 0);
}

// ---------- Importer : écriture ----------
// Créations : interprétations + annuaire des interprètes + limite de fréquence (une publication par lot), comme
// une publication depuis le verset. Remplacements : version précédente + nouveau texte, comme « Modifier ».
async function importer(bouton) {
  const { plan: p } = plan;
  const msg = document.querySelector('#tafsir-import-msg');
  const annuler = document.querySelector('[data-tafsir="annuler"]');
  bouton.disabled = true; if (annuler) annuler.disabled = true;
  const uid = session.utilisateur.uid;
  const total = p.nouvelles.length + p.remplacees.length;
  let faites = 0; let creees = 0; let remplacees = 0;
  const avancer = () => { msg.textContent = `Import en cours : ${faites} / ${total}…`; };
  avancer();
  try {
    const { db, F } = await firebase();
    for (const lot of enLots(p.nouvelles, LOT_CREATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        b.set(F.doc(db, `interpretations/${idInterpretation(e.cle, uid)}`), {
          cle: e.cle, auteurUid: uid, auteurNom: session.nom, texte: e.texte,
          creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
        });
      }
      b.set(F.doc(db, `interpretes/${uid}`), { nom: session.nom, dernier: idInterpretation(lot.at(-1).cle, uid), majLe: F.serverTimestamp() });
      await ajouterLimite(b, db, F, session);
      await avecDelai(b.commit(), DELAI_LOT);
      faites += lot.length; creees += lot.length; avancer();
    }
    for (const lot of enLots(p.remplacees, LOT_MODIFICATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        const c = e.avant;
        b.set(F.doc(db, `interpretations/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
        b.update(F.doc(db, `interpretations/${c.id}`), { texte: e.texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1 });
      }
      await avecDelai(b.commit(), DELAI_LOT);
      faites += lot.length; remplacees += lot.length; avancer();
    }
    document.dispatchEvent(new CustomEvent('interpretation-publiee', { detail: { cle: null, uid } }));
    resultat(creees, remplacees);
  } catch (e) {
    // Import partiel : ce qui est écrit le reste ; un nouvel import du même fichier ne refait que le reste.
    if (creees + remplacees) document.dispatchEvent(new CustomEvent('interpretation-publiee', { detail: { cle: null, uid } }));
    msg.textContent = `Import interrompu après ${creees + remplacees} interprétation${creees + remplacees > 1 ? 's' : ''} (${creees} nouvelles, ${remplacees} remplacées) : ${messageErreur(e)} Réimportez le même fichier pour terminer : ce qui est déjà publié sera reconnu comme identique.`;
    if (annuler) { annuler.disabled = false; annuler.textContent = 'Retour'; }
  }
}

function resultat(creees, remplacees) {
  const contenu = document.querySelector('#contenu');
  const { nom } = plan;
  plan = null;
  contenu.innerHTML = `<div class="titre"><h1>Tafsir</h1><span class="resume">import terminé</span></div>
    <div class="bloc tafsir-bloc"><h2>Import terminé : ${echapper(nom)}</h2>
      <p>${creees} nouvelle${creees > 1 ? 's' : ''} interprétation${creees > 1 ? 's' : ''} publiée${creees > 1 ? 's' : ''},
        ${remplacees} remplacée${remplacees > 1 ? 's' : ''} (ancienne version dans l'historique).</p>
      <p class="aide">Elles apparaissent sous chaque verset (bouton <b>Interprétations</b>) et dans le menu de l'en-tête, à votre nom.</p>
      <div class="fenetre-bas"><button type="button" class="btn principal" data-tafsir="annuler">Retour à Tafsir</button></div></div>`;
  window.scrollTo(0, 0);
}

function surClic(e) {
  const b = e.target.closest('[data-tafsir]');
  if (!b || !estListe()) return;
  const action = b.dataset.tafsir;
  if (action === 'exporter') exporter(b);
  else if (action === 'importer' && plan) importer(b);
  else if (action === 'annuler') { plan = null; dessiner(document.querySelector('#contenu')); }
  else if (action === 'tous') { choixAuteur = 'tous'; dessiner(document.querySelector('#contenu')); }
}

// Liste : changement d'auteur ou d'ordre → liste rechargée (le reste de la page ne bouge pas).
document.addEventListener('change', (e) => {
  if (e.target.id !== 'tafsir-filtre-auteur' || !estListe()) return;
  choixAuteur = e.target.value;
  installerListe(document.querySelector('#contenu'));
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tafsir-ordre]');
  if (!b || !estListe()) return;
  ordre = b.dataset.tafsirOrdre;
  document.querySelectorAll('[data-tafsir-ordre]').forEach((x) => x.classList.toggle('actif', x === b));
  installerListe(document.querySelector('#contenu'));
});
