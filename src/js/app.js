// Alfamous1 — interface de lecture et de recherche ; comptes et commentaires (phase 2) ;
// lexique, historique des recherches et copie de versets (phase 3) ; onglet Articles.
import * as D from './donnees.js';
import {
  analyserRequete, chercherMots, chercherLatin, chercherRacines, amisRacine, trierAmis,
  declinaisons, statistiquesRacines, repartitionParSourate,
} from './recherche.js';
import { NOMS_SOURATES, filtrerSourates } from './sourates.js';
import { initCompte, surChangement, session } from './compte.js';
import { analyserTerme } from './banque-voix-outils.js';
import { initNotes, routeNotes, menuNotes } from './notes.js';
import { initCommentaires, boutonCommentaires, textesCommentairesVersets } from './commentaires.js';
import { initInterpretations, boutonInterpretations, definirSourcesInterpretations, redessinerInterpretations } from './interpretations.js';
import { optionsMenu, sourceDe, carteInterpretations, CATEGORIES } from './interpretations-outils.js';
import { firebase, avecDelai, lireDocs, reglageConnexion, CLE_REGLAGE, REGLAGE_DEFAUT } from './firebase.js';
import { avis } from './avis.js';
import { routeLexique, initLexique, encadreLexique, clesLexique } from './lexique.js';
import { routeTafsir, definirRenduVerset } from './tafsir.js';
import { routeSons, initSons } from './sons.js';
import { vueClavierParlant } from './clavier-parlant.js';
import { fenetreSerie } from './serie-voix.js';
import { initApprendre, routeApprendre } from './apprendre.js';
import { initSelectionVoix } from './selection-voix.js';
import { initHistorique, noterRecherche } from './historique.js';
import { initSelection, caseChoisir } from './selection.js';
import { routeMembres, initMembres } from './membres.js';
import { routeProfil, estRouteProfil } from './profil.js';
import { routeMoi, estRouteMoi } from './moi.js';
import { initNotifications, routeNotifications } from './notifications.js';
import { initNavigation } from './navigation.js';
import { initMentions } from './mentions.js';
import { routeArticles } from './articles.js';
import { routeTemoignages } from './temoignages.js';
import { routeBiblio } from './biblio.js';
import { routeContact, compterNonLus, COURRIEL_CONTACT } from './contact.js';
import { surlignerDans, effacerSurlignage, plierDigrammes } from './surligner.js';
import { estArabe } from './arabe.js';
import { initArticlesLiens } from './articles-liens.js';
import { initLecteur, boutonEcouter } from './lecteur.js';
import { initRecitation } from './recitation-source.js';
import { initRecitationCompte } from './recitation.js';
import { versetVoisin } from './lecteur-outils.js';
import { initChamps } from './champs.js';
import { initHorsLigne, estInstallee, peutInstaller, installer, coranGarde, garderLeCoran, surChangementHorsLigne } from './hors-ligne.js';
import { etatGarde, garderTextes, garderImages, initGardeCommunaute } from './garder-communaute.js';
import { initFileAttente } from './file-attente.js';
import { messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { initClics, compter, compteurHtml, chargerPalmares } from './clics.js';
import { cleRecherche, versetsComptes, requeteDeCle, abreger, libelleCompteur } from './clics-outils.js';
import { ampouleTitre } from './aides-outils.js';
import { initSite } from './site.js';

const $ = (sel, racine = document) => racine.querySelector(sel);
const contenu = $('#contenu');
const fiche = $('#fiche-mot');
const PAR_PAGE = 50;

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const nomSourate = (s) => NOMS_SOURATES[s - 1] || ['', ''];
const pluriel = (n, mot) => `${n.toLocaleString('fr-CA')} ${mot}${n > 1 ? 's' : ''}`;

const preferences = {
  lire(cle, defaut) { try { return localStorage.getItem(cle) ?? defaut; } catch { return defaut; } },
  ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); } catch { /* navigation privée */ } },
};

// Interprétation choisie dans l'en-tête (catégorie Tanzil ou Alfamous), montrée et cherchée avec le latin :
// { valeur, categorie: 'tanzil' | 'alfamous', id?, uid?, nom, carte: Map « s:v » → texte }.
let traductionActive = null;
let nbVersets = []; // nombre de versets par sourate (index = numéro de sourate)

// Verset voisin (précédent : sens = -1, suivant : sens = 1), en passant d'une sourate à l'autre.
const voisin = (s, v, sens) => versetVoisin(nbVersets, s, v, sens);
// Changement de page demandé par la lecture audio (la page suit la sourate) : pas noté dans l'historique.
let sansHistorique = false;
const ICONE_HAUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const ICONE_BAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const options = () => ({
  motEntier: $('#mot-entier').checked,
  contigus: $('#contigus').checked,
});
const ICONE_TR = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 18 8.5 6 13 18M5.7 14h5.6M15 18v-6.5a2.5 2.5 0 0 1 5 0V18M15 14.5h5"/></svg>';

// ---------- Liste de versets ----------
// items : [{ s, v, positions?, positionsTrad?, nbCommentaires?, latin? }]
async function afficherVersets(items, { titre, resume, avant = '', surligner = true, cible = null, vide = 'Aucun verset ne correspond.' }) {
  const zone = cible || contenu;
  if (!cible) zone.innerHTML = `<div class="titre">${titre}<span class="resume">${resume || ''}</span></div>${avant}`;
  zone.insertAdjacentHTML('beforeend', '<div class="liste"></div>');
  const liste = zone.querySelector('.liste:last-of-type');
  if (!items.length) { liste.innerHTML = `<p class="message">${vide}</p>`; return; }
  let affiches = 0;
  const suite = async () => {
    const lot = items.slice(affiches, affiches + PAR_PAGE);
    affiches += lot.length;
    const sourates = [...new Set(lot.map((x) => x.s))];
    const [textes, motsS] = await Promise.all([
      Promise.all(sourates.map(D.texte)),
      Promise.all(sourates.map((s) => D.motsSiPossible(s))),
    ]);
    const parS = new Map(sourates.map((s, i) => [s, { t: textes[i], m: motsS[i] }]));
    liste.insertAdjacentHTML('beforeend', lot.map((it) => {
      const { t, m } = parS.get(it.s);
      const x = t.versets.find((y) => y.v === it.v);
      return x ? carteVerset(it.s, x, m?.versets[it.v], surligner ? it : null) : '';
    }).join(''));
    zone.querySelector('.plus')?.remove();
    if (affiches < items.length) {
      liste.insertAdjacentHTML('afterend', `<button class="plus">Afficher ${Math.min(PAR_PAGE, items.length - affiches)} versets de plus (${items.length - affiches} restants)</button>`);
      zone.querySelector('.plus').onclick = suite;
    }
  };
  await suite();
}

function surlignerMots(texte, positions, attributs = () => '') {
  const set = new Set(positions || []);
  return texte.split(/\s+/).map((w, i) => `<span class="mot${set.has(i) ? ' surligne' : ''}"${attributs(i)}>${echapper(w)}</span>`).join(' ');
}

function boutonsVoisins(s, v) {
  const avant = voisin(s, v, -1); const apres = voisin(s, v, 1);
  const bouton = (cible, sens, icone, libelle) => (cible
    ? `<button type="button" class="voisin" data-voisin="${sens}" title="Afficher le verset ${libelle} (${cible.join(':')})" aria-label="Afficher le verset ${libelle} ${cible.join(':')}">${sens < 0 ? icone : ''}<span>${cible.join(':')}</span>${sens > 0 ? icone : ''}</button>`
    : '');
  return `<div class="voisins">${bouton(avant, -1, ICONE_HAUT, 'précédent')}${bouton(apres, 1, ICONE_BAS, 'suivant')}</div>`;
}

// resultat (recherche) : { positions } en arabe ou en lettres latines (les mots de la translittération sont
// alignés sur ceux du texte arabe) ; recherche latine : aussi { positionsTrad, nbCommentaires, latin: true }.
// La translittération est masquée par défaut (bouton « Aa » par verset), sauf quand elle contient le mot cherché.
// L'interprétation choisie dans l'en-tête est affichée sous le bouton « Interprétations » ;
// elle n'apparaît dans la carte que si elle contient le mot cherché.
function carteVerset(s, x, motsVerset, resultat, contexte = false) {
  const nbMots = x.ar.split(/\s+/).length;
  const cliquable = motsVerset && motsVerset.length === nbMots;
  const pos = resultat?.positions?.length ? resultat.positions : null;
  const ar = surlignerMots(x.ar, pos, (i) => (cliquable ? ` tabindex="0" data-ref="${s}:${x.v}:${i}"` : ''));
  const trVisible = !!(resultat?.latin && pos);
  const trad = traductionActive?.carte.get(`${s}:${x.v}`);
  const tradTrouvee = resultat?.positionsTrad?.length && trad;
  const sources = resultat?.latin ? [
    pos ? 'translittération' : null,
    tradTrouvee ? `interprétation ${CATEGORIES[traductionActive.categorie]} (${echapper(traductionActive.nom)})` : null,
    resultat.nbCommentaires ? pluriel(resultat.nbCommentaires, 'commentaire') + ' Alfamous' : null,
  ].filter(Boolean) : [];
  return `<article class="verset${contexte ? ' contexte' : ''}${trVisible ? ' tr-visible' : ''}" data-cle="${s}:${x.v}">
    <div class="verset-entete"><span class="ref-groupe"><a class="ref" href="${lienRequete(`${s}:${x.v}`)}">${s}:${x.v}</a>${boutonEcouter(s, x.v)}<button type="button" class="bouton-tr" data-tr aria-pressed="${trVisible}" aria-label="${trVisible ? 'Masquer' : 'Afficher'} la translittération du verset ${s}:${x.v}" title="Translittération">${ICONE_TR}</button><a class="bouton-tr bouton-mam" href="#/apprendre/4?v=${s}:${x.v}&lire=mots" title="Lire mot à mot (Apprendre)" aria-label="Lire le verset ${s}:${x.v} mot à mot"><span class="emoji-sombre" aria-hidden="true">🎓</span></a></span><span class="verset-infos">${compteurHtml(`verset:${s}:${x.v}`)}<span>${echapper(nomSourate(s)[1])} · page ${x.page ?? '?'}</span>${caseChoisir(`${s}:${x.v}`)}</span></div>
    <p class="ar" lang="ar">${ar}</p>
    <p class="tr">${resultat?.latin && pos ? surlignerMots(x.tr, pos) : echapper(x.tr)}</p>
    ${tradTrouvee ? `<p class="trad"><span class="trad-source" title="Interprétation choisie dans l'en-tête">${echapper(traductionActive.nom)} (${CATEGORIES[traductionActive.categorie]})</span> ${surlignerMots(trad, resultat.positionsTrad)}</p>` : ''}
    ${sources.length ? `<p class="trouve-dans">Trouvé dans : ${sources.join(' · ')}</p>` : ''}
    <div class="verset-pied">${nbVersets.length ? boutonsVoisins(s, x.v) : '<span></span>'}<span class="pied-boutons">${boutonInterpretations(`${s}:${x.v}`)}${boutonCommentaires(`${s}:${x.v}`)}</span></div>
  </article>`;
}

// Afficher ou masquer la translittération d'un verset.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tr]');
  if (!b) return;
  const carte = b.closest('.verset');
  const visible = carte.classList.toggle('tr-visible');
  b.setAttribute('aria-pressed', String(visible));
  b.setAttribute('aria-label', `${visible ? 'Masquer' : 'Afficher'} la translittération du verset ${carte.dataset.cle}`);
});

// Afficher le verset précédent ou suivant juste au-dessus ou au-dessous de la carte.
contenu.addEventListener('click', async (e) => {
  const bouton = e.target.closest('[data-voisin]');
  if (!bouton) return;
  const carte = bouton.closest('.verset');
  const [s, v] = carte.dataset.cle.split(':').map(Number);
  const sens = Number(bouton.dataset.voisin);
  const cible = voisin(s, v, sens);
  if (!cible) return;
  const cle = cible.join(':');
  const adjacente = sens < 0 ? carte.previousElementSibling : carte.nextElementSibling;
  if (adjacente?.dataset?.cle === cle) { adjacente.classList.remove('eclair'); void adjacente.offsetWidth; adjacente.classList.add('eclair'); return; }
  bouton.disabled = true;
  try {
    const [t, m] = await Promise.all([D.texte(cible[0]), D.motsSiPossible(cible[0])]);
    const x = t.versets.find((y) => y.v === cible[1]);
    carte.insertAdjacentHTML(sens < 0 ? 'beforebegin' : 'afterend', carteVerset(cible[0], x, m?.versets[cible[1]], null, true));
    const nouvelle = sens < 0 ? carte.previousElementSibling : carte.nextElementSibling;
    nouvelle.classList.add('eclair');
    if (sens < 0) nouvelle.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } finally { bouton.disabled = false; }
});

