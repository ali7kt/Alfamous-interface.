// Fonctions pures des sons (onglet Sons, clavier parlant) : découpage d'un mot du Coran en syllabes, fiche d'une
// lettre dans une langue, recherche d'un son par n'importe laquelle de ses écritures. Données : sons-donnees.js.
//
// Découpage (décisions de l'auteur, 1er déc. 2026 — docs/SONS.md) :
//   - syllabe = lettre + fatha (a), kasra (i), damma (u) ou soukoun (0) ;
//   - shadda = lettre doublée : la lettre avec soukoun, puis la lettre avec sa voyelle (رَبِّ → ra, b, bi) ;
//   - tanwin = la voyelle, puis un n avec soukoun (كِتَابٌ → … bu, n) ; avec le petit mīm (ۢ) ce n se dit m ;
//   - voyelle longue = forme dérivée : alif après fatha, waw après damma, ya après kasra (sans signe), alif suscrit (ٰ),
//     petit waw / petit ya (ۥ ۦ) et alif maqṣūra (ى) allongent la syllabe d'avant (بَا = bā) ;
//   - hamza (أ إ ؤ ئ ء) = un seul son ʾ ; ة = t ; ى avec voyelle = y ;
//   - lettres sans signe : alif de liaison ٱ (« liaison », muet dans la lecture continue), lettre au petit zéro ۟ et
//     alif après tanwin (« muette ») ; consonne suivie d'une shadda (« assimilée » : lām solaire ٱلشَّمْس, أَرَدتُّمْ) ;
//     autre consonne sans signe = syllabe avec soukoun marquée « cache » (nūn ou mīm nasalisé : مِن, هُم) ;
//     و ou ي sans signe après fatha = diphtongue (consonne avec soukoun : عَصَوا۟ → ʿa·ṣa·w) ;
//   - mot sans aucune voyelle (lettres isolées الٓمٓ) : chaque lettre est épelée par son nom (« nom »).

import { SONS, VOYELLES_AR, VOYELLES_FR, VOYELLES_KAB, LETTRES_FR } from './sons-donnees.js';

const FATHA = 'َ', DAMMA = 'ُ', KASRA = 'ِ', SUKUN = 'ْ', SHADDA = 'ّ';
const TANWIN = { 'ً': 'a', 'ٌ': 'u', 'ٍ': 'i' };
const ALIF_SUSCRIT = 'ٰ', MUET = '۟', PETIT_WAW = 'ۥ', PETIT_YA = /[ۦۧ]/, PETIT_MIM = /[ۭۢ]/;
const SIGNE = /[ً-ٰٟۖ-ۭ]/;
const LETTRE = /[ء-يٱ]/;

// Lettre arabe → son (hamza sur support, ة, ى comprises).
export const SON_DE_LETTRE = {};
for (const s of SONS) if (s.ar) for (const l of [s.ar, ...(s.arAussi || [])]) SON_DE_LETTRE[l] = s;
export const SON_PAR_ID = Object.fromEntries(SONS.map((s) => [s.id, s]));
const VOYELLE = Object.fromEntries(VOYELLES_AR.map((v) => [v.code, v]));

// Noms des lettres isolées en tête de sourate (épelées).
const NOMS_EPELES = {
  'ا': 'alif', 'ل': 'lām', 'م': 'mīm', 'ر': 'rāʾ', 'ص': 'ṣād', 'ك': 'kāf', 'ه': 'hāʾ', 'ي': 'yāʾ',
  'ع': 'ʿayn', 'ط': 'ṭāʾ', 'س': 'sīn', 'ح': 'ḥāʾ', 'ق': 'qāf', 'ن': 'nūn',
};

