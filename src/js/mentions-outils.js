// Mentions « @Nom » : fonctions pures (testées par npm test, tests/mentions.test.mjs).
// Maquette validée le 29 nov. 2026 : docs/maquettes/mon-compte.html (vue 7). Aucune notification : la mention
// propose les noms inscrits pendant la frappe et met le nom en couleur à l'affichage.

// Même clé que le serveur (functions/noms-outils.js) : sans majuscules, accents ni voyelles arabes.
export function cleNom(nom) {
  return String(nom || '').normalize('NFD').replace(/[̀-ًͯ-ٰٟ]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}
const lettre = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
const REQUETE_MAX = 40;

// Mention en cours de frappe juste avant le curseur : { debut (position du @), requete } ou null.
// « @ » en début de texte ou après autre chose qu'une lettre (pas une adresse courriel), au moins une lettre après,
// sur la même ligne, sans espace au début.
export function requeteMention(texte, curseur) {
  const avant = String(texte || '').slice(0, curseur);
  const at = avant.lastIndexOf('@');
  if (at < 0 || curseur - at - 1 > REQUETE_MAX) return null;
  if (lettre(avant[at - 1])) return null;
  const requete = avant.slice(at + 1);
  if (!requete || /^\s/.test(requete) || /[\n@]/.test(requete)) return null;
  return { debut: at, requete };
}

// Noms proposés : ceux qui commencent par la requête d'abord, puis ceux dont un mot commence par elle ; 8 au plus.
export function suggestions(noms, requete, max = 8) {
  const q = cleNom(requete);
  if (!q) return [];
  const debut = [];
  const mot = [];
  for (const nom of noms) {
    const k = cleNom(nom);
    if (k.startsWith(q)) debut.push(nom);
    else if (k.split(' ').some((w, i, mots) => mots.slice(i).join(' ').startsWith(q))) mot.push(nom);
  }
  const ordre = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' });
  return [...debut.sort(ordre), ...mot.sort(ordre)].slice(0, max);
}

// Remplace « @req » (de debut au curseur) par « @Nom » suivi d'une espace ; renvoie le texte et le nouveau curseur.
export function insererMention(texte, debut, curseur, nom) {
  const apres = texte.slice(curseur);
  const ajout = `@${nom}${/^\s/.test(apres) ? '' : ' '}`;
  return { texte: texte.slice(0, debut) + ajout + apres, curseur: debut + ajout.length };
}

// Découpe un texte en morceaux [{ mention: bool, t }] : « @Nom » d'un membre inscrit (le plus long nom qui
// correspond, sans tenir compte des majuscules ni des accents, et suivi d'autre chose qu'une lettre).
export function decouperMentions(texte, noms) {
  const s = String(texte || '');
  if (!s.includes('@') || !noms.length) return [{ mention: false, t: s }];
  const tries = [...new Set(noms)].sort((a, b) => b.length - a.length).map((n) => [n.length, cleNom(n)]);
  const morceaux = [];
  let dernier = 0;
  for (let i = s.indexOf('@'); i >= 0; i = s.indexOf('@', i + 1)) {
    if (i < dernier || lettre(s[i - 1])) continue;
    const trouve = tries.find(([n, k]) => !lettre(s[i + 1 + n]) && cleNom(s.slice(i + 1, i + 1 + n)) === k);
    if (!trouve) continue;
    if (i > dernier) morceaux.push({ mention: false, t: s.slice(dernier, i) });
    morceaux.push({ mention: true, t: s.slice(i, i + 1 + trouve[0]) });
    dernier = i + 1 + trouve[0];
  }
  if (dernier < s.length) morceaux.push({ mention: false, t: s.slice(dernier) });
  return morceaux;
}
