// Notes riches : coller tout le contenu du presse-papiers (chantier C, décisions de l'auteur du 8 déc. 2026,
// docs/maquettes/notes-coller.html).
// - Éditeur : zone mise en forme (comme les articles, en plus simple) ; le HTML collé est assaini par la même fonction
//   que les articles (couleurs, polices, scripts retirés).
// - Images collées, déposées ou choisies : réduites à 1600 px, rangées dans Storage notes/{uid}/{note}/images/.
// - Autres fichiers (PDF, Word, audio…) : pièces jointes, notes/{uid}/{note}/fichiers/ (10 Mo, 10 par note).
// - Privés comme la note ; lisibles par tous quand elle est publiée au forum (storage.rules). Une image ou une pièce
//   retirée est effacée de Storage à l'enregistrement.
// Fonctions pures : notes-riches-outils.js.
import { stockage } from './firebase.js';
import { echapper, enrichir, messageErreur } from './commentaires-format.js';
import { assainisseur } from './articles-assainir.js';
import {
  LIMITES_NOTE, estImage, fichierInterdit, imagesDuHtml, fichiersOrphelins, fichiersDeNote, imagesIllisibles,
  texteDeHtml, htmlDeTexte, tailleReduite, imageTelleQuelle, nomStockage, tailleLisible, iconePiece, bilanCollage,
} from './notes-riches-outils.js';

const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;

// ---------- Affichage (fil du forum, historique) ----------
// HTML assaini (assainir : assainisseur() des articles, déjà chargé), puis renvois (2:255, r:أحد…) mis en liens dans le
// texte, hors des liens existants. Note sans HTML (d'avant le 8 déc. 2026) : texte simple, comme avant.
export function htmlNote(assainir, n) {
  if (!n?.html || !assainir) return `<p class="com-texte">${enrichir(n?.texte || '', lienRequete)}</p>`;
  const t = document.createElement('template');
  t.innerHTML = assainir(n.html);
  const marcheur = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT);
  const textes = [];
  while (marcheur.nextNode()) if (!marcheur.currentNode.parentElement?.closest('a')) textes.push(marcheur.currentNode);
  for (const noeud of textes) {
    const html = enrichir(noeud.nodeValue, lienRequete);
    if (html === echapper(noeud.nodeValue)) continue;
    const f = document.createElement('template');
    f.innerHTML = html;
    noeud.replaceWith(f.content);
  }
  return `<div class="com-texte corps-art note-riche">${t.innerHTML}</div>`;
}

// Pièces jointes d'une note : liste de liens (et « retirer » dans l'éditeur).
export function piecesHtml(pieces, { retirer = false } = {}) {
  if (!pieces?.length) return '';
  return `<ul class="pieces">${pieces.map((p, i) => `<li>${iconePiece(p.type)} <a href="${echapper(p.url)}" target="_blank" rel="noopener">${echapper(p.nom)}</a>
    <small>${tailleLisible(p.taille)}${retirer ? ` · <button type="button" class="lien-bouton" data-piece-retirer="${i}">retirer</button>` : ''}</small></li>`).join('')}</ul>`;
}

// ---------- Éditeur ----------
export function barreNoteHtml() {
  return `<div class="barre-ed barre-note" role="toolbar" aria-label="Mise en forme de la note">
    <button type="button" data-ncmd="bold" title="Gras"><b>G</b></button>
    <button type="button" data-ncmd="italic" title="Italique"><i>I</i></button>
    <button type="button" data-ncmd="insertUnorderedList" title="Liste">• <span class="long">Liste</span></button>
    <button type="button" data-ncmd="insertOrderedList" title="Liste numérotée">1. <span class="long">Liste</span></button>
    <button type="button" data-ncmd="formatBlock" data-val="blockquote" title="Citation">❝</button>
    <button type="button" data-naction="lien" title="Lien">🔗</button>
    <button type="button" data-naction="rtl" title="Paragraphe de droite à gauche (arabe)">⇐ <span class="long">RTL</span></button>
    <span class="sep"></span>
    <button type="button" data-naction="image" title="Image de l'appareil">🖼 <span class="long">Image</span></button>
    <button type="button" data-naction="joindre" title="Joindre un fichier (PDF, Word, audio…)">📎 <span class="long">Joindre</span></button>
    <span class="sep"></span>
    <button type="button" data-ncmd="removeFormat" title="Effacer la mise en forme">⌫</button>
  </div>`;
}

