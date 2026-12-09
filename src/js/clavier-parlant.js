// Clavier parlant (chantier 3, docs/SONS.md) : #/clavier (bandeau d'iqraʾ ; #/sons/clavier y renvoie).
// Un tableau (zone de texte) au-dessus du clavier à l'écran (clavier.js, ouvert d'office).
//  - Mode muet (par défaut) : saisie libre, comme partout ailleurs (conversion arabe ⇄ latin comprise).
//  - Mode parlant : une touche qui a une fiche (lettre arabe, française, kabyle, tifinagh) insère la fiche complète
//    sur une nouvelle ligne et dit le nom de la lettre ; les autres touches (voyelles, signes, espace) s'écrivent.
//    Touches du clavier à l'écran (événement « clavier-touche ») et du clavier physique (beforeinput).
//  - « Lire depuis le curseur » : lit le texte unité par unité (syllabe pour l'arabe et le tifinagh, mot pour le
//    latin) et surligne ce qui est dit, grâce à un calque placé derrière la zone de texte (mêmes mesures).
//  - Voix : synthèse vocale de l'appareil par défaut (voix arabe et voix française au choix, vitesse) ; option « voix
//    des membres » (chantier 4) : une syllabe (un mot latin) enregistrée par un membre est jouée, sinon la synthèse.
// Le texte du tableau est gardé dans ce navigateur (brouillon) ; il n'est envoyé nulle part.
import * as D from './donnees.js';
import { echapper } from './commentaires-format.js';
import { ouvrir as ouvrirClavier, inserer } from './clavier.js';
import { ficheDeTouche, langueDeTouche, toutesLesFiches, texteAInserer, unitesDeLecture } from './clavier-parlant-outils.js';
import { sonDeTouche } from './sons-outils.js';
import { voixParSyllabe, jouer, arreterVoix, cleVoix } from './banque-voix.js';
import { LETTRES_FR } from './sons-donnees.js';
import { ampouleTitre } from './aides-outils.js';
import { avis } from './avis.js';

const pref = {
  lire(cle, defaut) { try { const v = localStorage.getItem(cle); return v == null ? defaut : JSON.parse(v); } catch { return defaut; } },
  ecrire(cle, v) { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée */ } },
};
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
export const ICONE_PARLANT = svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>');
const ICONE_MUET = svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>');
const VITESSES = [0.5, 0.75, 1, 1.25];
const parole = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

let parlant = false;
let lecture = null; // { unites, i } pendant la lecture
let index = null;   // donnees/syllabes.json (exemples du Coran dans les fiches arabes)
let zone = null;    // { ta, fond, contenu }

// ---------- Voix ----------
function voixDe(langue) {
  const p = parole();
  if (!p) return null;
  const prefixe = langue === 'ar' ? 'ar' : 'fr';
  const liste = p.getVoices().filter((v) => v.lang?.toLowerCase().startsWith(prefixe));
  const choisie = pref.lire(`sonsVoix-${prefixe}`, '');
  return liste.find((v) => v.voiceURI === choisie) || liste[0] || null;
}

// Dit un texte ; la promesse se résout à la fin (ou après un délai, si la voix ne prévient pas).
// suivi (facultatif) : { surDebut(), surMot(charIndex) } — la lecture mot à mot d'Apprendre suit ainsi la voix.
export function dire(texte, langue, suivi = {}) {
  const p = parole();
  const vitesse = pref.lire('sonsVitesse', 1);
  const delai = Math.round((900 + [...texte].length * 260) / vitesse);
  return new Promise((fini) => {
    const minuterie = setTimeout(fini, delai + 1500);
    const terminer = () => { clearTimeout(minuterie); fini(); };
    // Robustesse (7 déc. 2026) : sans voix, on le dit (une fois par visite) au lieu de rester muet.
    if (!p) {
      avis("Cet appareil n'a pas de voix de synthèse : le texte est montré sans être dit.", { cle: 'sans-synthese' });
      clearTimeout(minuterie); setTimeout(fini, delai); return;
    }
    const u = new SpeechSynthesisUtterance(texte);
    u.lang = langue === 'ar' ? 'ar-SA' : 'fr-FR';
    const v = voixDe(langue);
    if (v) u.voice = v;
    else if (p.getVoices().length) {
      avis(`Aucune voix ${langue === 'ar' ? 'arabe' : 'française'} sur cet appareil : la lecture risque d'être muette ou mal prononcée. Ajoutez-en une dans les réglages de l'appareil (langue, synthèse vocale).`, { cle: `sans-voix-${langue}`, duree: 12000 });
    }
    u.rate = vitesse;
    u.onend = terminer;
    u.onerror = (e) => {
      // interrupted / canceled : lecture arrêtée ou remplacée, pas un échec.
      if (!['interrupted', 'canceled'].includes(e?.error)) {
        avis("La voix de l'appareil n'a pas pu parler. Vérifiez le volume ; si rien n'y fait, redémarrez l'appareil.", { cle: 'synthese-echec' });
      }
      terminer();
    };
    if (suivi.surDebut) u.onstart = () => suivi.surDebut();
    if (suivi.surMot) u.onboundary = (e) => { if (e.name === 'word') suivi.surMot(e.charIndex); };
    p.speak(u);
  });
}

