// Éditeur commun, réglages Note et Article (étape 3 de l'éditeur unique, 9 déc. 2026 ; maquette
// docs/maquettes/editeur-unique.html). Même barre, même collage, même historique, même assainissement pour les Notes
// (notes-riches.js) et les Articles (articles.js) ; le réglage Simple (texte simple) est dans editeur.js.
// - ↶ ↷ : un seul historique (historique-saisie.js) pour la barre, Ctrl+Z / Ctrl+Y et le clavier à l'écran
//   (zone._historique) ; il suit la frappe, le collage, les insertions, les images et le changement de mode.
// - 🗑 et 📋 agissent sur ce qui est affiché : le texte en mode Visuel, le code en mode HTML.
// - Collage : HTML assaini, images réduites à 1600 px et envoyées dans Storage, autres fichiers joints.
import { chiffresLatins } from './chiffres.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { copier } from './editeur.js';
import { creerHistorique, raccourci } from './historique-saisie.js';
import {
  estImage, fichierInterdit, imagesIllisibles, texteDeHtml, tailleReduite, imageTelleQuelle, tailleLisible, bilanCollage,
} from './notes-riches-outils.js';

const BLOCS = 'p, div, ul, ol, table, blockquote, h1, h2, h3, h4, h5, h6, pre, hr, figure, iframe';
// Blocs que l'on ne coupe pas en deux : ce qu'on insère va après eux.
const ENTIERS = 'ul, ol, table, blockquote, .verset-bloc, .encadre, figure, iframe, hr';

// ---------- Barre ----------
const bouton = (attr, titre, contenu) => `<button type="button" ${attr} title="${titre}" aria-label="${titre}">${contenu}</button>`;
const SEP = '<span class="sep"></span>';
export function barreRiche(reglage) {
  const article = reglage === 'article';
  return `<div class="barre-ed barre-${article ? 'article' : 'note'}" role="toolbar" aria-label="Outils d'écriture">
    ${bouton('data-action="annuler"', 'Annuler (Ctrl+Z)', '↶')}${bouton('data-action="retablir"', 'Rétablir (Ctrl+Y)', '↷')}${SEP}
    ${article ? bouton('data-cmd="formatBlock" data-val="h2"', 'Titre de section', 'T2') + bouton('data-cmd="formatBlock" data-val="h3"', 'Sous-titre', 'T3') + bouton('data-cmd="formatBlock" data-val="p"', 'Paragraphe', '¶') : ''}
    ${bouton('data-cmd="bold"', 'Gras', '<b>G</b>')}${bouton('data-cmd="italic"', 'Italique', '<i>I</i>')}
    ${bouton('data-cmd="insertUnorderedList"', 'Liste', '• <span class="long">Liste</span>')}${bouton('data-cmd="insertOrderedList"', 'Liste numérotée', '1. <span class="long">Liste</span>')}
    ${bouton('data-cmd="formatBlock" data-val="blockquote"', 'Citation', '❝')}${bouton('data-action="lien"', 'Lien', '🔗')}${SEP}
    ${bouton('data-action="image"', 'Image de l\'appareil', '🖼 <span class="long">Image</span>')}
    ${article ? bouton('data-action="tableau"', 'Tableau 2 × 2', '▦') + bouton('data-action="encadre"', 'Encadré', '▭')
      : bouton('data-action="joindre"', 'Joindre un fichier (PDF, Word, audio…)', '📎 <span class="long">Joindre</span>')}
    ${bouton('data-action="mention"', 'Mentionner un membre (@Nom)', '@')}
    ${article ? bouton('data-action="verset"', 'Insère l\'arabe et la translittération copiés des données', '+ Verset') + bouton('data-action="importer"', 'Importer un fichier : Word (.docx), HTML, Markdown ou texte', '📄 <span class="long">Importer un fichier</span>') : ''}${SEP}
    ${bouton('data-cmd="removeFormat"', 'Effacer la mise en forme', '⌫')}${bouton('data-action="effacer"', 'Tout effacer (↶ pour annuler)', '🗑')}${bouton('data-action="copier"', 'Copier le texte', '📋')}
    ${article ? '<span class="modes"><button type="button" data-mode="visuel" class="actif">Visuel</button><button type="button" data-mode="html">HTML</button></span>' : ''}
  </div>`;
}
const ACTIFS_EN_HTML = ['annuler', 'retablir', 'effacer', 'copier', 'verset', 'importer'];