// Un mot → lettres avec leurs signes : { l (lettre), s (signes), e (écrit, si autre que l) }.
// Tatwīl (ـ) : une hamza posée dessus est la lettre ء, avec les signes écrits entre les deux (Tanzil : ـَٔ, ـِٔ, ـًٔ) ;
// sinon le tatwīl et ses signes (ـٰ, ـۧ) restent avec la lettre d'avant. L'écrit est gardé tel quel (le mot se recompose).
function lettres(mot) {
  const res = [];
  let tatweel = null; // signes lus depuis un tatwīl, en attendant de savoir s'il porte une hamza
  const rendre = () => { if (tatweel !== null && res.length) res[res.length - 1].s += `ـ${tatweel}`; tatweel = null; };
  // NFC compose alif + madda en آ : on le redécompose (le texte coranique les écrit séparés).
  for (const c of String(mot || '').normalize('NFC').replace(/آ/g, 'آ')) {
    if (c === 'ـ') { rendre(); tatweel = ''; continue; }
    if (tatweel !== null && c === 'ٔ') { res.push({ l: 'ء', e: 'ـ', s: `${tatweel}ٔ` }); tatweel = null; continue; }
    if (SIGNE.test(c)) { if (tatweel !== null) tatweel += c; else if (res.length) res[res.length - 1].s += c; continue; }
    rendre();
    if (LETTRE.test(c)) res.push({ l: c, s: '' });
  }
  rendre();
  return res;
}

// Syllabe : { ar (écrit), son (id), v ('a' | 'i' | 'u' | '0'), long, type: 'syllabe' } ; drapeaux geminee, tanwin,
// iqlab ; ou { ar, type: 'liaison' | 'muette' | 'assimilee' | 'nom', son?, din? }.
export function syllabes(mot) {
  const L = lettres(mot);
  if (!L.length) return [];
  // Lettres isolées (الٓمٓ, حمٓ, نٓ) : aucune voyelle brève, aucun soukoun, aucun tanwin.
  if (L.every((x) => NOMS_EPELES[x.l] && !/[ً-ْ]/.test(x.s))) {
    return L.map((x) => ({ ar: (x.e ?? x.l) + x.s, type: 'nom', son: SON_DE_LETTRE[x.l]?.id ?? null, din: NOMS_EPELES[x.l] }));
  }
  const out = [];
  const derniere = () => out[out.length - 1];
  for (let i = 0; i < L.length; i++) {
    const { l, s, e } = L[i];
    const ecrit = (e ?? l) + s;
    if (s.includes(MUET)) { out.push({ ar: ecrit, type: 'muette' }); continue; }
    if (l === 'ٱ') { out.push({ ar: ecrit, type: 'liaison' }); continue; }
    const tanwin = [...s].map((c) => TANWIN[c]).find(Boolean);
    const v = s.includes(FATHA) ? 'a' : s.includes(KASRA) ? 'i' : s.includes(DAMMA) ? 'u' : tanwin || (s.includes(SUKUN) ? '0' : null);
    const prec = derniere();
    if (v === null && !s.includes(SHADDA)) {
      // Lettre de prolongation : allonge la syllabe d'avant (la madda ٓ marque un allongement plus long).
      // L'alif suscrit peut être porté par و, ي ou ى (ٱلصَّلَوٰةَ : lā).
      const allonge = prec?.type === 'syllabe' && !prec.long && !prec.tanwin && (
        ((l === 'ا' || l === 'ى' || s.includes(ALIF_SUSCRIT)) && prec.v === 'a') || (l === 'و' && prec.v === 'u') || ((l === 'ي' || l === 'ى') && prec.v === 'i'));
      if (allonge) {
        prec.long = true; prec.ar += ecrit;
        if (s.includes('ٓ')) prec.madda = true;
        continue;
      }
      // آ en tête de mot (hors Coran : آمَنَ) = hamza + ā.
      if (l === 'ا' && s.includes('ٓ') && !out.some((x) => x.type === 'syllabe')) {
        out.push({ ar: ecrit, son: 'ʾ', v: 'a', long: true, madda: true, type: 'syllabe' });
        continue;
      }
      if (l === 'ن' && PETIT_MIM.test(s)) { out.push({ ar: ecrit, son: 'm', v: '0', long: false, type: 'syllabe', iqlab: true }); continue; }
      // Diphtongue sans soukoun écrit (عَصَوا۟ : ʿa·ṣa·w) : و ou ي après fatha = consonne avec soukoun.
      if ((l === 'و' || l === 'ي') && prec?.type === 'syllabe' && prec.v === 'a' && !prec.tanwin) {
        out.push({ ar: ecrit, son: SON_DE_LETTRE[l].id, v: '0', long: false, type: 'syllabe' });
        continue;
      }
      if (l === 'ا' || l === 'ى' || l === 'و' || l === 'ي') { out.push({ ar: ecrit, type: 'muette' }); continue; }
      // Consonne sans signe : absorbée si la lettre suivante porte une shadda (lām solaire, idġām dans le mot) ;
      // sinon prononcée avec soukoun, nasalisée ou fondue dans le mot suivant (iḫfāʾ, idġām : drapeau « cache »).
      if (L[i + 1]?.s.includes(SHADDA)) { out.push({ ar: ecrit, type: 'assimilee' }); continue; }
      out.push({ ar: ecrit, son: SON_DE_LETTRE[l]?.id ?? null, v: '0', long: false, type: 'syllabe', cache: true });
      continue;
    }
    let son = SON_DE_LETTRE[l]?.id ?? null;
    if (l === 'ى') son = 'y'; // ى avec voyelle : consonne y
    if (s.includes(SHADDA)) out.push({ ar: l + SUKUN, son, v: '0', long: false, type: 'syllabe', geminee: true });
    const syl = { ar: ecrit, son, v: v ?? '0', long: false, type: 'syllabe' };
    if (v === 'a' && s.includes(ALIF_SUSCRIT)) syl.long = true;
    if (v === 'u' && s.includes(PETIT_WAW)) syl.long = true;
    if (v === 'i' && PETIT_YA.test(s)) syl.long = true;
    if (s.includes('ٓ') && syl.long) syl.madda = true;
    out.push(syl);
    if (tanwin) {
      // Le n du tanwin ; un alif sans signe qui suit (بًا) reste muet.
      const iqlab = PETIT_MIM.test(s);
      syl.tanwin = true;
      out.push({ ar: iqlab ? 'مْ' : 'نْ', son: iqlab ? 'm' : 'n', v: '0', long: false, type: 'syllabe', tanwin: true, ...(iqlab ? { iqlab: true } : {}) });
    }
  }
  // Nom divin (ٱللَّه, لِلَّه, بِٱللَّه…) : le ā de « lāh » n'est pas écrit dans le texte, on le rétablit.
  const squelette = L.map((x) => x.l).join('');
  if (/^[وفبلت]*ٱ?لله(م)?$/.test(squelette)) {
    const k = out.findIndex((x, j) => x.son === 'l' && x.v === 'a' && out[j - 1]?.geminee && out[j + 1]?.son === 'h');
    if (k >= 0) out[k].long = true;
  }
  return out;
}

