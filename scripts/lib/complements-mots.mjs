// Versets absents de la feuille 22 (mot à mot) du classeur : complétés depuis donnees/complements-mots.json
// (arabe de Tanzil, racine et sens), par scripts/convertir-classeur.mjs et npm run mots:completer.
// Un verset que la feuille 22 contient n'est jamais remplacé : le classeur reste la référence.
import { translittererMot } from './translitteration.mjs';

const sansTatweel = (t) => t.normalize('NFC').replace(/ـ/g, '');

// complements : contenu de complements-mots.json ; motsParSourate : Map sourate → { "v": [[tr, racine, ar, sens], …] } ;
// textes (facultatif) : Map sourate → contenu de texte/NNN.json, pour vérifier que les mots sont ceux du verset.
// Rend { ajoutes: ["s:v"…], ignores: ["s:v"…] } ; erreur si un complément ne correspond pas au texte du verset.
export function completerMots(complements, motsParSourate, textes = null) {
  const ajoutes = [];
  const ignores = [];
  for (const [cle, mots] of Object.entries(complements?.versets ?? {})) {
    const [s, v] = cle.split(':').map(Number);
    const verset = textes?.get(s)?.versets.find((x) => x.v === v);
    if (textes && !verset) throw new Error(`complements-mots.json : verset ${cle} inconnu`);
    if (verset) {
      const attendu = verset.ar.split(/\s+/).map(sansTatweel).join(' ');
      if (mots.map(([, ar]) => sansTatweel(ar)).join(' ') !== attendu) throw new Error(`complements-mots.json : ${cle} ne correspond pas au texte du verset`);
    }
    if (!motsParSourate.has(s)) motsParSourate.set(s, {});
    const parVerset = motsParSourate.get(s);
    if (parVerset[v]?.length) { ignores.push(cle); continue; }
    parVerset[v] = mots.map(([racine, ar, sens]) => [translittererMot(ar), racine, ar, sens]);
    ajoutes.push(cle);
  }
  return { ajoutes, ignores };
}