// ---------- Images ----------
// Image réduite à 1600 px (JPEG) si elle est trop large, trop lourde ou d'un type que Storage refuse (HEIC…).
export async function preparerImage(fichier) {
  let bitmap;
  try { bitmap = await createImageBitmap(fichier); } catch { throw new Error('image-illisible'); }
  const { width: l, height: h } = bitmap;
  if (imageTelleQuelle({ type: fichier.type, taille: fichier.size, largeur: l })) { bitmap.close?.(); return fichier; }
  const t = tailleReduite(l, h) || { largeur: l, hauteur: h };
  const canvas = document.createElement('canvas');
  canvas.width = t.largeur; canvas.height = t.hauteur;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, t.largeur, t.hauteur); // fond blanc : une image transparente reste lisible en JPEG
  ctx.drawImage(bitmap, 0, 0, t.largeur, t.hauteur);
  bitmap.close?.();
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new Error('image-illisible');
  return new File([blob], (fichier.name || 'image').replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
}

// ---------- Curseur gardé dans l'historique : chemin d'indices depuis la zone ----------
function cheminDe(zone, noeud, decalage) {
  const indices = [];
  for (let x = noeud; x !== zone; x = x.parentNode) {
    if (!x?.parentNode) return null;
    indices.unshift([...x.parentNode.childNodes].indexOf(x));
  }
  return { indices, decalage };
}
function placerCurseur(zone, chemin) {
  let x = zone;
  for (const i of chemin?.indices ?? []) { if (!x.childNodes[i]) break; x = x.childNodes[i]; }
  const r = document.createRange();
  if (chemin) { r.setStart(x, Math.min(chemin.decalage, x.nodeType === 3 ? x.length : x.childNodes.length)); r.collapse(true); } else { r.selectNodeContents(zone); r.collapse(false); }
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}

