// Interprétations de versets (tafsīr) : chantier Tafsir 2 (cadrage du 4 déc. 2026, docs/DECISIONS.md).
// - Une interprétation par membre et par verset ; elle couvre tout le verset (un commentaire peut n'en couvrir
//   qu'une partie). Le membre la modifie (historique) ; il ne la supprime pas (admin seulement).
// - Bouton « Interprétations » sous chaque verset, à gauche de « Commentaires ». La section montre deux catégories :
//   Tanzil (textes de tanzil.net, niveau 1, non vérifiés) et Alfamous (membres). La vôtre et celle choisie dans le menu
//   de l'en-tête sont ouvertes ; les autres sont listées par nom et s'ouvrent d'un clic.
// - Publier ajoute le membre à l'annuaire « interpretes » (catégorie Alfamous du menu de l'en-tête).
// Modèle et règles : docs/MODELE-DONNEES.md, firestore.rules.
import { firebase, avecDelai } from './firebase.js';
import { session, surChangement, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, enrichir, dateCourte, initiale, messageErreur, TEXTE_MAX } from './commentaires-format.js';
import { ajouterLimite } from './limite.js';
import { signatureHtml } from './profil-outils.js';
import { idInterpretation, trierInterpretations, libelleBouton, lienFiche, MENTION_TANZIL } from './interpretations-outils.js';
import { blocRacinesReplie, afficherRacinesVerset } from './racines-verset.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>';
const nombres = new Map(); // cle → nombre d'interprétations Alfamous
const listes = new Map(); // cle → interprétations chargées (pour les actions)
const ouvertes = new Set(); // « cle|source » des interprétations dépliées par un clic (source = uid ou id Tanzil)
const brouillons = new Map();

// Sources fournies par app.js : textes de tanzil.net et source choisie dans l'en-tête.
let sources = { tanzil: () => [], texteTanzil: async () => new Map(), active: () => null };
export function definirSourcesInterpretations(s) { sources = { ...sources, ...s }; }

// ---------- Bouton sous le verset ----------
export function boutonInterpretations(cle) {
  return `<button type="button" class="bouton-int" data-int-cle="${echapper(cle)}" aria-expanded="false" aria-label="Interprétations du verset ${echapper(cle)}" title="Interprétations du verset : une par membre, elle couvre tout le verset">${ICONE}<span class="long">Interprétations</span><span class="court"></span></button>`;
}

function majBouton(b) {
  const n = nombres.get(b.dataset.intCle);
  const { long, court } = libelleBouton(n, b.getAttribute('aria-expanded') === 'true');
  b.classList.toggle('a-des', n > 0);
  b.querySelector('.long').textContent = long;
  b.querySelector('.court').textContent = court;
}
const majBoutons = (cle) => document.querySelectorAll(`.bouton-int[data-int-cle="${CSS.escape(cle)}"]`).forEach(majBouton);

const observateur = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entrees) => {
  for (const e of entrees) {
    if (!e.isIntersecting) continue;
    observateur.unobserve(e.target);
    compter(e.target.dataset.intCle);
  }
}, { rootMargin: '200px' }) : null;

async function compter(cle) {
  if (!nombres.has(cle)) {
    try {
      const { db, F } = await firebase();
      const q = F.query(F.collection(db, 'interpretations'), F.where('cle', '==', cle));
      nombres.set(cle, (await avecDelai(F.getCountFromServer(q))).data().count);
    } catch { return; }
  }
  majBoutons(cle);
}

function surveiller(racine) {
  racine.querySelectorAll('.bouton-int:not([data-vu])').forEach((b) => {
    b.dataset.vu = '1';
    if (observateur) observateur.observe(b); else compter(b.dataset.intCle);
  });
}

// ---------- Section ----------
const zoneDe = (b) => b.closest('.verset')?.querySelector(':scope > .interp');

