// Apprendre (chantier 5, docs/SONS.md ; onglet à part depuis le chantier E, 3 déc. 2026, pour un large public, enfants
// compris) : #/apprendre (les étapes) et #/apprendre/<n> (une étape). Les anciennes adresses #/sons/apprendre… y mènent.
//  1. L'alphabet : chaque lettre, son nom dit à voix haute, ses formes (seule, début, milieu, fin), lien vers sa fiche.
//  2. Les voyelles : une lettre au choix avec fatha, kasra, damma, soukoun, voyelles longues, shadda, tanwin.
//  3. Écouter et choisir : 10 syllabes dites, à reconnaître parmi quatre (même lettre, même voyelle, ou au hasard).
//  4. Lire un verset : sens et lecture sous chaque mot ; lecture mot à mot (chantier D : chaque mot dit et surligné,
//     pause pour répéter, suite au verset suivant ; ?lire=mots la lance, depuis le 🎓 d'un verset), syllabe par syllabe,
//     puis le récitateur ; Al-Fatiha par défaut, tout verset au choix (?v=2:255).
// Voix : la voix des membres quand il y en a et que l'option est choisie (comme dans le clavier parlant), sinon la
// voix de l'appareil. L'avancement (étapes ouvertes, meilleur score) est gardé dans le navigateur ; pour un compte
// connecté, il suit le compte sur tous ses appareils (document privé avancements/{uid}, point 3.3, 4 déc. 2026).
import * as D from './donnees.js';
import { echapper } from './commentaires-format.js';
import { dire } from './clavier-parlant.js';
import { voixParSyllabe, jouer, arreterVoix, cleVoix } from './banque-voix.js';
import { MESSAGES_LECTURE, DELAI_SILENCE } from './lecteur-outils.js';
import { planEcoute, adresseSource, adresseSecours, debloquer } from './recitation-source.js';
import { messageBlocage } from './recitation-outils.js';
import { avis } from './avis.js';
import { lireMot } from './sons-outils.js';
import { session, surChangement } from './compte.js';
import { firebase, avecDelai } from './firebase.js';
import { fenetreSerie } from './serie-voix.js';
import { ETAPES, ALPHABET, formes, voyellesDe, creerQuestion, lectureCle, morceauxMot, etoiles, MAX_ETOILES, fusionnerAvancements, memeAvancement, versetVoisin, dureeRepeter, positionsMots, motAuCaractere, calendrierMots } from './apprendre-outils.js';
import { ampouleTitre } from './aides-outils.js';

const pref = {
  lire(cle, defaut) { try { const v = localStorage.getItem(cle); return v == null ? defaut : JSON.parse(v); } catch { return defaut; } },
  ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée */ } },
};
const ar = (t) => `<span class="ar" lang="ar">${echapper(t)}</span>`;
const lienEtape = (n) => `#/apprendre/${n}`;

// ---------- Voix ----------
let voix = null; // Map clé → enregistrements (option « voix des membres »)
async function chargerVoixMembres() {
  if (pref.lire('sonsSource', 'ia') !== 'membres') return null;
  try { voix = new Map([...(await voixParSyllabe('ar')), ...(await voixParSyllabe('fr'))]); } catch { voix = null; }
  return voix;
}
async function parler(texte, langue = 'ar') {
  arreterVoix();
  const a = voix?.get(cleVoix(langue, texte))?.[0];
  if (a) { try { await jouer(a); return; } catch { /* fichier injoignable : synthèse */ } }
  await dire(texte, langue);
}

let lecture = null; // { arret } pendant une lecture suivie
let recitation = null; // Audio du récitateur
function toutArreter() {
  if (lecture) lecture.arret = true;
  lecture = null;
  window.speechSynthesis?.cancel();
  arreterVoix();
  recitation?.pause();
  recitation = null;
  document.querySelectorAll('.app-unite.dite, .app-verset.recite, .app-mot.dit').forEach((el) => el.classList.remove('dite', 'recite', 'dit'));
  document.querySelectorAll('[data-app="lire"]').forEach((b) => { b.textContent = 'Syllabe par syllabe'; });
  document.querySelectorAll('[data-app="mots"]').forEach((b) => { b.textContent = '▶ Lire'; });
  document.querySelectorAll('[data-app="reciter"]').forEach((b) => { b.textContent = '🎧 Récitateur'; });
}

