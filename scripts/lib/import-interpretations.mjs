// Import des interprétations préparées (chantier Tafsir 3, décisions de l'auteur du 4 déc. 2026) : fonctions pures,
// testées par npm test (tests/import-interpretations.test.mjs). Le script : scripts/importer-interpretations.mjs.
//
// Entrées (dossier import/interpretations/, jamais dans Git) :
//   Interpretations-<Nom-Prénom>.txt : format tanzil sourate|verset|texte (relu par l'auteur) ;
//   controle-<Nom-Prénom>.csv : fiche de contrôle (séparateur « ; ») : verset, retenu, source (classeur|article),
//     date, complet, couverture %, remarque, titre, adresse (/AAAA/MM/….html), texte, texte arabe du verset.
// Décisions :
//   - chaque ligne du fichier devient l'interprétation de son auteur ; une interprétation existante différente est
//     remplacée par une nouvelle version (historique) ;
//   - le commentaire du classeur qui a servi à construire la ligne (importé en phase 4, imp-v-…) est supprimé ;
//   - tous les rendus de versets trouvés dans les articles (complets ou non) deviennent des commentaires signés de
//     l'auteur, avec un lien vers l'article.
import { createHash } from 'node:crypto';
import { lireCsv } from './csv.mjs';
import { dateMontreal } from './import.mjs';
import { lireFichierTanzil, uneLigne } from '../../src/js/interpretations-outils.js';

export const SOURCE_INTERPRETATIONS = 'Fichier-tanzil';
export const SOURCE_RENDUS = 'Blog-rendus';
export const BLOG = 'https://blog.alfamous.ca';

// « Interpretations-Amha-Nathali.txt » → « Amha Nathali ».
export function auteurDuFichier(nomFichier) {
  const m = String(nomFichier).match(/^Interpretations-(.+)\.txt$/);
  return m ? m[1].replace(/-/g, ' ') : null;
}
export const suffixe = (auteur) => auteur.replace(/\s+/g, '-');

// Fiche de contrôle CSV → [{ cle, retenu, source, date, titre, adresse, texte, remarque }].
export function lireControle(texte) {
  const [entete, ...lignes] = lireCsv(texte, ';').filter((l) => l.length > 1);
  const i = Object.fromEntries(entete.map((c, n) => [c, n]));
  for (const col of ['verset', 'retenu', 'source', 'date', 'titre', 'adresse', 'texte']) {
    if (!(col in i)) throw new Error(`Fiche de contrôle : colonne « ${col} » absente.`);
  }
  return lignes.map((l) => ({
    cle: l[i.verset], retenu: l[i.retenu] === 'oui', source: l[i.source], date: l[i.date], titre: l[i.titre],
    adresse: l[i.adresse], texte: l[i.texte], remarque: l[i.remarque] ?? '',
  }));
}

// Date « AAAA-MM-JJ » (fiche) → midi à Montréal ; null si absente.
export const dateDuJour = (j) => (/^\d{4}-\d{2}-\d{2}$/.test(j || '') ? dateMontreal(`${j}T12:00:00`) : null);
export const empreinte = (t) => createHash('sha1').update(String(t)).digest('hex').slice(0, 10);
export const idInterpretationImport = (cle, uid) => `${cle.replace(':', '-')}_${uid}`;
export const idRendu = (cle, adresse) => `imp-r-${cle.replace(':', '-')}-${empreinte(adresse)}`;

// Préparation pour un auteur → { interpretations, aSupprimer, rendus, erreurs, doublons, modifiees }.
//   interpretations : [{ cle, texte, creeLe (Date|null), origine }] (une par verset du fichier) ;
//   aSupprimer : [{ cle, texte }] commentaires du classeur à supprimer (texte d'origine, sur une ligne) ;
//   rendus : [{ id, cle, texte, creeLe, adresse, titre }] commentaires à créer depuis les articles ;
//   modifiees : versets dont le texte du fichier diffère de la fiche (relu et corrigé par l'auteur).
export function preparerAuteur({ txt, controle, nbVersets }) {
  const lu = lireFichierTanzil(txt, nbVersets);
  const retenus = new Map(controle.filter((r) => r.retenu).map((r) => [r.cle, r]));
  const interpretations = []; const aSupprimer = []; const modifiees = [];
  for (const e of lu.entrees) {
    const r = retenus.get(e.cle);
    interpretations.push({ cle: e.cle, texte: e.texte, creeLe: dateDuJour(r?.date), origine: r ? r.source : 'fichier' });
    if (r && uneLigne(r.texte) !== e.texte) modifiees.push(e.cle);
    if (r?.source === 'classeur') aSupprimer.push({ cle: e.cle, texte: commeExtraction(r.texte) });
  }
  const vus = new Set();
  const rendus = [];
  for (const r of controle) {
    if (r.source !== 'article' || !r.texte.trim()) continue;
    const id = idRendu(r.cle, r.adresse);
    if (vus.has(id)) continue;
    vus.add(id);
    rendus.push({ id, cle: r.cle, texte: r.texte.trim().slice(0, 4000), creeLe: dateDuJour(r.date), adresse: r.adresse, titre: r.titre });
  }
  return { interpretations, aSupprimer, rendus, erreurs: lu.erreurs, doublons: lu.doublons, modifiees };
}

// Mise sur une ligne du script d'extraction (extraire-interpretations.mjs) : sert à reconnaître le commentaire d'origine.
const commeExtraction = (t) => String(t ?? '').replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();

// Commentaires importés du classeur (phase 4) à supprimer : même auteur, même verset, même texte (sur une ligne).
// commentaires : [{ id, cle, auteurNom, texte, type }] ; renvoie les identifiants.
export function commentairesRemplaces(aSupprimer, commentaires, auteur) {
  const voulus = new Set(aSupprimer.map((x) => `${x.cle}\u0000${x.texte}`));
  return commentaires
    .filter((c) => c.type === 'verset' && c.auteurNom === auteur && voulus.has(`${c.cle}\u0000${commeExtraction(c.texte)}`))
    .map((c) => c.id);
}
