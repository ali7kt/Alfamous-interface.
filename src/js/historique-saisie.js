// Historique d'annulation d'un champ de texte (éditeur commun, réglage Simple, 9 déc. 2026 ;
// maquette docs/maquettes/editeur-unique.html). Fonctions pures, testées par npm test.
//  - la frappe continue (pause < 800 ms) forme une seule étape ; un collage, une mention, une référence de verset,
//    « Tout effacer » forment chacun une étape à part ;
//  - annuler / rétablir rendent le texte et la place du curseur ;
//  - un texte changé hors de l'éditeur (brouillon remis, formulaire vidé après publication) devient le point de
//    départ : rebaser().

export function creerHistorique(valeur = '', { pause = 800, max = 200 } = {}) {
  let pile = [{ v: valeur, c: valeur.length, groupe: false }];
  let i = 0;
  let dernier = 0;
  return {
    // Note un nouvel état ; regrouper : frappe ordinaire (fusionnée avec la précédente si elle est récente).
    noter(v, curseur = v.length, { regrouper = false, maintenant = Date.now() } = {}) {
      if (v === pile[i].v) return false;
      pile = pile.slice(0, i + 1);
      if (regrouper && i > 0 && pile[i].groupe && maintenant - dernier < pause) {
        pile[i] = { v, c: curseur, groupe: true };
      } else {
        pile.push({ v, c: curseur, groupe: regrouper });
        i += 1;
        if (pile.length > max) { pile.shift(); i -= 1; }
      }
      dernier = regrouper ? maintenant : 0;
      return true;
    },
    annuler() { if (i === 0) return null; i -= 1; dernier = 0; return { ...pile[i] }; },
    retablir() { if (i >= pile.length - 1) return null; i += 1; dernier = 0; return { ...pile[i] }; },
    peutAnnuler: () => i > 0,
    peutRetablir: () => i < pile.length - 1,
    actuel: () => pile[i].v,
    rebaser(v) { pile = [{ v, c: v.length, groupe: false }]; i = 0; dernier = 0; },
  };
}

// Raccourci clavier : 'annuler', 'retablir' ou null. Ctrl+Z / Ctrl+Y / Ctrl+Maj+Z ; ⌘Z / ⇧⌘Z (Mac, iPhone avec clavier).
export function raccourci(e) {
  if (e.altKey || !(e.ctrlKey || e.metaKey)) return null;
  const k = String(e.key || '').toLowerCase();
  if (k === 'z') return e.shiftKey ? 'retablir' : 'annuler';
  if (k === 'y' && !e.shiftKey) return 'retablir';
  return null;
}

// Référence de verset tapée dans « + Verset » : « 2:255 », « 2:255-257 », « 2.255 » ; null si invalide.
// nbVersets(s) : nombre de versets de la sourate s.
export function lireReference(texte, nbVersets) {
  const m = String(texte || '').trim().match(/^(\d{1,3})\s*[:.]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/);
  if (!m) return null;
  const s = Number(m[1]), v = Number(m[2]), w = m[3] ? Number(m[3]) : null;
  if (s < 1 || s > 114) return null;
  const n = nbVersets(s);
  if (!n || v < 1 || v > n || (w !== null && (w <= v || w > n))) return null;
  return w ? `${s}:${v}-${w}` : `${s}:${v}`;
}

// Texte à insérer au curseur : espace avant si la lettre précédente n'en est pas une, espace après de même.
export function avecEspaces(texte, avant, apres) {
  const gauche = avant && !/\s$/.test(avant) ? ' ' : '';
  const droite = !apres || !/^\s/.test(apres) ? ' ' : '';
  return gauche + texte + droite;
}