// ---------- Fiche d'un mot (au clic) ----------
async function ouvrirFiche(ref) {
  const [s, v, i] = ref.split(':').map(Number);
  const [m, t] = await Promise.all([D.mots(s), D.texte(s)]);
  const w = m.versets[v]?.[i];
  if (!w) return;
  const [tr, racineMot, ar, sens] = w;
  const racine = t.versets.find((x) => x.v === v)?.racines[i] || racineMot;
  // 🔊 / 🎙 sur le mot et sur chacune de ses syllabes (selection-voix.js : data-terme-act).
  const membre = !!session.utilisateur && session.niveau >= 1;
  const boutons = (terme) => `<button type="button" class="voix-jouer" data-terme-act="ecouter" data-terme="${echapper(terme)}" data-langue="ar" aria-label="Écouter ${echapper(terme)}">🔊</button>${membre ? `<button type="button" class="voix-jouer" data-terme-act="enregistrer" data-terme="${echapper(terme)}" aria-label="Enregistrer ${echapper(terme)}">🎙</button>` : ''}`;
  const syl = analyserTerme(ar).syllabes;
  fiche.innerHTML = `<button class="fermer" aria-label="Fermer">×</button>
    <p class="fiche-mot-tete"><span class="ar" lang="ar">${echapper(ar)}</span> ${boutons(ar)}</p>
    <dl>
      <dt>Lecture</dt><dd><em>${echapper(tr)}</em></dd>
      <dt>Racine</dt><dd><a href="${lienRequete(`r:${racine}`)}" lang="ar" class="ar lien-racine">${echapper(racine)}</a></dd>
      <dt>Sens</dt><dd>${echapper(sens) || '—'}</dd>
      ${syl.length > 1 ? `<dt>Syllabes</dt><dd class="fiche-syllabes">${syl.map((x) => `<span class="syl-puce"><span class="ar" lang="ar">${echapper(x)}</span>${boutons(x)}</span>`).join('')}</dd>` : ''}
      <dt>Position</dt><dd>${s}:${v}, mot ${i + 1}</dd>
    </dl>
    <p class="lex-fiche" hidden></p>
    <p class="fiche-actions"><a href="${lienRequete(`m:${ar}`)}?v=${s}:${v}">Chercher ce mot</a> <span class="discret">(la liste s'ouvre sur ce verset)</span>
      · <a href="#/apprendre/4?v=${s}:${v}&lire=mots">🎓 Lire ce verset mot à mot</a></p>`;
  fiche.hidden = false;
  compter(`verset:${s}:${v}`); // journal des clics : cliquer un mot du verset, c'est consulter le verset
  encadreLexique($('.lex-fiche', fiche), racine, { court: true });
  $('.fermer', fiche).onclick = () => { fiche.hidden = true; };
}
// Simple clic sur un mot : sa fiche, après un court délai ; un double-clic l'annule (il sélectionne le mot et ouvre le
// menu des termes, selection-voix.js).
let ficheEnAttente = null;
contenu.addEventListener('click', (e) => {
  const el = e.target.closest('.mot[data-ref]');
  if (!el) return;
  clearTimeout(ficheEnAttente);
  if (e.detail >= 2) return;
  ficheEnAttente = setTimeout(() => ouvrirFiche(el.dataset.ref), 260);
});
document.addEventListener('fiche-mot', (e) => { if (e.detail?.ref) ouvrirFiche(e.detail.ref); });
contenu.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const el = e.target.closest('.mot[data-ref]'); if (el) ouvrirFiche(el.dataset.ref); } });
fiche.addEventListener('click', (e) => { if (e.target.closest('a')) fiche.hidden = true; });
// Les boutons 🔊 / 🎙 de la fiche ne la ferment pas (ils sont gérés par selection-voix.js).
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fiche.hidden = true; });

// ---------- Vues simples ----------
async function vueAccueil() {
  const liste = await D.sourates();
  // Les explications et exemples de saisie sont dans l'onglet Aide (#/aide) : l'accueil montre les sourates,
  // avec un champ pour les filtrer (numéro, nom en lettres latines ou en arabe).
  contenu.innerHTML = `<div class="filtre-sourates-ligne">
      <input class="filtre-sourates" type="search" dir="auto" autocomplete="off" spellcheck="false" data-aide="filtre-sourates"
        placeholder="Chercher une sourate…" aria-label="Chercher une sourate (numéro ou nom)">
    </div>
    <div class="grille-sourates">${liste.map((x) => `<a href="${lienRequete(String(x.n))}" data-n="${x.n}">
      <span class="n">${x.n}</span><span>${echapper(nomSourate(x.n)[1])}</span><span class="ar" lang="ar">${echapper(nomSourate(x.n)[0])}</span></a>`).join('')}</div>
    <p class="message" data-aucune-sourate hidden>Aucune sourate ne correspond.</p>`;
  const champ = $('.filtre-sourates', contenu);
  const liens = [...contenu.querySelectorAll('.grille-sourates [data-n]')];
  compteFiltre(champ, liste.length, liste.length);
  // Filtrer sans redessiner : le champ garde le focus (et le clavier arabe reste ouvert).
  champ.addEventListener('input', () => {
    const gardees = new Set(filtrerSourates(champ.value));
    for (const a of liens) a.hidden = !gardees.has(Number(a.dataset.n));
    // Surlignage : début du numéro, nom arabe, ou nom latin (ṯ ḏ ḫ š ġ lus aussi th dh kh sh gh).
    const q = champ.value.trim();
    effacerSurlignage($('.grille-sourates', contenu));
    for (const a of liens.filter((x) => !x.hidden && q)) {
      if (/^\d+$/.test(q)) surlignerDans(a.querySelector('.n'), String(Number(q)), { debut: true });
      else if (estArabe(q)) surlignerDans(a.querySelector('.ar'), q.replace(/\s+/g, ''));
      else {
        const nom = a.querySelector('span:nth-child(2)');
        if (!surlignerDans(nom, q)) surlignerDans(nom, q, { plier: plierDigrammes });
      }
    }
    compteFiltre(champ, gardees.size, liste.length);
    $('[data-aucune-sourate]', contenu).hidden = gardees.size > 0;
  });
  // Entrée : ouvre la première sourate affichée.
  champ.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const premiere = liens.find((a) => !a.hidden);
    if (premiere && champ.value.trim()) location.hash = premiere.getAttribute('href');
  });
}

async function vueSourate(s, de = 1, a = null) {
  const liste = await D.sourates();
  const info = liste.find((x) => x.n === s);
  if (!info) return message(`La sourate ${s} n'existe pas (1 à 114).`);
  const fin = Math.min(a ?? info.versets, info.versets);
  if (de < 1 || de > info.versets) return message(`La sourate ${s} compte ${info.versets} versets.`);
  // Journal des clics : un verset demandé par sa référence (plage de 10 au plus) est « consulté ».
  if (a != null) versetsComptes(s, de, fin).forEach(compter);
  const items = [];
  for (let v = de; v <= fin; v++) items.push({ s, v });
  const [ar, lat] = nomSourate(s);
  const plage = de === 1 && fin === info.versets ? `${info.versets} versets · pages ${info.pageDebut}–${info.pageFin}` : `versets ${de}${fin > de ? `–${fin}` : ''} sur ${info.versets}`;
  const basmala = info.basmala && de === 1 ? '<p class="basmala ar" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>' : '';
  await afficherVersets(items, { titre: `<h1>${s}. ${echapper(lat)} <span class="ar" lang="ar">${echapper(ar)}</span></h1>`, resume: plage, avant: basmala, surligner: false });
  contenu.insertAdjacentHTML('beforeend', `<nav class="nav">${s > 1 ? `<a href="${lienRequete(String(s - 1))}">← ${s - 1}. ${echapper(nomSourate(s - 1)[1])}</a>` : '<span></span>'}
    ${s < 114 ? `<a href="${lienRequete(String(s + 1))}">${s + 1}. ${echapper(nomSourate(s + 1)[1])} →</a>` : ''}</nav>`);
}

async function vuePage(p) {
  if (p < 1 || p > 604) return message('Les pages vont de 1 à 604.');
  const liste = await D.sourates();
  const concernees = liste.filter((x) => x.pageDebut <= p && x.pageFin >= p).map((x) => x.n);
  const textes = await Promise.all(concernees.map(D.texte));
  const items = textes.flatMap((t) => t.versets.filter((x) => x.page === p).map((x) => ({ s: t.sourate, v: x.v })));
  await afficherVersets(items, { titre: `<h1>Page ${p}</h1>`, resume: pluriel(items.length, 'verset'), surligner: false });
  contenu.insertAdjacentHTML('beforeend', `<nav class="nav">${p > 1 ? `<a href="${lienRequete(`p ${p - 1}`)}">← page ${p - 1}</a>` : '<span></span>'}${p < 604 ? `<a href="${lienRequete(`p ${p + 1}`)}">page ${p + 1} →</a>` : ''}</nav>`);
}

function modeTexte() {
  const o = options();
  return [o.motEntier ? 'mot entier' : 'partie de mot', o.contigus ? 'contigus' : null].filter(Boolean).join(' · ');
}

// Si « Mots contigus » ne donne rien, on indique combien de versets contiennent tous les termes.
function aideContigus(nbSansContigus) {
  if (!nbSansContigus) return 'Aucun verset ne correspond.';
  return `Aucun verset où ces termes <b>se suivent</b>. ${pluriel(nbSansContigus, 'verset')} les contien${nbSansContigus > 1 ? 'nent' : 't'} tous à des places différentes :
    <button class="lien-bouton" data-sans-contigus>décocher « MC » (mots contigus)</button>.`;
}
contenu.addEventListener('click', (e) => {
  if (!e.target.closest('[data-sans-contigus]')) return;
  $('#contigus').checked = false;
  $('#contigus').dispatchEvent(new Event('change'));
});

function blocRepartition(resultats) {
  const rep = repartitionParSourate(resultats);
  if (!rep.length) return '';
  const max = Math.max(...rep.map((x) => x.n));
  const parS = new Map(rep.map((x) => [x.s, x.n]));
  return `<section class="panneau"><h2>Répartition par sourate — ${pluriel(rep.length, 'sourate')}</h2>
    <div class="repartition">${Array.from({ length: 114 }, (_, i) => { const n = parS.get(i + 1) || 0; return `<a href="${lienRequete(String(i + 1))}" title="Sourate ${i + 1} : ${n}" style="height:${n ? Math.max(4, (n / max) * 100) : 0}%"></a>`; }).join('')}</div>
    <div class="repartition-legende"><span>1</span><span>57</span><span>114</span></div></section>`;
}

// ---------- Recherche de mots ----------
async function vueMots(termes, langue) {
  message('Recherche dans les 6 236 versets…');
  const o = options();
  const texte = await D.toutLeTexte();
  let resultats;
  let sans = 0;
  let ou;
  if (langue === 'ar') {
    resultats = chercherMots(texte, termes, langue, { motEntier: o.motEntier, contigus: o.contigus });
    if (o.contigus && !resultats.length) sans = chercherMots(texte, termes, langue, { motEntier: o.motEntier }).length;
    ou = 'texte arabe';
  } else {
    // Le latin : translittération, interprétation choisie dans l'en-tête et commentaires Alfamous des versets.
    let commentaires = null;
    try { commentaires = await textesCommentairesVersets(); } catch { /* hors ligne : sans les commentaires */ }
    const sources = { traduction: traductionActive?.carte || null, commentaires };
    resultats = chercherLatin(texte, termes, { motEntier: o.motEntier, contigus: o.contigus, ...sources }).map((r) => ({ ...r, latin: true }));
    if (o.contigus && !resultats.length) sans = chercherLatin(texte, termes, { motEntier: o.motEntier, ...sources }).length;
    ou = ['translittération', traductionActive ? `interprétation ${echapper(traductionActive.nom)}` : null,
      commentaires ? 'commentaires Alfamous' : 'commentaires Alfamous indisponibles'].filter(Boolean).join(', ');
  }
  const occ = resultats.reduce((t, r) => t + r.positions.length + (r.positionsTrad?.length || 0), 0);
  const cleR = resultats.length ? cleRecherche({ type: 'mots', termes, langue }) : null;
  if (cleR) compter(cleR);
  const affichage = termes.map((t) => (langue === 'ar' ? `<span class="ar" lang="ar">${echapper(t)}</span>` : `« ${echapper(t)} »`)).join(' <span class="plus-terme">+</span> ');
  await afficherVersets(resultats, {
    titre: `<h1>${affichage}</h1>`,
    resume: `${pluriel(occ, 'mot')} surligné${occ > 1 ? 's' : ''} dans ${pluriel(resultats.length, 'verset')} · ${ou} · ${modeTexte()}${cleR ? ` ${compteurHtml(cleR)}` : ''}`,
    avant: blocRepartition(resultats),
    vide: o.contigus ? aideContigus(sans) : undefined,
  });
}

// ---------- Recherche de racines ----------
async function vueRacines(termes) {
  const index = await D.racines();
  const inconnues = termes.filter((r) => !index[r]);
  if (inconnues.length) {
    return message(`${inconnues.map((r) => `« <span lang="ar">${echapper(r)}</span> »`).join(', ')} : racine inconnue.
      <a href="${lienRequete(`m:${termes.join(' ')}`)}">Chercher comme mot</a>`);
  }
  if (termes.length === 1) return vueRacine(termes[0]);
  message('Recherche des versets…');
  const { contigus } = options();
  const resultats = chercherRacines(await D.toutLeTexte(), termes, { contigus });
  const sans = contigus && !resultats.length ? chercherRacines(await D.toutLeTexte(), termes).length : 0;
  const cleR = resultats.length ? cleRecherche({ type: 'racines', termes }) : null;
  if (cleR) compter(cleR);
  await afficherVersets(resultats, {
    vide: contigus ? aideContigus(sans) : undefined,
    titre: `<h1 lang="ar" class="ar">${termes.map((r) => `<a class="lien-racine-titre" href="${lienRequete(`r:${r}`)}">${echapper(r)}</a>`).join(' <span class="plus-terme">+</span> ')}</h1>`,
    resume: `racines · ${pluriel(resultats.length, 'verset')} contenant toutes ces racines${contigus ? ' (contiguës)' : ''} · <a href="${lienRequete(`m:${termes.join(' ')}`)}">chercher comme mots</a>${cleR ? ` ${compteurHtml(cleR)}` : ''}`,
    avant: blocRepartition(resultats),
  });
}

