// Notifications (maquette docs/maquettes/notifications.html, validée le 8 déc. 2026) : côté page.
//  - cloche de l'en-tête (membres connectés), à gauche du bouton 👤, avec le nombre de non lues (pastille rouge) ;
//    même nombre sur l'icône de l'application installée (navigator.setAppBadge) ;
//  - page #/notifications (bandeau du 👤) : Non lues / Toutes, « Tout marquer comme lu » ; un toucher ouvre l'endroit
//    exact et marque comme lu ;
//  - Mon compte › 🔔 Notifications : cases par type (reglagesNotifs/{uid}), « Tout couper », notifications de cet
//    appareil (Web Push : abonnement dans notifications/{uid}/appareils ; iPhone : application installée seulement).
// Les notifications sont écrites par le serveur (functions/notifs.js) ; la page ne fait que les lire et les marquer.
import { firebase } from './firebase.js';
import { session, surChangement } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { estInstallee } from './hors-ligne.js';
import { CLES_PUSH } from './push-cles.js';
import { ampouleTitre } from './aides-outils.js';

const LISTE_MAX = 100;
let nonLues = 0;
let arreter = null; // désabonnement du compteur (onSnapshot)
let uidSuivi = null;
let filtre = 'nonlues';

// ---------- Compteur des non lues (cloche, icône de l'application) ----------
export const nbNonLues = () => nonLues;
export function majCloche() {
  const c = document.querySelector('#compte .cloche');
  if (!c) return;
  const t = nonLues ? `${nonLues} notification${nonLues > 1 ? 's' : ''} non lue${nonLues > 1 ? 's' : ''}` : 'Notifications';
  c.title = t;
  c.setAttribute('aria-label', t);
  c.classList.toggle('actif', location.hash.startsWith('#/notifications'));
  const p = c.querySelector('.onglet-nb');
  p.hidden = !nonLues;
  p.textContent = nonLues > 9 ? '9+' : String(nonLues);
  try { if (nonLues) navigator.setAppBadge?.(nonLues); else navigator.clearAppBadge?.(); } catch { /* sans pastille */ }
}

async function suivre() {
  const uid = session.utilisateur?.uid || null;
  if (uid === uidSuivi) return;
  arreter?.(); arreter = null; uidSuivi = uid; nonLues = 0; majCloche();
  if (!uid) return;
  try {
    const { db, F } = await firebase();
    if (uidSuivi !== uid) return;
    arreter = F.onSnapshot(F.query(F.collection(db, `notifications/${uid}/recues`), F.where('lu', '==', false)), (s) => {
      nonLues = s.size;
      majCloche();
      if (location.hash === '#/notifications') dessinerListe();
    }, () => { /* hors ligne ou refus : la cloche reste sans nombre */ });
  } catch { /* Firebase indisponible */ }
}

export function initNotifications() {
  surChangement(() => { suivre(); });
  window.addEventListener('hashchange', majCloche);
  suivre();
}

// ---------- Page #/notifications ----------
const ICONES = { mention: '@', reponse: '💬', commentaire: '📰', interpretation: '📖' };
const icone = (n) => (n.type === 'reponse' && n.lien?.startsWith('#/contact') ? '✉️' : n.type === 'commentaire' && !n.lien?.startsWith('#/article') ? '💭' : ICONES[n.type] || '🔔');
function quand(ts) {
  const ms = ts?.toMillis?.() ?? Date.now();
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'à l\'instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  const d = new Date(ms);
  const hier = new Date(); hier.setDate(hier.getDate() - 1);
  if (d.toDateString() === hier.toDateString()) return `hier, ${d.toLocaleTimeString('fr-CA', { hour: 'numeric', minute: '2-digit' })}`;
  return d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' });
}
const ligne = (n) => `<li><a class="notif${n.lu ? '' : ' non-lue'}" href="${echapper(n.lien || '#/')}" data-notif="${echapper(n.id)}">
    <span class="ic" aria-hidden="true">${icone(n)}</span>
    <span class="quoi">${n.deNom ? `<b>${echapper(n.deNom)}</b> ` : ''}${echapper(n.deNom ? n.phrase : n.phrase.charAt(0).toUpperCase() + n.phrase.slice(1))}</span>
    <span class="quand">${quand(n.creeLe)}</span>
    ${n.extrait ? `<span class="extrait">${echapper(n.extrait)}</span>` : ''}</a></li>`;