// Clé d'une syllabe prononcée : lettre de base + signe (+ lettre de prolongation). Ex. بَ, بَا, بْ, ءُو, تِ (pour ة).
export function cleSyllabe(syl) {
  if (syl?.type !== 'syllabe' || !syl.son) return null;
  const son = SON_PAR_ID[syl.son];
  const v = VOYELLE[syl.v];
  return son.ar + v.signe + (syl.long ? v.long.lettre : '');
}

// Lecture d'une syllabe dans une écriture : 'din' (ba, bā, b), 'fr' (ba, bâ, b ; bou, boû), 'tfng' (ⴱⴰ), 'kab'.
export function lireSyllabe(syl, ecriture = 'din') {
  if (syl.type === 'nom') return syl.din;
  if (syl.type !== 'syllabe') return '';
  const son = SON_PAR_ID[syl.son];
  const v = VOYELLE[syl.v];
  if (ecriture === 'tfng') return (son.tfng ?? '') + (v.tfng || '');
  const consonne = ecriture === 'fr' ? (son.fr ?? son.kab ?? son.id) : ecriture === 'kab' ? (son.kab ?? son.id) : son.id;
  if (syl.v === '0') return consonne;
  const voyelle = syl.long ? v.long[ecriture === 'fr' ? 'fr' : 'din'] : (ecriture === 'fr' ? v.fr : v.din);
  return consonne + voyelle;
}