function tableauAmis(liste, critere, limite) {
  const lignes = trierAmis(liste, critere).slice(0, limite);
  const th = (c, l, t) => `<th><button data-tri="${c}" class="${critere === c ? 'actif' : ''}" title="${t}">${l}</button></th>`;
  return `<table class="tableau"><thead><tr>${th('racine', 'Racine', 'Ordre alphabétique')}${th('n', 'N', 'Nombre de paires')}${th('versets', 'Versets', 'Versets communs')}${th('moyenne', 'Dist. moy.', 'Distance moyenne en mots')}<th>Dist. min</th>${th('lien', 'Lien', 'N / distance moyenne')}</tr></thead>
    <tbody>${lignes.map((a) => `<tr><td><a class="ar" lang="ar" href="${lienRequete(`r:${a.racine}`)}">${echapper(a.racine)}</a></td><td>${a.n}</td><td>${a.versets}</td><td>${a.moyenne.toFixed(2)}</td><td>${a.min}</td><td>${a.lien.toFixed(1)}</td></tr>`).join('')}</tbody></table>
    ${liste.length > limite ? `<button class="plus" data-tout>Afficher les ${liste.length} racines</button>` : ''}`;
}

async function vueRacine(R) {
  message('Calcul des statistiques de la racine…');
  const texte = await D.toutLeTexte();
  const resultats = chercherRacines(texte, [R]);
  const total = resultats.reduce((t, x) => t + x.positions.length, 0);
  const amis = amisRacine(texte, R).liste;
  const contigus = amisRacine(texte, R, { distanceMax: 1 }).liste;
  const dec = declinaisons(texte, R);
  const nbS = new Set(resultats.map((x) => x.s)).size;
  const cleR = cleRecherche({ type: 'racines', termes: [R] });
  compter(cleR);

  contenu.innerHTML = `<div class="titre"><h1 class="ar racine-titre" lang="ar">${echapper(R)}</h1>
      <span class="resume">racine · ${pluriel(total, 'occurrence')} dans ${pluriel(resultats.length, 'verset')} et ${pluriel(nbS, 'sourate')} · ${pluriel(dec.formes.length, 'forme')}
      · <a href="${lienRequete(`m:${R}`)}">chercher comme mot</a> ${compteurHtml(cleR)}</span></div>
    <p class="encadre-lex" hidden></p>
    ${blocRepartition(resultats)}
    <div class="onglets" role="tablist">
      <button role="tab" data-onglet="versets" class="actif">Versets</button>
      <button role="tab" data-onglet="amis">Amis <small>${amis.length}</small></button>
      <button role="tab" data-onglet="contigus">Amis contigus <small>${contigus.length}</small></button>
      <button role="tab" data-onglet="formes">Déclinaisons <small>${dec.formes.length}</small></button>
    </div>
    <div class="onglet" id="o-versets"></div>
    <div class="onglet" id="o-amis" hidden><p class="aide">Racines présentes dans les mêmes versets. N = nombre de paires (occurrence de ${echapper(R)}, mot ami) ; lien = N / distance moyenne. Cliquez un en-tête pour trier.</p><div class="t"></div></div>
    <div class="onglet" id="o-contigus" hidden><p class="aide">Racines des mots immédiatement voisins (distance 1).</p><div class="t"></div></div>
    <div class="onglet" id="o-formes" hidden></div>`;

  encadreLexique($('.encadre-lex', contenu), R);
  // Onglets
  contenu.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
    contenu.querySelectorAll('[data-onglet]').forEach((x) => x.classList.toggle('actif', x === b));
    contenu.querySelectorAll('.onglet').forEach((o) => { o.hidden = o.id !== `o-${b.dataset.onglet}`; });
  }));
  // Tableaux d'amis triables
  const brancher = (id, liste) => {
    const zone = $(`#${id} .t`);
    let critere = 'lien'; let limite = 40;
    const dessiner = () => {
      zone.innerHTML = tableauAmis(liste, critere, limite);
      zone.querySelectorAll('[data-tri]').forEach((b) => b.addEventListener('click', () => { critere = b.dataset.tri; dessiner(); }));
      zone.querySelector('[data-tout]')?.addEventListener('click', () => { limite = Infinity; dessiner(); });
    };
    dessiner();
  };
  brancher('o-amis', amis);
  brancher('o-contigus', contigus);
  // Déclinaisons
  $('#o-formes').innerHTML = `<p class="aide">Formes du texte portant la racine, par fréquence.</p>
    <table class="tableau"><thead><tr><th>Forme</th><th>Lecture</th><th>Occurrences</th><th>Premier verset</th></tr></thead>
    <tbody>${dec.formes.map((f) => `<tr><td><a class="ar" lang="ar" href="${lienRequete(`m:${f.forme}`)}">${echapper(f.forme)}</a></td><td><em>${echapper(f.tr)}</em></td><td>${f.n}</td><td><a href="${lienRequete(f.premier)}">${f.premier}</a></td></tr>`).join('')}</tbody></table>`;
  // Versets
  await afficherVersets(resultats, { cible: $('#o-versets') });
}

// ---------- Statistiques de toutes les racines ----------
async function vueStats() {
  message('Calcul des statistiques…');
  const { total, racines } = statistiquesRacines(await D.toutLeTexte());
  const lettres = [...new Set(racines.map((r) => r.racine[0]))].sort((a, b) => a.localeCompare(b, 'ar'));
  contenu.innerHTML = `<div class="titre"><h1>Statistiques des racines</h1><span class="resume">${pluriel(racines.length, 'racine')} · ${pluriel(total, 'mot')}</span></div>
    <section class="panneau palmares" data-palmares hidden></section>
    <div class="lettres" lang="ar"><button data-l="" class="actif">tout</button>${lettres.map((l) => `<button data-l="${l}">${l}</button>`).join('')}</div>
    <table class="tableau"><thead><tr><th>#</th><th>Racine</th><th>Occurrences</th><th>Part</th></tr></thead><tbody id="stats-corps"></tbody></table>`;
  const dessiner = (l) => {
    $('#stats-corps').innerHTML = racines.map((r, i) => ({ ...r, rang: i + 1 })).filter((r) => !l || r.racine[0] === l)
      .map((r) => `<tr><td>${r.rang}</td><td><a class="ar" lang="ar" href="${lienRequete(`r:${r.racine}`)}">${echapper(r.racine)}</a></td><td>${r.n}</td><td>${(r.part * 100).toFixed(2)} %</td></tr>`).join('');
  };
  contenu.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => {
    contenu.querySelectorAll('[data-l]').forEach((x) => x.classList.toggle('actif', x === b));
    dessiner(b.dataset.l);
  }));
  dessiner('');
  afficherPalmares($('[data-palmares]', contenu));
}

// Palmarès « Les plus consultés » (journal des clics) : chargé après le tableau ; caché s'il est vide ou indisponible.
async function afficherPalmares(zone) {
  let p;
  try { p = await chargerPalmares(); } catch (e) { console.warn('Palmarès indisponible :', e?.message || e); return; }
  if (!zone.isConnected) return;
  const nb = (cle, n) => `<span class="clics" title="${libelleCompteur(cle, n)}">${abreger(n)}</span>`;
  const colonne = (titre, lignes) => (lignes.length ? `<div><h3>${titre}</h3><ol>${lignes.join('')}</ol></div>` : '');
  const html = [
    colonne('Versets', (p?.versets || []).map((x) => { const r = x.cle.slice(7); return `<li><a href="${lienRequete(r)}">${r}</a> ${nb(x.cle, x.n)}</li>`; })),
    colonne('Recherches', (p?.recherches || []).map((x) => { const q = requeteDeCle(x.cle); return `<li><a href="${lienRequete(q)}" dir="auto">${echapper(q)}</a> ${nb(x.cle, x.n)}</li>`; })),
    colonne('Lexique', (p?.lexique || []).map((x) => { const k = x.cle.slice(8); return `<li><a href="#/lexique/${encodeURIComponent(k)}" dir="auto">${echapper(k)}</a> ${nb(x.cle, x.n)}</li>`; })),
    colonne('Articles', (p?.articles || []).map((x) => `<li><a href="#/article/${encodeURIComponent(x.adresse)}">${echapper(x.titre)}</a> ${nb(x.cle, x.n)}</li>`)),
    colonne('Forum', (p?.fils || []).map((x) => `<li><a href="#/fil/${encodeURIComponent(x.adresse)}">${echapper(x.titre)}</a> ${nb(x.cle, x.n)}</li>`)),
  ].join('');
  if (!html) return;
  zone.innerHTML = `<h2>Les plus consultés</h2><p class="aide">Une personne compte une fois par visite du site ; visiteurs compris.</p><div class="palmares-colonnes">${html}</div>`;
  zone.hidden = false;
}

