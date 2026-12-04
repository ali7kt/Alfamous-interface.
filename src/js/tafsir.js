// Page Tafsir (#/tafsir) : import et export des interprétations au format tanzil (chantier Tafsir 3, 4 déc. 2026).
// - Exporter : les interprétations d'un membre (vous par défaut) dans un fichier « sourate|verset|texte », le format
//   des fichiers de tanzil.net. Ouvert à tous : les interprétations sont publiques.
// - Importer (membre au courriel vérifié) : vos interprétations depuis un tel fichier. Import partiel accepté ; un
//   aperçu montre d'abord les nouvelles, les remplacées (nouvelle version, l'ancienne reste dans l'historique), les
//   identiques et les lignes en erreur ; rien n'est écrit avant « Importer ».
// La liste des versets interprétés et la fiche du verset viendront au chantier 4.
// Règles : firestore.rules (interpretations, interpretes, limites) ; fonctions pures : interpretations-outils.js.
import { firebase, avecDelai } from './firebase.js';
import { session, surChangement } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { LIEN_RETOUR } from './profil-outils.js';
import { sourates } from './donnees.js';
import {
  idInterpretation, lireFichierTanzil, planImport, fichierTanzil, nomFichierTanzil, enLots, uneLigne,
} from './interpretations-outils.js';

// Taille des lots : chaque modification fait lire 3 documents aux règles (interprétation avant/après, version) ;
// Firestore en accepte 20 par requête. Les créations n'en lisent que 2 en tout (limite, interprète).
const LOT_CREATIONS = 20;
const LOT_MODIFICATIONS = 5;

let plan = null; // aperçu en cours : { nom, lu, plan }
let ecouteInstallee = false;

const estTafsir = () => /^#\/tafsir(\/|$)/.test(location.hash);
const abrege = (t, n = 160) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

export async function routeTafsir(contenu) {
  document.title = 'Tafsir — Alfamous';
  plan = null;
  if (!ecouteInstallee) {
    ecouteInstallee = true;
    // Connexion ou déconnexion : la page est redessinée (bloc Importer, choix « vous » de l'export).
    surChangement(() => { if (estTafsir() && !plan) dessiner(document.querySelector('#contenu')); });
    document.addEventListener('click', surClic);
    document.addEventListener('change', surChangementFichier);
  }
  await dessiner(contenu);
}

async function interpretes() {
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocsFromServer(F.collection(db, 'interpretes')));
  return snap.docs.map((d) => ({ uid: d.id, nom: d.data().nom })).filter((m) => m.nom);
}

async function interpretationsDe(uid) {
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'interpretations'), F.where('auteurUid', '==', uid))));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function dessiner(contenu) {
  if (!contenu) return;
  const uid = session.utilisateur?.uid;
  let membres = [];
  let erreurMembres = '';
  try { membres = await interpretes(); } catch (e) { erreurMembres = messageErreur(e); }
  if (!estTafsir() || plan) return; // l'utilisateur a changé de page (ou ouvert un aperçu) entre-temps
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

  contenu.innerHTML = `${LIEN_RETOUR}<div class="titre"><h1>Tafsir</h1><span class="resume">interprétations de versets</span></div>
    <p class="aide tafsir-intro">Pour interpréter un verset : bouton <b>Interprétations</b> sous chaque verset (une
      interprétation par membre, elle couvre tout le verset). Bientôt ici : les versets que vous avez interprétés, filtrés par
      auteur, et la fiche complète de chaque verset.</p>
    <div class="bloc tafsir-bloc"><h2>Exporter <small>format tanzil : sourate|verset|texte</small></h2>${exporter}</div>
    <div class="bloc tafsir-bloc"><h2>Importer vos interprétations <small>même format</small></h2>${importer}</div>`;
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
  contenu.innerHTML = `${LIEN_RETOUR}<div class="titre"><h1>Tafsir</h1><span class="resume">aperçu de l'import</span></div>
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
      await avecDelai(b.commit());
      faites += lot.length; creees += lot.length; avancer();
    }
    for (const lot of enLots(p.remplacees, LOT_MODIFICATIONS)) {
      const b = F.writeBatch(db);
      for (const e of lot) {
        const c = e.avant;
        b.set(F.doc(db, `interpretations/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
        b.update(F.doc(db, `interpretations/${c.id}`), { texte: e.texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1 });
      }
      await avecDelai(b.commit());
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
  contenu.innerHTML = `${LIEN_RETOUR}<div class="titre"><h1>Tafsir</h1><span class="resume">import terminé</span></div>
    <div class="bloc tafsir-bloc"><h2>Import terminé : ${echapper(nom)}</h2>
      <p>${creees} nouvelle${creees > 1 ? 's' : ''} interprétation${creees > 1 ? 's' : ''} publiée${creees > 1 ? 's' : ''},
        ${remplacees} remplacée${remplacees > 1 ? 's' : ''} (ancienne version dans l'historique).</p>
      <p class="aide">Elles apparaissent sous chaque verset (bouton <b>Interprétations</b>) et dans le menu de l'en-tête, à votre nom.</p>
      <div class="fenetre-bas"><button type="button" class="btn principal" data-tafsir="annuler">Retour à Tafsir</button></div></div>`;
  window.scrollTo(0, 0);
}

function surClic(e) {
  const b = e.target.closest('[data-tafsir]');
  if (!b || !estTafsir()) return;
  const action = b.dataset.tafsir;
  if (action === 'exporter') exporter(b);
  else if (action === 'importer' && plan) importer(b);
  else if (action === 'annuler') { plan = null; dessiner(document.querySelector('#contenu')); }
}