// Installe l'éditeur dans le formulaire de note. n : la note (html, texte, pieces) ; chemin : « notes/{uid}/{id} ».
// Retourne { lire, apresEnregistrement, contientEnvoi } ; dire(texte, erreur) affiche un message sous l'éditeur.
export async function installerEditeurNote(form, { n, chemin, dire }) {
  // Hors connexion, le module d'assainissement peut manquer (jamais chargé, service worker absent) : repli en texte
  // simple, pour écrire quand même (la mise en forme reviendra au prochain chargement en ligne).
  const assainir = await assainisseur().catch(() => (html) => htmlDeTexte(texteDeHtml(html)));
  const zone = form.querySelector('.zone-note');
  const zonePieces = form.querySelector('.pieces-note');
  // Contenu de départ (nouvelle note : rien, ce qui a pu être tapé pendant le chargement reste).
  const initial = n.html ? assainir(n.html) : htmlDeTexte(n.texte);
  if (initial) zone.innerHTML = initial;
  let pieces = (n.pieces || []).slice();
  const envoyes = new Set(); // chemins envoyés pendant l'édition (effacés à l'enregistrement s'ils ne servent plus)
  let enCours = 0;
  const avant = fichiersDeNote(n);

  const dessinerPieces = () => { zonePieces.innerHTML = pieces.length ? `<b class="pieces-titre">Pièces jointes</b>${piecesHtml(pieces, { retirer: true })}` : ''; };
  dessinerPieces();
  zonePieces.addEventListener('click', (e) => {
    const b = e.target.closest('[data-piece-retirer]');
    if (!b) return;
    pieces.splice(Number(b.dataset.pieceRetirer), 1);
    dessinerPieces();
    dire('Pièce retirée : elle sera effacée à l\'enregistrement.');
  });

  // Curseur gardé (les boutons de la barre prennent le focus).
  let selection = null;
  const memoriser = () => { const s = getSelection(); if (s.rangeCount && zone.contains(s.anchorNode)) selection = s.getRangeAt(0).cloneRange(); };
  ['keyup', 'mouseup', 'blur', 'input'].forEach((t) => zone.addEventListener(t, memoriser));
  const rendreCurseur = () => { zone.focus(); if (selection) { const s = getSelection(); s.removeAllRanges(); s.addRange(selection); } };

  // Insère un fragment HTML (déjà assaini) au curseur, ou à la fin ; retourne les nœuds insérés.
  const inserer = (html) => {
    const fragment = document.createRange().createContextualFragment(html);
    const noeuds = [...fragment.childNodes];
    if (selection && zone.contains(selection.startContainer)) {
      selection.deleteContents();
      selection.insertNode(fragment);
      const dernier = noeuds.at(-1);
      if (dernier) { const r = document.createRange(); r.setStartAfter(dernier); r.collapse(true); selection = r; const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    } else zone.append(fragment);
    return noeuds;
  };

  // ---------- Envoi dans Storage ----------
  async function envoyerFichier(fichier, dossier, nom) {
    if (navigator.onLine === false) throw new Error('hors-ligne');
    const { st, S } = await stockage();
    const r = S.ref(st, `${chemin}/${dossier}/${nomStockage(nom || fichier.name)}`);
    await S.uploadBytes(r, fichier, { contentType: fichier.type || 'application/octet-stream' });
    envoyes.add(r.fullPath);
    return { url: await S.getDownloadURL(r), chemin: r.fullPath };
  }

  // Image réduite à 1600 px (JPEG) si elle est trop large, trop lourde ou d'un type que Storage refuse (HEIC…).
  async function preparerImage(fichier) {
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

  const nbImages = () => zone.querySelectorAll('img').length;

  // Une image : marque « envoi en cours » au curseur, puis l'image.
  async function ajouterImage(fichier, refuses) {
    if (nbImages() >= LIMITES_NOTE.images) { refuses.push(`Au plus ${LIMITES_NOTE.images} images par note.`); return false; }
    const [marque] = inserer('<span class="img-envoi" contenteditable="false">Image en cours d\'envoi…</span>');
    enCours++;
    try {
      const prete = await preparerImage(fichier);
      if (prete.size > LIMITES_NOTE.image) throw new Error('trop-lourde');
      const { url } = await envoyerFichier(prete, 'images');
      const img = document.createElement('img');
      img.src = url; img.alt = '';
      marque.replaceWith(img);
      return true;
    } catch (e) {
      marque.remove();
      refuses.push(e.message === 'hors-ligne' ? 'Hors connexion : collez l\'image une fois connecté.'
        : e.message === 'trop-lourde' ? `Image trop lourde, même réduite (${tailleLisible(LIMITES_NOTE.image)} au plus).`
          : e.message === 'image-illisible' ? `Image « ${fichier.name || 'collée'} » illisible par le navigateur.`
            : `Image non envoyée : ${messageErreur(e)}`);
      return false;
    } finally { enCours--; }
  }

  async function ajouterPiece(fichier, refuses) {
    if (pieces.length >= LIMITES_NOTE.pieces) { refuses.push(`Au plus ${LIMITES_NOTE.pieces} pièces jointes par note.`); return false; }
    if (fichierInterdit(fichier.type)) { refuses.push(`« ${fichier.name} » : pages web, SVG et scripts ne peuvent pas être joints.`); return false; }
    if (fichier.size > LIMITES_NOTE.fichier) { refuses.push(`« ${fichier.name} » : ${tailleLisible(fichier.size)}, ${tailleLisible(LIMITES_NOTE.fichier)} au plus.`); return false; }
    enCours++;
    dire(`Envoi de « ${fichier.name} »…`);
    try {
      const { url, chemin: c } = await envoyerFichier(fichier, 'fichiers');
      pieces.push({ nom: fichier.name, chemin: c, url, type: fichier.type || 'application/octet-stream', taille: fichier.size });
      dessinerPieces();
      return true;
    } catch (e) {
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

  // Images d'un HTML collé : recopiées dans Storage (adresse data: ou d'un site qui le permet) ; sinon, un lien.
  async function recopierImages(noeuds, bilan) {
    const imgs = noeuds.flatMap((x) => (x.nodeType === 1 ? (x.matches('img') ? [x] : [...x.querySelectorAll('img')]) : []));
    for (const img of imgs) {
      const src = img.getAttribute('src') || '';
      if (!src) { img.remove(); continue; }
      if (/firebasestorage|\/v0\/b\//.test(src) && src.includes(encodeURIComponent(chemin))) continue; // déjà à cette note
      if (nbImages() > LIMITES_NOTE.images) { img.remove(); bilan.refuses.push(`Au plus ${LIMITES_NOTE.images} images par note.`); continue; }
      enCours++;
      try {
        const rep = await fetch(src, { mode: 'cors' });
        if (!rep.ok) throw new Error('refus');
        const blob = await rep.blob();
        if (!estImage(blob.type)) throw new Error('refus');
        const prete = await preparerImage(new File([blob], 'image', { type: blob.type }));
        if (prete.size > LIMITES_NOTE.image) throw new Error('refus');
        img.src = (await envoyerFichier(prete, 'images')).url;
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
  }

  async function coller(e) {
    const dt = e.clipboardData || e.dataTransfer;
    if (!dt) return;
    const fichiers = [...(dt.files || [])];
    const html = dt.getData('text/html');
    const texte = dt.getData('text/plain');
    // Texte seul : le navigateur le colle tel quel (sans mise en forme).
    if (!fichiers.length && !html) return;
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
    const phrase = bilanCollage(bilan);
    if (phrase) dire(phrase, bilan.refuses.length > 0 || bilan.illisibles > 0);
  }
  zone.addEventListener('paste', coller);
  zone.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  zone.addEventListener('drop', coller);

  // ---------- Barre d'outils ----------
  form.querySelectorAll('[data-ncmd]').forEach((b) => b.addEventListener('click', () => {
    rendreCurseur();
    document.execCommand(b.dataset.ncmd, false, b.dataset.val ? `<${b.dataset.val}>` : null);
    memoriser();
  }));
  const fichierImage = form.querySelector('[name="note-image"]');
  const fichierJoint = form.querySelector('[name="note-joindre"]');
  const actions = {
    lien: () => {
      const url = prompt('Adresse du lien (https://…)');
      if (url && /^https?:\/\//.test(url)) { rendreCurseur(); document.execCommand('createLink', false, url); memoriser(); }
    },
    rtl: () => {
      rendreCurseur();
      let x = getSelection().anchorNode;
      while (x && x !== zone && !(x.nodeType === 1 && /^(P|LI|BLOCKQUOTE|DIV|H[1-6])$/.test(x.tagName))) x = x.parentNode;
      if (!x || x === zone) { document.execCommand('formatBlock', false, '<p>'); x = getSelection().anchorNode; while (x && x !== zone && !(x.nodeType === 1 && x.tagName === 'P')) x = x.parentNode; }
      if (x && x !== zone) { if (x.getAttribute('dir') === 'rtl') { x.removeAttribute('dir'); x.removeAttribute('lang'); } else { x.setAttribute('dir', 'rtl'); x.setAttribute('lang', 'ar'); } }
    },
    image: () => { memoriser(); fichierImage.click(); },
    joindre: () => { memoriser(); fichierJoint.click(); },
  };
  form.querySelectorAll('[data-naction]').forEach((b) => b.addEventListener('click', () => actions[b.dataset.naction]?.()));
  const choisis = async (input) => {
    const fichiers = [...input.files]; input.value = '';
    if (!fichiers.length) return;
    const bilan = await traiterFichiers(fichiers);
    const phrase = bilanCollage(bilan);
    if (phrase) dire(phrase, bilan.refuses.length > 0);
  };
  fichierImage.addEventListener('change', () => choisis(fichierImage));
  fichierJoint.addEventListener('change', () => choisis(fichierJoint));

  return {
    // Contenu à enregistrer : HTML assaini, texte sans balises, pièces jointes.
    lire() {
      zone.querySelectorAll('.img-envoi').forEach((x) => x.remove());
      // Paragraphes vides laissés par un collage (image de Word ignorée, espaces entre blocs) : retirés.
      const copie = zone.cloneNode(true);
      copie.querySelectorAll('p, div').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img, iframe, table, br + br')) x.remove(); });
      const html = assainir(copie.innerHTML).trim();
      return { html, texte: texteDeHtml(html), pieces: pieces.map(({ nom, chemin: c, url, type, taille }) => ({ nom, chemin: c, url, type, taille })) };
    },
    contientEnvoi: () => enCours > 0,
    // Après un enregistrement réussi (et envoyé, pas en attente) : fichiers retirés effacés de Storage.
    async apresEnregistrement(d) {
      const orphelins = fichiersOrphelins({ avant, envoyes: [...envoyes], apres: [...imagesDuHtml(d.html), ...d.pieces.map((p) => p.chemin)] });
      if (!orphelins.length) return;
      try {
        const { st, S } = await stockage();
        await Promise.all(orphelins.map((c) => S.deleteObject(S.ref(st, c)).catch(() => null)));
      } catch { /* effacement manqué : fichier orphelin sans effet sur la note */ }
    },
  };
}

// Suppression d'une note : tous ses fichiers dans Storage (images et pièces jointes).
export async function effacerFichiersNote(chemin) {
  try {
    const { st, S } = await stockage();
    for (const dossier of ['images', 'fichiers']) {
      const liste = await S.listAll(S.ref(st, `${chemin}/${dossier}`)).catch(() => ({ items: [] }));
      await Promise.all(liste.items.map((r) => S.deleteObject(r).catch(() => null)));
    }
  } catch { /* Storage injoignable : fichiers orphelins, sans effet */ }
}