// ---------- Aide (#/aide) ----------
// Une rubrique par onglet, dans l'ordre du menu, chacune avec ses sous-rubriques ; sommaire en tête (demande de
// l'auteur, 2 déc. 2026). Le sommaire fait défiler sans changer d'adresse (#/aide reste l'adresse de la page).
function rubriquesAide() {
  const ex = (q, ar = false) => `<a href="${lienRequete(q)}"${ar ? ' lang="ar"' : ''}>${echapper(q)}</a>`;
  return [
    { id: 'lecture', icone: '🔍', titre: 'Lecture et recherche', sous: [
      ['Rechercher', `<p>Le champ de recherche est dans l'onglet <b>Lecture</b> (la loupe du menu) ; les autres onglets ont leur propre filtre.
        Le menu a sept onglets : Lecture (la loupe), <b>Tafsir</b> (Lexique et Versets), Notes, Articles, <b>🎓 iqraʾ</b>
        (iqraʾ, Sons, Clavier parlant, Enregistrer ma voix), <b>Communauté</b> (l'icône aux deux bulles : Biblio, Forum,
        Témoignages et Contact) et <b>?</b> (Aide et À propos) ; dans un groupe, un second bandeau montre ses pages.
        Cherchez un verset (${ex('2:255')}), une sourate (${ex('19')}), une page (${ex('p 50')}),
        un ou plusieurs mots en arabe ou en lettres latines, ou une ou plusieurs racines.</p>
      <ul>
        <li><b>Plusieurs termes</b> : séparez-les par un espace ou « + ». Les versets affichés contiennent <b>tous</b> les termes.
          Exemples : ${ex('رحم غفر', true)} (deux racines), ${ex('رحمن رحيم', true)} (deux mots).</li>
        <li>Préfixes : <code>r:</code> force la recherche par racine, <code>m:</code> par mot.
          Les lettres ا و ي non tapées sont ignorées, comme dans l'ancienne application (« كتب » trouve ٱلْكِتَـٰبُ).</li>
        <li><span aria-hidden="true">ℹ️</span> Le latin est cherché dans la translittération, les commentaires Alfamous et l'interprétation choisie dans l'en-tête.</li>
        <li>Cliquez sur un mot arabe pour voir sa lecture, sa racine et son sens.</li>
        <li><b>Accueil</b> : le champ au-dessus des sourates les filtre par numéro (« 18 »), par nom en lettres
          latines (« kahf », « kawthar » ou « kawtar ») ou en arabe (« الكهف », « كهف ») ; Entrée ouvre la première sourate affichée.</li>
        <li><b>Recherches récentes</b> : la liste qui s'ouvre sous le champ (50 au plus ; membre : sur toutes vos machines).
          <b>×</b> au bout d'une ligne la retire (au clavier : ↓ puis Suppr) ; « Effacer » les retire toutes.</li>
      </ul>
      <p class="exemples-aide">Exemples de saisie : ${ex('2:255')} ${ex('2:255-257')} ${ex('p 50')} ${ex('رحم', true)} ${ex('رحم غفر', true)} ${ex('رحمن رحيم', true)} ${ex('r:كتب')} ${ex('sabr')}</p>`],
      ['Réglages sous le champ', `<ul>
        <li><b>ME</b> (mot entier) : le mot doit être exactement le terme, et pas seulement le contenir.</li>
        <li><b>MC</b> (mots contigus) : les termes doivent se suivre (dans n'importe quel ordre).</li>
        <li><b>Interprétation</b> (menu déroulant, « No Comment » par défaut) : une interprétation à montrer sous chaque
          verset (bouton <b>Interprétations</b>) et à chercher avec le latin. Deux catégories : <b>Tanzil</b> (textes de
          tanzil.net, niveau 1, non vérifiés) et <b>Alfamous</b> (les membres qui ont interprété au moins un verset).</li>
      </ul>`],
      ['Interpréter un verset', `<ul>
        <li>Le bouton <b>Interprétations</b> (crayon), à gauche de <b>Commentaires</b> sous chaque verset, ouvre ses interprétations :
          Tanzil puis Alfamous. La vôtre et celle choisie dans l'en-tête sont ouvertes ; cliquez sur un nom pour lire les autres.</li>
        <li><b>Interprétation ou commentaire ?</b> L'interprétation couvre <b>tout le verset</b>, une seule par membre et par verset ;
          un commentaire peut ne porter que sur une partie du verset, et on peut en écrire plusieurs.</li>
        <li>Connecté avec un courriel vérifié : écrivez la vôtre, puis modifiez-la quand vous voulez (les versions précédentes restent
          dans l'historique). Dès votre première interprétation, votre nom s'ajoute au menu de l'en-tête (groupe Alfamous).</li>
        <li>Page <a href="#/tafsir/versets">Versets</a> (onglet Tafsir) : la liste des versets interprétés, <b>vos versets</b> d'abord
          (menu <b>Auteur</b> pour voir ceux d'un autre membre ou de tous), à filtrer par sourate (<code>2</code>), verset
          (<code>2:255</code>), nom ou mot. Un clic ouvre la <b>fiche du verset</b> (aussi par le lien « Fiche du verset » sous
          chaque verset) : ses interprétations (celles des membres dépliées, celles de Tanzil d'un clic), ses commentaires et
          les <b>racines du verset</b> avec leurs interprétations du lexique ; ajoutez la vôtre pour une racine, ou modifiez-la.
          Laissée vide, elle marque la racine <b>À étudier</b> (filtre « À étudier » du Lexique). On y exporte et importe aussi des
          interprétations au format tanzil.</li>
      </ul>`],
      ['Écouter le Coran', `<ul>
        <li>Le bouton rond <b>écouter</b>, à droite de la référence de chaque verset, lance la récitation à partir de ce verset ;
          la lecture continue de verset en verset (et de sourate en sourate), le verset en cours est encadré et la page le suit.</li>
        <li>La fenêtre de lecture (en bas) : lecture/pause, précédent/suivant, vitesse (0,75 à 1,5), « Reprendre à » (2:255, 3, p 50),
          réduire en pastille, fermer. Elle reste ouverte quand on change d'onglet.</li>
        <li><b>Qui peut écouter</b> : en attendant l'autorisation du Complexe du roi Fahd ou d'EveryAyah, la récitation
          d'EveryAyah est réservée aux membres qu'un admin a autorisés (onglet Membres). Tout membre peut indiquer <b>sa propre
          récitation</b> dans <b>Mon compte › Ma récitation</b> : fichiers de son appareil (un fichier par verset, nommé comme
          <code>003014.mp3</code>, ou le zip de ces fichiers ; marche aussi sans connexion) ou lien personnel
          (<code>https://…/{SSS}{VVV}.mp3</code>). Elle reste privée et n'est jamais envoyée à Alfamous. Un visiteur ne peut pas écouter.</li>
      </ul>`],
      ['Statistiques et compteurs', `<ul>
        <li><b>Icône des statistiques</b> : <a href="#/stats">statistiques des racines</a> (occurrences de chaque racine) et « Les plus consultés ».</li>
        <li><b>Œil et nombre</b> (ex. <i>1,2 k</i>) : combien de fois chaque objet a été consulté. Un verset compte quand on le demande par sa
          référence (2:255, ou une plage de 10 versets au plus), qu'on clique sa référence dans une liste, qu'on ouvre ses commentaires ou
          qu'on clique un de ses mots ; aussi les recherches, les entrées du lexique, les articles, les fils du forum, les témoignages,
          les ressources de la Biblio, les profils et chaque commentaire ou interprétation affiché. Une personne compte une fois par visite
          du site (visiteurs et auteurs compris) ; chaque modification enregistrée compte en plus. Le nombre exact s'affiche au survol.</li>
      </ul>`],
    ] },
    { id: 'lexique', icone: '📚', titre: 'Tafsir (Lexique et Versets)', sous: [
      ['Les entrées du Lexique', `<ul>
        <li>La page <a href="#/lexique">Lexique</a> (onglet Tafsir) réunit les <b>interprétations</b> des membres pour un mot, une racine ou une expression.
          Le sens d'un mot se déduit de ses occurrences dans le Coran : les interprétations restent celles de leurs auteurs.</li>
        <li>Même présentation que la page Versets : menu <b>Auteur</b> (« Mes entrées » d'abord quand vous êtes connecté, ou tous les
          auteurs, ou un membre), ordre alphabétique ou <b>plus récentes</b>, filtre (clé, auteur, texte) avec son compteur. Les boutons
          « Racines du Coran », « Expressions et autres » et « À étudier » trient la liste.</li>
        <li><b>Exporter</b> : les interprétations d'un membre dans un fichier texte, une ligne par entrée : <code>clé|texte</code>
          (texte vide = « à étudier »). <b>Importer</b> (courriel vérifié) : vos interprétations depuis un tel fichier, après un aperçu ;
          une interprétation déjà publiée est remplacée par une nouvelle version (l'ancienne reste dans l'historique).</li>
        <li>La fiche d'une racine donne ses occurrences, versets et sourates, et ses <b>racines proches</b> (au moins deux lettres
          qui se suivent, en sens direct ou inverse) : rapprochement par les lettres, pas par le sens.</li>
      </ul>`],
      ['Versets', `<ul>
        <li>La page <a href="#/tafsir/versets">Versets</a> (onglet Tafsir) réunit les <b>interprétations des versets</b> : la liste
          des versets interprétés et la fiche de chaque verset (voir « Interpréter un verset » dans Lecture et recherche).</li>
      </ul>`],
      ['Écrire une interprétation', `<ul>
        <li>Connecté (courriel vérifié) : la fiche d'une entrée et la nouvelle entrée sont <b>une seule page</b> : la clé y est un champ
          (« + Nouvelle entrée » l'ouvre vide). À chaque changement de clé, avec des <b>suggestions</b> (entrées de tous les auteurs),
          la fiche de cette entrée s'affiche dessous : interprétations de tous les auteurs, pour comparer, et le champ pour écrire
          la vôtre ; sans clé, rien ne s'écrit. Le filtre de la liste propose aussi « + Nouvelle entrée » pour une clé absente.
          Publié tout de suite, signé de votre nom ; modifiable (historique conservé). Les modérateurs peuvent masquer.</li>
        <li><b>Une interprétation par membre et par entrée</b>, comme pour les versets : si vous en avez déjà une, « Modifier la vôtre ».
          Dans la fiche, vos interprétations viennent en premier.</li>
      </ul>`],
    ] },
    { id: 'notes', icone: '🗒️', titre: 'Notes et Forum', sous: [
      ['Mes Notes', `<ul>
        <li>L'onglet <a href="#/notes">Notes</a> (connecté) garde vos notes <b>privées</b>, liées si vous voulez à un verset, une racine,
          une entrée du lexique ou un article.</li>
        <li><b>Collez tout</b> dans une note : texte mis en forme (gras, listes, titres, liens), tableaux, images (réduites à 1600 px,
          rangées avec la note), et fichiers (PDF, Word, audio…) qui deviennent des <b>pièces jointes</b> (10 Mo, 10 par note).
          Barre d'outils : G, I, listes, citation, lien, 🖼 Image, 📎 Joindre ; chaque ligne prend le sens de sa première lettre. Images et pièces restent privées comme la
          note, et deviennent lisibles par tous quand vous la publiez au forum.</li>
        <li>Barre : <b>↶ ↷</b> annuler et rétablir, <b>@</b> mentionner un membre, <b>⌫</b> effacer la mise en forme, <b>🗑</b> tout effacer
          (↶ remet le texte), <b>📋</b> copier. Une copie de secours est gardée sur l'appareil pendant l'écriture.</li>
        <li><b>Contexte</b> (privé, même si la note est publiée) : versets, racines, entrées du lexique, sources (Biblio comprise), points
          à vérifier, recherches. « Enregistrer » le garde avec la note. <b>Dossier pour Claude</b> réunit la note et son contexte
          en un texte à copier ; <b>Transformer en article</b> (modérateurs) en fait un brouillon d'article, la note reste intacte.</li>
        <li>Ne passent pas : couleurs et polices (illisibles en thème sombre) ; les images d'un document copié depuis Word sur
          ordinateur (Word ne les donne pas au navigateur : copiez chaque image, ou joignez le fichier) ; un fichier copié dans
          l'app Fichiers de l'iPhone (utilisez 📎 Joindre) ; images et fichiers hors connexion (le texte, oui).</li>
      </ul>`],
      ['Forum', `<ul>
        <li>« Publier au forum » fait d'une note un <b>fil</b> lisible par tous, auquel les membres répondent. Vous pouvez dépublier
          votre fil tant qu'il n'a pas de réponse d'un autre membre.</li>
      </ul>`],
    ] },
    { id: 'articles', icone: '📰', titre: 'Articles', sous: [
      ['Lire et commenter', `<ul>
        <li>La page <a href="#/articles">Articles</a> (onglet du menu) présente les articles publiés : filtre par texte, famille et libellé ;
          « Articles plus anciens » complète la liste. Les membres connectés commentent un article comme un verset.</li>
        <li>Les rédacteurs (modérateurs) écrivent, publient et retirent leurs articles ; l'administrateur peut tout modifier.</li>
      </ul>`],
    ] },
    { id: 'apprendre', icone: '🎓', titre: 'iqraʾ (Apprendre)', sous: [
      ['Le parcours', `<ul>
        <li>L'onglet <a href="#/apprendre">iqraʾ</a> (« lis », en arabe) s'adresse à tous, enfants compris : quatre étapes pour lire l'arabe du Coran,
          dans l'ordre ou non. <b>1. L'alphabet</b> (chaque lettre, son nom dit à voix haute, ses formes dans le mot) ;
          <b>2. Les voyelles</b> (longues, shadda et tanwin compris) ; <b>3. Écouter et choisir</b> (reconnaître une syllabe entendue
          parmi quatre) ; <b>4. Lire un verset</b> : <b>▶ Lire</b> encadre chaque mot au fil de la voix, d'un trait (<b>Normale</b>) ou <b>Mot à mot</b>
          (pause réglable de 0 à 1,5 s, ou le temps de répéter ; suite au verset suivant au choix) ; ⏸ met en pause, ▶ Reprendre
          repart du même mot ; toucher un mot fait partir (ou repartir) la lecture de ce mot ou syllabe par syllabe, avec la lecture et le sens sous chaque mot, puis le récitateur.</li>
        <li>Le bouton <b>🎓</b> de chaque verset (et « Lire ce verset mot à mot » dans la fiche d'un mot) ouvre cette étape sur le
          verset et lance la lecture mot à mot.</li>
        <li><b>Étoiles</b> : une par étape ouverte, jusqu'à trois pour « Écouter et choisir » selon le meilleur score (7 sur 10 : deux,
          10 sur 10 : trois). L'avancement est gardé dans le navigateur, sans compte.</li>
        <li>Pour aller plus loin : les fiches des <a href="#/sons">🎵 Sons</a> et le <a href="#/clavier">clavier parlant</a> (bandeau de 🎓 iqraʾ).</li>
      </ul>`],
    ] },
    { id: 'sons', icone: '🎵', titre: 'Sons', sous: [
      ['De la lettre au texte', `<p>Réflexion de l'auteur. Avec la définition retenue (une lettre suivie de fatha, kasra, damma ou soukoun),
        <b>un son est une syllabe</b>, et la syllabe à soukoun est la lettre elle-même : l'<b>atome premier</b> d'une langue.</p>
        <ul>
          <li>Par analogie avec les éléments chimiques, la lettre seule (soukoun) est un <b>proton</b>, un noyau.</li>
          <li>Ajoutez une fatha, une kasra ou une damma : on obtient une syllabe, comme un <b>atome d'hydrogène</b> (ionisé, sans
            électron, ou avec un ou deux électrons).</li>
          <li>Plusieurs syllabes assemblées donnent des <b>mots</b> (des atomes différents) ; des mots assemblés, des <b>phrases</b>
            (des molécules) ; puis des <b>paragraphes</b> (des cellules) et un <b>texte</b>, construit comme un organe, un corps.</li>
        </ul>
        <p>C'est pour cette raison que le Coran se dit <span lang="ar">عَرَبِيّ</span> (ʿarabī) : une construction logique et sophistiquée.</p>`],
      ['Les fiches des sons', `<ul>
        <li>La page <a href="#/sons">Sons</a> (dans 🎓 iqraʾ) a une fiche pour chacun des 28 sons de l'arabe et des 7 sons qui n'y
          existent pas (p, v, g, j, tch, gn, ng). Elle donne ses écritures (arabe, translittération, français, anglais, kabyle,
          tifinagh, phonétique), les langues qui ont ce son, des mots-exemples et les sons voisins.</li>
        <li><b>Syllabe</b> = une lettre suivie de fatha (a), kasra (i), damma (ou) ou soukoun. La shadda double la lettre
          (رَبِّ = ra·b·bi) ; le tanwin ajoute un n (كِتَابٌ = ki·tā·bu·n). La fiche montre chaque syllabe du son, son nombre
          dans le Coran et, sous elle, un mot du Coran qui la contient (surlignée) : ◀ ▶ passent d'un mot à l'autre (« 6 / 3 270 »),
          🔊 le fait entendre, 🎙 l'enregistre. Toucher le mot le cherche dans tout le Coran et ouvre la liste sur son verset.</li>
        <li>Le filtre trouve un son par n'importe quelle écriture (ح, ḥ, ħ, ⵃ, kh), une syllabe (ba, bou, ḥi) ou un
          mot-exemple (clavier). Les membres peuvent commenter chaque son.</li>
      </ul>`],
      ['Clavier parlant', `<ul>
        <li>Page <a href="#/clavier">⌨️ Clavier parlant</a> du bandeau de 🎓 iqraʾ : un tableau au-dessus du clavier à l'écran. En mode <b>muet</b>, on écrit librement (conversion arabe ⇄ latin comprise).
          En mode <b>parlant</b>, une lettre arabe, française, kabyle ou tifinagh insère sa fiche sur une nouvelle ligne et dit son nom ;
          « Toutes les fiches » insère tout un alphabet.</li>
        <li><b>▶ Lire</b> part du curseur et surligne chaque syllabe dite (chaque mot pour le latin). La voix est celle de l'appareil
          (réglable dans « Voix et vitesse »), ou celle des membres quand il y en a ; le texte reste dans votre navigateur.</li>
      </ul>`],
      ['Voix des membres', `<ul>
        <li>Sur la fiche d'un son, 🔊 fait entendre une syllabe (la voix d'un membre s'il y en a une, sinon celle de l'appareil).
          Chaque enregistrement est public, signé, et nommé par sa langue et un numéro (fr_1, ar_12…) ; vous pouvez supprimer les vôtres.</li>
        <li><b>Une seule fenêtre « Enregistrer ma voix »</b>, préremplie selon l'endroit d'où on l'ouvre (page
          <a href="#/voix">🎙 Enregistrer ma voix</a> du bandeau de 🎓 iqraʾ, 🎙 d'une syllabe, d'une fiche, d'un verset, pastille
          d'un terme sélectionné). Trois modes :
          <b>Syllabes</b> (◀ ▶ parcourent les 196 syllabes, avec deux mots du Coran proposés ; lisez la syllabe puis les mots, avec une
          courte pause entre chacun : la prise est découpée et chaque morceau devient un enregistrement) ;
          <b>Mots du Coran</b> (les mots défilent verset après verset ; la prise est le mot seul et ses syllabes l'accompagnent) ;
          <b>Libre</b> (tapez ce que vous lisez : syllabe, lettre, mot ou expression ; la langue et la nature sont reconnues, et le champ
          suivant se remplit seul : les mots d'une syllabe, les syllabes d'un mot).</li>
        <li><b>N'importe quel terme</b> : sélectionnez-le dans la page (double-clic sur un mot), puis « 🎙 Enregistrer » dans le menu
          qui s'ouvre ; la fiche d'un mot a aussi 🔊 🎙 sur le mot et sur chacune de ses syllabes.</li>
      </ul>`],
      ['Menu des termes', `<ul>
        <li><b>Un clic</b> sur un mot d'un verset ouvre sa fiche (racine, lecture, sens, syllabes, 🔊 🎙, « Chercher ce mot »).</li>
        <li><b>Un double-clic</b> (ou un appui long sur téléphone) sélectionne le mot et ouvre un menu selon le terme : 🔊 Écouter,
          🔍 Rechercher (la liste s'ouvre sur le verset d'origine), 📄 Fiche du mot, 🌱 Racine, 🎙 Enregistrer (membres), 📋 Copier.
          Une syllabe arabe propose aussi 🎵 Fiche du son ; un mot en lettres latines, 🔍 En arabe (kitab → كتب).</li>
        <li><b>Plusieurs mots</b> sélectionnés : 🔊 Écouter, 🔍 Rechercher ces mots (versets qui les contiennent tous), 🎙 Enregistrer,
          📋 Copier.</li>
        <li><b>Un long passage</b> (plus de 40 caractères, jusqu'à 500, un verset entier par exemple) : 🔊 Écouter, 🔍 Rechercher ces
          mots, 📋 Copier (l'enregistrement est limité à 40 caractères). Au-delà de 500 caractères, pas de menu.</li>
      </ul>`],
    ] },
    { id: 'biblio', icone: '📖', titre: 'Biblio', sous: [
      ['Les ressources', `<ul>
        <li>La page <a href="#/biblio">Biblio</a> (dans <b>Communauté</b>) réunit des ressources <b>gratuites et légales</b> utiles à la recherche
          coranique (articles, livres, audio, vidéos, sites), chacune avec un résumé ; filtre par texte, type et langue.</li>
      </ul>`],
      ['Proposer une ressource', `<ul>
        <li>Connectez-vous (courriel vérifié), puis « + Proposer une ressource ». Le résumé fait
          300 caractères au moins (de quoi ça traite, ce que ça apporte, ses limites) ; vous attestez que l'accès est gratuit
          et légal. Liens possibles vers des versets (2:153), des racines (صبر) ou le lexique (« lexique: » puis l'entrée).</li>
        <li>Votre proposition reste visible de vous seul (et des modérateurs) jusqu'à sa <b>publication par un modérateur</b> ;
          en cas de refus, le motif s'affiche et vous pouvez la corriger. « Signaler un lien mort » prévient les modérateurs.</li>
      </ul>`],
    ] },
    { id: 'temoignages', icone: '💬', titre: 'Témoignages', sous: [
      ['Lire et témoigner', `<ul>
        <li>La page <a href="#/temoignages">Témoignages</a> (dans <b>Communauté</b>) réunit des parcours personnels, lisibles par tous, les plus récents d'abord.</li>
        <li><b>Témoigner</b> : connectez-vous (courriel vérifié), puis « + Témoigner ». Le témoignage est publié tout de suite ;
          une ligne vide sépare les paragraphes.</li>
      </ul>`],
      ['Anonymat et retrait', `<ul>
        <li><b>Masquer mon nom (publier en Anonyme)</b> : la page affiche « Anonyme » ; ni votre nom ni votre compte n'y
          figurent. Vous restez l'auteur : vous pouvez le modifier, et cocher ou décocher la case plus tard
          (chaque modification est gardée dans l'historique).</li>
        <li><b>Retirer mon témoignage</b> : il disparaît du site avec son historique ; c'est définitif. Un témoignage masqué par un
          modérateur ne peut plus être retiré par son auteur. Les modérateurs peuvent masquer ; l'administrateur peut supprimer.</li>
      </ul>`],
    ] },
    { id: 'contact', icone: '✉️', titre: 'Contact', sous: [
      ['La messagerie d\'Alfamous', `<ul>
        <li>La page <a href="#/contact">Contact</a> (dans <b>Communauté</b>) est une boîte de messages propre au projet : on y écrit, on y répond, et
          les réponses vous attendent ici. <b>Aucun courriel n'est envoyé</b> (ni notification, ni infolettre).</li>
        <li><b>« + Ajouter un message »</b> (connecté, courriel vérifié) : « De » (votre nom, ou Anonyme), « À » (tous les
          visiteurs, membres connectés, modérateurs, administrateurs), objet et texte ; « Enregistrer le brouillon » ou
          « Envoyer ». Un message anonyme s'adresse à tous les visiteurs ; seul l'administrateur voit son auteur.</li>
      </ul>`],
      ['Lire, répondre, signaler', `<ul>
        <li>Onglets : <b>Non lus</b> (un message redevient non lu à chaque nouvelle réponse, jusqu'à ce que vous l'ouvriez),
          Réception, Envois (vos messages et brouillons), Répondus, Tous. Le nombre de non lus s'affiche sur l'onglet Communauté du menu (les deux bulles), et sur Contact.</li>
        <li>Modifier ou supprimer son message tant que personne n'a répondu ; sa réponse, tant qu'elle est la dernière du fil.
          « Signaler » prévient les modérateurs (onglet Signalés), qui peuvent masquer ; l'administrateur peut supprimer.</li>
        <li>Pour écrire par courriel, hors de l'application : <a href="mailto:${COURRIEL_CONTACT}">${COURRIEL_CONTACT}</a>.</li>
      </ul>`],
    ] },
    { id: 'compte', icone: '👤', titre: 'Mon compte, profil et mentions', sous: [
      ['Profil public « Qui suis-je »', `<ul>
        <li>Chaque membre a une page lisible par tous, visiteurs compris : son nom, sa date d'inscription, la présentation écrite par
          le membre et ses contributions publiques. On l'ouvre en cliquant une mention <b>@Nom</b> ou la signature d'un contenu.
          Le courriel et le mot de passe n'y figurent jamais.</li>
      </ul>`],
      ['Mon compte', `<ul>
        <li>Bouton <b>👤</b> en haut à droite (à la place de « Se connecter » une fois connecté) : votre nom et votre statut ; <b>Mon compte</b> pour changer votre nom
          affiché, votre courriel ou votre mot de passe (visibles de vous seul) ; <b>Qui suis-je</b>, votre profil public, pour écrire
          votre présentation ; <b>Se déconnecter</b>. Un « ! » sur le bouton : nom à choisir ou courriel à vérifier.</li>
        <li><b>Nom affiché</b> : unique parmi les membres, un changement tous les 30 jours. Vos contenus déjà publiés gardent l'ancien nom.</li>
        <li><b>Courriel</b> : un lien est envoyé à la nouvelle adresse ; le changement n'a lieu qu'après le clic, puis vous vous
          reconnectez. <b>Mot de passe</b> : l'actuel est demandé.</li>
      </ul>`],
      ['Mentions', `<ul>
        <li>Dans un commentaire, une note, une réponse, un message ou un témoignage, tapez <b>@</b> puis le début d'un nom ; choisissez
          dans la liste (↑ ↓, Entrée ou Tab ; Échap pour fermer). La mention devient un lien vers le profil, et la personne est
          prévenue (cloche 🔔). Dix mentions au plus par texte.</li>
      </ul>`],
      ['Notifications', `<ul>
        <li>La <b>cloche 🔔</b>, en haut à droite, montre le nombre de notifications non lues ; elle ouvre la page Notifications
          (aussi dans Moi). On y est prévenu d'une mention, d'une réponse à son fil ou à son message, d'un commentaire sur son
          article ou sa racine, et, si on le veut, d'une nouvelle interprétation. Un clic ouvre le contenu et marque la
          notification comme lue ; « Tout marquer comme lu » vide la cloche. Les notifications de plus de 30 jours s'effacent.</li>
        <li><b>Réglages</b> (Mon compte › Notifications) : choisir les types voulus ou tout couper, et activer les notifications
          <b>sur cet appareil</b>, même application fermée. Sur iPhone et iPad (iOS 16.4 ou plus récent), il faut d'abord
          installer l'application sur l'écran d'accueil (Partager › Sur l'écran d'accueil) et l'ouvrir de là.</li>
        <li>Un message privé ne montre jamais son texte dans la notification de l'appareil.</li>
      </ul>`],
    ] },
    { id: 'outils', icone: '⌨️', titre: 'Outils communs : clavier, aides, filtres', sous: [
      ['Clavier arabe', `<ul>
        <li>L'icône de clavier, collée à chaque champ de saisie, ouvre un <b>clavier arabe</b> compact ; le clavier du téléphone est
          alors masqué. Dans une fenêtre, le clavier se place devant elle.</li>
        <li>Barre du haut : faites-la <b>glisser</b> pour déplacer le clavier (sa place est gardée) ; <b>↶</b> annule,
          <b>↷</b> rétablit, <b>🗑</b> efface tout le champ (↶ le remet) ; l'icône suivante l'<b>ancre</b> en bas de l'écran ou le rend flottant ; <b>×</b> ferme le clavier arabe et rend le clavier habituel.</li>
        <li>Rangée du bas : <b>123</b> chiffres et symboles ; <b>◌َ</b> voyelles et ponctuation arabe
          (le même bouton, devenu <b>أبج</b>, revient aux lettres) ; <b>:</b> et <b>@</b> sont
          toujours là (verset, mention d'un membre) ; <b>+</b> sépare des termes de recherche ;
          <b>⌫</b> efface ; <b>↵</b> lance la recherche (ou passe à la ligne dans un texte).</li>
        <li>Les <b>chiffres arabes</b> (٠١٢…) tapés ou collés deviennent 0-9 : les renvois et la recherche les reconnaissent.</li>
        <li><b>abc</b> passe au <b>clavier latin</b> (translittération ; <b>أبج</b> revient à l'arabe). Chaque touche
          rappelle en petit la lettre arabe qu'elle donne ; sous les touches : th ث, dh ذ, kh خ, ch ش, gh غ, hh ه, ss ص,
          ddh ض, tt ط, zz ظ. Autres formes : e ع, ç ص, à أ, â آ, ã ٱ, i إ, ô ؤ, î ئ, ā ى, ẗ ة, ʾ ء, # shadda.</li>
        <li>Le clavier <b>suit la langue du mot où se trouve le curseur</b>. <b>Conversion</b> (<b>ع→a</b> ou <b>a→ع</b>) : sur la
          sélection, sinon sur le seul mot où se trouve le curseur, jamais sur tout le champ.</li>
      </ul>`],
      ['Écrire (barre des textes)', `<ul>
        <li>Partout où vous écrivez une contribution (commentaire, réponse, interprétation du Lexique ou des Versets, témoignage,
          Biblio, message, présentation), la même barre se place au-dessus du texte : <b>↶</b> annuler et <b>↷</b> rétablir
          (Ctrl+Z et Ctrl+Y ; ⌘Z et ⇧⌘Z sur Mac et iPhone avec clavier), <b>@</b> mentionner un membre (il est prévenu),
          <b>+ Verset</b> insérer une référence (2:255 ou 2:255-257), <b>🗑</b> tout effacer (↶ remet le texte), <b>📋</b> copier.</li>
        <li><b>Chaque ligne prend le sens de sa première lettre</b> : arabe à droite, français à gauche, même dans un seul texte ;
          une ligne qui mêle les deux suit sa première lettre. Même règle dans les Notes et les Articles.</li>
        <li>Les renvois 3:14, r:3.14, r:رحم, p50, m:… deviennent des liens à l'affichage. ⌨ ouvre le clavier arabe, 💡 l'aide du champ.</li>
      </ul>`],
      ['Aides des champs et filtres', `<ul>
        <li>L'<b>ampoule</b> d'un champ et le <b>?</b> du champ de recherche ouvrent une courte aide (exemples, renvois, règles) ; elle
          s'affiche devant tout, fenêtres comprises. Au bout de chaque filtre, <b>12 / 357</b> : éléments affichés / total.</li>
        <li><b>Filtres des listes</b> : le terme tapé est <mark class="surligne-filtre">surligné</mark> (sans tenir compte des majuscules,
          des accents ni des voyelles arabes) ; l'élément ouvert depuis une liste filtrée le surligne aussi, et le filtre est gardé au retour.</li>
      </ul>`],
    ] },
  ];
}