async function basculer(b) {
  const carte = b.closest('.verset');
  const ouvert = b.getAttribute('aria-expanded') === 'true';
  if (ouvert) {
    zoneDe(b)?.remove();
    b.setAttribute('aria-expanded', 'false');
  } else {
    // Avant les commentaires s'ils sont ouverts : l'interprétation couvre le verset, les commentaires viennent après.
    const html = `<section class="interp" data-int-cle="${echapper(b.dataset.intCle)}"><p class="aide">Chargement…</p></section>`;
    const com = carte.querySelector(':scope > .commentaires');
    if (com) com.insertAdjacentHTML('beforebegin', html); else carte.insertAdjacentHTML('beforeend', html);
    b.setAttribute('aria-expanded', 'true');
    await charger(zoneDe(b));
  }
  majBouton(b);
}

async function charger(zone) {
  if (!zone) return;
  const cle = zone.dataset.intCle;
  try {
    const { db, F } = await firebase();
    const snap = await avecDelai(F.getDocsFromServer(F.query(F.collection(db, 'interpretations'), F.where('cle', '==', cle))));
    const liste = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (session.niveau >= 2) {
      await Promise.all(liste.map(async (c) => {
        const [prive, sig] = await Promise.all([
          c.masque ? F.getDoc(F.doc(db, `interpretations/${c.id}/prive/texte`)).catch(() => null) : null,
          F.getCountFromServer(F.collection(db, `interpretations/${c.id}/signalements`)).catch(() => null),
        ]);
        c.textePrive = prive?.data()?.texte;
        c.signalements = sig?.data().count || 0;
      }));
    }
    listes.set(cle, liste);
    nombres.set(cle, liste.length);
    await dessiner(zone, liste);
  } catch (e) {
    await dessiner(zone, null, messageErreur(e));
  }
  majBoutons(cle);
}

// Fiche du verset (page Tafsir, #/tafsir/2:255) : toutes les interprétations Alfamous sont dépliées ; celles de
// Tanzil restent repliées (décision de l'auteur), comme sous le verset.
const dansFiche = (zone) => !!zone.closest('.fiche-tafsir');

// Catégorie Tanzil : chaque texte de tanzil.net, ouvert s'il est choisi dans l'en-tête ou déplié par un clic.
async function blocTanzil(cle) {
  const active = sources.active();
  const liste = sources.tanzil();
  if (!liste.length) return '';
  const items = await Promise.all(liste.map(async (t) => {
    const ouvert = (active?.categorie === 'tanzil' && active.id === t.id) || ouvertes.has(`${cle}|${t.id}`);
    let texte = '';
    if (ouvert) { try { texte = (await sources.texteTanzil(t.id)).get(cle) || ''; } catch { texte = ''; } }
    return `<div class="interp-item tanzil${ouvert ? ' ouvert' : ''}">
      <button type="button" class="interp-nom" data-int-ouvrir="${echapper(t.id)}" aria-expanded="${ouvert}">${echapper(t.nom)} <span class="discret">(${echapper(t.langue)})</span></button>
      ${ouvert ? `<p class="com-texte">${texte ? echapper(texte) : '<span class="placeholder">Texte indisponible.</span>'}</p>` : ''}</div>`;
  }));
  return `<div class="interp-cat"><h4>Tanzil <span class="discret" title="Textes de tanzil.net, cités comme des interprétations de membres non vérifiés">· ${MENTION_TANZIL}</span></h4>${items.join('')}</div>`;
}