// ---------- Éditeur ----------
// o : { form (contient la barre), zone, zoneHtml (facultatif : mode HTML), assainir, dire(texte, erreur),
//   envoyerImage(fichier) → adresse, joindre(fichier, refuses) → vrai si joint, dejaIci(adresse) (image déjà rangée),
//   garderDistantes (images https d'une page collée gardées telles quelles), maxImages, tailleImage,
//   imageEnBloc, apresAffichage(zone), actions : { nom: fn } (boutons propres au réglage) }
export function creerEditeurRiche(o) {
  const { form, zone, zoneHtml = null, assainir, dire } = o;
  const barre = form.querySelector('.barre-ed');
  let mode = 'visuel';
  let enCours = 0;
  let selection = null;
  let applique = false;
  let histoHtml = null; // historique du code, le temps du mode HTML

  document.execCommand('defaultParagraphSeparator', false, 'p'); // Entrée crée un <p>, pas un <div>

  // Contenu de la zone, sans les marques provisoires (envoi d'image en cours).
  const etat = () => {
    if (!zone.querySelector('.img-envoi')) return zone.innerHTML;
    const copie = zone.cloneNode(true);
    copie.querySelectorAll('.img-envoi').forEach((x) => x.remove());
    return copie.innerHTML;
  };
  const curseurActuel = () => { const s = getSelection(); return s.rangeCount && zone.contains(s.focusNode) ? cheminDe(zone, s.focusNode, s.focusOffset) : null; };
  let histo = creerHistorique(etat(), { max: 100 });
  let dernierVu = etat(); // dernier état noté ou remis (le HTML relu peut différer un peu du HTML écrit)
  const courant = () => (mode === 'html' ? histoHtml : histo);

  const majBoutons = () => {
    const regler = (action, oui) => { const b = barre.querySelector(`[data-action="${action}"]`); if (b) b.disabled = !oui; };
    regler('annuler', courant().peutAnnuler());
    regler('retablir', courant().peutRetablir());
  };
  const noter = (regrouper = false) => {
    if (mode === 'html') histoHtml.noter(zoneHtml.value, zoneHtml.selectionEnd, { regrouper });
    else {
      const v = etat();
      if (v === dernierVu) return;
      dernierVu = v;
      histo.noter(v, curseurActuel(), { regrouper });
    }
    majBoutons();
  };
  // Changement fait par l'éditeur (pas par la frappe) : une étape d'historique, et « input » pour les brouillons.
  const change = () => (mode === 'html' ? zoneHtml : zone).dispatchEvent(new Event('input', { bubbles: true }));
  const appliquer = (e) => {
    if (!e) return;
    applique = true;
    if (mode === 'html') { zoneHtml.value = e.v; zoneHtml.focus(); zoneHtml.setSelectionRange(e.c, e.c); } else {
      zone.innerHTML = e.v;
      dernierVu = etat();
      zone.focus({ preventScroll: true });
      placerCurseur(zone, e.c);
      memoriser();
    }
    change();
    applique = false;
    majBoutons();
  };
  const annuler = () => { noter(); appliquer(courant().annuler()); };
  const retablir = () => { noter(); appliquer(courant().retablir()); };
  const vide = () => (mode === 'html' ? !zoneHtml.value : !zone.textContent.trim() && !zone.querySelector('img, iframe, table'));
  const effacer = () => {
    if (vide()) { dire('Déjà vide.'); return; }
    if (mode === 'html') { zoneHtml.value = ''; zoneHtml.focus(); } else {
      zone.innerHTML = '';
      zone.focus({ preventScroll: true });
      placerCurseur(zone, null);
      memoriser();
    }
    change();
    dire('Tout effacé : ↶ pour annuler.');
  };
  zone._historique = { annuler, retablir, effacer, vide, peutAnnuler: () => courant().peutAnnuler(), peutRetablir: () => courant().peutRetablir() };

  // Curseur gardé (une fenêtre ou un bouton peut prendre le focus).
  function memoriser() { const s = getSelection(); if (s.rangeCount && zone.contains(s.anchorNode)) selection = s.getRangeAt(0).cloneRange(); }
  const rendreCurseur = () => {
    zone.focus();
    if (selection && zone.contains(selection.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(selection); }
  };
  ['keyup', 'mouseup', 'blur', 'input'].forEach((t) => zone.addEventListener(t, memoriser));

  const FRAPPE = /^(insertText|insertComposition|deleteContent|deleteWord)/;
  for (const c of [zone, zoneHtml]) {
    if (!c) continue;
    c.addEventListener('input', (e) => { if (!applique) noter(FRAPPE.test(e.inputType || '')); });
    c.addEventListener('keydown', (e) => {
      const r = raccourci(e);
      if (!r) return;
      e.preventDefault();
      if (r === 'annuler') annuler(); else retablir();
    });
    c.addEventListener('beforeinput', (e) => { // menu du navigateur, secousse de l'iPhone
      if (e.inputType === 'historyUndo') { e.preventDefault(); annuler(); }
      if (e.inputType === 'historyRedo') { e.preventDefault(); retablir(); }
    });
  }

  // Insère du HTML déjà assaini : dans la ligne si c'est du texte ; des blocs (paragraphes, tableau, verset…) coupent
  // le paragraphe au curseur, ou vont après une liste, un tableau, un verset. Retourne les nœuds insérés.
  function poserFragment(html) {
    const fragment = document.createRange().createContextualFragment(html);
    const enBlocs = [...fragment.childNodes].some((x) => x.nodeType === 1 && x.matches(BLOCS));
    if (enBlocs) {
      for (const x of [...fragment.childNodes]) {
        if (x.nodeType === 3 && !x.data.trim()) x.remove();
        else if (x.nodeName === 'P' && !x.firstChild) x.append(document.createElement('br')); // où poser le curseur
      }
    }
    const noeuds = [...fragment.childNodes];
    const dernier = noeuds.at(-1);
    if (!dernier) return noeuds;
    const r = selection && zone.contains(selection.startContainer) ? selection : null;
    if (r && !r.collapsed) r.deleteContents();
    if (!r) zone.append(fragment);
    else if (!enBlocs || r.startContainer === zone) r.insertNode(fragment);
    else {
      let bloc = r.startContainer;
      while (bloc.parentNode !== zone) bloc = bloc.parentNode;
      const estVide = (x) => !x.textContent.trim() && x.nodeName !== 'IMG' && !x.querySelector?.('img, iframe, table, .img-envoi');
      if (bloc.nodeType === 1 && bloc.matches(ENTIERS)) bloc.after(fragment);
      else {
        const fin = document.createRange();
        fin.setStart(r.startContainer, r.startOffset);
        fin.setEndAfter(bloc);
        const reste = fin.extractContents();
        bloc.after(fragment);
        if ([...reste.childNodes].some((x) => !estVide(x))) dernier.after(reste);
        if (estVide(bloc)) bloc.remove();
      }
    }
    const c = document.createRange();
    if (dernier.nodeType === 1 && dernier.matches('p, div, h2, h3, h4, blockquote')) { c.selectNodeContents(dernier); c.collapse(false); } else { c.setStartAfter(dernier); c.collapse(true); }
    selection = c;
    const s = getSelection(); s.removeAllRanges(); s.addRange(c);
    return noeuds;
  }
  function inserer(html) {
    const propre = assainir(html);
    if (mode === 'html') { zoneHtml.setRangeText(propre, zoneHtml.selectionStart, zoneHtml.selectionEnd, 'end'); change(); return []; }
    const noeuds = poserFragment(propre);
    o.apresAffichage?.(zone);
    change();
    return noeuds;
  }

  // ---------- Images et fichiers ----------
  const nbImages = () => zone.querySelectorAll('img').length;
  async function envoyer(fichier) {
    const prete = await preparerImage(fichier);
    if (prete.size > o.tailleImage) throw new Error('trop-lourde');
    return o.envoyerImage(prete);
  }
  // Une image : marque « envoi en cours » au curseur, puis l'image.
  async function ajouterImage(fichier, refuses) {
    if (o.maxImages && nbImages() >= o.maxImages) { refuses.push(`Au plus ${o.maxImages} images par note.`); return false; }
    const span = '<span class="img-envoi" contenteditable="false">Image en cours d\'envoi…</span>';
    const [premier] = poserFragment(o.imageEnBloc ? `<p>${span}</p>` : span);
    const marque = premier.matches('.img-envoi') ? premier : premier.querySelector('.img-envoi');
    enCours++;
    try {
      const img = document.createElement('img');
      img.src = await envoyer(fichier);
      img.alt = '';
      marque.replaceWith(img);
      return true;
    } catch (e) {
      premier.remove();
      refuses.push(e.message === 'hors-ligne' ? 'Hors connexion : collez l\'image une fois connecté.'
        : e.message === 'trop-lourde' ? `Image trop lourde, même réduite (${tailleLisible(o.tailleImage)} au plus).`
          : e.message === 'image-illisible' ? `Image « ${fichier.name || 'collée'} » illisible par le navigateur.`
            : `Image non envoyée : ${messageErreur(e)}`);
      return false;
    } finally { enCours--; if (zone.isConnected) change(); }
  }
  async function ajouterPiece(fichier, refuses) {
    if (fichierInterdit(fichier.type)) { refuses.push(`« ${fichier.name} » : pages web, SVG et scripts ne peuvent pas être joints.`); return false; }
    enCours++;
    dire(`Envoi de « ${fichier.name} »…`);
    try { return await o.joindre(fichier, refuses); } catch (e) {
      refuses.push(e.message === 'hors-ligne' ? `Hors connexion : joignez « ${fichier.name} » une fois connecté.` : `« ${fichier.name} » non joint : ${messageErreur(e)}`);
      return false;
    } finally { enCours--; }
  }
  // Fichiers (collés, déposés ou choisis) : images dans le texte, le reste en pièces jointes.
  async function traiterFichiers(fichiers, bilan = { images: 0, tableaux: 0, pieces: 0, illisibles: 0, refuses: [] }) {
    for (const f of fichiers) {
      if (estImage(f.type)) { if (await ajouterImage(f, bilan.refuses)) bilan.images++; } else if (await ajouterPiece(f, bilan.refuses)) bilan.pieces++;
    }
    return bilan;
  }
  const direBilan = (bilan) => { const phrase = bilanCollage(bilan); if (phrase) dire(phrase, bilan.refuses.length > 0 || bilan.illisibles > 0); };

  // Images d'un HTML collé : recopiées dans Storage (adresse data: ou d'un site qui le permet) ; sinon, un lien.
  async function recopierImages(noeuds, bilan) {
    const imgs = noeuds.flatMap((x) => (x.nodeType === 1 ? (x.matches('img') ? [x] : [...x.querySelectorAll('img')]) : []));
    for (const img of imgs) {
      const src = img.getAttribute('src') || '';
      if (!src) { img.remove(); continue; }
      if (o.dejaIci(src) || (o.garderDistantes && /^https?:/i.test(src))) continue;
      if (o.maxImages && nbImages() > o.maxImages) { img.remove(); bilan.refuses.push(`Au plus ${o.maxImages} images par note.`); continue; }
      enCours++;
      try {
        const rep = await fetch(src, { mode: 'cors' });
        if (!rep.ok) throw new Error('refus');
        const blob = await rep.blob();
        if (!estImage(blob.type)) throw new Error('refus');
        img.src = await envoyer(new File([blob], 'image', { type: blob.type }));
        img.removeAttribute('width'); img.removeAttribute('height');
        bilan.images++;
      } catch {
        // Le site refuse la copie (ou hors connexion) : un lien vers l'image remplace l'image.
        if (/^https?:/i.test(src)) {
          const a = document.createElement('a');
          a.href = src; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = `[image : ${img.alt || new URL(src).hostname}]`;
          img.replaceWith(a);
        } else img.remove();
      } finally { enCours--; }
    }
    if (imgs.length) change();
  }

  async function coller(e) {
    const dt = e.clipboardData || e.dataTransfer;
    if (!dt) return;
    const fichiers = [...(dt.files || [])];
    const brut = dt.getData('text/plain');
    const html = chiffresLatins(dt.getData('text/html')); // chiffres arabes → 0-9 (chiffres.js)
    const texte = chiffresLatins(brut);
    // Texte seul : le navigateur le colle tel quel (sans mise en forme).
    if (!fichiers.length && !html) {
      if (e.type === 'paste' && texte !== brut) { e.preventDefault(); document.execCommand('insertText', false, texte); }
      return;
    }
    e.preventDefault();
    if (e.type === 'drop') {
      // Dépôt : curseur à l'endroit du dépôt (Chrome, Safari).
      const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (r && zone.contains(r.startContainer)) selection = r;
    } else memoriser();
    const bilan = { images: 0, tableaux: 0, pieces: 0, illisibles: 0, refuses: [] };
    const htmlUtile = html && (texteDeHtml(html).trim() || /<(table|ul|ol)\b/i.test(html) || !fichiers.some((f) => estImage(f.type)));
    if (htmlUtile) {
      // Une image copiée d'une page arrive deux fois (fichier + <img>) : le HTML suffit ; les autres fichiers sont joints.
      bilan.illisibles = imagesIllisibles(html);
      const propre = assainir(html);
      bilan.tableaux = (propre.match(/<table\b/gi) || []).length;
      const noeuds = inserer(propre || echapper(texte));
      await recopierImages(noeuds, bilan);
      await traiterFichiers(fichiers.filter((f) => !estImage(f.type)), bilan);
    } else await traiterFichiers(fichiers, bilan);
    direBilan(bilan);
  }
  zone.addEventListener('paste', coller);
  zone.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  zone.addEventListener('drop', coller);

  // HTML affiché, assaini (sans les liens ajoutés à l'affichage des versets).
  function contenu() {
    if (mode === 'html') return assainir(zoneHtml.value);
    return assainir(etat()).replace(/<a class="refv"[^>]*>[^<]*<\/a>/g, '');
  }

  // ---------- Modes Visuel / HTML (Articles) ----------
  function changerMode(nouveau) {
    if (nouveau === mode || !zoneHtml) return;
    if (nouveau === 'html') {
      zoneHtml.value = contenu();
      zone.hidden = true; zoneHtml.hidden = false;
      histoHtml = creerHistorique(zoneHtml.value, { max: 100 });
      mode = 'html';
    } else {
      mode = 'visuel';
      zoneHtml.hidden = true; zone.hidden = false;
      // Code inchangé : le texte reste tel quel. Changé : une étape de l'historique.
      const propre = assainir(zoneHtml.value);
      if (propre !== contenu()) { zone.innerHTML = propre; o.apresAffichage?.(zone); selection = null; noter(); }
    }
    barre.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('actif', x.dataset.mode === mode));
    barre.querySelectorAll('[data-cmd], [data-action]').forEach((x) => { x.disabled = mode === 'html' && !ACTIFS_EN_HTML.includes(x.dataset.action); });
    majBoutons();
  }

  // ---------- Barre ----------
  const actions = {
    annuler, retablir, effacer,
    copier: async () => {
      if (vide()) { dire('Rien à copier.'); return; }
      const html = contenu();
      let ok = false;
      if (mode === 'visuel' && globalThis.ClipboardItem && navigator.clipboard?.write) {
        const morceau = (type, texte) => new Blob([texte], { type });
        ok = await navigator.clipboard.write([new ClipboardItem({ 'text/html': morceau('text/html', html), 'text/plain': morceau('text/plain', texteDeHtml(html)) })]).then(() => true, () => false);
      }
      if (!ok) ok = await copier(mode === 'html' ? zoneHtml.value : texteDeHtml(html));
      dire(ok ? 'Copié.' : 'Copie impossible.');
    },
    lien: () => {
      const url = prompt('Adresse du lien (https://…)');
      if (url && /^https?:\/\//.test(url)) { rendreCurseur(); document.execCommand('createLink', false, url); memoriser(); }
    },
    mention: () => {
      rendreCurseur();
      document.execCommand('insertText', false, '@');
      // Collé à un mot, « @ » ne serait pas une mention : une espace devant (lu après coup, curseur alors dans le texte).
      const { anchorNode: t, anchorOffset: i } = getSelection();
      if (t?.nodeType === 3 && i > 1 && /\S/.test(t.data[i - 2])) {
        getSelection().setBaseAndExtent(t, i - 1, t, i);
        document.execCommand('insertText', false, ' @');
      }
      dire('Tapez le début du nom, puis choisissez.');
    },
    ...o.actions,
  };
  barre.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // garde le curseur
  barre.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) changerMode(b.dataset.mode);
    else if (b.dataset.cmd) {
      rendreCurseur();
      document.execCommand(b.dataset.cmd, false, b.dataset.val ? `<${b.dataset.val}>` : null);
      memoriser();
      change();
    } else if (b.dataset.action) { memoriser(); actions[b.dataset.action]?.(); }
  });
  majBoutons();

  return {
    inserer, contenu, traiterFichiers, direBilan,
    contientEnvoi: () => enCours > 0,
    // Remplace tout le texte : nouveau point de départ (ouverture, copie locale), ou étape annulable (import, version).
    poser(html, { etape = false } = {}) {
      const propre = assainir(html);
      zone.innerHTML = propre;
      o.apresAffichage?.(zone);
      selection = null;
      if (zoneHtml) zoneHtml.value = propre;
      dernierVu = etat();
      if (etape) { histo.noter(dernierVu, null); if (mode === 'html') histoHtml.noter(propre, 0); } else {
        histo = creerHistorique(dernierVu, { max: 100 });
        if (mode === 'html') histoHtml = creerHistorique(propre, { max: 100 });
      }
      majBoutons();
    },
  };
}
