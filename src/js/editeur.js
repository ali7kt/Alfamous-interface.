// Éditeur commun, réglage Simple (9 déc. 2026 ; maquette docs/maquettes/editeur-unique.html, validée par l'auteur) :
// commentaires, réponses, forum, interprétations (Lexique, Versets, racines), témoignages, Biblio, Contact, Profil.
// Le texte reste du texte simple (renvois 3:14, mentions @Nom) : formulaires, données et règles inchangés.
// Barre au-dessus du champ : ↶ Annuler · ↷ Rétablir · @ Mention · + Verset · 🗑 Tout effacer · Copier.
// Le clavier arabe ⌨ et l'ampoule 💡 restent dans le champ, en haut à droite (clavier.js, aides.js).
// Sens d'écriture ligne par ligne : app.css (unicode-bidi: plaintext).
import { inserer } from './clavier.js';
import { sourates } from './donnees.js';
import { creerHistorique, raccourci, lireReference, avecEspaces } from './historique-saisie.js';

// Champs qui reçoivent l'éditeur commun (les motifs de modération, le dossier pour Claude, le tableau du clavier
// parlant gardent leur barre Copier / Effacer : champs.js).
export const CHAMPS_SIMPLES = 'textarea[name="texte"], textarea[name="resume"], textarea[name="utilite"]';

let numero = 0;
let nbVersets = null;
const chargerVersets = async () => {
  if (!nbVersets) {
    const liste = await sourates();
    const m = new Map(liste.map((s) => [s.n, s.versets]));
    nbVersets = (s) => m.get(s) || 0;
  }
  return nbVersets;
};

// Copie dans le presse-papiers (aussi pour la barre Copier / Effacer de champs.js).
export async function copier(texte) {
  try { await navigator.clipboard.writeText(texte); return true; } catch { /* repli ci-dessous */ }
  const t = document.createElement('textarea');
  t.value = texte; t.setAttribute('readonly', ''); t.setAttribute('data-sans-outils', ''); t.style.position = 'fixed'; t.style.opacity = '0';
  document.body.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  t.remove();
  return ok;
}

const BARRE = `<div class="ed-barre-simple" role="toolbar" aria-label="Outils d'écriture">
    <button type="button" data-ed="annuler" title="Annuler (Ctrl+Z)" aria-label="Annuler" disabled>↶</button>
    <button type="button" data-ed="retablir" title="Rétablir (Ctrl+Y)" aria-label="Rétablir" disabled>↷</button>
    <span class="sep"></span>
    <button type="button" data-ed="mention" title="Mentionner un membre (@Nom : il est prévenu)" aria-label="Mentionner un membre">@</button>
    <button type="button" data-ed="verset" title="Insérer une référence de verset (ex. 2:255)" aria-expanded="false">+ Verset</button>
    <span class="sep"></span>
    <button type="button" data-ed="effacer" title="Tout effacer (↶ pour annuler)" aria-label="Tout effacer">🗑</button>
    <button type="button" data-ed="copier" title="Copier le texte" aria-label="Copier le texte">📋</button>
    <span class="ed-etat" role="status"></span>
  </div>
  <div class="ed-verset" hidden>
    <input type="text" inputmode="decimal" placeholder="2:255 ou 2:255-257" aria-label="Référence du verset" data-sans-clavier data-sans-outils data-aide="non" autocomplete="off">
    <button type="button" class="btn" data-ed="verset-ok">Insérer</button>
    <button type="button" class="btn" data-ed="verset-non">Annuler</button>
  </div>`;

