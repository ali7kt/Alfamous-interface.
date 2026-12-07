// Fiche du verset (page Tafsir, #/tafsir/2:255) : bloc « Racines du verset » (demande de l'auteur, 4 déc. 2026).
// Chaque racine du verset, dans l'ordre, avec ses mots dans le verset et ses interprétations du lexique (commentaires
// de type « lexique », clé = racine). Membre au courriel vérifié : « Ajouter mon interprétation » s'il n'en a pas encore
// pour cette racine ; sur la sienne : « Modifier » (l'ancienne version reste dans l'historique). « Supprimer » : admin
// seulement, comme partout (firestore.rules : l'auteur ne supprime pas ce qu'il a publié).
// Une interprétation peut être vide : la racine est alors marquée « À étudier » (demande de l'auteur, 4 déc. 2026).
// Aussi dans la section « Interprétations » de chaque verset (6 déc. 2026), en version repliée (option plie) : un
// <details> « Racines du verset » fermé par défaut, chargé à la première ouverture ; chaque racine est repliable et
// montre, repliée, les noms des membres qui l'ont interprétée.
import * as D from './donnees.js';
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, messageErreur, TEXTE_MAX } from './commentaires-format.js';
import { signatureHtml } from './profil-outils.js';
import { toutesLesDefinitions, lienEntree } from './lexique.js';
import { publierCommentaire, modifierCommentaire, supprimerCommentaire } from './commentaires.js';
import { racinesDuVerset, normaliserCle } from './lexique-outils.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
let installe = false;
const parId = new Map(); // interprétations affichées (pour les actions), toutes zones confondues
let zoneActive = null; // zone de la dernière action (fenêtre ouverte depuis elle)

// Zone : <section class="racines-verset" data-cle="2:255"> (fiche Tafsir) ou, repliée,
// <details class="racines-verset" data-cle="2:255" data-plie> (section Interprétations d'un verset).
export async function afficherRacinesVerset(zone) {
  if (!zone) return;
  installer();
  zone.dataset.charge = '1';
  const [s, v] = zone.dataset.cle.split(':').map(Number);
  let racines; let defs;
  try {
    const [t, m] = await Promise.all([D.texte(s), D.mots(s).catch(() => null)]);
    racines = racinesDuVerset(t.versets.find((x) => x.v === v)?.racines, m?.versets[v]);
  } catch (e) { zone.innerHTML = `<h2>Racines du verset</h2><p class="aide erreur">${echapper(messageErreur(e))}</p>`; return; }
  try { defs = await toutesLesDefinitions(); } catch (e) { defs = null; zone.dataset.erreur = messageErreur(e); }
  if (!zone.isConnected) return;
  dessiner(zone, racines, defs);
}

// Bloc replié de la section Interprétations (rien n'est chargé avant la première ouverture).
export const blocRacinesReplie = (cle, ouvert = false) => installer() || `<details class="racines-verset rv-plie" data-cle="${echapper(cle)}" data-plie${ouvert ? ' open' : ''}>
  <summary><span class="rv-titre">Racines du verset</span> <small class="rv-resume">cliquez pour les voir, avec leurs interprétations du lexique</small></summary><div class="rv-corps"></div></details>`;