// « Enregistrer ma voix » (#/voix), page du bandeau d'iqraʾ : la fenêtre d'enregistrement s'ouvre d'elle-même pour un
// membre (une fois par visite de la page) ; un visiteur est invité à se connecter.
function vueVoix() {
  document.title = 'Enregistrer ma voix — iqraʾ — Alfamous';
  const membre = session.utilisateur && session.niveau >= 1;
  contenu.innerHTML = `<div class="titre"><h1>Enregistrer ma voix</h1>${ampouleTitre('Enregistrer ma voix', `Votre voix rejoint la banque des <a href="#/sons">sons</a> : les 196 syllabes, les mots du Coran, ou ce que vous voulez (mode Libre). Chaque enregistrement dure 10 secondes au plus, il est public et signé de votre nom.`)}</div>
    ${membre
    ? '<p><button type="button" class="btn principal" data-sons="serie">🎙 Ouvrir l\'enregistreur</button></p>'
    : session.utilisateur
      ? '<p class="aide">Vérifiez votre courriel pour enregistrer votre voix. <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>'
      : `<p class="aide">Pour enregistrer votre voix, connectez-vous avec un compte au courriel vérifié.</p>
        <p><button type="button" class="btn principal" data-compte="connexion">Se connecter</button>
        <button type="button" class="btn" data-compte="inscription">Créer un compte</button></p>`}`;
  if (membre) fenetreSerie({ apres: null }).catch((e) => console.error('Enregistreur :', e));
}