// ---------- Avancement ----------
// Copie du navigateur : « sonsApprendre » pour un visiteur, « sonsApprendre:<uid> » pour un compte (deux enfants sur une
// même tablette gardent chacun leurs étoiles). Compte connecté : fusion avec avancements/{uid} à la connexion et après
// chaque étoile (1,5 s) ; les étoiles gagnées ici sans compte rejoignent le compte.
const CLE_VISITEUR = 'sonsApprendre';
const cleAvancement = () => (session.utilisateur ? `${CLE_VISITEUR}:${session.utilisateur.uid}` : CLE_VISITEUR);
// Compte : sa copie et celle du visiteur de ce navigateur (qui la rejoindra à la synchronisation).
const avancement = () => fusionnerAvancements(pref.lire(cleAvancement(), {}), session.utilisateur ? pref.lire(CLE_VISITEUR, {}) : {});
let attenteAvancement = null;
function enregistrerAvancement(a) {
  pref.ecrire(cleAvancement(), a);
  if (session.utilisateur) { clearTimeout(attenteAvancement); attenteAvancement = setTimeout(synchroniserAvancement, 1500); }
}
function marquerVue(n) {
  const a = avancement();
  if (!a.vues.includes(n)) { a.vues.push(n); enregistrerAvancement(a); }
}
let derniereVue = null; // contenu de l'accueil affiché, redessiné quand les étoiles du compte arrivent
async function synchroniserAvancement() {
  const uid = session.utilisateur?.uid;
  if (!uid) return;
  try {
    const { db, F } = await firebase();
    const ref = F.doc(db, `avancements/${uid}`);
    let fusion = null;
    await avecDelai(F.runTransaction(db, async (tr) => {
      const snap = await tr.get(ref);
      const distant = snap.exists() ? snap.data() : {};
      fusion = fusionnerAvancements(pref.lire(`${CLE_VISITEUR}:${uid}`, {}), pref.lire(CLE_VISITEUR, {}), distant);
      if (!snap.exists() || !memeAvancement(fusion, distant)) tr.set(ref, { ...fusion, majLe: F.serverTimestamp() });
    }));
    if (session.utilisateur?.uid !== uid) return;
    pref.ecrire(`${CLE_VISITEUR}:${uid}`, fusion);
    if (derniereVue?.isConnected && derniereVue.querySelector('.app-accueil')) vueAccueil(derniereVue);
  } catch (e) { console.warn('Étoiles non synchronisées :', e?.code || e); }
}


const navEtapes = (n) => `<nav class="app-etapes" aria-label="Étapes">${ETAPES.map((e) => `<a href="${lienEtape(e.n)}" class="${e.n === n ? 'actif' : ''}"${e.n === n ? ' aria-current="step"' : ''}>${e.n}. ${echapper(e.titre)}</a>`).join('')}</nav>`;
const basEtape = (n) => `<div class="app-bas">${n > 1 ? `<a class="btn" href="${lienEtape(n - 1)}">← ${echapper(ETAPES[n - 2].titre)}</a>` : '<span></span>'}
  ${n < ETAPES.length ? `<a class="btn principal" href="${lienEtape(n + 1)}">${echapper(ETAPES[n].titre)} →</a>` : '<a class="btn" href="#/clavier">Continuer avec le clavier parlant →</a>'}</div>`;

// ---------- Accueil ----------
// Illustration de chaque étape (grandes lettres, pour tous les âges).
const IMAGES = { 1: 'ا ب ت', 2: 'بَ بِ بُ', 3: '👂', 4: '﴿ ﴾' };
const rangEtoiles = (k, max) => `<span class="app-etoiles" aria-label="${k} étoile${k > 1 ? 's' : ''} sur ${max}">${'★'.repeat(k)}<span class="app-etoile-vide">${'☆'.repeat(max - k)}</span></span>`;