let derniere = [];
async function lireListe() {
  const { db, F } = await firebase();
  const s = await F.getDocs(F.query(F.collection(db, `notifications/${session.utilisateur.uid}/recues`), F.orderBy('creeLe', 'desc'), F.limit(LISTE_MAX)));
  derniere = s.docs.map((d) => ({ id: d.id, ...d.data() }));
}
function dessinerListe() {
  const zone = document.querySelector('#notif-zone');
  if (!zone) return;
  const montrees = filtre === 'nonlues' ? derniere.filter((n) => !n.lu) : derniere;
  const nl = derniere.filter((n) => !n.lu).length;
  document.querySelector('#notif-resume').textContent = `${nl} non lue${nl > 1 ? 's' : ''} · 30 derniers jours`;
  zone.innerHTML = `<div class="notif-outils">
      <div class="filtres"><button type="button" data-notif-filtre="nonlues" class="${filtre === 'nonlues' ? 'actif' : ''}">Non lues (${nl})</button><button type="button" data-notif-filtre="toutes" class="${filtre === 'toutes' ? 'actif' : ''}">Toutes</button></div>
      <span><button type="button" class="lien-bouton" data-notif-tout-lu${nl ? '' : ' disabled'}>Tout marquer comme lu</button>
      · <button type="button" class="lien-bouton" data-compte="notifications">Réglages</button></span></div>
    ${montrees.length ? `<ul class="notif-liste">${montrees.map(ligne).join('')}</ul>`
      : `<p class="message vide">${filtre === 'nonlues' && derniere.length ? 'Aucune notification non lue.' : 'Aucune notification pour l\'instant. Vous serez prévenu quand un membre vous mentionnera (@votre nom) ou répondra à vos fils et messages.'}</p>`}`;
}

export async function routeNotifications(contenu) {
  document.title = 'Notifications — Alfamous';
  if (!session.utilisateur) {
    contenu.innerHTML = `<div class="titre"><h1>Notifications</h1></div>
      <p class="message">Connectez-vous pour voir vos notifications. <button type="button" class="btn principal" data-compte="connexion">Se connecter</button></p>`;
    return;
  }
  contenu.innerHTML = `<div class="titre"><h1>Notifications</h1>${ampouleTitre('Notifications', 'Vous êtes prévenu quand un membre vous mentionne (@votre nom), répond à votre fil du forum ou à votre message de Contact, ou commente votre article ou une entrée du lexique que vous avez interprétée. Un toucher ouvre l\'endroit exact et marque la notification comme lue. Un contenu masqué ou supprimé retire sa notification. Gardées 30 jours. Réglages : Mon compte › Notifications.')}<span class="resume" id="notif-resume"></span></div>
    <div id="notif-zone"><p class="aide">Chargement…</p></div>`;
  try { await lireListe(); } catch (e) {
    const z = contenu.querySelector('#notif-zone');
    if (z) z.innerHTML = `<p class="message erreur">Notifications illisibles : ${echapper(messageErreur(e))}</p>`;
    return;
  }
  if (location.hash === '#/notifications') dessinerListe();
}

async function marquer(ids) {
  if (!ids.length) return;
  const { db, F } = await firebase();
  const lot = F.writeBatch(db);
  for (const id of ids) lot.update(F.doc(db, `notifications/${session.utilisateur.uid}/recues/${id}`), { lu: true });
  for (const n of derniere) if (ids.includes(n.id)) n.lu = true;
  await lot.commit();
}

document.addEventListener('click', (e) => {
  const f = e.target.closest('[data-notif-filtre]');
  if (f) { filtre = f.dataset.notifFiltre; dessinerListe(); return; }
  if (e.target.closest('[data-notif-tout-lu]')) {
    marquer(derniere.filter((n) => !n.lu).map((n) => n.id)).then(dessinerListe).catch((err) => alert(messageErreur(err)));
    return;
  }
  const a = e.target.closest('[data-notif]');
  if (a) marquer([a.dataset.notif]).catch(() => { /* hors ligne : reste non lue */ });
});

// ---------- Mon compte › 🔔 Notifications ----------
const TYPES = [
  ['mention', 'on me mentionne (@mon nom)', 'commentaire, interprétation, fil ou réponse du forum, message de Contact, témoignage, article, présentation « Qui suis-je »'],
  ['reponse', 'on répond à mon fil du forum ou à mon message de Contact', ''],
  ['commentaire', 'on commente mon article ou une entrée du lexique que j\'ai interprétée', ''],
  ['interpretation', 'on interprète un verset que j\'ai aussi interprété', ''],
];
const DEFAUT = { mention: true, reponse: true, commentaire: true, interpretation: false, tout: false };
const CLE_APPAREIL = 'alfamous-push-appareil';

export const corpsReglages = () => '<div class="notif-reglages"><p class="aide">Chargement…</p></div>';
export const resumeReglages = () => (nonLues ? `${nonLues} non lue${nonLues > 1 ? 's' : ''}` : '');

const estIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushPossible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const nomAppareil = () => {
  const ua = navigator.userAgent;
  const app = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Appareil';
  return `${app}${estInstallee() ? ' (application)' : ' (navigateur)'}`;
};
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
const versB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function idAppareil(endpoint) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

async function etatAppareil() {
  if (estIos() && !estInstallee()) return { cas: 'ios-navigateur' };
  if (!pushPossible()) return { cas: 'impossible' };
  if (Notification.permission === 'denied') return { cas: 'refuse' };
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  let id = null;
  try { id = localStorage.getItem(CLE_APPAREIL); } catch { /* rien */ }
  return { cas: sub && id ? 'actif' : 'inactif', sub, id };
}

