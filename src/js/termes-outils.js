// Commandes du menu des termes (selection-voix.js) : fonction pure, testée.
import { analyserTerme, SYLLABE_MAX } from './banque-voix-outils.js';
import { latinVersArabe } from './translitteration.js';

// Recherche en arabe d'un terme latin : sans ses voyelles (les brèves ne s'écrivent pas en arabe ; la recherche ignore
// ا و ي non tapés) : « kitab » → كتب, qui trouve كِتَاب.
export const versArabeRecherche = (texte) => latinVersArabe(String(texte).replace(/[aeiouyàâäéèêëîïôöùûü]/giu, ''));

// texte : la sélection ; ref : « s:v:i » quand la sélection est un mot d'un verset. Renvoie [{ act, libelle }].
// Fonction pure (testée) : ce que le menu propose.
export function commandesTerme(texte, { ref = null, membre = false } = {}) {
  const a = analyserTerme(texte);
  if (!a.nature) return [];
  // Long passage (plus de SYLLABE_MAX caractères, 6 déc. 2026) : le menu reste, avec Écouter et Copier seulement
  // (l'enregistrement est limité à SYLLABE_MAX ; la recherche, les fiches et la racine visent un terme court).
  if ([...a.terme].length > SYLLABE_MAX) return [{ act: 'ecouter', libelle: '🔊 Écouter' }, { act: 'copier', libelle: '📋 Copier' }];
  const arabe = a.langue === 'ar';
  const c = [{ act: 'ecouter', libelle: '🔊 Écouter' }];
  if (a.nature === 'syllabe' && arabe && a.son) c.push({ act: 'son', libelle: '🎵 Fiche du son' });
  if (a.nature !== 'syllabe' || !arabe) c.push({ act: 'chercher', libelle: a.nature === 'terme' ? '🔍 Rechercher ces mots' : '🔍 Rechercher' });
  if (!arabe && a.langue !== 'kab') c.push({ act: 'chercher-ar', libelle: `🔍 En arabe : ${versArabeRecherche(a.terme)}` });
  if (ref) { c.push({ act: 'fiche', libelle: '📄 Fiche du mot' }); c.push({ act: 'racine', libelle: '🌱 Racine' }); }
  if (membre) c.push({ act: 'enregistrer', libelle: '🎙 Enregistrer' });
  c.push({ act: 'copier', libelle: '📋 Copier' });
  return c;
}