function majVoix() {
  if (!zone) return;
  const p = parole();
  const msg = zone.contenu.querySelector('#cp-voix-msg');
  if (!p) { msg.textContent = 'Ce navigateur n\'a pas de synthèse vocale : le texte est surligné sans être dit.'; return; }
  const voix = p.getVoices();
  for (const prefixe of ['ar', 'fr']) {
    const select = zone.contenu.querySelector(`#cp-voix-${prefixe}`);
    const liste = voix.filter((v) => v.lang?.toLowerCase().startsWith(prefixe));
    const choisie = voixDe(prefixe)?.voiceURI;
    select.innerHTML = liste.length
      ? liste.map((v) => `<option value="${echapper(v.voiceURI)}"${v.voiceURI === choisie ? ' selected' : ''}>${echapper(v.name)} (${echapper(v.lang)})</option>`).join('')
      : '<option value="">Aucune voix sur cet appareil</option>';
    select.disabled = !liste.length;
  }
  const sansArabe = !voix.some((v) => v.lang?.toLowerCase().startsWith('ar'));
  msg.textContent = sansArabe
    ? 'Aucune voix arabe sur cet appareil : l\'arabe sera lu par la voix par défaut (souvent mal). Sous Windows : Paramètres › Heure et langue › Voix › ajouter l\'arabe ; ou essayez Edge, ou un téléphone Android.'
    : 'La voix de l\'appareil prononce mal certaines syllabes isolées : choisissez « Voix des membres quand il y en a » pour entendre les enregistrements des membres.';
}

// ---------- Tableau et calque de surlignage ----------
const COPIES = ['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'word-spacing',
  'text-indent', 'text-transform', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width',
  'border-right-width', 'border-bottom-width', 'border-left-width', 'box-sizing', 'white-space', 'overflow-wrap',
  'word-break', 'tab-size', 'direction', 'unicode-bidi', 'text-align'];

function placerFond() {
  const { ta, fond } = zone;
  const s = getComputedStyle(ta);
  for (const p of COPIES) fond.style.setProperty(p, s.getPropertyValue(p));
  const r = ta.getBoundingClientRect();
  const parent = fond.parentElement.getBoundingClientRect();
  Object.assign(fond.style, { top: `${r.top - parent.top}px`, left: `${r.left - parent.left}px`, width: `${r.width}px`, height: `${r.height}px` });
}