function itemAlfamous(c, cle, tout = false) {
  const n = session.niveau;
  const uid = session.utilisateur?.uid;
  const moi = uid && c.auteurUid === uid;
  const active = sources.active();
  const ouvert = tout || moi || (active?.categorie === 'alfamous' && active.uid === c.auteurUid) || ouvertes.has(`${cle}|${c.auteurUid}`);
  const acts = [];
  if (c.nbVersions > 1 && (!c.masque || n >= 2)) acts.push(`<button data-int-act="historique" data-id="${c.id}">Historique (${c.nbVersions} versions)</button>`);
  if (moi && !c.masque && n >= 1) acts.push(`<button data-int-act="modifier" data-id="${c.id}">Modifier</button>`);
  if (n === 1 && !moi && !c.masque) acts.push(`<button data-int-act="signaler" data-id="${c.id}">Signaler</button>`);
  if (n >= 2) acts.push(c.masque ? `<button data-int-act="demasquer" data-id="${c.id}">Démasquer</button>` : `<button data-int-act="masquer" data-id="${c.id}">Masquer</button>`);
  if (n >= 3) acts.push(`<button class="danger" data-int-act="supprimer" data-id="${c.id}">Supprimer définitivement</button>`);
  if (n >= 2 && c.signalements) acts.push(`<span class="signal">⚑ ${c.signalements} signalement${c.signalements > 1 ? 's' : ''}</span>`);

  let corps;
  if (c.masque && n < 2) corps = '<p class="com-texte placeholder">Interprétation masquée par un modérateur.</p>';
  else if (c.masque) corps = `<p class="com-texte barre">${enrichir(c.textePrive ?? '', lienRequete)}</p>
      <span class="bandeau-masque">Masquée par ${echapper(c.masque.parNom)} le ${dateCourte(c.masque.le)} — les autres ne voient que la mention « Interprétation masquée »</span>`;
  else corps = `<p class="com-texte">${enrichir(c.texte, lienRequete)}</p>`;

  if (!ouvert) {
    return `<div class="interp-item"><button type="button" class="interp-nom" data-int-ouvrir="${echapper(c.auteurUid)}" aria-expanded="false">${echapper(c.auteurNom)}</button></div>`;
  }
  return `<div class="com interp-item ouvert${c.masque ? ' masque' : ''}" data-id="${c.id}">
    <div class="avatar" aria-hidden="true">${echapper(initiale(c.auteurNom))}</div>
    <div class="com-corps">
      <div class="com-meta">${signatureHtml(c.auteurNom, c.auteurUid, 'auteur')}${moi ? '<span class="toi">vous</span>' : ''}
        <span>${dateCourte(c.creeLe)}</span>${c.nbVersions > 1 ? `<span title="Modifiée le ${dateCourte(c.modifieLe)}">· modifiée</span>` : ''}
        ${moi || tout ? '' : `<button type="button" class="lien-bouton interp-replier" data-int-replier="${echapper(c.auteurUid)}">replier</button>`}</div>
      ${corps}
      ${acts.length ? `<div class="com-actions">${acts.join('')}</div>` : ''}
    </div></div>`;
}

