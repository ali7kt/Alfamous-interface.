// Écouter et suivre la lecture — fonctions pures et moteur de lecture (testables dans Node).
// Voir docs/LECTURE-AUDIO.md. Aucun accès au DOM ici : l'élément audio est fourni par l'appelant.
import { analyserRequete } from './recherche.js';
import { MESSAGES_RECITATION } from './recitation-outils.js';

export const VITESSES = [0.75, 1, 1.25, 1.5];

// ---------- Source audio (une seule fonction à changer pour une autre source ou un autre récitateur) ----------
// Essai (choix de l'auteur, 25 nov.) : Muhammad Ayyoub, récitateur du complexe du roi Fahd, verset par verset,
// 128 kbps, publié par EveryAyah (lu sur place, rien copié). Les fichiers du Complexe lui-même ne sont plus
// téléchargeables pour l'instant ; droits à vérifier avant la production (docs/LECTURE-AUDIO.md § 3 bis).
export const RECITATION = {
  id: 'ayyoub',
  nom: 'Muhammad Ayyoub',
  source: 'EveryAyah',
  base: 'https://everyayah.com/data/Muhammad_Ayyoub_128kbps/',
};
const trois = (n) => String(n).padStart(3, '0');
export function urlAudio(s, v, recitation = RECITATION) {
  return `${recitation.base}${trois(s)}${trois(v)}.mp3`;
}

// ---------- Verset voisin ----------
// nbVersets[s] = nombre de versets de la sourate s (index 0 inutilisé). sens = -1 (précédent) ou 1 (suivant).
// Passe d'une sourate à l'autre ; renvoie null au début (1:1) ou à la fin (114:6) du texte.
export function versetVoisin(nbVersets, s, v, sens) {
  if (sens < 0) return v > 1 ? [s, v - 1] : s > 1 ? [s - 1, nbVersets[s - 1]] : null;
  return v < nbVersets[s] ? [s, v + 1] : s < 114 ? [s + 1, 1] : null;
}

// ---------- « Reprendre à » : même analyse que le champ de recherche (analyserRequete) ----------
//   p3, p 3, page 3 → premier verset de la page 3 ; 3 → 3:1 ; 3.14 ou 3:14 → 3:14 ; 2:1-5 → 2:1.
// sourates : contenu de donnees/sourates.json ; texte(s) : promesse du fichier donnees/texte/SSS.json.
// Renvoie { s, v } ou { erreur }.
export const AIDE_SAISIE = 'Saisissez un verset (3.14), une sourate (3) ou une page (p 3).';
export async function departDepuisSaisie(saisie, { sourates, texte }) {
  const r = analyserRequete(saisie);
  if (r.type === 'vide') return { erreur: AIDE_SAISIE };
  const info = (s) => sourates.find((x) => x.n === s);
  if (r.type === 'sourate' || r.type === 'versets') {
    const i = info(r.sourate);
    if (!i) return { erreur: `La sourate ${r.sourate} n'existe pas (1 à 114).` };
    const v = r.type === 'sourate' ? 1 : r.de;
    if (v < 1 || v > i.versets) return { erreur: `La sourate ${r.sourate} compte ${i.versets} versets.` };
    return { s: r.sourate, v };
  }
  if (r.type === 'page') {
    if (r.page < 1 || r.page > 604) return { erreur: 'Les pages vont de 1 à 604.' };
    for (const i of sourates.filter((x) => x.pageDebut <= r.page && x.pageFin >= r.page)) {
      const t = await texte(i.n);
      const x = t.versets.find((y) => y.page === r.page);
      if (x) return { s: i.n, v: x.v };
    }
    return { erreur: `Aucun verset trouvé pour la page ${r.page}.` };
  }
  return { erreur: AIDE_SAISIE };
}

// ---------- Messages d'échec (robustesse, 7 déc. 2026) : jamais de lecture muette ----------
// Chaque échec dit ce qui se passe et quoi essayer ; la fenêtre propose « Réessayer » (etat.echec).
export const DELAI_SILENCE = 10000; // ms sans aucun son après le lancement : on prévient
export const MESSAGES_LECTURE = {
  horsLigne: 'Pas de connexion : la récitation a besoin du réseau. Réessayez une fois connecté.',
  refus: "L'appareil a refusé de lancer le son. Appuyez sur Réessayer.",
  indisponible: (ref) => `Récitation indisponible pour ${ref} : vérifiez le réseau, puis réessayez.`,
  silence: "Aucun son après 10 secondes. Vérifiez le réseau et le volume (sur iPhone, le bouton silencieux) ; si rien n'y fait, redémarrez l'appareil.",
};