function dessiner(zone, racines, defs) {
  const n = session.niveau;
  const uid = session.utilisateur?.uid;
  const parCle = new Map();
  for (const d of defs || []) {
    if (!parCle.has(d.cle)) parCle.set(d.cle, []);
    parCle.get(d.cle).push(d);
  }
  for (const d of defs || []) parId.set(d.id, d);
  const plie = zone.hasAttribute('data-plie');
  const ouvertes = new Set([...zone.querySelectorAll('details.rv-ligne[open]')].map((x) => x.dataset.racine)); // gardées au rechargement
  let total = 0;
  let aEtudier = 0; // racines dont aucune interprétation visible n'a de texte
  const lignes = racines.map((r) => {
    const cle = normaliserCle(r.racine);
    const liste = (parCle.get(cle) || []).slice().sort((a, b) => (b.auteurUid === uid) - (a.auteurUid === uid)
      || String(a.auteurNom).localeCompare(String(b.auteurNom), 'fr'));
    total += liste.length;
    aEtudier += liste.some((d) => !d.masque && d.texte) || !liste.some((d) => !d.masque) ? 0 : 1;
    const aLaSienne = !!(uid && liste.some((d) => d.auteurUid === uid));
    const mots = r.mots.map((w) => `<span class="rv-mot"><span class="ar" lang="ar">${echapper(w.ar)}</span>${w.sens ? ` <span class="discret">${echapper(w.sens)}</span>` : ''}</span>`).join('');
    const items = liste.map((d) => {
      const moi = uid && d.auteurUid === uid;
      const acts = [];
      if (moi && !d.masque && n >= 1) acts.push(`<button type="button" class="lien-bouton" data-rv-act="modifier" data-id="${d.id}">Modifier</button>`);
      if (n >= 3) acts.push(`<button type="button" class="lien-bouton danger" data-rv-act="supprimer" data-id="${d.id}">Supprimer</button>`);
      const texte = d.masque ? '<span class="placeholder">Interprétation masquée par un modérateur.</span>'
        : d.texte ? enrichir(d.texte, lienRequete) : '<span class="etiquette a-etudier" title="Interprétation vide : racine à étudier">À étudier</span>';
      return `<li class="rv-interp${moi ? ' a-moi' : ''}"><div class="com-meta">${signatureHtml(d.auteurNom, d.auteurUid, 'auteur')}${moi ? '<span class="toi">vous</span>' : ''}
          <span>${dateCourte(d.modifieLe ?? d.creeLe)}</span>${acts.length ? `<span class="rv-actions">${acts.join(' ')}</span>` : ''}</div>
        <div class="com-texte">${texte}</div></li>`;
    }).join('');
    const ajouter = n >= 1 && !aLaSienne && defs
      ? `<button type="button" class="btn rv-ajouter" data-rv-act="ajouter" data-racine="${echapper(cle)}">+ Ajouter mon interprétation</button>` : '';
    const tete = `<a class="rv-racine ar" lang="ar" href="${lienEntree(cle)}" title="Entrée du lexique">${echapper(cle)}</a>
        <span class="rv-mots">${mots}</span>`;
    const corps = `${items ? `<ul class="rv-liste">${items}</ul>` : `<p class="aide rv-aucune">${defs ? 'Aucune interprétation au lexique.' : ''}</p>`}
      ${ajouter}`;
    if (!plie) return `<div class="rv-ligne" data-racine="${echapper(cle)}"><div class="rv-tete">${tete}</div>${corps}</div>`;
    // Repliée : les membres qui ont interprété la racine (noms sans doublon), ou « aucune interprétation ».
    const noms = [...new Set(liste.filter((d) => !d.masque).map((d) => d.auteurNom))];
    const qui = !defs ? '' : noms.length ? `<span class="rv-qui">${noms.map((x) => echapper(x)).join(', ')}</span>` : '<span class="rv-qui discret">aucune interprétation</span>';
    return `<details class="rv-ligne" data-racine="${echapper(cle)}"${ouvertes.has(cle) ? ' open' : ''}><summary class="rv-tete">${tete}${qui}</summary>${corps}</details>`;
  }).join('');

  const entete = !defs
    ? `<p class="aide erreur">Interprétations du lexique indisponibles : ${echapper(zone.dataset.erreur || '')}</p>`
    : !session.utilisateur
      ? '<p class="aide">Connectez-vous avec un compte au courriel vérifié pour interpréter une racine. <button type="button" class="lien-bouton" data-compte="connexion">Se connecter</button></p>'
      : n < 1 ? '<p class="aide">Vérifiez votre courriel pour pouvoir interpréter une racine.</p>' : '';
  const resume = `${racines.length} racine${racines.length > 1 ? 's' : ''}${defs ? ` · ${total} interprétation${total > 1 ? 's' : ''} au lexique${aEtudier ? ` · ${aEtudier} à étudier` : ''}` : ''}`;
  if (plie) {
    zone.querySelector('.rv-resume').textContent = resume;
    zone.querySelector('.rv-corps').innerHTML = `${entete}${lignes || '<p class="aide">Aucune racine pour ce verset.</p>'}`;
    return;
  }
  zone.innerHTML = `<h2>Racines du verset <small>${resume}</small></h2>
    ${entete}${lignes || '<p class="aide">Aucune racine pour ce verset.</p>'}`;
}