// Pose l'éditeur Simple sur une zone de texte (appelé par champs.js à son apparition).
export function equiperSimple(champ) {
  if (champ.dataset.outils) return;
  champ.dataset.outils = 'simple';
  // Un bouton placé avant le champ dans un <label> deviendrait la cible du libellé : le libellé vise le champ.
  const libelle = champ.closest('label');
  if (libelle && !libelle.htmlFor) {
    if (!champ.id) { numero += 1; champ.id = `ed-champ-${numero}`; }
    libelle.htmlFor = champ.id;
  }
  const boite = document.createElement('div');
  boite.className = 'ed-simple';
  boite.innerHTML = BARRE;
  champ.before(boite);

  const histo = creerHistorique(champ.value);
  const $ = (q) => boite.querySelector(q);
  const etat = $('.ed-etat');
  const ligneVerset = $('.ed-verset');
  const champRef = ligneVerset.querySelector('input');
  let applique = false;
  let selection = null;

  const dire = (texte) => { etat.textContent = texte; clearTimeout(etat._t); etat._t = setTimeout(() => { etat.textContent = ''; }, 3000); };
  const majBoutons = () => {
    $('[data-ed="annuler"]').disabled = !histo.peutAnnuler();
    $('[data-ed="retablir"]').disabled = !histo.peutRetablir();
  };
  // Texte changé hors de l'éditeur (brouillon remis, formulaire vidé) : nouveau point de départ.
  const resynchroniser = () => { if (champ.value !== histo.actuel()) { histo.rebaser(champ.value); majBoutons(); } };
  const appliquer = (e) => {
    if (!e) return;
    applique = true;
    champ.value = e.v;
    champ.focus();
    champ.setSelectionRange(e.c, e.c);
    champ.dispatchEvent(new Event('input', { bubbles: true })); // compteurs, brouillons
    applique = false;
    majBoutons();
  };
  const remplacer = (texte, debut, fin) => {
    champ.focus();
    champ.setSelectionRange(debut, fin);
    if (!inserer(champ, texte)) { dire('Texte trop long pour ce champ.'); return false; }
    return true;
  };

  champ.addEventListener('focus', resynchroniser);
  // Texte remplacé par la page (ex. Lexique : texte de la clé choisie) : nouveau point de départ, ↶ n'y revient pas.
  champ.addEventListener('editeur:base', () => { histo.rebaser(champ.value); majBoutons(); });
  // Champ verrouillé (disabled) : barre inactive.
  const suivreVerrou = () => {
    boite.classList.toggle('inactif', champ.disabled);
    boite.querySelectorAll('.ed-barre-simple button').forEach((b) => { if (!['annuler', 'retablir'].includes(b.dataset.ed)) b.disabled = champ.disabled; });
    if (champ.disabled) { $('[data-ed="annuler"]').disabled = true; $('[data-ed="retablir"]').disabled = true; fermerVerset(false); } else majBoutons();
  };
  new MutationObserver(suivreVerrou).observe(champ, { attributes: true, attributeFilter: ['disabled'] });
  champ.addEventListener('input', (e) => {
    if (applique) return;
    // Frappe ordinaire regroupée ; collage, insertion par l'éditeur ou le clavier à l'écran : étape à part.
    const frappe = /^(insertText|insertCompositionText|deleteContent|deleteWord|insertLineBreak)/.test(e.inputType || '');
    if (histo.noter(champ.value, champ.selectionEnd ?? champ.value.length, { regrouper: frappe })) majBoutons();
  });
  champ.addEventListener('keydown', (e) => {
    const r = raccourci(e);
    if (!r) return;
    e.preventDefault();
    resynchroniser();
    appliquer(r === 'annuler' ? histo.annuler() : histo.retablir());
  });

  const fermerVerset = (refocus = true) => {
    ligneVerset.hidden = true;
    $('[data-ed="verset"]').setAttribute('aria-expanded', 'false');
    if (refocus && selection) { champ.focus(); champ.setSelectionRange(selection[0], selection[1]); }
  };
  const insererVerset = async () => {
    const ref = lireReference(champRef.value, await chargerVersets());
    if (!ref) { dire('Référence inconnue : sourate:verset, ex. 2:255 ou 2:255-257.'); champRef.focus(); return; }
    const [debut, fin] = selection || [champ.value.length, champ.value.length];
    const texte = avecEspaces(ref, champ.value.slice(0, debut), champ.value.slice(fin));
    fermerVerset(false);
    if (remplacer(texte, debut, fin)) dire(`${ref} inséré.`);
  };
  champRef.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); insererVerset(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermerVerset(); }
  });

  const effacerTout = () => {
    if (!champ.value) { dire('Déjà vide.'); return; }
    champ.value = '';
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    champ.focus();
    dire('Tout effacé : ↶ pour annuler.');
  };
  // Le clavier à l'écran (barre du haut : ↶ ↷ 🗑) se sert du même historique.
  champ._historique = {
    annuler: () => { resynchroniser(); appliquer(histo.annuler()); },
    retablir: () => { resynchroniser(); appliquer(histo.retablir()); },
    effacer: effacerTout,
    peutAnnuler: histo.peutAnnuler,
    peutRetablir: histo.peutRetablir,
  };

  suivreVerrou();

  boite.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // garde le curseur du champ
  boite.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ed]');
    if (!b || champ.disabled) return;
    resynchroniser();
    const debut = champ.selectionStart ?? champ.value.length;
    const fin = champ.selectionEnd ?? debut;
    switch (b.dataset.ed) {
      case 'annuler': appliquer(histo.annuler()); break;
      case 'retablir': appliquer(histo.retablir()); break;
      case 'mention': {
        const avant = champ.value.slice(0, debut);
        remplacer(`${avant && !/\s$/.test(avant) ? ' ' : ''}@`, debut, fin);
        dire('Tapez le début du nom, puis choisissez.');
        break;
      }
      case 'verset':
        if (!ligneVerset.hidden) { fermerVerset(); break; }
        selection = [debut, fin];
        ligneVerset.hidden = false;
        b.setAttribute('aria-expanded', 'true');
        champRef.value = '';
        champRef.focus();
        chargerVersets().catch(() => {});
        break;
      case 'verset-ok': insererVerset(); break;
      case 'verset-non': fermerVerset(); break;
      case 'effacer':
        effacerTout();
        break;
      case 'copier':
        if (!champ.value) { dire('Champ vide.'); break; }
        dire((await copier(champ.value)) ? 'Copié.' : 'Copie impossible.');
        break;
      default:
    }
  });
}
