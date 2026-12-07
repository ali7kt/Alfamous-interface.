// Onglet « Membres » (admins seulement ; maquette acceptée le 23 nov. 2026 : docs/maquettes/membres.html).
// Route : #/membres. Liste des inscrits, nombres de contributions, changement de niveau avec confirmation, journal.
// Noms précédents de chaque membre et journal des changements de nom (maquette docs/maquettes/mon-compte.html).
// Tout passe par les Cloud Functions « membres » et « changerNiveau » (functions/index.js), qui vérifient que
// l'appelant est admin : la liste des comptes et le niveau ne sont jamais lisibles ni modifiables autrement.
import { firebase } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { plages, surlignerDans } from './surligner.js';
import { compteFiltre } from './aides.js';
import { avis } from './avis.js';

const NIVEAUX = ['0 · bloqué', '1 · membre', '2 · modérateur', '3 · admin'];
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const date = (ms) => (ms ? new Date(ms).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const dateHeure = (ms) => (ms ? new Date(ms).toLocaleString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const nb = (n) => (n === null || n === undefined ? '?' : n);

let donnees = null; // { membres, journal }
let filtre = 'tous';
let saisie = '';

async function appeler(nom, data) {
  const { fonctions, Fn } = await firebase();
  return (await Fn.httpsCallable(fonctions, nom, { timeout: 60000 })(data)).data;
}

// Filtre texte : nom, anciens noms, courriel et niveau, sans majuscules ni accents ni voyelles arabes (surligner.js).
const anciensNoms = (m) => (m.anciens || []).map((a) => a.nom).join(', ');
function filtrer(liste) {
  const q = saisie.trim();
  return liste.filter((m) => (!q || plages(`${m.nom || ''} ${anciensNoms(m)} ${m.courriel || ''} ${NIVEAUX[m.niveau] || ''}`, q).length > 0)
    && (filtre === 'tous' || (filtre === 'admins' && m.niveau === 3) || (filtre === 'modos' && m.niveau === 2)
      || (filtre === 'bloques' && m.bloque) || (filtre === 'nonverifies' && !m.verifie) || (filtre === 'everyayah' && m.everyayah)));
}

function celluleNiveau(m) {
  if (m.uid === session.utilisateur?.uid) return `<span title="Vous ne pouvez pas changer votre propre niveau">${NIVEAUX[m.niveau]}</span>`;
  if (!m.verifie) return '<span class="aide" title="Le niveau 1 arrive tout seul quand le courriel est vérifié">0 · en attente</span>';
  return `<select data-membre="${echapper(m.uid)}" aria-label="Niveau de ${echapper(m.nom || m.courriel)}">
    ${NIVEAUX.map((l, i) => `<option value="${i}"${i === m.niveau ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
}

const ligneMembre = (m) => `<tr class="${m.bloque ? 'bloque' : ''}">
        <td data-l="Membre"><span class="nom">${echapper(m.nom || '(sans nom)')}</span>${m.uid === session.utilisateur?.uid ? ' <span class="toi">vous</span>' : ''}${m.anciens?.length
          ? `<span class="anciens-noms" title="${echapper(m.anciens.map((a) => `${a.nom}${a.jusqua ? ` jusqu'au ${date(a.jusqua)}` : ''}`).join(' · '))}">anciennement : ${echapper(anciensNoms(m))}</span>` : ''}<span class="courriel">${echapper(m.courriel)}</span></td>
        <td data-l="Vérifié">${m.verifie ? '<span class="pastille ok">vérifié</span>' : '<span class="pastille non">non vérifié</span>'}</td>
        <td data-l="Inscrit le" class="date">${date(m.creeLe)}</td>
        <td data-l="Connexion" class="date">${date(m.vuLe)}</td>
        <td data-l="Commentaires" class="nombre" title="${nb(m.commentaires)} commentaire(s) de versets + ${nb(m.definitions)} interprétation(s) du lexique">${m.commentaires === null || m.definitions === null ? '?' : m.commentaires + m.definitions}</td>
        <td data-l="Forum" class="nombre" title="${nb(m.fils)} fil(s) publié(s) + ${nb(m.reponses)} réponse(s)">${m.fils === null || m.reponses === null ? '?' : m.fils + m.reponses}</td>
        <td data-l="EveryAyah" class="col-ea">${m.verifie
          ? `<input type="checkbox" data-everyayah="${echapper(m.uid)}"${m.everyayah ? ' checked' : ''} aria-label="${echapper(m.nom || m.courriel)} : lire la récitation depuis EveryAyah" title="Lire la récitation depuis EveryAyah">`
          : '<input type="checkbox" disabled title="Possible après la vérification du courriel" aria-label="Possible après la vérification du courriel">'}</td>
        <td data-l="Niveau" class="col-niveau">${celluleNiveau(m)}</td></tr>`;

// Seul le tableau est redessiné pendant la frappe : le champ garde le focus (et le clavier arabe reste ouvert).
function dessinerListe(contenu) {
  const { membres } = donnees;
  const liste = filtrer(membres);
  compteFiltre(contenu.querySelector('#filtre-membres'), liste.length, membres.length);
  const corps = contenu.querySelector('table.membres tbody');
  corps.innerHTML = liste.map(ligneMembre).join('') || '<tr><td colspan="8" class="vide">Aucun membre ne correspond.</td></tr>';
  corps.querySelectorAll('.nom, .anciens-noms, .courriel').forEach((el) => surlignerDans(el, saisie.trim()));
}

function dessiner(contenu) {
  const { membres, journal, journalNoms = [] } = donnees;
  const n = (k) => membres.filter((m) => m.niveau === k && m.verifie).length;
  contenu.innerHTML = `<div class="titre"><h1>Membres</h1>
      <span class="resume">${pluriel(membres.length, 'inscrit')} · ${pluriel(n(3), 'admin')} · ${pluriel(n(2), 'modérateur')} · ${pluriel(membres.filter((m) => m.everyayah).length, 'lecteur')} EveryAyah · plus récents en premier</span></div>
    <div class="barre-outils">
      <input id="filtre-membres" class="art-recherche" type="search" dir="auto" autocomplete="off" spellcheck="false" data-aide="filtre-membres" placeholder="Filtrer les membres…" value="${echapper(saisie)}" aria-label="Filtrer les membres">
      <button type="button" class="btn" data-membres="recharger">Actualiser</button>
    </div>
    <div class="barre-outils"><div class="filtres">${[['tous', 'Tous'], ['admins', 'Admins'], ['modos', 'Modérateurs'], ['bloques', 'Bloqués'], ['nonverifies', 'Courriel non vérifié'], ['everyayah', 'EveryAyah']]
      .map(([k, l]) => `<button type="button" data-filtre-membres="${k}" class="${filtre === k ? 'actif' : ''}">${l}</button>`).join('')}</div></div>
    <table class="membres">
      <thead><tr><th>Membre</th><th>Courriel vérifié</th><th>Inscrit le</th><th>Dernière connexion</th>
        <th title="Commentaires de versets + interprétations du lexique">Commentaires</th><th title="Fils publiés + réponses">Forum</th><th title="Lire la récitation depuis EveryAyah">EveryAyah</th><th>Niveau</th></tr></thead>
      <tbody></tbody></table>
    <section class="panneau journal-niveaux"><h2>Journal des changements de niveau et de permission</h2>
      ${journal.length ? journal.map((j) => `<p>${dateHeure(j.le)} · <b>${echapper(j.parNom)}</b> : ${echapper(j.cibleNom)} ${j.permission === 'everyayah'
        ? `· EveryAyah <b>${j.apres ? 'autorisé' : 'retiré'}</b>` : `${NIVEAUX[j.avant] ?? j.avant} → <b>${NIVEAUX[j.apres] ?? j.apres}</b>`}</p>`).join('')
        : '<p>Aucun changement pour l\'instant.</p>'}</section>
    <section class="panneau journal-niveaux"><h2>Journal des changements de nom</h2>
      ${journalNoms.length ? journalNoms.map((j) => `<p>${dateHeure(j.le)} · ${echapper(j.avant)} → <b>${echapper(j.apres)}</b></p>`).join('')
        : '<p>Aucun changement de nom pour l\'instant.</p>'}</section>`;
  contenu.querySelector('#filtre-membres').addEventListener('input', (e) => { saisie = e.target.value; dessinerListe(contenu); });
  dessinerListe(contenu);
}

function confirmer(m, apres) {
  const nom = `<b>${echapper(m.nom || m.courriel)}</b>`;
  const quoi = apres === 0 ? `Bloquer ${nom} ? Il pourra encore lire, mais plus rien écrire ; ses sessions seront fermées. Ses contenus déjà publiés restent (à masquer à part si besoin).`
    : apres === 3 ? `Nommer ${nom} admin ? Il pourra tout supprimer et changer les niveaux des autres membres.`
      : apres === 2 ? `Nommer ${nom} modérateur ? Il pourra masquer les contenus et voir les signalements.`
        : `Remettre ${nom} simple membre ?`;
  ouvrirFenetre(`<h2>Changer le niveau</h2><p>${quoi}</p>
    <p class="aide">${NIVEAUX[m.niveau]} → ${NIVEAUX[apres]} · pris en compte au prochain rechargement de sa page.</p>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button>
      <button type="button" class="btn ${apres === 0 ? 'danger-plein' : 'principal'}" data-membres-confirmer="${echapper(m.uid)}" data-niveau="${apres}">Confirmer</button></div>`);
}

async function charger(contenu) {
  contenu.innerHTML = '<p class="message">Chargement des membres…</p>';
  try {
    donnees = await appeler('membres');
    dessiner(contenu);
  } catch (e) {
    contenu.innerHTML = `<p class="message erreur">Liste des membres indisponible : ${echapper(messageErreur(e))}</p>`;
  }
}

export async function routeMembres(contenu) {
  if (location.hash !== '#/membres') return false;
  document.title = 'Membres — Alfamous';
  if (!session.pret) { contenu.innerHTML = '<p class="message">Chargement…</p>'; return true; }
  if (session.niveau < 3) { contenu.innerHTML = '<p class="message">Réservé aux admins.</p>'; return true; }
  await charger(contenu);
  return true;
}

export function initMembres(contenu) {
  contenu.addEventListener('click', (e) => {
    const f = e.target.closest('[data-filtre-membres]');
    if (f && donnees) { filtre = f.dataset.filtreMembres; dessiner(contenu); return; }
    if (e.target.closest('[data-membres="recharger"]')) charger(contenu);
  });
  contenu.addEventListener('change', async (e) => {
    // Case EveryAyah : enregistrée tout de suite (sans confirmation), journal rechargé ; en cas d'échec, la case revient.
    const c = e.target.closest('input[data-everyayah]');
    if (c && donnees) {
      const m = donnees.membres.find((x) => x.uid === c.dataset.everyayah);
      c.disabled = true;
      try {
        await appeler('changerEveryayah', { uid: m.uid, oui: c.checked });
        await charger(contenu);
        if (m.uid === session.utilisateur?.uid) avis('Votre permission EveryAyah sera prise en compte au prochain rechargement de la page.', { duree: 10000 });
      } catch (err) {
        c.checked = !c.checked;
        c.disabled = false;
        avis(`Permission EveryAyah non enregistrée : ${messageErreur(err)}`, { duree: 12000 });
      }
      return;
    }
    const s = e.target.closest('select[data-membre]');
    if (!s || !donnees) return;
    const m = donnees.membres.find((x) => x.uid === s.dataset.membre);
    const apres = Number(s.value);
    s.value = String(m.niveau); // le menu ne change qu'après confirmation
    if (apres !== m.niveau) confirmer(m, apres);
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-membres-confirmer]');
    if (!b) return;
    const msg = b.closest('dialog')?.querySelector('.form-msg');
    b.disabled = true;
    try {
      await appeler('changerNiveau', { uid: b.dataset.membresConfirmer, niveau: Number(b.dataset.niveau) });
      fermerFenetre();
      await charger(contenu);
    } catch (err) {
      if (msg) msg.textContent = messageErreur(err);
      b.disabled = false;
    }
  });
}