async function dessiner(zone, liste, erreur = null) {
  const cle = zone.dataset.intCle;
  const n = session.niveau;
  const uid = session.utilisateur?.uid;
  const active = sources.active();
  const tout = dansFiche(zone);
  const tanzil = await blocTanzil(cle);
  const triee = liste ? trierInterpretations(liste, uid, active?.categorie === 'alfamous' ? active.uid : null) : [];
  const aLaSienne = !!(uid && triee.some((c) => c.auteurUid === uid));

  const ecrire = aLaSienne || erreur ? ''
    : !session.utilisateur
      ? `<div class="ecrire connexion">Pour interpréter ce verset, connectez-vous avec un compte au courriel vérifié.<br>
          <button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
          <button type="button" class="btn" data-compte="inscription">Créer un compte</button></div>`
      : n < 1
        ? '<div class="ecrire connexion">Vérifiez votre courriel pour pouvoir écrire. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></div>'
        : `<form class="ecrire" data-int-form>
            <textarea name="texte" maxlength="${TEXTE_MAX}" required data-aide="interpretation" placeholder="Votre interprétation de tout le verset ${echapper(cle)}…">${echapper(brouillons.get(cle) || '')}</textarea>
            <div class="ecrire-bas"><span>Une seule par verset, modifiable ensuite · signée « ${echapper(session.nom)} »</span>
            <span><span data-compteur>${(brouillons.get(cle) || '').length}</span> / ${TEXTE_MAX.toLocaleString('fr-CA')}
            <button class="btn principal">Publier</button></span></div>
            <p class="form-msg" role="alert"></p>
          </form>`;

  const alfamous = erreur
    ? `<p class="aide erreur">Interprétations Alfamous indisponibles : ${echapper(erreur)}</p>`
    : triee.length ? triee.map((c) => itemAlfamous(c, cle, tout)).join('') : '<p class="aide">Aucune interprétation de membre pour l\'instant.</p>';

  // Racines du verset (6 déc. 2026) : bloc replié sous les interprétations, sauf dans la fiche Tafsir (qui a le sien).
  // Ouvert avant ce nouveau dessin : il le reste (et se recharge).
  const racinesOuvert = !!zone.querySelector(':scope > details.racines-verset[open]');
  zone.innerHTML = `<div class="com-entete"><h3>Interprétations</h3>
      <span class="discret">chacune couvre tout le verset${tout ? '' : ` · cliquez sur un nom pour la lire · <a href="${lienFiche(cle)}" class="interp-fiche" title="Onglet Tafsir : toutes les interprétations et les commentaires du verset">Fiche du verset</a>`}</span></div>
    ${tanzil}
    <div class="interp-cat"><h4>Alfamous <span class="discret">· membres${liste ? ` · ${liste.length}` : ''}</span></h4>${alfamous}${ecrire}</div>
    ${tout ? '' : blocRacinesReplie(cle, racinesOuvert)}`;
  if (racinesOuvert) afficherRacinesVerset(zone.querySelector(':scope > details.racines-verset'));
}

// ---------- Actions ----------
const trouver = (zone, id) => listes.get(zone.dataset.intCle)?.find((c) => c.id === id);
const avertir = (cle) => document.dispatchEvent(new CustomEvent('interpretation-publiee', { detail: { cle, uid: session.utilisateur?.uid } }));

// Publier : l'interprétation, l'entrée de l'annuaire des interprètes et le compteur de la limite, en un seul lot.
export async function publierInterpretation(cle, texte) {
  const { db, F } = await firebase();
  const uid = session.utilisateur.uid;
  const id = idInterpretation(cle, uid);
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `interpretations/${id}`), {
    cle, auteurUid: uid, auteurNom: session.nom, texte,
    creeLe: F.serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null,
  });
  lot.set(F.doc(db, `interpretes/${uid}`), { nom: session.nom, dernier: id, majLe: F.serverTimestamp() });
  await ajouterLimite(lot, db, F, session);
  await avecDelai(lot.commit());
  nombres.delete(cle);
  avertir(cle);
}

async function publier(form) {
  const zone = form.closest('.interp');
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  if (!texte) return;
  const bouton = form.querySelector('.principal');
  bouton.disabled = true; msg.textContent = '';
  try {
    await publierInterpretation(zone.dataset.intCle, texte);
    brouillons.delete(zone.dataset.intCle);
    await charger(zone);
  } catch (e) { msg.textContent = messageErreur(e); bouton.disabled = false; }
}

function formulaireModification(zone, c) {
  const el = zone.querySelector(`.com[data-id="${c.id}"] .com-corps`);
  el.querySelector('.com-texte').outerHTML = `<form class="ecrire" data-int-edition="${c.id}">
      <textarea name="texte" maxlength="${TEXTE_MAX}" required data-aide="interpretation">${echapper(c.texte)}</textarea>
      <div class="ecrire-bas"><span>L'ancienne version reste dans l'historique.</span>
      <span><button type="button" class="btn" data-int-act="annuler">Annuler</button> <button class="btn principal">Enregistrer</button></span></div>
      <p class="form-msg" role="alert"></p></form>`;
  el.querySelector('.com-actions')?.remove();
  el.querySelector('textarea').focus();
}

