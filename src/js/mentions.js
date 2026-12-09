// Mentions « @Nom » (maquette docs/maquettes/mon-compte.html, vue 7, validée le 29 nov. 2026) :
//  - pendant la frappe dans un texte publié (textarea name="texte" : commentaires, lexique, forum, Contact,
//    témoignages, présentation du profil), « @ » + une lettre propose les noms inscrits ; ↑ ↓ pour choisir,
//    (aussi dans les éditeurs des Notes et des Articles) ; Entrée ou Tab pour insérer, Échap pour fermer ;
//  - à l'affichage, « @Nom » d'un membre inscrit devient un lien vers son profil public « Qui suis-je »
//    (#/profil/<uid>, chantier du 30 nov. 2026), pour tous les lecteurs, visiteurs compris.
// Annuaire : profils/{uid} (nom ; lisible par tous). Aucune notification à la personne mentionnée.
import { firebase } from './firebase.js';
import { session, surChangement } from './compte.js';
import { requeteMention, suggestions, insererMention, decouperMentions, cleNom } from './mentions-outils.js';
import { lienProfil } from './profil-outils.js';
import { premierPlan } from './superposition.js';

const FRAICHEUR = 5 * 60 * 1000;
let noms = [];
let uidParCle = new Map();
let chargeLe = 0;
let enCours = null;

async function chargerNoms(forcer = false) {
  if (!forcer && Date.now() - chargeLe < FRAICHEUR) return noms;
  if (!enCours) {
    enCours = (async () => {
      try {
        const { db, F } = await firebase();
        const snap = await F.getDocs(F.collection(db, 'profils'));
        const annuaire = snap.docs.map((d) => [d.id, d.data().nom]).filter(([, n]) => typeof n === 'string' && n);
        noms = annuaire.map(([, n]) => n);
        uidParCle = new Map(annuaire.map(([uid, n]) => [cleNom(n), uid]));
        chargeLe = Date.now();
      } catch { /* annuaire indisponible : ni suggestions ni liens */ } finally { enCours = null; }
      return noms;
    })();
  }
  return enCours;
}

// ---------- Liste de suggestions ----------
let liste = null; // { ul, champ, debut, curseur, choix, i }
function fermer() { liste?.ul.remove(); liste = null; }

function dessiner() {
  const { ul, choix, i } = liste;
  ul.innerHTML = choix.map((n, k) => `<li role="option"${k === i ? ' class="choisi" aria-selected="true"' : ''} data-k="${k}"></li>`).join('');
  ul.querySelectorAll('li').forEach((li, k) => { li.textContent = choix[k]; });
  // Éditeur mis en forme (haut) : sous le curseur ; champ : sous le champ.
  const r = (liste.noeud?.isConnected && getSelection().rangeCount ? getSelection().getRangeAt(0).getClientRects()[0] : null) || liste.champ.getBoundingClientRect();
  ul.style.left = `${Math.max(8, r.left)}px`;
  ul.style.top = `${r.bottom + 2}px`;
  ul.style.maxWidth = `${Math.min(320, window.innerWidth - 16)}px`;
}