// Lecture d'un mot entier, syllabes séparées par un point médian : بِسْمِ → bi·s·mi.
export const lireMot = (mot, ecriture = 'din') => syllabes(mot).map((s) => lireSyllabe(s, ecriture)).filter(Boolean).join('·');

// ---------- Fiches ----------

const exempleCoran = (index, cle) => index?.cles?.[cle]?.ex?.[0] ?? null;

// Fiche arabe d'un son : nom, puis les 4 syllabes et les 3 longues, chacune avec translittération, lecture
// française, tifinagh et (si l'index est fourni) le premier mot du Coran qui la contient.
function ficheArabe(son, index) {
  const lignes = [];
  for (const code of ['a', 'i', 'u', '0']) {
    for (const long of code === '0' ? [false] : [false, true]) {
      const syl = { son: son.id, v: code, long, type: 'syllabe' };
      const cle = cleSyllabe(syl);
      lignes.push({
        ar: cle, din: lireSyllabe(syl, 'din'), fr: lireSyllabe(syl, 'fr'), tfng: lireSyllabe(syl, 'tfng') || null,
        exact: true, n: index?.cles?.[cle]?.n ?? null, ref: exempleCoran(index, cle),
      });
    }
  }
  return lignes;
}

// Syllabes d'une lettre française (« ba/a/bateau|… ») avec leur équivalent arabe (exact ou approchant).
function ficheFrancaise(lettre) {
  const def = LETTRES_FR[lettre];
  if (!def?.syllabes) return [];
  return def.syllabes.split('|').map((x) => {
    const [syllabe, g, mot, sonId, emoji] = x.split('/');
    const son = SON_PAR_ID[sonId || def.son];
    const vf = VOYELLES_FR.find((v) => v.g === g);
    const va = VOYELLE[vf.ar];
    const lettreAr = son.arabe === false ? son.arApprox : son.ar;
    return {
      syllabe, mot, emoji: emoji || null, son: son.id,
      ar: lettreAr + va.signe, din: son.id + (vf.ar === '0' ? '' : va.din),
      exact: vf.exact && son.arabe !== false,
    };
  });
}

// Syllabes kabyles (latin ou tifinagh) : consonne + a, i, u, e, et la consonne seule.
function ficheKabyle(son) {
  const lettreAr = son.arabe === false ? son.arApprox : son.ar;
  const lignes = VOYELLES_KAB.map((v) => ({
    syllabe: (son.kab ?? son.id) + v.g, tfng: son.tfng ? son.tfng + v.tfng : null,
    ar: lettreAr + VOYELLE[v.ar].signe, din: son.id + (v.ar === '0' ? '' : VOYELLE[v.ar].din), exact: v.exact && son.arabe !== false,
  }));
  lignes.push({ syllabe: son.kab ?? son.id, tfng: son.tfng ?? null, ar: lettreAr + SUKUN, din: son.id, exact: son.arabe !== false });
  return lignes;
}

// Trouve le son d'une touche dans une langue : 'ar' (ب, أ…), 'fr' (b, c…), 'kab' (ḥ, ɛ…), 'tfng' (ⴱ…).
export function sonDeTouche(touche, langue) {
  const t = String(touche || '').normalize('NFC');
  if (langue === 'ar') return SON_DE_LETTRE[t] ?? null;
  if (langue === 'fr') return LETTRES_FR[t.toLowerCase()] ? SON_PAR_ID[LETTRES_FR[t.toLowerCase()].son] : null;
  if (langue === 'tfng') return SONS.find((s) => s.tfng === t) ?? null;
  if (langue === 'kab') return SONS.find((s) => s.kab === t.toLowerCase()) ?? null;
  return null;
}