async function enregistrer(form) {
  const zone = form.closest('.interp');
  const c = trouver(zone, form.dataset.intEdition);
  const texte = form.texte.value.trim();
  const msg = form.querySelector('.form-msg');
  if (!texte || texte === c.texte) { await charger(zone); return; }
  try {
    const { db, F } = await firebase();
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `interpretations/${c.id}/versions/${c.nbVersions}`), { texte: c.texte, le: c.modifieLe ?? c.creeLe });
    lot.update(F.doc(db, `interpretations/${c.id}`), { texte, modifieLe: F.serverTimestamp(), nbVersions: c.nbVersions + 1 });
    await avecDelai(lot.commit());
    avertir(c.cle);
    await charger(zone);
  } catch (e) { msg.textContent = messageErreur(e); }
}

async function historique(c) {
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocs(F.collection(db, `interpretations/${c.id}/versions`)));
  const anciennes = snap.docs.map((d) => ({ n: Number(d.id), ...d.data() })).sort((a, b) => b.n - a.n);
  const actuelle = { n: c.nbVersions, texte: c.masque ? c.textePrive ?? '' : c.texte, le: c.modifieLe ?? c.creeLe };
  ouvrirFenetre(`<h2>Historique de l'interprétation</h2>
    <p class="aide">${echapper(c.auteurNom)} · verset ${echapper(c.cle)}</p>
    ${[actuelle, ...anciennes].map((v, i) => `<div class="version${i === 0 ? ' actuelle' : ''}">
      <small>Version ${v.n} · ${dateCourte(v.le)}${i === 0 ? ' · affichée' : ''}</small>${enrichir(v.texte, lienRequete)}</div>`).join('')}
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
}

async function masquer(c) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.set(F.doc(db, `interpretations/${c.id}/prive/texte`), { texte: c.texte });
  lot.update(F.doc(db, `interpretations/${c.id}`), { texte: '', masque: { par: session.utilisateur.uid, parNom: session.nom, le: F.serverTimestamp() } });
  await avecDelai(lot.commit());
}

async function demasquer(c) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  lot.delete(F.doc(db, `interpretations/${c.id}/prive/texte`));
  lot.update(F.doc(db, `interpretations/${c.id}`), { texte: c.textePrive, masque: null });
  await avecDelai(lot.commit());
}

function confirmerSuppression(c) {
  ouvrirFenetre(`<h2>Supprimer définitivement ?</h2>
    <p>L'interprétation de <b>${echapper(c.auteurNom)}</b> sur ${echapper(c.cle)}, son historique et ses signalements seront effacés.
      Cette action ne peut pas être annulée.</p>
    <p class="aide">Pour la retirer de façon réversible, utilisez plutôt « Masquer ».</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn danger-plein" data-int-confirmer="supprimer" data-id="${c.id}">Supprimer</button></div>`);
}

async function supprimer(id) {
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  for (const sous of ['versions', 'signalements', 'prive']) {
    const snap = await F.getDocs(F.collection(db, `interpretations/${id}/${sous}`));
    snap.docs.forEach((d) => lot.delete(d.ref));
  }
  lot.delete(F.doc(db, `interpretations/${id}`));
  await avecDelai(lot.commit());
}

function formulaireSignalement(c) {
  ouvrirFenetre(`<h2>Signaler cette interprétation</h2>
    <p>Le signalement va aux modérateurs, qui décident de la masquer ou non. L'auteur n'est pas prévenu.</p>
    <form data-int-signal="${c.id}">
      <label>Motif (facultatif)<textarea name="motif" maxlength="500" rows="3"></textarea></label>
      <p class="form-msg" role="alert"></p>
      <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Signaler</button></div>
    </form>`);
}