// ---------- Moteur de lecture ----------
// audio : objet qui se comporte comme HTMLAudioElement (src, playbackRate, play(), pause(),
//         addEventListener('ended' | 'error')). precharge : idem, facultatif (préchargement du verset suivant).
// surChangement(etat) : appelé à chaque changement (verset, lecture/pause, vitesse, message).
// La lecture d'un verset est lancée dans le même appel que le geste de l'utilisateur (exigence de Safari).
// enLigne() : le réseau est-il là (navigator.onLine) ; minuterie : { poser, annuler } (setTimeout, clearTimeout ;
// remplaçables dans les essais). Si rien ne joue DELAI_SILENCE ms après le lancement (ni « playing » ni progrès de
// currentTime), message « silence » et etat.echec = true.
// Récitation personnelle (7 déc. 2026, docs/maquettes/recitation.html) :
//   source(s, v) → { type, adresse } ; adresse = chaîne, ou promesse de chaîne ou de { src, sourate } (fichiers de
//     l'appareil : l'adresse arrive après une attente ; l'élément audio est alors débloqué dans le geste par
//     debloquer(audio)). Sans source, url(s, v) sert (EveryAyah). « sourate » : un seul fichier pour toute la
//     sourate → à la fin, sourate suivante.
//   secours(s, v, typesEssayes) → { type, adresse } | null : source suivante quand un verset échoue.
//   reseauRequis(type) : faut-il le réseau pour cette source (non pour les fichiers de l'appareil) ?
export function creerLecteur({
  audio, precharge = null, nbVersets, url = urlAudio, surChangement = () => {},
  enLigne = () => true, minuterie = { poser: (f, ms) => setTimeout(f, ms), annuler: (id) => clearTimeout(id) },
  source = null, secours = null, reseauRequis = () => true, debloquer = () => {},
}) {
  const sourceDe = source || ((s, v) => ({ type: 'defaut', adresse: url(s, v) }));
  const etat = { s: null, v: null, enLecture: false, vitesse: 1, message: '', fin: false, echec: false, source: null, sourate: false };
  const signaler = () => surChangement({ ...etat });
  let garde = null;
  let jeton = 0;        // adresse attendue : seule la dernière demandée compte
  let attente = false;  // une adresse est en route (fichiers de l'appareil)
  let essayes = [];     // sources déjà essayées pour ce verset
  const finGarde = () => { if (garde != null) { minuterie.annuler(garde); garde = null; } };
  const echouer = (message) => {
    finGarde();
    etat.enLecture = false; etat.echec = true; etat.message = message;
    try { audio.pause(); } catch { /* rien */ }
    signaler();
  };
  // Chien de garde : relancé à chaque lancement et quand la lecture se bloque (waiting, stalled).
  const surveiller = () => {
    finGarde();
    garde = minuterie.poser(() => { garde = null; if (etat.enLecture) echouer(MESSAGES_LECTURE.silence); }, DELAI_SILENCE);
  };
  const indisponible = () => MESSAGES_LECTURE.indisponible(`${etat.s}:${etat.v}`);

  function jouer() {
    let p;
    try { p = audio.play(); } catch (e) { p = Promise.reject(e); }
    if (p && typeof p.catch === 'function') {
      p.catch((e) => {
        if (e?.name === 'AbortError') return; // remplacé par un autre verset : rien à signaler
        if (e?.name === 'NotAllowedError') { echouer(MESSAGES_LECTURE.refus); return; }
        if (!essayerSecours()) echouer(indisponible());
      });
    }
  }
  // Pose l'adresse sur l'élément audio ; une promesse est attendue, puis la lecture reprend si elle était demandée.
  function poser(adresse) {
    const j = ++jeton;
    if (typeof adresse === 'string') { attente = false; audio.src = adresse; audio.playbackRate = etat.vitesse; return; }
    attente = true;
    Promise.resolve(adresse).then((r) => {
      if (j !== jeton) return;
      attente = false;
      etat.sourate = !!r?.sourate;
      if (etat.sourate) etat.message = MESSAGES_RECITATION.sourate(etat.s);
      audio.src = typeof r === 'string' ? r : r.src;
      audio.playbackRate = etat.vitesse;
      if (etat.enLecture) { surveiller(); jouer(); }
      signaler();
    }, (e) => {
      if (j !== jeton) return;
      attente = false;
      if (!essayerSecours()) echouer(e?.lisible ? e.message : indisponible());
    });
  }
  function essayerSecours() {
    if (!secours || etat.s == null) return false;
    const r = secours(etat.s, etat.v, essayes);
    if (!r) return false;
    essayes.push(r.type);
    etat.source = r.type;
    etat.message = MESSAGES_RECITATION.secours;
    poser(r.adresse);
    if (typeof r.adresse === 'string' && etat.enLecture) { surveiller(); jouer(); }
    signaler();
    return true;
  }

  function charger(s, v) {
    etat.s = s; etat.v = v; etat.fin = false; etat.message = ''; etat.echec = false; etat.sourate = false;
    const src = sourceDe(s, v);
    etat.source = src.type;
    essayes = [src.type];
    poser(src.adresse);
    const apres = versetVoisin(nbVersets, s, v, 1);
    if (precharge && apres) {
      const a = sourceDe(...apres).adresse;
      if (typeof a === 'string') precharge.src = a;
      else Promise.resolve(a).then((r) => { if (etat.s === s && etat.v === v && !r?.sourate) precharge.src = typeof r === 'string' ? r : r.src; }, () => {});
    }
  }
  function lancer() {
    // Hors connexion : le dire avant même d'essayer (sauf pour les fichiers de l'appareil).
    if (!enLigne() && reseauRequis(etat.source)) { echouer(MESSAGES_LECTURE.horsLigne); return; }
    etat.enLecture = true;
    etat.echec = false;
    if (!etat.sourate) etat.message = '';
    surveiller();
    if (attente) debloquer(audio); // la lecture partira à l'arrivée de l'adresse
    else jouer();
    signaler();
  }

  // Le son joue : plus d'alerte. Il se bloque (réseau lent) : le chien de garde repart.
  // Pendant une attente, l'élément joue un son vide (déblocage) : ses événements sont ignorés.
  audio.addEventListener('playing', () => { if (attente) return; finGarde(); if (etat.echec) { etat.echec = false; etat.message = ''; signaler(); } });
  audio.addEventListener('timeupdate', () => { if (!attente && (audio.currentTime || 0) > 0) finGarde(); });
  for (const ev of ['waiting', 'stalled']) audio.addEventListener(ev, () => { if (!attente && etat.enLecture && garde == null) surveiller(); });
  audio.addEventListener('ended', () => {
    if (attente || String(audio.src).startsWith('data:')) return;
    finGarde();
    if (!etat.enLecture) return;
    // Fichier de toute la sourate : on passe à la sourate suivante.
    const apres = etat.sourate ? (etat.s < 114 ? [etat.s + 1, 1] : null) : versetVoisin(nbVersets, etat.s, etat.v, 1);
    if (!apres) { etat.enLecture = false; etat.fin = true; etat.message = 'Fin du texte.'; signaler(); return; }
    charger(...apres);
    lancer();
  });
  audio.addEventListener('error', () => {
    if (etat.s == null || attente || String(audio.src).startsWith('data:')) return;
    if (essayerSecours()) return;
    echouer(enLigne() ? indisponible() : MESSAGES_LECTURE.horsLigne);
  });

  return {
    get etat() { return { ...etat }; },
    // Lire à partir du verset s:v.
    jouerDepuis(s, v) { charger(s, v); lancer(); },
    lire() {
      if (etat.s == null) return;
      if (etat.fin) { charger(etat.s, etat.v); }
      lancer();
    },
    // Après un échec : recharger le verset et relancer (dans le geste du bouton Réessayer).
    reessayer() { if (etat.s == null) return; charger(etat.s, etat.v); lancer(); },
    pause() { finGarde(); etat.enLecture = false; try { audio.pause(); } catch { /* rien */ } signaler(); },
    basculer() { if (etat.enLecture) this.pause(); else this.lire(); },
    // Verset précédent ou suivant ; garde l'état lecture/pause.
    aller(sens) {
      if (etat.s == null) return false;
      const cible = versetVoisin(nbVersets, etat.s, etat.v, sens);
      if (!cible) return false;
      const enLecture = etat.enLecture;
      charger(...cible);
      if (enLecture) lancer(); else signaler();
      return true;
    },
    regleVitesse(vitesse) {
      if (!VITESSES.includes(vitesse)) return;
      etat.vitesse = vitesse;
      audio.playbackRate = vitesse;
      signaler();
    },
    vitesseSuivante() {
      this.regleVitesse(VITESSES[(VITESSES.indexOf(etat.vitesse) + 1) % VITESSES.length]);
    },
    // Fermer la fenêtre = arrêter la lecture.
    arreter() {
      finGarde();
      etat.enLecture = false;
      try { audio.pause(); } catch { /* rien */ }
      jeton += 1; attente = false;
      audio.src = '';
      if (precharge) precharge.src = '';
      etat.s = null; etat.v = null; etat.message = ''; etat.fin = false; etat.echec = false; etat.source = null; etat.sourate = false;
      signaler();
    },
  };
}