async function activer() {
  const { db, F, auth } = await firebase();
  const cle = CLES_PUSH[auth.app.options.projectId];
  if (!cle) throw new Error('Notifications de l\'appareil indisponibles sur ce site.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Autorisation refusée : les notifications restent dans la page Notifications (cloche).');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(cle) });
  const id = await idAppareil(sub.endpoint);
  await F.setDoc(F.doc(db, `notifications/${session.utilisateur.uid}/appareils/${id}`), {
    endpoint: sub.endpoint, cles: { p256dh: versB64(sub.getKey('p256dh')), auth: versB64(sub.getKey('auth')) },
    nom: nomAppareil(), creeLe: F.serverTimestamp(),
  });
  try { localStorage.setItem(CLE_APPAREIL, id); } catch { /* rien */ }
}

async function couper() {
  const { db, F } = await firebase();
  const { sub, id } = await etatAppareil();
  if (id) await F.deleteDoc(F.doc(db, `notifications/${session.utilisateur.uid}/appareils/${id}`)).catch(() => {});
  await sub?.unsubscribe().catch(() => {});
  try { localStorage.removeItem(CLE_APPAREIL); } catch { /* rien */ }
}

async function essayer() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('Alfamous', { body: 'Essai : les notifications marchent sur cet appareil.', icon: 'img/icone-192.png', tag: 'essai', data: { lien: '#/notifications' } });
}

function htmlAppareil(etat) {
  if (etat.cas === 'ios-navigateur') {
    return `<div class="reg-etat attention">Sur iPhone et iPad, les notifications ne marchent que dans <b>l'application installée</b>
      (iOS 16.4 ou plus récent). Ici, dans le navigateur, seule la page Notifications (cloche) vous prévient.</div>
      <p class="aide">Pour installer : bouton Partager, puis « Sur l'écran d'accueil » ; ouvrez Alfamous depuis son icône, puis revenez ici et touchez « Activer les notifications ».</p>`;
  }
  if (etat.cas === 'impossible') return '<div class="reg-etat attention">Ce navigateur ne permet pas les notifications : la page Notifications (cloche) vous prévient.</div>';
  if (etat.cas === 'refuse') return '<div class="reg-etat attention">Notifications refusées pour ce site : autorisez-les dans les réglages du navigateur (ou de l\'iPhone), puis revenez ici.</div>';
  if (etat.cas === 'actif') {
    return `<div class="reg-etat"><span aria-hidden="true">✅</span> Notifications activées sur cet appareil (${echapper(nomAppareil())}).</div>
      <p><button type="button" class="btn" data-push="couper">Couper sur cet appareil</button> <button type="button" class="btn" data-push="essai">Envoyer une notification d'essai</button></p>`;
  }
  return '<p><button type="button" class="btn principal" data-push="activer"><span aria-hidden="true">🔔</span> Activer les notifications</button> <span class="discret">l\'appareil demande votre accord</span></p>';
}

export async function remplirReglages(fen) {
  const zone = fen.querySelector('.notif-reglages');
  if (!zone || !session.utilisateur) return;
  const { db, F } = await firebase();
  const ref = F.doc(db, `reglagesNotifs/${session.utilisateur.uid}`);
  let r = { ...DEFAUT };
  try { r = { ...DEFAUT, ...((await F.getDoc(ref)).data() || {}) }; } catch { /* défauts */ }
  const dessiner = async (msg = '') => {
    let etat = { cas: 'impossible' };
    try { etat = await etatAppareil(); } catch { /* rien */ }
    zone.innerHTML = `<p>Me prévenir quand :</p>
      <div class="reg-types">${TYPES.map(([k, t, d]) => `<label><input type="checkbox" data-reglage="${k}"${r[k] ? ' checked' : ''}${r.tout ? ' disabled' : ''}><span>${t}${d ? `<small>${d}</small>` : ''}</span></label>`).join('')}</div>
      <h3 class="notif-sous-titre">Sur cet appareil</h3>
      ${htmlAppareil(etat)}
      <p class="aide">Les notifications de l'appareil suivent les cases ci-dessus. Chaque appareil s'active à part (iPhone, ordinateur…). La page <a href="#/notifications" data-fermer>Notifications</a> garde tout, même si l'appareil est coupé.</p>
      <p><label><input type="checkbox" data-reglage="tout"${r.tout ? ' checked' : ''}> <b>Tout couper</b> (aucune notification, ni dans l'application ni sur les appareils)</label></p>
      <p class="form-msg" role="status">${msg}</p>`;
  };
  await dessiner();
  zone.addEventListener('change', async (e) => {
    const c = e.target.closest('[data-reglage]');
    if (!c) return;
    r[c.dataset.reglage] = c.checked;
    try { await F.setDoc(ref, r); await dessiner('Enregistré.'); } catch (err) { await dessiner(echapper(messageErreur(err))); }
  });
  zone.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-push]');
    if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.push === 'activer') { await activer(); await dessiner('Notifications activées sur cet appareil.'); }
      if (b.dataset.push === 'couper') { await couper(); await dessiner('Notifications coupées sur cet appareil.'); }
      if (b.dataset.push === 'essai') { await essayer(); await dessiner('Notification d\'essai envoyée.'); }
    } catch (err) { await dessiner(echapper(err.message || messageErreur(err))); }
  });
}
