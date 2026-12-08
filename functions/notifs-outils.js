// Notifications (maquette docs/maquettes/notifications.html, validée le 8 déc. 2026) : fonctions pures, testées par
// npm test (tests/notifications.test.mjs). Les déclencheurs Firestore sont dans notifs.js.
import { cleNom } from './noms-outils.js';

export const MENTIONS_MAX = 10; // personnes prévenues au plus par texte
export const PAR_HEURE_MAX = 30; // notifications envoyées au plus par auteur et par heure
export const EXTRAIT_MAX = 140;
export const TYPES = ['mention', 'reponse', 'commentaire', 'interpretation'];
// Réglages par défaut : tout, sauf « on interprète un verset que j'ai aussi interprété » (décoché, maquette).
export const REGLAGES_DEFAUT = { mention: true, reponse: true, commentaire: true, interpretation: false, tout: false };

const lettre = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);

// Texte sans balises HTML (corps des articles), espaces regroupées.
export function texteSansBalises(html) {
  return String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
}

// Membres mentionnés dans un texte : annuaire = [[uid, nom]] ; même lecture que l'affichage (src/js/mentions-outils.js,
// decouperMentions) : « @Nom » au début ou après autre chose qu'une lettre, le plus long nom qui correspond, sans
// majuscules ni accents, suivi d'autre chose qu'une lettre. Rend les uid, dans l'ordre, sans doublon.
export function mentionsDans(texte, annuaire) {
  const s = String(texte || '');
  if (!s.includes('@') || !annuaire.length) return [];
  const tries = [...annuaire].filter(([, n]) => n).sort((a, b) => b[1].length - a[1].length).map(([uid, n]) => [uid, n.length, cleNom(n)]);
  const uids = [];
  for (let i = s.indexOf('@'); i >= 0; i = s.indexOf('@', i + 1)) {
    if (lettre(s[i - 1])) continue;
    const t = tries.find(([, n, k]) => !lettre(s[i + 1 + n]) && cleNom(s.slice(i + 1, i + 1 + n)) === k);
    if (t && !uids.includes(t[0])) uids.push(t[0]);
  }
  return uids;
}

// Nouvelles mentions d'une écriture : celles du texte après, absentes du texte avant ; jamais l'auteur ; 10 au plus.
export function nouvellesMentions(avant, apres, annuaire, auteurUid) {
  const deja = new Set(mentionsDans(avant, annuaire));
  return mentionsDans(apres, annuaire).filter((u) => !deja.has(u) && u !== auteurUid).slice(0, MENTIONS_MAX);
}

// Extrait autour de la première mention du nom (ou début du texte), ≤ EXTRAIT_MAX caractères, « … » aux coupures.
export function extrait(texte, nom = '') {
  const s = String(texte || '').replace(/\s+/g, ' ').trim();
  if (s.length <= EXTRAIT_MAX) return s;
  let i = nom ? cleNom(s).indexOf(`@${cleNom(nom)}`) : -1;
  if (i < 0) i = 0;
  const debut = Math.max(0, Math.min(i - 40, s.length - EXTRAIT_MAX));
  const morceau = s.slice(debut, debut + EXTRAIT_MAX - 2).trim();
  return `${debut > 0 ? '…' : ''}${morceau}${debut + EXTRAIT_MAX - 2 < s.length ? '…' : ''}`;
}

// Réglages d'un membre (document reglagesNotifs/{uid}, peut manquer) : ce type est-il voulu ?
export function voulu(reglages, type) {
  const r = { ...REGLAGES_DEFAUT, ...(reglages || {}) };
  return !r.tout && r[type] === true;
}

// Limite de fréquence par auteur : { debut (ms), n } → { permis, etat } (fenêtre d'une heure).
export function limiteAuteur(etat, combien, maintenant = Date.now()) {
  const neuf = !etat || maintenant - (etat.debut || 0) >= 3600e3;
  const base = neuf ? { debut: maintenant, n: 0 } : { debut: etat.debut, n: etat.n || 0 };
  const permis = Math.max(0, Math.min(combien, PAR_HEURE_MAX - base.n));
  return { permis, etat: { debut: base.debut, n: base.n + permis } };
}

// Clé d'un chemin Firestore, utilisable comme identifiant de document.
export const cleChemin = (chemin) => String(chemin).replace(/\//g, '~');

// Phrase d'une notification (sans le nom de l'auteur, mis en gras par la page) : « vous a mentionné dans … ».
export function phrase(type, ou, n = 1) {
  if (type === 'mention') return `vous a mentionné ${ou}`;
  // Plusieurs réponses non lues au même fil ou message : une seule notification, sans nom (deNom vide).
  if (type === 'reponse') return n > 1 ? `${n} nouvelles réponses ${ou}` : `a répondu ${ou}`;
  if (type === 'commentaire') return `a commenté ${ou}`;
  if (type === 'interpretation') return `a interprété un verset que vous avez aussi interprété : ${ou}`;
  return ou;
}

// Texte court d'une notification de l'appareil (écran verrouillé) : « Nom phrase : « extrait » », ≤ 160 caractères ;
// sans extrait pour un contenu à public restreint (message de Contact adressé aux modérateurs ou à l'admin).
export function corpsPush(n) {
  const base = n.deNom ? `${n.deNom} ${n.phrase}` : n.phrase.charAt(0).toUpperCase() + n.phrase.slice(1);
  const t = n.prive || !n.extrait ? base : `${base} : « ${n.extrait} »`;
  return t.length > 160 ? `${t.slice(0, 159)}…` : t;
}