const recharger = (zone) => (zone?.isConnected ? afficherRacinesVerset(zone) : null);
const zonesChargees = () => [...document.querySelectorAll('.racines-verset[data-cle][data-charge]')];

function fenetre({ titre, racine, id = '', texte = '' }) {
  ouvrirFenetre(`<h2>${titre}</h2>
    <p class="aide">Racine <a class="ar" lang="ar" href="${lienEntree(racine)}">${echapper(racine)}</a> · interprétation au lexique, signée « ${echapper(session.nom)} »${id ? ' · l\'ancienne version reste dans l\'historique' : ''}</p>
    <form data-rv-form data-racine="${echapper(racine)}" data-id="${echapper(id)}">
      <textarea name="texte" maxlength="${TEXTE_MAX}" rows="6" data-aide="interpretation" placeholder="Votre interprétation de la racine… (vide = racine à étudier)">${echapper(texte)}</textarea>
      <p class="aide">Laissée vide, l'interprétation marque la racine « À étudier » ; vous la compléterez plus tard avec « Modifier ».</p>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">${id ? 'Enregistrer' : 'Publier'}</button></div>
    </form>`);
}

const avertir = (racine) => document.dispatchEvent(new CustomEvent('commentaire-publie', { detail: { type: 'lexique', cle: racine } }));

async function enregistrer(form) {
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  const racine = form.dataset.racine;
  const bouton = form.querySelector('.principal');
  bouton.disabled = true; msg.textContent = '';
  try {
    if (form.dataset.id) {
      const d = parId.get(form.dataset.id);
      if (d && texte !== d.texte) { await modifierCommentaire(d, texte); avertir(racine); }
    } else {
      await publierCommentaire('lexique', racine, texte); // prévient le lexique lui-même
    }
    fermerFenetre();
    await recharger(zoneActive);
  } catch (e) { msg.textContent = messageErreur(e); bouton.disabled = false; }
}

function confirmerSuppression(d) {
  ouvrirFenetre(`<h2>Supprimer définitivement ?</h2>
    <p>L'interprétation de <b>${echapper(d.auteurNom)}</b> pour la racine <span class="ar" lang="ar">${echapper(d.cle)}</span>, son
      historique et ses signalements seront effacés. Cette action ne peut pas être annulée.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-rv-confirmer data-id="${d.id}">Supprimer</button></div>`);
}

function installer() {
  if (installe) return;
  installe = true;
  document.addEventListener('click', async (e) => {
    const conf = e.target.closest('[data-rv-confirmer]');
    if (conf) {
      const d = parId.get(conf.dataset.id);
      conf.disabled = true;
      try { await supprimerCommentaire(conf.dataset.id); avertir(d?.cle); fermerFenetre(); await recharger(zoneActive); }
      catch (err) { conf.closest('dialog').querySelector('.form-msg').textContent = messageErreur(err); conf.disabled = false; }
      return;
    }
    const b = e.target.closest('[data-rv-act]');
    if (!b) return;
    zoneActive = b.closest('.racines-verset');
    const act = b.dataset.rvAct;
    if (act === 'ajouter') { fenetre({ titre: 'Interpréter la racine', racine: b.dataset.racine }); return; }
    const d = parId.get(b.dataset.id);
    if (!d) return;
    if (act === 'modifier') fenetre({ titre: 'Modifier mon interprétation', racine: d.cle, id: d.id, texte: d.texte });
    else if (act === 'supprimer') confirmerSuppression(d);
  });
  document.addEventListener('submit', (e) => {
    if (e.target.matches('[data-rv-form]')) { e.preventDefault(); enregistrer(e.target); }
  });
  // Connexion, déconnexion : boutons à jour.
  surChangement(() => zonesChargees().forEach(recharger));
  // Bloc replié : chargé à sa première ouverture.
  document.addEventListener('toggle', (e) => {
    const z = e.target;
    if (z.matches?.('details.racines-verset[data-plie]') && z.open && !z.dataset.charge) {
      z.querySelector('.rv-corps').innerHTML = '<p class="aide">Chargement…</p>';
      afficherRacinesVerset(z);
    }
  }, true);
}