// La zone grandit avec son texte (pas de barre de défilement : le calque garde ainsi les mêmes retours à la ligne).
function ajuster() {
  const { ta } = zone;
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight + ta.offsetHeight - ta.clientHeight}px`;
  placerFond();
}

function surligner(debut, fin) {
  const { ta, fond } = zone;
  if (debut == null) { fond.textContent = ''; return; }
  const v = ta.value;
  fond.innerHTML = `${echapper(v.slice(0, debut))}<mark>${echapper(v.slice(debut, fin))}</mark>${echapper(v.slice(fin))}\n`;
  fond.querySelector('mark')?.scrollIntoView({ block: 'nearest' });
}

function enregistrer() { pref.ecrire('sonsTableau', zone.ta.value); }

function insererTexte(texte) {
  const { ta } = zone;
  const pos = ta.selectionStart ?? ta.value.length;
  if (document.activeElement !== ta) ta.focus({ preventScroll: true });
  inserer(ta, texteAInserer(ta.value, pos, texte));
}

// Mode parlant : la fiche de la touche, et le nom de la lettre dit à voix haute. false si la touche n'a pas de fiche.
function insererFiche(c) {
  const texte = ficheDeTouche(c, index);
  if (!texte) return false;
  insererTexte(texte);
  if (!lecture) {
    const langue = langueDeTouche(c);
    const son = sonDeTouche(c, langue);
    if (langue === 'ar') dire(son.nomAr, 'ar');
    else if (langue === 'fr') dire(LETTRES_FR[c.toLowerCase()].nom, 'fr');
    else if (son.arabe !== false) dire(`${son.ar}َ`, 'ar');
    else dire(son.nomFr, 'fr');
  }
  return true;
}

// ---------- Lecture ----------
function majBoutonLire() {
  const b = zone?.contenu.querySelector('[data-cp="lire"]');
  if (b) b.textContent = lecture ? '■ Arrêter' : '▶ Lire depuis le curseur';
}

function arreter() {
  const l = lecture;
  lecture = null;
  parole()?.cancel();
  arreterVoix();
  if (!zone) return;
  surligner(null);
  majBoutonLire();
  // Curseur après la dernière unité lue, pour reprendre la lecture là où elle s'est arrêtée.
  if (l && l.i > 0) { const u = l.unites[l.i - 1]; zone.ta.setSelectionRange(u.fin, u.fin); }
}

// Voix des membres (option) : enregistrement de la syllabe ou du mot s'il y en a un, sinon la synthèse.
async function direUnite(u, l) {
  const a = l.voix?.get(cleVoix(u.langue === 'ar' ? 'ar' : 'fr', u.dire))?.[0];
  if (a) { try { await jouer(a); return; } catch { /* fichier injoignable : synthèse */ } }
  await dire(u.dire, u.langue);
}

async function suivante(l) {
  if (lecture !== l) return;
  if (l.i >= l.unites.length) { arreter(); return; }
  const u = l.unites[l.i++];
  surligner(u.debut, u.fin);
  await direUnite(u, l); // voix des membres si choisie (avant, jamais utilisée : 7 déc. 2026)
  suivante(l);
}

function lire() {
  if (lecture) { arreter(); return; }
  const { ta } = zone;
  const unites = unitesDeLecture(ta.value, ta.selectionStart ?? 0);
  const msg = zone.contenu.querySelector('#cp-msg');
  if (!unites.length) { msg.textContent = ta.value.trim() ? 'Rien à lire après le curseur : placez-le plus haut.' : 'Le tableau est vide.'; return; }
  msg.textContent = '';
  parole()?.cancel();
  lecture = { unites, i: 0, voix: null };
  if (pref.lire('sonsSource', 'ia') === 'membres') {
    // Les voix arrivent pendant la lecture ; d'ici là, la synthèse.
    const l = lecture;
    Promise.all([voixParSyllabe('ar'), voixParSyllabe('fr')])
      .then(([a, f]) => { l.voix = new Map([...a, ...f]); })
      .catch(() => { msg.textContent = 'Voix des membres injoignables : voix de l\'appareil.'; });
  }
  majBoutonLire();
  suivante(lecture);
}

function changerMode(oui) {
  parlant = oui;
  const b = zone.contenu.querySelector('[data-cp="mode"]');
  b.setAttribute('aria-pressed', String(oui));
  b.innerHTML = `${oui ? ICONE_PARLANT : ICONE_MUET}<span>${oui ? 'Parlant' : 'Muet'}</span>`;
  b.title = oui ? 'Mode parlant : une lettre insère sa fiche. Cliquer pour revenir à la saisie libre.' : 'Mode muet (saisie libre). Cliquer pour le mode parlant.';
  zone.contenu.querySelector('.tableau').classList.toggle('parlant', oui);
}

// ---------- Vue ----------
export async function vueClavierParlant(contenu) {
  document.title = 'Clavier parlant — iqraʾ — Alfamous';
  arreter();
  parlant = false;
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  index = await D.syllabes().catch(() => { avis('Exemples du Coran indisponibles pour l’instant (réseau ?) : les fiches s’affichent sans exemples.', { cle: 'syllabes-indisponibles' }); return null; });
  contenu.innerHTML = `
    <div class="titre"><h1>Clavier parlant</h1>${ampouleTitre('Clavier parlant', `<b>Muet</b> : saisie libre, avec la conversion arabe ⇄ latin. <b>Parlant</b> : une lettre (arabe, française, kabyle ou tifinagh) insère sa fiche sur une nouvelle ligne et dit son nom. <b>Lire</b> part du curseur et surligne chaque syllabe dite.`)}</div>
    <div class="cp-barre">
      <button type="button" class="btn cp-mode" data-cp="mode" aria-pressed="false"></button>
      <button type="button" class="btn principal" data-cp="lire"></button>
      <select data-cp="toutes" aria-label="Insérer toutes les fiches d'une écriture">
        <option value="">Toutes les fiches…</option><option value="ar">Arabe (28)</option><option value="fr">Français (20 lettres)</option>
        <option value="kab">Kabyle</option><option value="tfng">Tifinagh</option></select>
      <button type="button" class="btn" data-cp="effacer">Effacer</button>
    </div>
    <p class="form-msg" id="cp-msg" role="status"></p>
    <div class="tableau"><div class="tableau-fond" aria-hidden="true"></div>
      <textarea id="tableau" class="tableau-champ" rows="12" dir="auto" data-aide="tableau" aria-label="Tableau du clavier parlant"
        placeholder="Écrivez ici, ou passez en mode parlant et touchez une lettre : b, ب, ḥ, ⵃ…"></textarea></div>
    <details class="bloc cp-voix"><summary>Voix et vitesse</summary>
      <div class="cp-voix-grille">
        <fieldset><legend>Voix</legend>
          <label><input type="radio" name="cp-source" value="ia"${pref.lire('sonsSource', 'ia') === 'ia' ? ' checked' : ''}> Voix de l'appareil (synthèse)</label>
          <label><input type="radio" name="cp-source" value="membres"${pref.lire('sonsSource', 'ia') === 'membres' ? ' checked' : ''}> Voix des membres quand il y en a</label></fieldset>
        <label>Voix arabe <select id="cp-voix-ar"></select></label>
        <label>Voix française <select id="cp-voix-fr"></select></label>
        <label>Vitesse <select id="cp-vitesse">${VITESSES.map((v) => `<option value="${v}"${v === pref.lire('sonsVitesse', 1) ? ' selected' : ''}>${String(v).replace('.', ',')}</option>`).join('')}</select></label>
      </div>
      <p class="legende" id="cp-voix-msg"></p></details>`;
  const ta = contenu.querySelector('#tableau');
  zone = { ta, fond: contenu.querySelector('.tableau-fond'), contenu };
  ta.value = pref.lire('sonsTableau', '');
  changerMode(false);
  majBoutonLire();
  majVoix();
  parole()?.addEventListener?.('voiceschanged', majVoix);

  ta.addEventListener('clavier-touche', (e) => { if (parlant && insererFiche(e.detail.texte)) e.preventDefault(); });
  ta.addEventListener('beforeinput', (e) => {
    if (parlant && e.inputType === 'insertText' && e.data && insererFiche(e.data)) e.preventDefault();
  });
  ta.addEventListener('input', () => { if (lecture) arreter(); ajuster(); enregistrer(); });
  ta.addEventListener('scroll', () => { zone.fond.scrollTop = ta.scrollTop; });

  contenu.querySelector('[data-cp="mode"]').addEventListener('click', () => changerMode(!parlant));
  contenu.querySelector('[data-cp="lire"]').addEventListener('click', lire);
  contenu.querySelector('[data-cp="toutes"]').addEventListener('change', (e) => {
    if (e.target.value) { insererTexte(toutesLesFiches(e.target.value, index)); e.target.value = ''; }
  });
  const effacer = contenu.querySelector('[data-cp="effacer"]');
  effacer.addEventListener('click', () => {
    // Deux clics : le premier demande confirmation (3 secondes).
    if (effacer.dataset.confirmer !== '1') {
      effacer.dataset.confirmer = '1'; effacer.textContent = 'Confirmer l\'effacement';
      setTimeout(() => { effacer.dataset.confirmer = ''; effacer.textContent = 'Effacer'; }, 3000);
      return;
    }
    arreter();
    ta.value = ''; ajuster(); enregistrer();
    effacer.dataset.confirmer = ''; effacer.textContent = 'Effacer';
    ta.focus();
  });
  contenu.querySelectorAll('input[name="cp-source"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) pref.ecrire('sonsSource', r.value); }));
  contenu.querySelector('#cp-vitesse').addEventListener('change', (e) => pref.ecrire('sonsVitesse', Number(e.target.value)));
  for (const prefixe of ['ar', 'fr']) {
    contenu.querySelector(`#cp-voix-${prefixe}`).addEventListener('change', (e) => pref.ecrire(`sonsVoix-${prefixe}`, e.target.value));
  }

  // Le clavier à l'écran s'ouvre sur le tableau (l'icône est posée par champs.js juste après le rendu).
  requestAnimationFrame(() => {
    if (!ta.isConnected) return;
    ajuster();
    ouvrirClavier(ta, { ancre: true }); // le tableau au-dessus du clavier, ancré en bas le temps de cet écran
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });
}

// Quitter l'écran arrête la lecture ; la fenêtre qui change de largeur replace le calque.
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => { if (lecture) arreter(); });
  window.addEventListener('resize', () => { if (zone?.ta.isConnected) ajuster(); });
}