function vueAide() {
  const rubriques = rubriquesAide();
  contenu.innerHTML = `<div class="titre"><h1>Aide</h1><span class="resume">une rubrique par onglet · <a href="#/apropos">À propos d'Alfamous</a></span></div>
    <nav class="aide-sommaire" aria-label="Sommaire de l'aide">${rubriques.map((r) => `<div><a href="#/aide" data-aide-vers="${r.id}"><span aria-hidden="true">${r.icone}</span> ${r.titre}</a>
      <span class="aide-sous">${r.sous.map(([t], k) => `<a href="#/aide" data-aide-vers="${r.id}-${k}">${t}</a>`).join(' · ')}</span></div>`).join('')}</nav>
    <div class="aide-page">${rubriques.map((r) => `<section class="aide-rubrique" id="aide-${r.id}">
      <h2><span aria-hidden="true">${r.icone}</span> ${r.titre}</h2>
      ${r.sous.map(([t, html], k) => `<h3 id="aide-${r.id}-${k}">${t}</h3>${html}`).join('')}
      <p class="aide-haut"><a href="#/aide" data-aide-vers="haut">↑ Sommaire</a></p></section>`).join('')}</div>`;
  contenu.querySelectorAll('[data-aide-vers]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const cible = a.dataset.aideVers === 'haut' ? contenu.querySelector('.aide-sommaire') : contenu.querySelector(`#aide-${a.dataset.aideVers}`);
    cible?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }));
}

// ---------- À propos (#/apropos) ----------
// Mission du projet ; mot maître : chokr (شكر), antonyme de kofr (كفر). Texte rédigé avec Claude Auteur (projet
// claude.ai de l'auteur, 2 déc. 2026) d'après les définitions et l'article « Kofr VS Chokr » de l'auteur. Versets
// vérifiés dans donnees/texte (identiques) ; les 7 versets qui réunissent les deux racines viennent de racines.json.
// Traductions : traduction de travail (شكر = manifester, كفر = voiler), à valider par l'auteur.
const VERSETS_CHOKR_KOFR = ['2:152', '5:89', '14:7', '27:40', '31:12', '39:7', '76:3'];
function vueAPropos() {
  const verset = (ref, ar, fr) => `<figure class="apropos-verset"><blockquote lang="ar" dir="rtl">${ar}</blockquote>
      <figcaption>« ${fr} » (<a href="${lienRequete(ref)}">${ref}</a>)</figcaption></figure>`;
  contenu.innerHTML = `<div class="titre"><h1>À propos d'Alfamous</h1><span class="resume">l'atelier du codex</span></div>
    <div class="aide-page apropos">
      <p class="apropos-mot"><bdi lang="ar">شُكْر</bdi> <span class="discret">chokr</span> ≠ <bdi lang="ar">كُفْر</bdi> <span class="discret">kofr</span></p>
      <h2>Le mot maître : chokr et kofr</h2>
      <p>Dans le Coran, chokr (<a href="#/lexique/%D8%B4%D9%83%D8%B1" lang="ar">شكر</a>) a un contraire constant : kofr
        (<a href="#/lexique/%D9%83%D9%81%D8%B1" lang="ar">كفر</a>). <b>Sept versets</b> réunissent les deux racines
        (${VERSETS_CHOKR_KOFR.map((r) => `<a href="${lienRequete(r)}">${r}</a>`).join(', ')}). Si le kofr consiste à <b>voiler la vérité</b>,
        le chokr n'est pas d'abord un « merci » : c'est <b>rendre visible le bien reçu, répandre la vérité, diffuser la science</b>.
        Le texte pose lui-même l'alternative :</p>
      ${verset('2:152', 'فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ', 'Souvenez-vous de Moi, Je Me souviendrai de vous ; manifestez pour Moi (<i>waškurū lī</i>) et ne voilez pas (<i>walā takfurūni</i>).')}
      ${verset('14:7', 'وَإِذْ تَأَذَّنَ رَبُّكُمْ لَئِن شَكَرْتُمْ لَأَزِيدَنَّكُمْ وَلَئِن كَفَرْتُمْ إِنَّ عَذَابِى لَشَدِيدٌ', 'Et lorsque votre Seigneur annonça : si vous manifestez (<i>šakartum</i>), Je vous donnerai davantage ; si vous voilez (<i>kafartum</i>), Mon châtiment est rude.')}
      ${verset('76:3', 'إِنَّا هَدَيْنَٰهُ ٱلسَّبِيلَ إِمَّا شَاكِرًا وَإِمَّا كَفُورًا', 'Nous lui avons montré le chemin : qu\'il soit manifestant (<i>šākiran</i>) ou voilant (<i>kafūran</i>).')}
      <p>Le choix est donc simple : montrer ce que l'on a reçu, ou le couvrir.</p>
      <h2>La mission d'Alfamous</h2>
      <p>Alfamous est un <b>atelier de chokr</b>. Il met le texte du Coran à la portée de chacun, pour qu'on le lise par lui-même :
        recherche par verset, par mot et par racine, mot à mot, racines voisines, sons du Coran de la lettre au texte. Le sens d'un mot
        se cherche dans ses occurrences, pas dans ce qu'on en a dit. Ce qu'on y trouve ne reste pas caché : lexique et commentaires
        signés, articles, forum, Biblio de ressources gratuites, témoignages. Le code lui-même est ouvert (licence GPL v3) : rien n'est
        voilé, pas même l'outil.</p>
      <h2>Comment y prendre part</h2>
      <h3>Chercher</h3>
      <ul><li>lancer une recherche par verset, mot ou racine ;</li>
        <li>suivre un mot dans toutes ses occurrences et dans ses racines voisines.</li></ul>
      <h3>Comprendre</h3>
      <ul><li>lire le mot à mot, écouter le texte, apprendre les sons de la lettre au verset ;</li>
        <li>comparer, douter, vérifier avant de conclure.</li></ul>
      <h3>Partager</h3>
      <ul><li>proposer au <a href="#/lexique">lexique</a> votre interprétation d'un mot, en la signant ;</li>
        <li>commenter un verset ou un <a href="#/articles">article</a> ;</li>
        <li>enregistrer votre voix dans la banque des <a href="#/sons">sons</a> ;</li>
        <li>témoigner de ce que cette lecture a changé pour vous (<a href="#/temoignages">Témoignages</a>).</li></ul>
      <p><b>Chaque recherche partagée est un acte de chokr : la vérité reçue, rendue visible.</b></p>
      <h2>Installer et lire sans réseau</h2>
      <p>Alfamous s'installe comme une application, avec son icône sur l'écran d'accueil d'un téléphone, d'une tablette ou
        d'un ordinateur. Le <b>Coran</b> (texte, mot à mot, racines, recherche) et <b>iqraʾ</b> marchent alors <b>sans connexion</b> :
        pratique pour les enfants, en voyage ou là où le réseau manque.</p>
      <div id="hors-ligne" class="hors-ligne-zone"></div>
      <div id="mesure-vitesse" class="mesure-vitesse"></div>
      <ul><li><b>iPhone, iPad</b> (Safari) : bouton Partager, puis « Sur l'écran d'accueil ».</li>
        <li><b>Android, ordinateur</b> (Chrome, Edge) : bouton « Installer » ci-dessus, ou menu du navigateur, « Installer l'application ».</li>
        <li>Sans réseau, les articles, témoignages, notes, fils du forum et commentaires <b>déjà lus</b> (ou gardés ci-dessus) restent
          lisibles. Vos <b>notes</b> et <b>commentaires</b> écrits sans réseau partent seuls au retour de la connexion (compteur ⏳ en
          haut) ; un témoignage ou un message reste gardé sur l'appareil, à envoyer une fois connecté. La récitation d'EveryAyah, un lien
          personnel et les voix des membres demandent le réseau ; votre récitation réglée sur l'appareil (Mon compte › Ma récitation)
          marche sans réseau ; la voix de synthèse dépend de l'appareil.</li></ul>
      <h2>Sources et remerciements</h2>
      <p>Alfamous rend visible le travail d'autres que lui : le voici, avec gratitude.</p>
      <ul class="apropos-sources">
        <li><b>Texte du Coran</b> : graphie uthmanie du <a href="https://tanzil.net/">projet Tanzil</a> (Tanzil Quran Text, licence
          Creative Commons Attribution 3.0), reproduite sans modification.</li>
        <li><b>Interprétations Tanzil</b> (niveau 1, non vérifiées) : textes publiés par
          <a href="https://tanzil.net/trans/">tanzil.net</a>, chacun sous les conditions de son auteur (usage non commercial).</li>
        <li><b>Récitation</b> : <b>Muhammad Ayyoub</b>, récitation enregistrée pour le Complexe du roi Fahd (Médine), verset par
          verset, diffusée par <a href="https://everyayah.com/">EveryAyah</a>, pour les membres autorisés en attendant l'autorisation
          du Complexe ou d'EveryAyah. Alfamous n'héberge aucune récitation : chaque membre peut indiquer la sienne (Mon compte).</li>
        <li><b>Mot à mot et racines</b> : classeur Lexique-Coran de l'auteur d'Alfamous ; translittération calculée par Alfamous.</li>
        <li><b>Polices</b> : Amiri (Khaled Hosny), Noto Sans Tifinagh (Google) et Source Sans 3 (Adobe), sous licence SIL Open Font
          License, servies par Google Fonts.</li>
        <li><b>Voix des membres</b> (banque de voix des <a href="#/sons">sons</a>) : <span id="apropos-voix" class="discret">…</span></li>
        <li><b>Les membres</b> : interprétations du <a href="#/lexique">lexique</a>, commentaires, <a href="#/articles">articles</a>,
          <a href="#/forum">forum</a> et <a href="#/temoignages">témoignages</a>, chacun signé de son auteur.</li>
      </ul>
      <p class="discret">Code ouvert (licence GPL v3) : <a href="https://github.com/amhanathali/alfamous1">source</a> ·
        <a href="#/aide">Aide</a> · <a href="#/contact">Contact</a></p>
    </div>`;
  sommaireAPropos();
  remercierVoix();
  zoneHorsLigne();
  zoneMesure();
}