// Fiche complète d'une touche dans une langue : { titre, son, langue, lignes, note }.
// index : contenu de donnees/syllabes.json (facultatif) pour les exemples du Coran.
export function fiche(touche, langue, index = null) {
  const son = sonDeTouche(touche, langue);
  if (!son) return null;
  const lettreAr = son.arabe === false ? `≈ ${son.arApprox}` : son.ar;
  let titre, lignes, note = son.note ?? null;
  if (langue === 'fr') {
    const def = LETTRES_FR[String(touche).toLowerCase()];
    titre = `${String(touche).toLowerCase()} — « ${def.nom} » · ${lettreAr}${son.tfng ? ` · ${son.tfng}` : ''} · [${son.api}]`;
    lignes = ficheFrancaise(String(touche).toLowerCase());
    note = def.note ?? note;
  } else if (langue === 'ar') {
    titre = `${son.ar} — ${son.nomAr} (${son.nom}, « ${son.nomFr} ») · ${son.fr ?? son.kab ?? son.id}${son.tfng ? ` · ${son.tfng}` : ''} · [${son.api}]`;
    lignes = ficheArabe(son, index);
  } else {
    const g = langue === 'tfng' ? son.tfng : son.kab;
    titre = `${g} — ${son.kab ?? son.id} · ${lettreAr} · [${son.api}]`;
    lignes = ficheKabyle(son);
  }
  return { titre, son: son.id, langue, lignes, note };
}

// Fiche en texte (une ligne par syllabe), pour le tableau du clavier parlant.
export function ficheTexte(f) {
  if (!f) return '';
  const l = f.lignes.map((x) => {
    const tete = x.syllabe ?? x.ar;
    const equiv = x.syllabe ? `${x.exact ? '' : '≈ '}${x.ar} ${x.din}` : `${x.din} · ${x.fr}${x.tfng ? ` · ${x.tfng}` : ''}`;
    const mot = x.mot ? ` · ${x.mot}${x.emoji ? ` ${x.emoji}` : ''}` : x.ref ? ` · ${x.ref}` : '';
    const tif = x.syllabe && x.tfng ? ` · ${x.tfng}` : '';
    return `  ${tete}  ${equiv}${tif}${mot}`;
  });
  return [f.titre, ...l, ...(f.note ? [`  (${f.note})`] : [])].join('\n');
}

// ---------- Recherche ----------

const plier = (t) => String(t || '').normalize('NFC').toLowerCase().trim();

// Toutes les écritures d'un son, pour la recherche.
export function ecrituresDuSon(son) {
  const e = [son.id, son.api, son.ar, ...(son.arAussi || []), son.arApprox, son.arEtendu, son.fr, son.en, son.kab, son.tfng,
    son.nom, son.nomAr, son.nomFr, ...(son.emprunts || []).map((x) => x.g)];
  return [...new Set(e.filter((x) => x && x !== '‑').map(plier))];
}

