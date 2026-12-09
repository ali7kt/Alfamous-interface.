// Notes riches : coller tout le contenu du presse-papiers (chantier C, décisions de l'auteur du 8 déc. 2026,
// docs/maquettes/notes-coller.html).
// - Éditeur : l'éditeur commun (editeur-riche.js : barre, collage, historique), réglage Note.
// - Images collées, déposées ou choisies : réduites à 1600 px, rangées dans Storage notes/{uid}/{note}/images/.
// - Autres fichiers (PDF, Word, audio…) : pièces jointes, notes/{uid}/{note}/fichiers/ (10 Mo, 10 par note).
// - Privés comme la note ; lisibles par tous quand elle est publiée au forum (storage.rules). Une image ou une pièce
//   retirée est effacée de Storage à l'enregistrement.
// Fonctions pures : notes-riches-outils.js.
import { stockage } from './firebase.js';
import { echapper, enrichir, messageErreur } from './commentaires-format.js';
import { assainisseur } from './articles-assainir.js';
import { creerEditeurRiche } from './editeur-riche.js';
import {
  LIMITES_NOTE, imagesDuHtml, fichiersOrphelins, fichiersDeNote, texteDeHtml, htmlDeTexte, nomStockage, tailleLisible, iconePiece,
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
// Installe l'éditeur dans le formulaire de note. n : la note (html, texte, pieces) ; chemin : « notes/{uid}/{id} ».
// Retourne { lire, poser, inserer, apresEnregistrement, contientEnvoi } ; dire(texte, erreur) affiche un message sous l'éditeur.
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

  // ---------- Envoi dans Storage ----------
  async function envoyerFichier(fichier, dossier, nom) {
    if (navigator.onLine === false) throw new Error('hors-ligne');
    const { st, S } = await stockage();
    const r = S.ref(st, `${chemin}/${dossier}/${nomStockage(nom || fichier.name)}`);
    await S.uploadBytes(r, fichier, { contentType: fichier.type || 'application/octet-stream' });
    envoyes.add(r.fullPath);
    return { url: await S.getDownloadURL(r), chemin: r.fullPath };
  }

  async function joindre(fichier, refuses) {
    if (pieces.length >= LIMITES_NOTE.pieces) { refuses.push(`Au plus ${LIMITES_NOTE.pieces} pièces jointes par note.`); return false; }
    if (fichier.size > LIMITES_NOTE.fichier) { refuses.push(`« ${fichier.name} » : ${tailleLisible(fichier.size)}, ${tailleLisible(LIMITES_NOTE.fichier)} au plus.`); return false; }
    const { url, chemin: c } = await envoyerFichier(fichier, 'fichiers');
    pieces.push({ nom: fichier.name, chemin: c, url, type: fichier.type || 'application/octet-stream', taille: fichier.size });
    dessinerPieces();
    return true;
  }

  const fichierImage = form.querySelector('[name="note-image"]');
  const fichierJoint = form.querySelector('[name="note-joindre"]');
  const ed = creerEditeurRiche({
    form, zone, assainir, dire, joindre,
    envoyerImage: async (fichier) => (await envoyerFichier(fichier, 'images')).url,
    dejaIci: (src) => /firebasestorage|\/v0\/b\//.test(src) && src.includes(encodeURIComponent(chemin)),
    maxImages: LIMITES_NOTE.images, tailleImage: LIMITES_NOTE.image,
    actions: { image: () => fichierImage.click(), joindre: () => fichierJoint.click() },
  });
  const choisis = async (input) => {
    const fichiers = [...input.files]; input.value = '';
    if (fichiers.length) ed.direBilan(await ed.traiterFichiers(fichiers));
  };
  fichierImage.addEventListener('change', () => choisis(fichierImage));
  fichierJoint.addEventListener('change', () => choisis(fichierJoint));

  return {
    // Contenu à enregistrer : HTML assaini, texte sans balises, pièces jointes.
    lire() {
      // Paragraphes vides laissés par un collage (image de Word ignorée, espaces entre blocs) : retirés.
      const copie = document.createElement('div');
      copie.innerHTML = ed.contenu();
      copie.querySelectorAll('p, div').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img, iframe, table, br + br')) x.remove(); });
      const html = copie.innerHTML.trim();
      return { html, texte: texteDeHtml(html), pieces: pieces.map(({ nom, chemin: c, url, type, taille }) => ({ nom, chemin: c, url, type, taille })) };
    },
    contientEnvoi: ed.contientEnvoi,
    poser: ed.poser,
    inserer: ed.inserer,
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
