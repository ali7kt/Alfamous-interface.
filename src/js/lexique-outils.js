// Lexique : fonctions pures (testées par npm test, tests/lexique.test.mjs).

// Voyelles, signes coraniques, alif suscrit et tatwīl retirés ; lettres (hamza comprises) conservées.
const SIGNES = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
export const CLE_MAX = 200;

// Clé d'une entrée du lexique : sans voyelles, espaces simples (décision du 23 nov. 2026).
export function normaliserCle(cle) {
  return String(cle ?? '').normalize('NFC').replace(SIGNES, '').replace(/\s+/g, ' ').trim();
}

// Une clé est une racine du Coran si elle figure telle quelle dans racines.json.
export const estRacine = (cle, racines) => Object.prototype.hasOwnProperty.call(racines, cle);

// « Racines proches (lettres communes) », reprise de l'ancien module « synonymes » (synonymes.js) :
// chaque lettre n'est gardée qu'une fois (dans l'ordre), puis on prend toutes les suites d'au moins
// deux lettres qui se suivent ; une racine est proche si elle contient l'une de ces suites.
// Rapprochement par les lettres seulement, pas par le sens.
export function suitesDeLettres(racine, { inverse = false } = {}) {
  let lettres = [...new Set([...normaliserCle(racine).replace(/\s/g, '')])];
  if (inverse) lettres = lettres.reverse();
  const suites = [];
  for (let debut = 0; debut < lettres.length; debut++) {
    for (let fin = debut + 2; fin <= lettres.length; fin++) suites.push(lettres.slice(debut, fin).join(''));
  }
  return [...new Set(suites)];
}

// racines : { racine: [occurrences…] } (racines.json) ; retourne [{ racine, n }] dans l'ordre alphabétique arabe.
export function racinesProches(racine, racines, { inverse = false } = {}) {
  const suites = suitesDeLettres(racine, { inverse });
  const soi = normaliserCle(racine);
  if (!suites.length) return [];
  return Object.keys(racines)
    .filter((r) => r !== soi && suites.some((s) => r.includes(s)))
    .sort((a, b) => a.localeCompare(b, 'ar'))
    .map((r) => ({ racine: r, n: racines[r].length }));
}

// Date d'un horodatage Firestore, d'une Date ou d'un nombre (ms) ; 0 si absent.
const temps = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : Number(t) || 0);
// Dernière publication ou modification d'une interprétation (ordre « Plus récentes », date des lignes).
export const dateDef = (d) => Math.max(temps(d.creeLe), temps(d.modifieLe));

// Définitions (commentaires de type « lexique ») → entrées [{ cle, definitions, derniere, aEtudier, auteurs, le }],
// dans l'ordre alphabétique arabe (ordre « recent » : la plus récente d'abord, page Lexique standardisée, 8 déc. 2026).
// derniere = définition la plus récente (pour l'extrait) ; auteurs = noms des auteurs visibles, du plus récent au plus
// ancien ; le = date de la dernière publication ou modification visible. auteur (uid) : seulement ses interprétations.
export function grouperEntrees(definitions, { auteur = null, ordre = 'alpha' } = {}) {
  const parCle = new Map();
  for (const d of definitions) {
    if (auteur && d.auteurUid !== auteur) continue;
    if (!parCle.has(d.cle)) parCle.set(d.cle, []);
    parCle.get(d.cle).push(d);
  }
  const entrees = [...parCle].map(([cle, liste]) => {
    const triees = liste.slice().sort((a, b) => temps(b.creeLe) - temps(a.creeLe));
    // Interprétation vide = « à étudier » (fiche du verset, 4 déc. 2026) : l'extrait prend la plus récente qui a un texte ;
    // aEtudier = aucune interprétation visible n'a de texte.
    const visibles = triees.filter((d) => !d.masque);
    const avecTexte = visibles.find((d) => d.texte);
    const auteurs = [];
    for (const d of visibles.slice().sort((a, b) => dateDef(b) - dateDef(a))) {
      if (d.auteurNom && !auteurs.includes(d.auteurNom)) auteurs.push(d.auteurNom);
    }
    return {
      cle, definitions: liste.length, derniere: avecTexte || visibles[0] || null, aEtudier: !avecTexte && visibles.length > 0,
      auteurs, le: Math.max(0, ...liste.map(dateDef)),
    };
  });
  const alpha = (a, b) => a.cle.localeCompare(b.cle, 'ar');
  return entrees.sort(ordre === 'recent' ? (a, b) => b.le - a.le || alpha(a, b) : alpha);
}