function vueAccueil(contenu) {
  const a = avancement();
  const total = ETAPES.reduce((t, e) => t + etoiles(e.n, a), 0);
  contenu.innerHTML = `<div class="app-accueil">
    <div class="titre"><h1>🎓 Iqraʾ</h1>${ampouleTitre('Iqraʾ', `Quatre étapes, à faire dans l'ordre ou non. Touchez une lettre ou une syllabe : elle est dite à voix haute.`)}<span class="resume">lire l'arabe du Coran, de la lettre au verset</span></div>
    <p class="app-total">${rangEtoiles(total, MAX_ETOILES)} <span class="discret">${total ? `${total} étoile${total > 1 ? 's' : ''} gagnée${total > 1 ? 's' : ''}` : 'Ouvrez une étape pour gagner une étoile.'}</span></p>
    <div class="app-cartes">${ETAPES.map((e) => {
      const max = e.n === 3 ? 3 : 1;
      return `<a class="app-carte" href="${lienEtape(e.n)}">
        <span class="app-image${e.n === 3 ? '' : ' ar'}"${e.n === 3 ? ' aria-hidden="true"' : ' lang="ar" aria-hidden="true"'}>${IMAGES[e.n]}</span>
        <span class="app-carte-texte"><b><span class="app-num">${e.n}</span> ${echapper(e.titre)}</b>
          <span class="discret">${echapper(e.resume)}</span>
          ${rangEtoiles(etoiles(e.n, a), max)}${e.n === 3 && a.score != null ? ` <span class="discret">meilleur score : ${a.score} / 10</span>` : ''}</span></a>`;
    }).join('')}</div>
    <p class="legende">Les voix des membres remplacent la voix de l'appareil quand l'option est choisie dans le
      <a href="#/clavier">clavier parlant</a> (« Voix et vitesse »). Pour aller plus loin : <a href="#/sons">🎵 les fiches des sons</a>.
      ${session.utilisateur ? 'Vos étoiles suivent votre compte, sur tous vos appareils.' : 'Les étoiles sont gardées dans ce navigateur ; connectez-vous (en haut à droite) pour les retrouver sur tous vos appareils.'}</p></div>`;
  derniereVue = contenu;
}

// ---------- 1. Alphabet ----------
function vueAlphabet(contenu) {
  contenu.innerHTML = `${navEtapes(1)}<div class="titre"><h1>1. L'alphabet</h1>${ampouleTitre("1. L'alphabet", `Touchez une lettre pour entendre son nom. Dans le mot, la plupart des lettres se lient à la suivante et changent de forme ; six ne se lient jamais à la suivante (ا د ذ ر ز و).`)}<span class="resume">28 lettres et la hamza ; de droite à gauche</span></div>
    <div class="app-alphabet">${ALPHABET.map((x) => {
      const f = formes(x.lettre);
      return `<div class="app-lettre">
        <button type="button" class="app-grande" data-app="nom" data-dire="${echapper(x.nomAr)}" aria-label="Entendre ${echapper(x.nom)}">${ar(x.lettre)}</button>
        <span class="app-nom">${echapper(x.nom)} ${ar(x.nomAr)}</span>
        <span class="app-formes" title="fin · milieu · début (de droite à gauche : début à droite)">${ar(`${f.fin}  ${f.milieu}  ${f.debut}`)}</span>
        ${f.lieApres ? '' : '<span class="etiquette">ne se lie pas après</span>'}
        ${x.son ? `<a href="#/sons/${encodeURIComponent(x.son)}" class="app-fiche">fiche</a>` : `<span class="legende">${echapper(x.note)}</span>`}
      </div>`;
    }).join('')}</div>
    <p class="legende">Sous chaque nom : la lettre en fin, au milieu et en début de mot (lu de droite à gauche).</p>${basEtape(1)}`;
}

// ---------- 2. Voyelles ----------
function vueVoyelles(contenu) {
  const choisie = pref.lire('sonsApprendreLettre', 'ب');
  contenu.innerHTML = `${navEtapes(2)}<div class="titre"><h1>2. Les voyelles</h1>${ampouleTitre('2. Les voyelles', `Trois voyelles brèves s'écrivent au-dessus ou au-dessous de la lettre : <b>fatha</b> (a), <b>kasra</b> (i), <b>damma</b> (ou). Le <b>soukoun</b> dit qu'il n'y a pas de voyelle. Alif, ya et waw allongent la voyelle. La <b>shadda</b> double la lettre ; le <b>tanwin</b> ajoute un n.`)}<span class="resume">une syllabe = une lettre + une voyelle</span></div>
    <label class="app-choix-lettre">Lettre <select id="app-lettre">${ALPHABET.filter((x) => x.son).map((x) => `<option value="${x.lettre}"${x.lettre === choisie ? ' selected' : ''}>${x.lettre} · ${echapper(x.nom)}</option>`).join('')}</select></label>
    <div class="app-voyelles" id="app-voyelles"></div>${basEtape(2)}`;
  const dessiner = (l) => {
    contenu.querySelector('#app-voyelles').innerHTML = voyellesDe(l).map((v) => `<button type="button" class="app-syl" data-app="dire" data-dire="${echapper(v.dire)}">
      ${ar(v.ar)}<b>${echapper(v.lecture)}</b><span class="discret">${echapper(v.nom)}</span></button>`).join('');
  };
  dessiner(choisie);
  contenu.querySelector('#app-lettre').addEventListener('change', (e) => { pref.ecrire('sonsApprendreLettre', e.target.value); dessiner(e.target.value); });
}

// ---------- 3. Écouter et choisir ----------
const QUESTIONS = 10;
let jeu = null; // { mode, i, bons, question, repondu }
function vueQuiz(contenu) {
  const mode = pref.lire('sonsApprendreMode', 'voyelle');
  contenu.innerHTML = `${navEtapes(3)}<div class="titre"><h1>3. Écouter et choisir</h1>${ampouleTitre('3. Écouter et choisir', `Touchez <b>▶ Écouter</b>, puis la syllabe entendue. Commencez par les voyelles (même lettre), puis les lettres voisines (ح / ه / خ, س / ص…), là où l'oreille se trompe le plus.`)}<span class="resume">${QUESTIONS} syllabes</span></div>
    <div class="filtres" role="group" aria-label="Difficulté">${[['voyelle', 'Les voyelles'], ['lettre', 'Les lettres'], ['tout', 'Tout']].map(([k, l]) => `<button type="button" data-app-mode="${k}" class="${k === mode ? 'actif' : ''}">${l}</button>`).join('')}</div>
    <div class="app-quiz bloc" id="app-quiz"></div>${basEtape(3)}`;
  const zone = contenu.querySelector('#app-quiz');
  const nouvellePartie = (m) => { jeu = { mode: m, i: 0, bons: 0 }; question(); };
  function question() {
    if (jeu.i >= QUESTIONS) {
      const a = avancement();
      if (a.score == null || jeu.bons > a.score) { a.score = jeu.bons; enregistrerAvancement(a); }
      const k = etoiles(3, { score: jeu.bons });
      zone.innerHTML = `<p class="app-bravo">${jeu.bons === QUESTIONS ? 'Bravo, parfait !' : jeu.bons >= 7 ? 'Bravo !' : jeu.bons >= 4 ? 'Bien joué !' : jeu.bons ? 'C’est un début, on recommence ?' : 'On recommence ?'}</p>
        ${k && jeu.bons ? `<p class="app-etoiles-gagnees">${rangEtoiles(k, 3)}</p>` : ''}
        <p class="app-score"><b>${jeu.bons} / ${QUESTIONS}</b></p>
        <p class="discret">Meilleur score : ${avancement().score} / ${QUESTIONS}</p>
        <button type="button" class="btn principal" data-app="rejouer">Recommencer</button>`;
      return;
    }
    jeu.question = creerQuestion(jeu.mode);
    jeu.repondu = false;
    zone.innerHTML = `<div class="app-quiz-haut"><span class="discret">Question ${jeu.i + 1} / ${QUESTIONS} · ${jeu.bons} bonne${jeu.bons > 1 ? 's' : ''}</span>
        <button type="button" class="btn principal" data-app="ecouter">▶ Écouter</button></div>
      <div class="app-reponses">${jeu.question.choix.map((k) => `<button type="button" class="app-syl" data-app="repondre" data-cle="${echapper(k)}">${ar(k)}<b>${echapper(lectureCle(k))}</b></button>`).join('')}</div>
      <p class="form-msg" id="app-verdict" role="status"></p>`;
    parler(jeu.question.bonne);
  }
  zone.addEventListener('click', (e) => {
    const b = e.target.closest('[data-app]');
    if (!b || !jeu) return;
    if (b.dataset.app === 'ecouter') parler(jeu.question.bonne);
    if (b.dataset.app === 'rejouer') nouvellePartie(jeu.mode);
    if (b.dataset.app === 'repondre' && !jeu.repondu) {
      jeu.repondu = true;
      const juste = b.dataset.cle === jeu.question.bonne;
      if (juste) jeu.bons++;
      zone.querySelectorAll('[data-app="repondre"]').forEach((x) => {
        x.disabled = true;
        if (x.dataset.cle === jeu.question.bonne) x.classList.add('juste');
        else if (x === b) x.classList.add('faux');
      });
      const verdict = zone.querySelector('#app-verdict');
      verdict.classList.toggle('ok', juste); // juste : vert ; faux : rouge (couleur par défaut de .form-msg)
      verdict.innerHTML = `${juste ? '✓ Juste' : `✗ C'était ${ar(jeu.question.bonne)} (${echapper(lectureCle(jeu.question.bonne))})`}
        <button type="button" class="btn" data-app="suivante">${jeu.i + 1 < QUESTIONS ? 'Suivante →' : 'Voir le score'}</button>`;
    }
    if (b.dataset.app === 'suivante') { jeu.i++; question(); }
  });
  contenu.querySelectorAll('[data-app-mode]').forEach((b) => b.addEventListener('click', () => {
    contenu.querySelectorAll('[data-app-mode]').forEach((x) => x.classList.toggle('actif', x === b));
    pref.ecrire('sonsApprendreMode', b.dataset.appMode);
    nouvellePartie(b.dataset.appMode);
  }));
  zone.innerHTML = `<p>Prêt ? Le son part dès que vous commencez.</p><button type="button" class="btn principal" data-app="commencer">Commencer</button>`;
  zone.querySelector('[data-app="commencer"]').addEventListener('click', () => nouvellePartie(pref.lire('sonsApprendreMode', 'voyelle')));
}

// ---------- 4. Lire un verset ----------
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function vueVerset(contenu, ref, params = new URLSearchParams()) {
  const [s, v] = (ref && /^\d{1,3}:\d{1,3}$/.test(ref) ? ref : '1:1').split(':').map(Number);
  const [mots, sourates] = await Promise.all([D.mots(s), D.sourates()]);
  const nb = sourates[s - 1]?.versets ?? 0;
  const liste = mots.versets[String(v)];
  if (!liste) { contenu.innerHTML = `${navEtapes(4)}<p class="message">Verset introuvable : ${s}:${v}. <a href="${lienEtape(4)}">Revenir à 1:1</a></p>`; return; }
  const precedent = versetVoisin(s, v, sourates, -1);
  const suivant = versetVoisin(s, v, sourates, 1);
  // mode : « normale » (le verset d'un trait, le mot dit encadré au fil de la voix) ou « mots » (un mot, une pause, le suivant).
  const opt = { mode: 'normale', pause: 300, repeter: false, suite: false, ...pref.lire('apprendreMots', {}) };
  const motHtml = (m) => {
    const [, , arabe, sens] = m;
    return `<span class="app-mot" data-mot="${echapper(arabe)}" data-syllabes="${morceauxMot(arabe).filter((x) => x.unite).length}"><span class="ar" lang="ar">${morceauxMot(arabe).map((x) => (x.unite
      ? `<span class="app-unite" data-app="dire" data-dire="${echapper(x.unite.dire)}" data-langue="${x.unite.langue}" role="button" tabindex="0">${echapper(x.texte)}</span>`
      : echapper(x.texte))).join('')}</span>
      <small class="app-lecture" data-app="dire" data-dire="${echapper(arabe)}" data-langue="ar" role="button" tabindex="0" title="Entendre le mot">${echapper(lireMot(arabe))}</small><small class="discret">${echapper(sens || '')}</small></span>`;
  };
  contenu.innerHTML = `${navEtapes(4)}<div class="titre"><h1>4. Lire un verset</h1>${ampouleTitre('4. Lire un verset', `<b>▶ Lire</b> dit le verset et encadre chaque mot, avec son sens : d'un trait (<b>normale</b>) ou <b>mot à mot</b>, avec la pause de votre choix ; <b>⏸</b> la met en pause, <b>▶ Reprendre</b> repart du même mot. Touchez un mot pour l'entendre : la lecture partira de lui (pendant une lecture, elle y saute). <b>Syllabe par syllabe</b> surligne chaque syllabe ; <b>Récitateur</b> fait entendre la récitation.`)}<span class="resume">${s}:${v}${s === 1 ? ' · Al-Fatiha' : ''}</span></div>
    <div class="app-barre">
      ${precedent ? `<a class="btn" href="${lienEtape(4)}?v=${precedent}" aria-label="Verset précédent">← ${precedent}</a>` : ''}
      <form class="app-aller" data-app-aller><input name="ref" value="${s}:${v}" inputmode="numeric" aria-label="Verset (sourate:verset)" data-sans-clavier><button class="btn">Aller</button></form>
      ${suivant ? `<a class="btn" href="${lienEtape(4)}?v=${suivant}" aria-label="Verset suivant">${suivant} →</a>` : ''}
    </div>
    <div class="bloc app-verset" dir="rtl">${liste.map(motHtml).join('')}</div>
    <div class="app-barre"><button type="button" class="btn principal" data-app="mots">▶ Lire</button>
      <button type="button" class="btn" data-app="debut" hidden title="Reprendre au premier mot">⏮ Du début</button>
      <div class="filtres" role="group" aria-label="Façon de lire">${[['normale', 'Normale'], ['mots', 'Mot à mot']].map(([k, l]) => `<button type="button" data-app-lecture="${k}" class="${opt.mode === k ? 'actif' : ''}" aria-pressed="${opt.mode === k}">${l}</button>`).join('')}</div></div>
    <div class="app-barre app-reglages-mots"${opt.mode === 'mots' ? '' : ' hidden'}>
      <label class="app-option">Pause entre deux mots <input type="range" min="0" max="1500" step="100" value="${opt.pause}" data-app-opt="pause" aria-label="Pause entre deux mots"> <output data-app-pause>${(opt.pause / 1000).toLocaleString('fr', { minimumFractionDigits: 1 })} s</output></label>
      <label class="app-option"><input type="checkbox" data-app-opt="repeter"${opt.repeter ? ' checked' : ''}> Laisser le temps de répéter</label></div>
    <div class="app-barre"><label class="app-option"><input type="checkbox" data-app-opt="suite"${opt.suite ? ' checked' : ''}> Continuer au verset suivant</label></div>
    <div class="app-barre"><button type="button" class="btn" data-app="lire">Syllabe par syllabe</button>
      <button type="button" class="btn" data-app="reciter">🎧 Récitateur</button>
      <a class="btn" href="#/q/${s}:${v}">Ouvrir le verset</a>
      ${session.utilisateur && session.niveau >= 1 ? `<button type="button" class="btn" data-app-serie="${s}:${v}">🎙 Enregistrer les mots de ce verset</button>` : ''}</div>
    ${basEtape(4)}`;
  const verset = contenu.querySelector('.app-verset');
  contenu.querySelector('[data-app-aller]').addEventListener('submit', (e) => {
    e.preventDefault();
    const r = e.target.ref.value.trim().replace('.', ':');
    if (/^\d{1,3}:\d{1,3}$/.test(r)) location.hash = `${lienEtape(4)}?v=${r}`;
  });
  // ▶ Lire. Normale : le verset dit d'un trait par la voix de l'appareil ; le mot dit est encadré au fil de la voix
  // (événements « boundary »), ou, si la voix ne les donne pas, selon un calendrier estimé d'après la longueur des mots.
  // Mot à mot : chaque mot dit (voix d'un membre s'il y en a une, sinon l'appareil), puis la pause choisie (ou le temps
  // de le répéter). À la fin, verset suivant si l'option est choisie (la lecture reprend seule : ?lire=mots).
  const enregistrer = () => pref.ecrire('apprendreMots', opt);
  contenu.querySelectorAll('[data-app-opt]').forEach((c) => c.addEventListener(c.type === 'range' ? 'input' : 'change', () => {
    if (c.type === 'range') {
      opt.pause = Number(c.value);
      contenu.querySelector('[data-app-pause]').textContent = `${(opt.pause / 1000).toLocaleString('fr', { minimumFractionDigits: 1 })} s`;
    } else opt[c.dataset.appOpt] = c.checked;
    enregistrer();
  }));
  contenu.querySelectorAll('[data-app-lecture]').forEach((b) => b.addEventListener('click', () => {
    opt.mode = b.dataset.appLecture;
    enregistrer();
    contenu.querySelectorAll('[data-app-lecture]').forEach((x) => { x.classList.toggle('actif', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    contenu.querySelector('.app-reglages-mots').hidden = opt.mode !== 'mots';
    if (lecture && type === 'mots') suspendre();
  }));
  // Pause et reprise (demande de l'auteur) : « depart » = mot où la prochaine lecture commence (mot touché à l'arrêt, ou
  // mot en cours au moment de la pause) ; toucher un mot pendant une lecture la fait repartir de ce mot.
  const motsDuVerset = [...verset.querySelectorAll('.app-mot')];
  let depart = 0;
  let courant = 0;
  let type = null; // 'mots' (▶ Lire) ou 'syllabes' pendant une lecture
  const boutonMots = contenu.querySelector('[data-app="mots"]');
  const boutonSyl = contenu.querySelector('[data-app="lire"]');
  const boutonDebut = contenu.querySelector('[data-app="debut"]');
  function majBoutons() {
    const lit = lecture ? type : null;
    boutonMots.textContent = lit === 'mots' ? '⏸ Pause' : depart ? '▶ Reprendre' : '▶ Lire';
    boutonSyl.textContent = lit === 'syllabes' ? '⏸ Pause' : 'Syllabe par syllabe';
    boutonDebut.hidden = !depart;
    motsDuVerset.forEach((m, k) => m.classList.toggle('depart', !lit && depart > 0 && k === depart));
  }
  function suspendre() { depart = courant; toutArreter(); type = null; majBoutons(); }
  const encadrer = (k) => {
    courant = k;
    const m = motsDuVerset[k];
    if (!m || m.classList.contains('dit')) return;
    verset.querySelectorAll('.app-mot.dit').forEach((x) => x.classList.remove('dit'));
    m.classList.add('dit');
    m.scrollIntoView({ block: 'nearest' });
  };
  async function lireSyllabes(l, k0) {
    for (const [j, m] of motsDuVerset.slice(k0).entries()) {
      courant = k0 + j;
      for (const u of m.querySelectorAll('.app-unite')) {
        if (l.arret) return;
        verset.querySelectorAll('.app-unite.dite').forEach((x) => x.classList.remove('dite'));
        u.classList.add('dite');
        await parler(u.dataset.dire, u.dataset.langue);
      }
    }
  }
  async function lireNormale(l, k0) {
    const tranche = motsDuVerset.slice(k0).map((m) => m.dataset.mot);
    const { texte, debuts } = positionsMots(tranche);
    const { departs, total } = calendrierMots(tranche, 85 / pref.lire('sonsVitesse', 1));
    let minuteries = [];
    let suivie = false; // la voix donne les mots : plus de calendrier
    let partie = false; // la voix a démarré (sinon : pas de voix arabe, les mots sont encadrés sans être dits)
    const debut = Date.now();
    const planifier = () => {
      minuteries.forEach(clearTimeout);
      minuteries = suivie ? [] : departs.map((t, k) => setTimeout(() => { if (!l.arret && !suivie) encadrer(k0 + k); }, t));
    };
    encadrer(k0);
    planifier();
    await dire(texte, 'ar', {
      surDebut: () => { partie = true; planifier(); }, // le calendrier part quand la voix part vraiment
      surMot: (i) => { if (!suivie) { suivie = true; minuteries.forEach(clearTimeout); } if (!l.arret) encadrer(k0 + motAuCaractere(debuts, i)); },
    });
    // Pas de voix, ou voix « finie » aussitôt sans rien dire (appareil sans voix arabe, Chrome sous Linux) : le
    // calendrier encadre les mots jusqu'au bout au lieu de s'arrêter sur le premier.
    const muette = !partie || (!suivie && Date.now() - debut < total * 0.3);
    if (muette && !l.arret) await pause(Math.max(0, total - (Date.now() - debut)));
    minuteries.forEach(clearTimeout);
  }
  async function lireMotAMot(l, k0) {
    for (const [j, m] of motsDuVerset.slice(k0).entries()) {
      if (l.arret) return;
      encadrer(k0 + j);
      await parler(m.dataset.mot, 'ar');
      if (l.arret) return;
      const attente = opt.repeter ? dureeRepeter(Number(m.dataset.syllabes)) : opt.pause;
      if (attente) await pause(attente);
    }
  }
  async function lancer(t, k0 = depart) {
    toutArreter();
    const l = { arret: false };
    lecture = l;
    type = t;
    depart = k0;
    courant = k0;
    majBoutons();
    await chargerVoixMembres();
    if (t === 'syllabes') await lireSyllabes(l, k0);
    else if (opt.mode === 'mots') await lireMotAMot(l, k0);
    else await lireNormale(l, k0);
    if (lecture !== l) return;
    toutArreter();
    type = null;
    depart = 0;
    majBoutons();
    continuer(t);
  }
  boutonMots.addEventListener('click', () => { if (lecture && type === 'mots') suspendre(); else lancer('mots'); });
  boutonSyl.addEventListener('click', () => { if (lecture && type === 'syllabes') suspendre(); else lancer('syllabes'); });
  boutonDebut.addEventListener('click', () => { depart = 0; if (lecture && type) lancer(type, 0); else majBoutons(); });
  // Toucher un mot : pendant une lecture, elle repart de ce mot (sans dire la syllabe touchée) ; à l'arrêt, il est dit
  // (initApprendre) et devient le point de départ de ▶ Lire.
  verset.addEventListener('click', (e) => {
    const m = e.target.closest('.app-mot');
    if (!m) return;
    const k = motsDuVerset.indexOf(m);
    if (lecture && type) { e.stopPropagation(); lancer(type, k); return; }
    depart = k;
    majBoutons();
  });
  contenu.querySelector('[data-app-serie]')?.addEventListener('click', (e) => fenetreSerie({ mode: 'mots', verset: e.currentTarget.dataset.appSerie }));
  // Récitateur : ⏸ Pause / ▶ Reprendre (l'enregistrement reprend où il s'est arrêté).
  const boutonRec = contenu.querySelector('[data-app="reciter"]');
  boutonRec.addEventListener('click', () => {
    if (recitation) {
      if (recitation.paused) { recitation.play().catch((e) => echecRecitation(e)); boutonRec.textContent = '⏸ Pause'; }
      else { recitation.pause(); boutonRec.textContent = '▶ Reprendre la récitation'; }
      return;
    }
    toutArreter();
    type = null;
    majBoutons();
    // Source (7 déc. 2026, docs/maquettes/recitation.html) : EveryAyah si permis et en ligne, sinon la récitation
    // personnelle ; visiteur ou membre sans source : message de l'auteur. Robustesse : hors connexion, refus, erreur ou
    // rien après 10 s → dit (avis), jamais muet.
    const plan = planEcoute();
    if (plan.bloque) {
      avis(messageBlocage(plan.bloque), {
        duree: 20000,
        compte: plan.bloque === 'visiteur' ? { texte: 'Créer un compte', action: 'inscription' } : { texte: 'Ma récitation', action: 'recitation' },
      });
      return;
    }
    const audio = new Audio();
    recitation = audio;
    verset.classList.add('recite');
    boutonRec.textContent = '⏸ Pause';
    const essayes = [plan.type];
    const enVrai = () => !String(audio.src).startsWith('data:'); // pas le son vide du déblocage
    const garde = setTimeout(() => { if (recitation === audio && !audio.paused && !(audio.currentTime > 0)) echecRecitation(null, MESSAGES_LECTURE.silence); }, DELAI_SILENCE);
    audio.addEventListener('playing', () => { if (enVrai()) clearTimeout(garde); });
    audio.onended = () => { if (!enVrai()) return; clearTimeout(garde); toutArreter(); continuer('reciter'); };
    // Échec d'un verset : source personnelle suivante (secours), sinon message.
    const poser = (adresse) => {
      if (typeof adresse === 'string') { audio.src = adresse; audio.play().catch((e) => { if (e?.name === 'NotAllowedError' || !secourir()) { clearTimeout(garde); echecRecitation(e); } }); return; }
      debloquer(audio);
      adresse.then((r) => { if (recitation !== audio) return; audio.src = r.src; audio.play().catch((e) => { clearTimeout(garde); echecRecitation(e); }); },
        (e) => { if (recitation === audio && !secourir()) { clearTimeout(garde); echecRecitation(null, e?.lisible ? e.message : MESSAGES_LECTURE.indisponible(`${s}:${v}`)); } });
    };
    const secourir = () => {
      const r = adresseSecours(s, v, essayes);
      if (!r || recitation !== audio) return false;
      essayes.push(r.type);
      poser(r.adresse);
      return true;
    };
    audio.onerror = () => { if (!enVrai() || recitation !== audio) return; if (secourir()) return; clearTimeout(garde); echecRecitation(null, navigator.onLine === false ? MESSAGES_LECTURE.horsLigne : MESSAGES_LECTURE.indisponible(`${s}:${v}`)); };
    poser(adresseSource(plan.type, s, v));
  });
  function echecRecitation(e, message = null) {
    if (e?.name === 'AbortError') return; // arrêtée ou remplacée : pas un échec
    toutArreter();
    boutonRec.textContent = '▶ Réessayer la récitation';
    avis(message || (e?.name === 'NotAllowedError' ? MESSAGES_LECTURE.refus : MESSAGES_LECTURE.indisponible(`${s}:${v}`)), { duree: 12000 });
  }
  // « Continuer au verset suivant » vaut pour les trois lectures (▶ Lire, syllabe par syllabe, récitateur) : la page du
  // verset suivant relance la même lecture (?lire=mots|syllabes|reciter). Le 🎓 d'un verset lance ?lire=mots.
  function continuer(type) {
    if (opt.suite && suivant) location.hash = `${lienEtape(4)}?v=${suivant}&lire=${type}`;
  }
  const relance = { mots: '[data-app="mots"]', syllabes: '[data-app="lire"]', reciter: '[data-app="reciter"]' }[params.get('lire')];
  if (relance) {
    // L'adresse perd « lire » (pas de relance au retour arrière).
    history.replaceState(history.state, '', `${lienEtape(4)}?v=${s}:${v}`);
    setTimeout(() => contenu.querySelector(relance)?.click(), 0);
  }
}

// ---------- Routage ----------
// #/apprendre, #/apprendre/<n>[?v=s:v] (app.js).
export async function routeApprendre(contenu) {
  const [chemin, qs] = location.hash.split('?');
  const m = chemin.match(/^#\/apprendre(?:\/(\d))?$/);
  if (!m) return false;
  await vueApprendre(contenu, m[1] ? `apprendre/${m[1]}` : 'apprendre', new URLSearchParams(qs || ''));
  return true;
}

export async function vueApprendre(contenu, chemin, params) {
  toutArreter();
  const n = Number(chemin.split('/')[1]) || 0;
  document.title = `${n ? `${ETAPES[n - 1]?.titre ?? ''} — ` : ''}Iqraʾ — Alfamous`;
  await chargerVoixMembres();
  if (n) marquerVue(n);
  if (n === 1) vueAlphabet(contenu);
  else if (n === 2) vueVoyelles(contenu);
  else if (n === 3) vueQuiz(contenu);
  else if (n === 4) await vueVerset(contenu, params.get('v'), params);
  else vueAccueil(contenu);
}

export function initApprendre() {
  // Connexion (ou changement de compte) : les étoiles du compte rejoignent celles du navigateur.
  let uidVu = null;
  surChangement(() => {
    const uid = session.utilisateur?.uid ?? null;
    if (uid === uidVu) return;
    uidVu = uid;
    if (uid) synchroniserAvancement();
    else if (derniereVue?.isConnected && derniereVue.querySelector('.app-accueil')) vueAccueil(derniereVue);
  });
  // Une lettre, une syllabe, une unité d'un verset : on l'entend (clic ou Entrée).
  const entendre = (el) => { if (!lecture) parler(el.dataset.dire, el.dataset.langue || 'ar'); };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-app="nom"], [data-app="dire"]');
    if (el && el.closest('#contenu')) entendre(el);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches?.('.app-unite, .app-lecture')) entendre(e.target);
  });
  window.addEventListener('hashchange', toutArreter);
}