// À propos › « Mesurer la vitesse » (lenteur de l'application installée sur iPhone, 8 déc. 2026). La mesure parcourt
// plusieurs pages puis revient ici : le dernier résultat est gardé pour la visite (sessionStorage) et réaffiché.
const CLE_MESURE = 'alfamous-mesure-vitesse';
// Réglage de connexion (diagnostic iPhone du chantier D) : trois choix, puis « Appliquer et recharger ».
function formReglage() {
  const r = reglageConnexion();
  const choix = (nom, options) => `<select name="${nom}">${options.map(([v, t]) => `<option value="${v}"${r[nom] === v ? ' selected' : ''}>${t}${REGLAGE_DEFAUT[nom] === v ? ' (par défaut)' : ''}</option>`).join('')}</select>`;
  const modifie = Object.keys(REGLAGE_DEFAUT).some((k) => r[k] !== REGLAGE_DEFAUT[k]);
  return `<form class="reglage-connexion" data-reglage>
    <p><b>Réglage de connexion</b>${modifie ? ' <span class="etat brouillon">modifié</span>' : ''} ${ampouleTitre('Réglage de connexion', `Pour trouver pourquoi Firestore ne répond pas dans l'application installée sur iPhone. Changez un seul choix, touchez « Appliquer et recharger », puis relancez la mesure : la ligne « Connexion » du résultat dit si la lecture répond. Copie locale : ce qui a été lu reste lisible sans réseau (« aucune » : plus de lecture hors connexion tant que ce choix reste). Canal : connexion continue, ou interrogations successives (plus lent, mais passe partout). Session : où votre connexion au compte est gardée. Le réglage ne vaut que pour cet appareil ; « Par défaut » revient au fonctionnement habituel.`)}</p>
    <label>Copie locale ${choix('cache', [['onglets', 'partagée entre onglets'], ['un', 'un seul onglet'], ['aucune', 'aucune']])}</label>
    <label>Canal ${choix('canal', [['continu', 'continu'], ['interrogation', 'interrogations successives']])}</label>
    <label>Session ${choix('session', [['indexeddb', 'IndexedDB'], ['local', 'stockage local']])}</label>
    <p><button type="button" class="btn" data-appliquer>Appliquer et recharger</button>${modifie ? ' <button type="button" class="lien-bouton" data-defaut>Par défaut</button>' : ''} <span class="discret" data-reglage-msg role="status"></span></p>
  </form>`;
}
function zoneMesure() {
  const zone = contenu.querySelector('#mesure-vitesse');
  if (!zone) return;
  let dernier = '';
  try { dernier = sessionStorage.getItem(CLE_MESURE) || ''; } catch { /* rien */ }
  zone.innerHTML = `<p><button type="button" class="btn" data-mesurer><span aria-hidden="true">⏱</span> Mesurer la vitesse</button>
    ${ampouleTitre('Mesurer la vitesse', `Ouvre huit pages deux fois (Coran, recherche, Lexique, Versets, Articles, iqraʾ) et chronomètre chacune (environ 30 s). Lancez la mesure dans l'application installée, puis dans le navigateur, et envoyez les deux résultats (bouton Copier).`)}</p>
    ${dernier ? `<pre class="mesure-resultat">${echapper(dernier)}</pre><p><button type="button" class="btn" data-mesure-copier>Copier le résultat</button> <span class="discret" data-mesure-msg role="status"></span></p>` : ''}
    ${formReglage()}`;
  zone.querySelector('[data-mesurer]').addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    const { mesurerVitesse } = await import('./mesure-vitesse.js');
    const etat = document.createElement('div');
    etat.className = 'bandeau-app mesure-en-cours';
    etat.setAttribute('role', 'status');
    document.body.append(etat);
    try {
      const rapport = await mesurerVitesse((t) => { etat.textContent = `⏱ Mesure en cours : ${t}`; });
      try { sessionStorage.setItem(CLE_MESURE, rapport); } catch { /* rien */ }
    } finally { etat.remove(); }
    // Retour à l'À propos, qui réaffiche le résultat gardé.
    location.hash = '#/apropos';
    for (let i = 0; i < 100 && !contenu.querySelector('.mesure-resultat'); i++) await new Promise((r) => setTimeout(r, 30));
    contenu.querySelector('#mesure-vitesse')?.scrollIntoView({ block: 'center' });
  });
  // Réglage de connexion : gardé sur l'appareil, appliqué au rechargement (Firebase ne se règle qu'au démarrage).
  // Boutons simples (pas d'envoi de formulaire : sur l'iPhone, le choix n'était pas enregistré) ; le réglage enregistré
  // est relu et affiché avant le rechargement.
  const form = zone.querySelector('[data-reglage]');
  form?.addEventListener('submit', (e) => e.preventDefault());
  const appliquer = (defaut) => {
    const val = (nom) => form.querySelector(`select[name="${nom}"]`).value;
    const r = defaut ? { ...REGLAGE_DEFAUT } : { cache: val('cache'), canal: val('canal'), session: val('session') };
    const msg = form.querySelector('[data-reglage-msg]');
    try {
      if (Object.keys(REGLAGE_DEFAUT).every((k) => r[k] === REGLAGE_DEFAUT[k])) localStorage.removeItem(CLE_REGLAGE);
      else localStorage.setItem(CLE_REGLAGE, JSON.stringify(r));
    } catch (err) { msg.textContent = `Réglage non enregistré : ${err.message}`; return; }
    const lu = reglageConnexion();
    msg.textContent = `Enregistré : copie ${lu.cache} · canal ${lu.canal} · session ${lu.session}. Rechargement…`;
    try { sessionStorage.removeItem(CLE_MESURE); } catch { /* rien */ }
    setTimeout(() => location.reload(), 800);
  };
  form?.querySelector('[data-appliquer]')?.addEventListener('click', () => appliquer(false));
  form?.querySelector('[data-defaut]')?.addEventListener('click', () => appliquer(true));
  zone.querySelector('[data-mesure-copier]')?.addEventListener('click', async () => {
    const msg = zone.querySelector('[data-mesure-msg]');
    try { await navigator.clipboard.writeText(dernier); msg.textContent = 'Copié.'; } catch { msg.textContent = 'Copie impossible : sélectionnez le texte ci-dessus.'; }
  });
}

// Sommaire en tête de l'À propos, comme pour l'Aide (demande de l'auteur, 3 déc. 2026). Il est tiré de la page : chaque
// <h2> ouvre une rubrique (section numérotée) ; ses <h3> et, pour les sources, le nom en gras de chaque ligne
// deviennent les sous-rubriques. Les liens font défiler la page sans changer d'adresse (#/apropos reste l'adresse).
const ICONES_APROPOS = { 'Le mot maître : chokr et kofr': '🔑', "La mission d'Alfamous": '🎯', 'Comment y prendre part': '🤝', 'Installer et lire sans réseau': '📲', 'Sources et remerciements': '🙏' };
function sommaireAPropos() {
  const page = contenu.querySelector('.apropos');
  if (!page) return;
  const rubriques = [];
  let section = null;
  for (const el of [...page.children]) {
    if (el.tagName === 'H2') {
      const titre = el.textContent.trim();
      section = document.createElement('section');
      section.className = 'aide-rubrique';
      section.id = `apropos-${rubriques.length}`;
      el.before(section);
      const icone = ICONES_APROPOS[titre] || '•';
      el.insertAdjacentHTML('afterbegin', `<span aria-hidden="true">${icone}</span> `);
      rubriques.push({ id: section.id, titre, icone, sous: [] });
    }
    if (!section || el.classList.contains('discret')) continue; // la ligne « Code ouvert » reste en pied de page
    section.append(el);
    const r = rubriques[rubriques.length - 1];
    const cibles = el.tagName === 'H3' ? [[el, el.textContent]] : el.matches('.apropos-sources') ? [...el.children].map((li) => [li, li.querySelector('b')?.textContent]) : [];
    for (const [c, t] of cibles) if (t) { c.id = `${r.id}-${r.sous.length}`; r.sous.push([c.id, t.trim()]); }
  }
  page.querySelectorAll('.aide-rubrique').forEach((s) => s.insertAdjacentHTML('beforeend', '<p class="aide-haut"><a href="#/apropos" data-apropos-vers="haut">↑ Sommaire</a></p>'));
  page.insertAdjacentHTML('beforebegin', `<nav class="aide-sommaire" aria-label="Sommaire de la page À propos">${rubriques.map((r) => `<div>
    <a href="#/apropos" data-apropos-vers="${r.id}"><span aria-hidden="true">${r.icone}</span> ${echapper(r.titre)}</a>
    <span class="aide-sous">${r.sous.map(([id, t]) => `<a href="#/apropos" data-apropos-vers="${id}">${echapper(t)}</a>`).join(' · ')}</span></div>`).join('')}</nav>`);
  // Le mot maître (chokr ≠ kofr) reste en tête, au-dessus du sommaire
  const mot = page.querySelector('.apropos-mot');
  if (mot) contenu.querySelector('.aide-sommaire').before(mot);
  contenu.querySelectorAll('[data-apropos-vers]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const v = a.dataset.aproposVers;
    const cible = contenu.querySelector(v === 'haut' ? '.aide-sommaire' : `#${v}`);
    if (!cible) return;
    cible.scrollIntoView({ block: 'start', behavior: 'smooth' });
    // Une zone remplie après coup (Garder le Coran, mesure…) peut allonger la page pendant le défilement : à la fin,
    // la rubrique est recalée (sans animation) si elle n'est plus à sa place.
    const haut = cible.getBoundingClientRect().top + scrollY;
    const recaler = () => { if (Math.abs(cible.getBoundingClientRect().top + scrollY - haut) > 8) cible.scrollIntoView({ block: 'start' }); };
    if ('onscrollend' in window) window.addEventListener('scrollend', recaler, { once: true }); else setTimeout(recaler, 1200);
  }));
}

// À propos › Installer et lire sans réseau : bouton « Installer » (si le navigateur le propose) et « Garder le Coran ».
let desabonnerHorsLigne = null;
async function zoneHorsLigne() {
  const zone = contenu.querySelector('#hors-ligne');
  if (!zone) return;
  desabonnerHorsLigne?.();
  let progres = '';
  const dessiner = async () => {
    if (!zone.isConnected) { desabonnerHorsLigne?.(); return; }
    const garde = await coranGarde();
    const installee = estInstallee();
    zone.innerHTML = `<p>${installee ? '<span aria-hidden="true">✅</span> Application installée.' : peutInstaller() ? '<button type="button" class="btn" data-installer><span aria-hidden="true">📲</span> Installer Alfamous</button>' : ''}</p>
      <p>${garde ? '<span aria-hidden="true">✅</span> Le Coran est gardé sur cet appareil : il se lit sans réseau.'
        : progres ? `<span aria-hidden="true">⏳</span> Téléchargement du Coran : ${progres}`
          : `<button type="button" class="btn" data-garder><span aria-hidden="true">📥</span> Garder le Coran sur cet appareil</button>
             <span class="discret">environ 9 Mo${installee ? ', fait d’office dans l’application installée' : ''}</span>`}</p>
      <p data-communaute>${zoneCommunaute()}</p>`;
    lierCommunaute(zone.querySelector('[data-communaute]'));
    zone.querySelector('[data-installer]')?.addEventListener('click', () => installer());
    zone.querySelector('[data-garder]')?.addEventListener('click', async () => {
      progres = '0 %';
      dessiner();
      try {
        await garderLeCoran((f, t) => { progres = `${Math.round((f / t) * 100)} %`; const p = zone.querySelector('p:last-child'); if (p && !p.querySelector('button')) p.innerHTML = `<span aria-hidden="true">⏳</span> Téléchargement du Coran : ${progres}`; });
      } catch (e) { progres = ''; zone.insertAdjacentHTML('beforeend', `<p class="message erreur">${echapper(e.message)}</p>`); return; }
      progres = '';
      dessiner();
    });
  };
  desabonnerHorsLigne = surChangementHorsLigne(dessiner);
  await dessiner();
}