// Auteurs du lexique (menu Auteur) : [{ uid, nom }], vous d'abord puis par nom ; interprétations masquées exclues.
export function auteursLexique(definitions, uidMoi = null) {
  const parUid = new Map();
  for (const d of definitions) {
    if (d.masque || !d.auteurUid || !d.auteurNom) continue;
    const vu = parUid.get(d.auteurUid);
    if (!vu || dateDef(d) > vu.le) parUid.set(d.auteurUid, { uid: d.auteurUid, nom: d.auteurNom, le: dateDef(d) });
  }
  return [...parUid.values()].map(({ uid, nom }) => ({ uid, nom }))
    .sort((a, b) => (b.uid === uidMoi) - (a.uid === uidMoi) || a.nom.localeCompare(b.nom, 'fr'));
}

// Filtre de la liste : la clé, le nom d'un auteur ou le texte d'une définition contient ce qui est tapé
// (arabe sans voyelles, latin sans accents ni majuscules). auteur (uid) : seulement ses définitions comptent.
const plat = (t) => normaliserCle(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function filtrerEntrees(entrees, definitions, saisie, { auteur = null } = {}) {
  const q = plat(saisie);
  if (!q) return entrees;
  const clesTexte = new Set(definitions
    .filter((d) => !d.masque && (!auteur || d.auteurUid === auteur) && (plat(d.texte).includes(q) || plat(d.auteurNom).includes(q)))
    .map((d) => d.cle));
  return entrees.filter((e) => plat(e.cle).includes(q) || clesTexte.has(e.cle));
}

// ---------- Export et import du lexique (format « clé|texte », 8 déc. 2026) ----------
export const TEXTE_MAX_LEXIQUE = 4000; // même limite que les commentaires (firestore.rules, texteValide)
const uneLigne = (t) => String(t ?? '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();

// Texte d'un fichier → { entrees: [{ cle, texte, ligne }] (ordre alphabétique arabe), erreurs: [{ ligne, raison, extrait }],
// doublons: [{ cle, lignes }] }. Une ligne = « clé|texte » : la clé s'arrête au premier « | » et perd ses voyelles
// (comme à la saisie) ; texte vide = entrée « à étudier ». Une clé présente deux fois : la dernière ligne l'emporte.
export function lireFichierLexique(texte) {
  const parCle = new Map();
  const erreurs = [];
  const vues = new Map();
  String(texte ?? '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach((brute, i) => {
    const ligne = i + 1;
    const l = brute.trim();
    if (!l || l.startsWith('#')) return;
    const extrait = l.length > 80 ? `${l.slice(0, 77)}…` : l;
    const sep = l.indexOf('|');
    if (sep < 0) { erreurs.push({ ligne, raison: 'format attendu : clé|texte', extrait }); return; }
    const cle = normaliserCle(l.slice(0, sep));
    if (!cle) { erreurs.push({ ligne, raison: 'clé vide', extrait }); return; }
    if (cle.length > CLE_MAX) { erreurs.push({ ligne, raison: `clé de ${cle.length} caractères (${CLE_MAX} au plus)`, extrait }); return; }
    const t = uneLigne(l.slice(sep + 1));
    if (t.length > TEXTE_MAX_LEXIQUE) { erreurs.push({ ligne, raison: `${t.length} caractères (${TEXTE_MAX_LEXIQUE} au plus)`, extrait }); return; }
    vues.set(cle, [...(vues.get(cle) || []), ligne]);
    parCle.set(cle, { cle, texte: t, ligne });
  });
  const entrees = [...parCle.values()].sort((a, b) => a.cle.localeCompare(b.cle, 'ar'));
  const doublons = [...vues].filter(([, l]) => l.length > 1).map(([cle, lignes]) => ({ cle, lignes }));
  return { entrees, erreurs, doublons };
}

// Interprétation d'un membre qui compte pour une clé (une par membre et par entrée, décision du 8 déc. 2026) :
// la plus récente non masquée ; null s'il n'en a pas. Les doubles plus anciens restent tels quels.
export function sienne(definitions, cle, uid) {
  return definitions.filter((d) => d.cle === cle && d.auteurUid === uid && !d.masque)
    .sort((a, b) => temps(b.creeLe) - temps(a.creeLe))[0] || null;
}

// Plan d'import : entrées du fichier comparées aux définitions existantes du membre ([{ id, cle, texte, masque, creeLe }]).
// Remplacée = sa plus récente non masquée ; identique = même texte aux espaces près ; une clé dont toutes ses
// interprétations sont masquées par un modérateur n'est pas modifiable par lui : ignorée.
export function planImportLexique(entrees, existantes) {
  const plan = { nouvelles: [], remplacees: [], identiques: [], masquees: [] };
  for (const e of entrees) {
    const miennes = existantes.filter((d) => d.cle === e.cle);
    const avant = miennes.filter((d) => !d.masque).sort((a, b) => temps(b.creeLe) - temps(a.creeLe))[0];
    if (!miennes.length) plan.nouvelles.push(e);
    else if (!avant) plan.masquees.push({ ...e, avant: miennes[0] });
    else if (uneLigne(avant.texte) === e.texte) plan.identiques.push({ ...e, avant });
    else plan.remplacees.push({ ...e, avant });
  }
  return plan;
}

// Définitions d'un membre → fichier « clé|texte » (masquées exclues ; vides gardées : « à étudier »), ordre alphabétique
// arabe ; deux définitions sur la même clé : la plus ancienne d'abord, pour qu'un réimport retrouve la plus récente.
export function fichierLexique(docs, { nom, date }) {
  const lignes = docs.filter((d) => !d.masque && d.cle)
    .sort((a, b) => a.cle.localeCompare(b.cle, 'ar') || temps(a.creeLe) - temps(b.creeLe))
    .map((d) => `${d.cle}|${uneLigne(d.texte)}`);
  const n = new Set(docs.filter((d) => !d.masque && d.cle).map((d) => d.cle)).size;
  return [
    `# Lexique de ${uneLigne(nom)} (Alfamous) — format : clé|texte, une ligne par entrée ; texte vide = « à étudier ».`,
    `# Exporté le ${date} : ${n} entrée${n > 1 ? 's' : ''}. Réimportable dans la page Lexique (onglet Tafsir) d'Alfamous.`,
    ...lignes, '',
  ].join('\n');
}

// Nom du fichier exporté : « Lexique-Amha-Nathali.txt » (sans accents ni caractères interdits).
export function nomFichierLexique(nom) {
  const base = String(nom ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `Lexique-${base || 'membre'}.txt`;
}

// Racines d'un verset, dans l'ordre du verset, sans doublon (fiche du verset, page Tafsir, chantier Tafsir 4) :
// racines = racine de chaque mot ('' si aucune) ; mots = [[translittération, racine, arabe, sens]] (peut manquer).
// → [{ racine, mots: [{ ar, sens }] }].
export function racinesDuVerset(racines, mots = null) {
  const parRacine = new Map();
  (racines || []).forEach((r, i) => {
    if (!r) return;
    if (!parRacine.has(r)) parRacine.set(r, { racine: r, mots: [] });
    const w = mots?.[i];
    if (w) parRacine.get(r).mots.push({ ar: w[2] || '', sens: w[3] || '' });
  });
  return [...parRacine.values()];
}

// Suggestions sous le champ « Clé » de la fiche (9 déc. 2026, comme la liste du Lexique de la recherche) : entrées de
// tous les auteurs dont la clé commence par la saisie, puis celles qui la contiennent ; la clé exacte n'est pas proposée.
// entrees : grouperEntrees(...) ; plier : comparaison sans accents ni majuscules (lettres latines).
export function suggestionsCles(entrees, saisie, { max = 8, plier = (c) => c.toLowerCase() } = {}) {
  const p = (t) => [...normaliserCle(t)].map(plier).join('');
  const q = p(saisie);
  if (!q) return [];
  const debut = [], dedans = [];
  for (const e of entrees) {
    const k = p(e.cle);
    if (k === q) continue;
    if (k.startsWith(q)) debut.push(e);
    else if (k.includes(q)) dedans.push(e);
  }
  const alpha = (a, b) => a.cle.localeCompare(b.cle, 'ar');
  return [...debut.sort(alpha), ...dedans.sort(alpha)].slice(0, max);
}