function inserer(k) {
  const { champ, debut, curseur, choix } = liste;
  if (liste.noeud) {
    // Éditeur mis en forme : dans le nœud de texte du curseur.
    const { noeud } = liste;
    const m = insererMention(noeud.data, debut, curseur, choix[k]);
    fermer();
    if (!noeud.isConnected) return;
    noeud.data = m.texte;
    getSelection().collapse(noeud, m.curseur);
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const r = insererMention(champ.value, debut, curseur, choix[k]);
  champ.value = r.texte;
  champ.setSelectionRange(r.curseur, r.curseur);
  champ.dispatchEvent(new Event('input', { bubbles: true })); // compteurs, brouillons…
  fermer();
  champ.focus();
}

async function surFrappe(champ) {
  let texte; let pos; let noeud = null;
  if (champ.isContentEditable) {
    const s = getSelection();
    if (!s.isCollapsed || s.anchorNode?.nodeType !== 3 || !champ.contains(s.anchorNode)) return fermer();
    noeud = s.anchorNode; texte = noeud.data; pos = s.anchorOffset;
  } else {
    if (champ.selectionStart !== champ.selectionEnd) return fermer();
    texte = champ.value; pos = champ.selectionStart;
  }
  const q = requeteMention(texte, pos);
  if (!q) return fermer();
  if (session.niveau < 1) return fermer(); // seuls les membres écrivent
  const choix = suggestions((await chargerNoms()).filter((n) => n !== session.nom), q.requete);
  if (!choix.length || document.activeElement !== champ) return fermer();
  if (!liste || liste.champ !== champ) {
    fermer();
    const ul = document.createElement('ul');
    ul.className = 'mention-liste';
    ul.setAttribute('role', 'listbox');
    ul.setAttribute('aria-label', 'Membres à mentionner');
    // mousedown : choisir sans faire perdre le focus au champ.
    ul.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); inserer(Number(li.dataset.k)); } });
    // Dans une fenêtre (<dialog>), la liste doit être dans la fenêtre pour s'afficher au-dessus (superposition.js).
    premierPlan(ul, champ);
    liste = { ul, champ };
  }
  Object.assign(liste, { debut: q.debut, curseur: pos, noeud, choix, i: 0 });
  dessiner();
}

const estChamp = (el) => (el instanceof HTMLTextAreaElement && el.name === 'texte') || !!el?.matches?.('.zone-ed[contenteditable]');

// ---------- Lien vers le profil à l'affichage ----------
const ZONES = '.com-texte, .bulle p, .corps-art';
function colorer(racine) {
  if (!noms.length) return;
  const zones = [...(racine.matches?.(ZONES) ? [racine] : []), ...(racine.querySelectorAll?.(ZONES) || [])];
  for (const z of zones) {
    if (z.closest('[contenteditable="true"], textarea')) continue;
    const marcheur = document.createTreeWalker(z, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue.includes('@') && !n.parentElement.closest('.mention, a, code, textarea')
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const textes = [];
    while (marcheur.nextNode()) textes.push(marcheur.currentNode);
    for (const t of textes) {
      const morceaux = decouperMentions(t.nodeValue, noms);
      if (!morceaux.some((m) => m.mention)) continue;
      const frag = document.createDocumentFragment();
      for (const m of morceaux) {
        if (!m.mention) { frag.append(m.t); continue; }
        const uid = uidParCle.get(cleNom(m.t.slice(1)));
        const a = document.createElement(uid ? 'a' : 'span');
        a.className = 'mention';
        if (uid) { a.href = lienProfil(uid); a.title = `Profil de ${m.t.slice(1)}`; }
        a.textContent = m.t;
        frag.append(a);
      }
      t.replaceWith(frag);
    }
  }
}

export function initMentions() {
  document.addEventListener('input', (e) => { if (estChamp(e.target)) surFrappe(e.target); });
  document.addEventListener('click', (e) => { if (liste && e.target !== liste.champ) fermer(); });
  document.addEventListener('focusout', (e) => { if (liste && e.target === liste.champ) setTimeout(() => { if (document.activeElement !== liste?.champ) fermer(); }, 0); });
  window.addEventListener('scroll', () => { if (liste) dessiner(); }, { passive: true, capture: true });
  // Clavier : seulement quand la liste est ouverte (sinon Entrée, Tab et Échap gardent leur rôle habituel).
  document.addEventListener('keydown', (e) => {
    if (!liste || e.target !== liste.champ) return;
    const n = liste.choix.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      liste.i = (liste.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      dessiner();
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault(); inserer(liste.i);
    } else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); fermer(); // Échap ne ferme pas la fenêtre en même temps
    }
  }, true);
  // Contenus dessinés par les autres modules : colorés quand ils apparaissent.
  new MutationObserver((mutations) => {
    if (!noms.length) return;
    for (const m of mutations) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest?.('.mention-liste')) colorer(n);
  }).observe(document.body, { childList: true, subtree: true });
  // Annuaire public : chargé pour tous dès l'ouverture, puis rechargé à la connexion (nouveau nom, nouveau membre).
  chargerNoms().then(() => colorer(document.body));
  surChangement(async () => {
    await chargerNoms(true);
    colorer(document.body);
  });
}