async function signaler(form) {
  const msg = form.querySelector('.form-msg');
  try {
    const { db, F } = await firebase();
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `interpretations/${form.dataset.intSignal}/signalements/${session.utilisateur.uid}`),
      { motif: form.motif.value.trim(), le: F.serverTimestamp() });
    await ajouterLimite(lot, db, F, session);
    await avecDelai(lot.commit());
    ouvrirFenetre('<h2>Merci</h2><p>Le signalement a été transmis aux modérateurs.</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>');
  } catch (e) {
    msg.textContent = e?.code === 'permission-denied' ? 'Vous avez déjà signalé cette interprétation.' : messageErreur(e);
  }
}

let zoneActive = null;

// Sections ouvertes redessinées (changement de source dans l'en-tête, connexion…).
export function redessinerInterpretations() {
  document.querySelectorAll('.interp[data-int-cle]').forEach((z) => {
    const liste = listes.get(z.dataset.intCle);
    if (liste) dessiner(z, liste); else charger(z);
  });
}

export function initInterpretations(contenu) {
  surveiller(contenu);
  new MutationObserver(() => surveiller(contenu)).observe(contenu, { childList: true, subtree: true });

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('.bouton-int');
    if (b) { basculer(b); return; }
    const ouvrir = e.target.closest('[data-int-ouvrir], [data-int-replier]');
    if (ouvrir) {
      const zone = ouvrir.closest('.interp');
      const k = `${zone.dataset.intCle}|${ouvrir.dataset.intOuvrir ?? ouvrir.dataset.intReplier}`;
      if (ouvrir.dataset.intReplier !== undefined || ouvrir.getAttribute('aria-expanded') === 'true') ouvertes.delete(k); else ouvertes.add(k);
      const liste = listes.get(zone.dataset.intCle);
      await dessiner(zone, liste ?? null, liste ? null : 'chargement impossible');
      return;
    }
    const conf = e.target.closest('[data-int-confirmer]');
    if (conf) {
      conf.disabled = true;
      try { await supprimer(conf.dataset.id); fermerFenetre(); if (zoneActive) { nombres.delete(zoneActive.dataset.intCle); avertir(zoneActive.dataset.intCle); await charger(zoneActive); } }
      catch (err) { conf.closest('dialog').querySelector('.form-msg').textContent = messageErreur(err); conf.disabled = false; }
      return;
    }
    const a = e.target.closest('[data-int-act]');
    if (!a) return;
    const zone = a.closest('.interp');
    if (a.dataset.intAct === 'annuler') { await charger(zone); return; }
    const c = trouver(zone, a.dataset.id);
    if (!c) return;
    zoneActive = zone;
    try {
      switch (a.dataset.intAct) {
        case 'modifier': return formulaireModification(zone, c);
        case 'historique': return await historique(c);
        case 'signaler': return formulaireSignalement(c);
        case 'supprimer': return confirmerSuppression(c);
        case 'masquer': a.disabled = true; await masquer(c); avertir(c.cle); return await charger(zone);
        case 'demasquer': a.disabled = true; await demasquer(c); avertir(c.cle); return await charger(zone);
      }
    } catch (err) { a.disabled = false; ouvrirFenetre(`<h2>Action impossible</h2><p>${echapper(messageErreur(err))}</p><div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`); }
  });

  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.matches('[data-int-form]')) { e.preventDefault(); publier(f); }
    else if (f.matches('[data-int-edition]')) { e.preventDefault(); enregistrer(f); }
    else if (f.matches('[data-int-signal]')) { e.preventDefault(); signaler(f); }
  });

  document.addEventListener('input', (e) => {
    const form = e.target.closest('[data-int-form]');
    if (!form) return;
    brouillons.set(form.closest('.interp').dataset.intCle, e.target.value);
    form.querySelector('[data-compteur]').textContent = e.target.value.length;
  });

  surChangement(() => document.querySelectorAll('.interp[data-int-cle]').forEach(charger));
}