// À propos › « Garder les articles et témoignages » (robustesse, 7 déc. 2026) : textes d'abord (quelques Mo), puis les
// images sur demande, leur nombre annoncé ; poids gardé affiché ; mis à jour seul au retour du réseau.
const mo = (o) => `${(o / 1048576).toLocaleString('fr', { maximumFractionDigits: 1 })} Mo`;
function zoneCommunaute(progres = '') {
  if (progres) return `<span aria-hidden="true">⏳</span> ${echapper(progres)}`;
  const e = etatGarde();
  if (!e) {
    return `<button type="button" class="btn" data-garder-communaute><span aria-hidden="true">📥</span> Garder les articles et témoignages</button>
      <span class="discret">textes seulement (quelques Mo) ; les images vous seront proposées ensuite</span>`;
  }
  const images = e.avecImages
    ? ` ; images : ${e.imagesGardees} gardée${e.imagesGardees > 1 ? 's' : ''} (${mo(e.octets || 0)})${e.imagesRefusees ? `, ${e.imagesRefusees} visible${e.imagesRefusees > 1 ? 's' : ''} en ligne seulement (le site d'origine refuse la copie)` : ''}`
    : '';
  return `<span aria-hidden="true">✅</span> Articles (${e.articles}) et témoignages (${e.temoignages}) gardés sur cet appareil, mis à jour le ${new Date(e.le).toLocaleDateString('fr')}${images}.
    ${!e.avecImages && e.images ? `<button type="button" class="btn" data-garder-images>Garder aussi les ${e.images} images</button>` : ''}
    <button type="button" class="lien-bouton" data-garder-communaute>Mettre à jour</button>`;
}
function lierCommunaute(p) {
  const dire = (t) => { p.innerHTML = zoneCommunaute(t); };
  const erreur = (err) => { p.innerHTML = zoneCommunaute(); p.insertAdjacentHTML('beforeend', ` <span class="message erreur">${echapper(messageErreur(err))}</span>`); lierCommunaute(p); };
  p.querySelector('[data-garder-communaute]')?.addEventListener('click', async () => {
    dire('Articles et témoignages : téléchargement…');
    try {
      const avant = etatGarde();
      const { images } = await garderTextes();
      if (avant?.avecImages) await garderImages(images, (f, t) => dire(`Images : ${f} / ${t}`));
    } catch (err) { erreur(err); return; }
    dire(); lierCommunaute(p);
  });
  p.querySelector('[data-garder-images]')?.addEventListener('click', async () => {
    const e = etatGarde();
    try { await garderImages(e?.urls || [], (f, t) => dire(`Images : ${f} / ${t}`)); } catch (err) { erreur(err); return; }
    dire(); lierCommunaute(p);
  });
}

// Remerciements nominatifs : les membres qui ont prêté leur voix, avec leur nombre d'enregistrements.
async function remercierVoix() {
  const zone = contenu.querySelector('#apropos-voix');
  if (!zone) return;
  try {
    const { toutesLesVoix } = await import('./banque-voix.js');
    const { contributeursVoix } = await import('./banque-voix-outils.js');
    const liste = contributeursVoix(await toutesLesVoix());
    zone.innerHTML = liste.length
      ? `merci à ${liste.map((c) => `${echapper(c.nom)} <span class="discret">(${c.n})</span>`).join(', ')}.`
      : 'aucune voix encore : la vôtre peut être la première.';
    zone.classList.remove('discret');
  } catch { zone.textContent = 'liste indisponible pour le moment.'; }
}

function message(html) { contenu.innerHTML = `<p class="message">${html}</p>`; }

// ---------- Routage (#/q/…, #/stats) ----------
// « lecture » : accueil, recherches (#/q/…) et statistiques ; « autre » : onglets qui ont leur propre filtre.
function vueDuLien(h) { return /^#\/(notes|note\/|forum|fil\/|membres|moi$|notifications$|articles?(\/|$|\?)|temoignages?(\/|$)|biblio(\/|$|\?)|contact(\/|$)|lexique(\/|$)|tafsir(\/|$)|sons(\/|$)|clavier$|voix$|profil\/|aide$|apropos$)/.test(h) ? 'autre' : 'lecture'; }
// Garde de navigation (8 déc. 2026, retour de l'auteur, chantier D) : une page lente (ex. un article) qui finit de
// charger après un changement d'onglet écrivait encore dans #contenu, par-dessus la page demandée, puis son erreur
// (« Service injoignable ») et son retour en haut. Chaque onglet reçoit désormais sa propre zone (.vue-page) : quand on
// change d'onglet, l'ancienne zone est retirée de la page et ce qu'une requête en retard y écrit ne se voit plus ;
// l'erreur et le défilement d'une navigation dépassée sont ignorés. Les requêtes Firestore en cours ne s'annulent pas
// (le SDK ne le permet pas), mais leur résultat ne s'affiche plus.
let navigation = 0;
function nouvellePage() {
  const page = document.createElement('div');
  page.className = 'vue-page';
  page.innerHTML = '<p class="message chargement">Chargement…</p>';
  contenu.replaceChildren(page);
  return page;
}
async function router() {
  const nav = ++navigation;
  const actuelle = () => nav === navigation;
  fiche.hidden = true;
  // Champ principal et réglages visibles seulement dans Lecture (même calcul que dans index.html).
  document.documentElement.dataset.vue = vueDuLien(location.hash);
  menuNotes();
  // Mes Notes et forum (#/notes, #/note/…, #/forum, #/fil/…)
  if (/^#\/(notes|note\/|forum|fil\/)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeNotes(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // 👤 Mon compte (#/moi) : nom, statut, Mon compte, Qui suis-je, Membres (admin), Se déconnecter (moi.js)
  if (estRouteMoi(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    routeMoi(contenu); window.scrollTo(0, 0);
    return;
  }
  // Notifications (#/notifications, bandeau du 👤 ; notifications.js, 8 déc. 2026)
  if (location.hash === '#/notifications') {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeNotifications(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Membres (#/membres, admins seulement)
  if (location.hash === '#/membres') {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeMembres(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Articles (#/articles, #/article/<adresse>, #/articles/nouveau, #/article/<id>/modifier)
  if (/^#\/articles?(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeArticles(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Témoignages (#/temoignages, #/temoignage/<id>, #/temoignages/nouveau, #/temoignage/<id>/modifier)
  if (/^#\/temoignages?(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeTemoignages(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Biblio (#/biblio, #/biblio/<id>, #/biblio/proposer, #/biblio/valider, #/biblio/<id>/modifier)
  if (/^#\/biblio(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeBiblio(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Contact (#/contact, #/contact/nouveau, #/contact/message/<id>, #/contact/modifier/<id>)
  if (/^#\/contact(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeContact(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Profil public « Qui suis-je » (#/profil/<uid>), ouvert par une mention « @Nom » ou une signature
  if (estRouteProfil(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeProfil(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Apprendre (#/apprendre, #/apprendre/<n>) : onglet pour un large public, enfants compris
  if (/^#\/apprendre(\/|$|\?)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeApprendre(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Clavier parlant et « Enregistrer ma voix » : pages du bandeau d'iqraʾ (4 déc. 2026).
  if (location.hash === '#/clavier') {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await vueClavierParlant(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  if (location.hash === '#/voix') { $('#requete').value = ''; $('#effacer').hidden = true; vueVoix(); window.scrollTo(0, 0); return; }
  // Sons (#/sons, #/sons/<son>)
  if (/^#\/sons(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeSons(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Lexique (#/lexique, #/lexique/<clé>)
  if (/^#\/lexique(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeLexique(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  // Tafsir (#/tafsir) : liste des versets interprétés, import et export au format tanzil ; fiche du verset (#/tafsir/2:255).
  if (/^#\/tafsir(\/|$)/.test(location.hash)) {
    $('#requete').value = ''; $('#effacer').hidden = true;
    try { await routeTafsir(nouvellePage()); } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) window.scrollTo(0, 0); }
    return;
  }
  if (location.hash === '#/apropos') { $('#requete').value = ''; $('#effacer').hidden = true; document.title = 'À propos — Alfamous'; vueAPropos(); window.scrollTo(0, 0); return; }
  if (location.hash === '#/aide') { $('#requete').value = ''; $('#effacer').hidden = true; document.title = 'Aide — Alfamous'; vueAide(); window.scrollTo(0, 0); return; }
  if (location.hash === '#/stats') { $('#requete').value = ''; $('#effacer').hidden = true; document.title = 'Statistiques — Alfamous'; return vueStats().catch((e) => { if (actuelle()) erreur(e); }); }
  // « ?v=2:255 » : verset cible (clic sur un mot d'exemple) : la liste des résultats défile jusqu'à lui.
  const m = location.hash.match(/^#\/q\/([^?]*)(?:\?v=(\d{1,3}:\d{1,3}))?$/);
  const q = m ? decodeURIComponent(m[1]).trim() : '';
  const versetCible = m?.[2] ?? null;
  $('#requete').value = q;
  $('#effacer').hidden = !q;
  try {
    if (!q) { document.title = "Alfamous — l'atelier du codex"; return await vueAccueil(); }
    document.title = `${q} — Alfamous`;
    if (sansHistorique) sansHistorique = false; else noterRecherche(q);
    const r = analyserRequete(q, new Set(Object.keys(await D.racines())));
    if (r.type === 'versets') return await vueSourate(r.sourate, r.de, r.a);
    if (r.type === 'sourate') return await vueSourate(r.sourate);
    if (r.type === 'page') return await vuePage(r.page);
    if (r.type === 'racines') return await vueRacines(r.termes);
    if (r.type === 'mots') return await vueMots(r.termes, r.langue);
  } catch (e) { if (actuelle()) erreur(e); } finally { if (actuelle()) { window.scrollTo(0, 0); if (versetCible) allerAuVerset(versetCible); } }
}

// Fait défiler les résultats jusqu'au verset cible (en chargeant les versets suivants s'il le faut) et l'encadre.
// Charge les lots de versets jusqu'au verset cible : chaque clic sur « Afficher plus » attend que son lot soit affiché
// (le bouton est alors remplacé), sans quoi un même lot partirait deux fois. S'arrête si le lecteur change de page.
async function allerAuVerset(ref) {
  const adresse = location.hash;
  const fin = Date.now() + 120000;
  while (Date.now() < fin && location.hash === adresse) {
    const carte = contenu.querySelector(`.verset[data-cle="${ref}"]`);
    if (carte) {
      carte.classList.add('cible');
      carte.scrollIntoView({ block: 'center' });
      setTimeout(() => carte.classList.remove('cible'), 4000);
      return;
    }
    const plus = contenu.querySelector('.plus');
    if (!plus) return;
    plus.click();
    while (plus.isConnected && Date.now() < fin) await new Promise((r) => setTimeout(r, 40));
  }
}
function erreur(e) { console.error(e); message(`<span class="erreur">Erreur : ${echapper(e.message)}</span>`); }

// Croix pour effacer le champ de recherche
const champ = $('#requete');
const majCroix = () => { $('#effacer').hidden = !champ.value; };
champ.addEventListener('input', majCroix);
$('#effacer').addEventListener('click', () => { champ.value = ''; majCroix(); champ.focus(); });
champ.addEventListener('keydown', (e) => { if (e.key === 'Escape' && champ.value) { e.stopPropagation(); champ.value = ''; majCroix(); } });

$('#formulaire').addEventListener('submit', (e) => {
  e.preventDefault();
  const cible = lienRequete($('#requete').value.trim());
  if (location.hash === cible) router(); else location.hash = cible;
});
for (const [id, cle] of [['mot-entier', 'motEntier'], ['contigus', 'contigus']]) {
  $(`#${id}`).checked = preferences.lire(cle, '0') === '1';
  $(`#${id}`).addEventListener('change', (e) => { preferences.ecrire(cle, e.target.checked ? '1' : '0'); router(); });
}
$('#theme').addEventListener('click', () => {
  const sombre = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'sombre'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  const nouveau = sombre ? 'clair' : 'sombre';
  document.documentElement.dataset.theme = nouveau;
  preferences.ecrire('theme', nouveau);
});

// Menu « Interprétation » de l'en-tête (décisions du 4 déc. 2026) : une seule liste en deux catégories, Tanzil (textes de
// tanzil.net dont le fichier a été déployé) et Alfamous (membres de l'annuaire « interpretes »). Le choix est montré
// sous chaque verset (bouton Interprétations) et cherché avec le latin.
let tanzilDispo = [];
async function chargerInterpretes() {
  try {
    const { db, F } = await firebase();
    const snap = await avecDelai(F.getDocsFromServer(F.collection(db, 'interpretes')));
    return snap.docs.map((d) => ({ uid: d.id, nom: d.data().nom })).filter((m) => m.nom);
  } catch { return []; }
}
async function carteMembre(uid) {
  const { db, F } = await firebase();
  const snap = await lireDocs(F.query(F.collection(db, 'interpretations'), F.where('auteurUid', '==', uid))); // sans réseau : copie de l'appareil
  return carteInterpretations(snap.docs.map((d) => d.data()));
}
let membres = [];
// Le choix est gardé dans le navigateur ; un membre pas encore chargé (ou disparu de l'annuaire) laisse « No Comment ».
function remplirMenu() {
  const select = $('#traduction');
  const valeur = preferences.lire('traduction', '');
  select.innerHTML = optionsMenu(tanzilDispo, membres, session.utilisateur?.uid);
  select.value = valeur;
  if (select.value !== valeur) select.value = '';
  select.closest('label').hidden = !tanzilDispo.length && !membres.length;
}
async function appliquerSource() {
  const select = $('#traduction');
  const src = sourceDe(select.value);
  if (!src) { traductionActive = null; return; }
  if (src.categorie === 'tanzil') {
    const t = tanzilDispo.find((x) => x.id === src.id);
    traductionActive = t ? { valeur: select.value, categorie: 'tanzil', id: t.id, nom: t.nom, carte: await D.traduction(t.id) } : null;
  } else {
    const m = membres.find((x) => x.uid === src.uid);
    traductionActive = m ? { valeur: select.value, categorie: 'alfamous', uid: m.uid, nom: m.nom, carte: await carteMembre(m.uid).catch(() => { avis(`Interprétations de ${m.nom} indisponibles pour l’instant (réseau ?) : réessayez une fois connecté.`); return new Map(); }) } : null;
  }
}
async function initTraductions() {
  try {
    const [{ traductions }, deployees] = await Promise.all([D.langues(), D.traductionsDisponibles()]);
    tanzilDispo = traductions.filter((x) => x.actif && deployees.includes(x.id));
  } catch { tanzilDispo = []; }
  const select = $('#traduction');
  remplirMenu();
  await appliquerSource();
  select.addEventListener('change', async () => {
    preferences.ecrire('traduction', select.value);
    await appliquerSource(); redessinerInterpretations(); router();
  });
  // Membres interprètes : chargés sans retarder la première page ; un choix « membre » gardé s'applique ensuite.
  chargerInterpretes().then(async (liste) => {
    membres = liste;
    remplirMenu();
    const pref = preferences.lire('traduction', '');
    if (sourceDe(pref)?.categorie === 'alfamous' && select.value === pref) { await appliquerSource(); redessinerInterpretations(); router(); }
  });
}
// Une interprétation publiée, modifiée ou masquée : annuaire et texte du membre choisi rechargés.
document.addEventListener('interpretation-publiee', async (e) => {
  const nouveauMembre = !membres.some((m) => m.uid === e.detail.uid);
  if (nouveauMembre) { membres = await chargerInterpretes(); remplirMenu(); }
  if (traductionActive?.categorie === 'alfamous') {
    traductionActive.carte = await carteMembre(traductionActive.uid).catch(() => traductionActive.carte);
  }
});

window.addEventListener('hashchange', router);
// Interprétations : textes Tanzil (catégorie Tanzil) et interprétation choisie dans l'en-tête.
definirSourcesInterpretations({ tanzil: () => tanzilDispo, texteTanzil: (id) => D.traduction(id), active: () => traductionActive });
// Fiche du verset (page Tafsir) : la même carte que dans Lecture.
definirRenduVerset(async (s, v) => {
  const [t, m] = await Promise.all([D.texte(s), D.motsSiPossible(s)]);
  const x = t.versets.find((y) => y.v === v);
  return x ? carteVerset(s, x, m?.versets[v], null) : '';
});
initNavigation();
initHorsLigne();
initGardeCommunaute(); // articles et témoignages gardés : mis à jour au retour du réseau (robustesse, 7 déc. 2026)
initFileAttente(); // Notes et commentaires écrits sans réseau : compteur ⏳, envoi au retour, refus gardés
initCommentaires(contenu);
initInterpretations(contenu);
initChamps();
initClics(contenu);
initNotes(contenu);
initLexique();
initSons();
initApprendre();
initSelectionVoix();
initMembres(contenu);
initMentions();
initSite();
initHistorique({ lexique: clesLexique });
initSelection({ traduction: () => traductionActive });
initArticlesLiens(contenu);
initCompte();
initNotifications();
initRecitation();
initRecitationCompte();
initLecteur({ contenu, naviguer: (hash) => { if (location.hash === hash) return; sansHistorique = true; location.hash = hash; } })
  .catch((e) => console.error('Lecteur audio :', e));
// Connexion ou déconnexion : menu à jour ; Mes Notes et forum redessinés.
surChangement(() => {
  menuNotes();
  remplirMenu(); // « (vous) » à côté de son nom dans la catégorie Alfamous
  if (/^#\/(notes|note\/|forum|fil\/|lexique(\/|$)|sons\/|membres$|moi$|articles?(\/|$|\?)|temoignages?(\/|$)|biblio(\/|$|\?)|contact(\/|$)|profil\/|voix$)/.test(location.hash)) router();
  // Messages non lus de Contact (pastille de l'onglet) ; la page Contact les compte elle-même.
  if (!/^#\/contact(\/|$)/.test(location.hash)) compterNonLus();
});
Promise.all([
  initTraductions(),
  D.sourates().then((l) => { nbVersets = [0, ...l.map((x) => x.versets)]; }).catch(() => {}),
]).finally(router);