// Recherche d'un son ou d'une syllabe : « ḥ », « ح », « ħ », « ⵃ », « kh », « ba », « bā », « clavier ».
// Renvoie [{ son, voyelle?, score }] du plus pertinent au moins pertinent.
export function chercherSons(requete) {
  const q = plier(requete);
  if (!q) return [];
  const res = new Map();
  const garder = (son, score, voyelle = null) => {
    const k = son.id + (voyelle ?? '');
    if (!res.has(k) || res.get(k).score < score) res.set(k, { son: son.id, voyelle, score });
  };
  for (const son of SONS) {
    const ecr = ecrituresDuSon(son);
    if (ecr.includes(q)) garder(son, 3);
    // Syllabe : une écriture du son suivie d'une voyelle (ba, bou, bā, ḥi…).
    for (const g of ecr) {
      if (!q.startsWith(g) || q === g) continue;
      const reste = q.slice(g.length);
      const v = VOYELLES_AR.find((x) => x.code !== '0' && [x.din, x.fr, x.long.din, x.long.fr, ...(x.variantes || [])].includes(reste));
      if (v) garder(son, 2, v.code);
    }
    // Mot-exemple (« clavier » → k).
    if (q.length >= 3 && Object.values(son.exemples || {}).some((m) => plier(m).split(/[\s(]/)[0] === q)) garder(son, 1);
  }
  for (const [lettre, def] of Object.entries(LETTRES_FR)) {
    for (const x of def.syllabes ? def.syllabes.split('|') : []) {
      const [syl, g, mot, sonId] = x.split('/');
      const va = VOYELLES_FR.find((v) => v.g === g)?.ar;
      if (plier(syl) === q) garder(SON_PAR_ID[sonId || def.son], 2, va && va !== '0' ? va : null);
      else if (plier(mot) === q) garder(SON_PAR_ID[sonId || def.son], 1);
    }
    if (lettre === q) garder(SON_PAR_ID[def.son], 3);
  }
  return [...res.values()].sort((a, b) => b.score - a.score || SONS.findIndex((s) => s.id === a.son) - SONS.findIndex((s) => s.id === b.son));
}


// ---------- Onglet Sons (liste, fiche) ----------

// Filtre de la liste, pendant la frappe : d'abord les résultats exacts de chercherSons (son, syllabe, mot-exemple),
// puis les sons dont une écriture, un nom ou un mot-exemple commence par la saisie (« cl » → k par « clavier »).
// Sans saisie : tous les sons, dans l'ordre des fiches. Renvoie [{ son, voyelle }].
export function filtrerSons(requete) {
  const q = plier(requete);
  if (!q) return SONS.map((s) => ({ son: s.id, voyelle: null }));
  const res = chercherSons(q).map(({ son, voyelle }) => ({ son, voyelle }));
  const vus = new Set(res.map((x) => x.son));
  for (const son of SONS) {
    if (vus.has(son.id)) continue;
    const mots = [...ecrituresDuSon(son), ...Object.values(son.exemples || {}).flatMap((m) => plier(m).split(/[\s(),]+/))];
    if (mots.some((m) => m && m.startsWith(q))) { res.push({ son: son.id, voyelle: null }); vus.add(son.id); }
  }
  return res;
}

// Syllabes d'un son présentes dans l'index (ordre a, ā, i, ī, u, ū, soukoun) et total des occurrences dans le Coran.
export function syllabesDuSon(id, index) {
  const son = SON_PAR_ID[id];
  if (!son || son.arabe === false) return { lignes: [], total: 0 };
  const lignes = [];
  for (const code of ['a', 'i', 'u', '0']) {
    for (const long of code === '0' ? [false] : [false, true]) {
      const syl = { son: id, v: code, long, type: 'syllabe' };
      const cle = cleSyllabe(syl);
      const e = index?.cles?.[cle];
      lignes.push({ cle, v: code, long, din: lireSyllabe(syl, 'din'), fr: lireSyllabe(syl, 'fr'), tfng: lireSyllabe(syl, 'tfng') || null, n: e?.n ?? 0, ex: e?.ex ?? [] });
    }
  }
  return { lignes, total: lignes.reduce((t, l) => t + l.n, 0) };
}

// Mot du Coran découpé en syllabes, avec la syllabe cherchée repérée : [{ ar, din, cible }]. ar = ce qui est écrit :
// vide pour la 1re moitié d'une lettre doublée et pour le n du tanwin (ils ne sont pas écrits à part).
export function motDecoupe(mot, cle) {
  return syllabes(mot).map((s) => ({
    ar: s.geminee || (s.tanwin && s.v === '0') ? '' : s.ar, din: lireSyllabe(s, 'din'), cible: !!cle && cleSyllabe(s) === cle,
  }));
}

// Occurrences d'une syllabe dans une sourate (contenu de donnees/mots/NNN.json) : [{ ref: 's:v:m', mot }].
export function occurrencesDansSourate(sourate, cle) {
  const res = [];
  for (const [v, liste] of Object.entries(sourate.versets)) {
    liste.forEach((m, i) => { if (syllabes(m[2]).some((s) => cleSyllabe(s) === cle)) res.push({ ref: `${sourate.sourate}:${v}:${i + 1}`, mot: m[2] }); });
  }
  return res;
}

// Lettres du français qui donnent ce son (lettre principale ou syllabe particulière : c → s devant e, i).
export function lettresFrancaisesDuSon(id) {
  return Object.entries(LETTRES_FR)
    .filter(([, d]) => d.son === id || (d.syllabes || '').split('|').some((x) => x.split('/')[3] === id))
    .map(([l]) => l);
}
