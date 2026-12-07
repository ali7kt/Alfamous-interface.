// Onglet « Contact » : la messagerie d'Alfamous (maquette validée le 29 nov. 2026 : docs/maquettes/contact-messagerie.html).
// Aucun courriel n'est envoyé : les messages et leurs réponses restent ici, comme au forum. Chaque message choisit son
// public (« À ») : tous les visiteurs, membres connectés, modérateurs, administrateurs. Lu / non lu propre à chaque membre.
//   #/contact                          liste : Non lus (par défaut), Réception, Envois, Répondus, Tous (+ Signalés)
//   #/contact/nouveau[?brouillon=<id>] nouveau message, ou reprise d'un brouillon
//   #/contact/message/<id>             un message et ses réponses
//   #/contact/modifier/<id>            modifier son message (tant qu'il n'a aucune réponse)
// Écritures depuis le navigateur, vérifiées par firestore.rules (messages, brouillonsMessages, lus).
import { sansReseau, MESSAGE_GARDE, garderTexte, oublierTexte, retrouverTexte } from './texte-garde.js';
import { firebase, avecDelai } from './firebase.js';
import { session, ouvrirFenetre, fermerFenetre } from './compte.js';
import { echapper, dateCourte, messageErreur } from './commentaires-format.js';
import { compteFiltre } from './aides.js';
import { ampouleTitre } from './aides-outils.js';
import { plages, surlignerDans, extrait } from './surligner.js';
import { texteEnParagraphes } from './temoignages-outils.js';
import { ajouterLimite } from './limite.js';
import { pastilleContact } from './notes.js';
import { signatureHtml } from './profil-outils.js';
import {
  LIMITES_MESSAGE, POUR, AIDE_POUR, AIDE_ANONYME, ONGLETS, ONGLET_SIGNALES, signature, verifierMessage, verifierReponse,
  estNonLu, dansOnglet, messageModifiable, reponseModifiable, parActivite, texteFiltre,
} from './messages-outils.js';

export const COURRIEL_CONTACT = 'contact@alfamous.ca';
// Champ d'un formulaire par son nom (elements.namedItem : partout, même hors navigateur).
const champ = (f, nom) => f.elements.namedItem(nom);
const erreurHtml = (e) => `<p class="message erreur">${echapper(messageErreur(e))}</p>`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
let onglet = 'nonlus';
let filtreTexte = '';
let ongletDe = null; // compte (et niveau) pour lequel l'onglet et le filtre ont été choisis
let etat = null; // { cle, messages, mesAnonymes, lus } : dernière lecture de la messagerie
const reponsesLues = new Map(); // id du message → { cle, reps } (gardées pendant la visite, pour le filtre)

export async function routeContact(contenu) {
  const [h, qs] = location.hash.split('?');
  const params = new URLSearchParams(qs || '');
  if (h === '#/contact') { document.title = 'Contact — Alfamous'; await vueListe(contenu); return true; }
  if (h === '#/contact/nouveau') { document.title = 'Nouveau message — Alfamous'; await vueFormulaire(contenu, { brouillon: params.get('brouillon') }); return true; }
  let m = h.match(/^#\/contact\/message\/([\w-]+)$/);
  if (m) { document.title = 'Message — Alfamous'; await vueMessage(contenu, m[1]); return true; }
  m = h.match(/^#\/contact\/modifier\/([\w-]+)$/);
  if (m) { document.title = 'Modifier le message — Alfamous'; await vueFormulaire(contenu, { modifier: m[1] }); return true; }
  return false;
}

// ---------- Lecture de la messagerie ----------
const membre = () => !!session.utilisateur && session.niveau >= 1;
const avecId = (d) => ({ id: d.id, ...d.data() });
const ms = (t) => (typeof t === 'number' ? t : t?.toMillis?.() ?? 0);

// Messages lisibles (public ≤ niveau), les miens (même adressés plus haut), mes anonymes, mes brouillons, mes « lus ».
async function charger() {
  const { db, F } = await firebase();
  const n = session.niveau;
  const uid = membre() ? session.utilisateur.uid : null;
  const [publics, miens, anonymes, brouillons, lus] = await avecDelai(Promise.all([
    F.getDocsFromServer(F.query(F.collection(db, 'messages'), F.where('a', '<=', n))),
    uid ? F.getDocsFromServer(F.query(F.collection(db, 'messages'), F.where('auteurUid', '==', uid))) : null,
    // Index de groupe (firestore.indexes.json) : s'il manque encore (juste après un déploiement), seuls mes anonymes
    // manquent dans « Envois », la page reste utilisable.
    uid ? F.getDocsFromServer(F.query(F.collectionGroup(db, 'auteurMessage'), F.where('uid', '==', uid))).catch(() => null) : null,
    uid ? F.getDocsFromServer(F.query(F.collection(db, 'brouillonsMessages'), F.where('auteurUid', '==', uid))) : null,
    uid ? F.getDocFromServer(F.doc(db, `lus/${uid}`)) : null,
  ]), 12000);
  const parId = new Map();
  for (const s of [publics, miens]) s?.docs.forEach((d) => parId.set(d.id, avecId(d)));
  const messages = [...parId.values(), ...(brouillons?.docs || []).map((d) => ({ ...avecId(d), brouillon: true }))];
  let l = lus?.exists() ? lus.data() : null;
  // Première visite : point de départ du « non lu » (les messages déjà là comptent comme lus).
  if (uid && !l) {
    await F.setDoc(F.doc(db, `lus/${uid}`), { depuis: F.serverTimestamp(), vus: {} }).catch(() => {});
    l = { depuis: Date.now(), vus: {} };
  }
  etat = {
    cle: `${uid}|${n}`, messages: messages.sort(parActivite), lus: l,
    mesAnonymes: new Set((anonymes?.docs || []).map((d) => d.ref.parent.parent.id)),
  };
  majPastille();
  return etat;
}
const mien = (m) => !!m.brouillon || (membre() && (m.auteurUid === session.utilisateur.uid || !!etat?.mesAnonymes.has(m.id)));
const ctx = () => ({ lus: etat?.lus, mien });
const nbNonLus = () => (etat && membre() ? etat.messages.filter((m) => estNonLu(m, etat.lus)).length : 0);
function majPastille() { pastilleContact(nbNonLus()); }

// Nombre de non lus sur l'onglet Contact, dès la connexion (appelé par app.js).
export async function compterNonLus() {
  if (!membre()) { etat = null; pastilleContact(0); return; }
  try { await charger(); } catch { /* hors ligne : pas de pastille */ }
}

async function marquerLu(id) {
  if (!membre() || !etat?.lus) return;
  etat.lus.vus = { ...(etat.lus.vus || {}), [id]: Date.now() + 1000 };
  majPastille();
  const { db, F } = await firebase();
  await F.updateDoc(F.doc(db, `lus/${session.utilisateur.uid}`), { [`vus.${id}`]: F.serverTimestamp() }).catch(() => {});
}

// ---------- Bienvenue et courriel direct ----------
// Dans l'ampoule du titre (6 déc. 2026 : ampoule plutôt qu'un long descriptif ; c'était un « Bienvenue » pliable).
function bienvenue() {
  return ampouleTitre("Bienvenue dans la messagerie d'Alfamous", `<p>Cette page est votre <b>boîte de messages Alfamous</b> : une boîte secondaire, réservée au projet, à côté de votre
      courriel habituel. On y écrit, on y répond, et les réponses vous attendent ici à votre prochaine visite.</p>
    <ul>
      <li><b>Aucun courriel, jamais.</b> Alfamous n'envoie rien dans votre boîte personnelle : ni notification, ni
        infolettre, ni publicité. Les nouveautés s'affichent dans l'onglet <b>Non lus</b> et sur l'onglet Communauté du menu (les deux bulles).</li>
      <li><b>Vous choisissez qui vous lit</b> (« À ») : tous les visiteurs, les membres connectés, les modérateurs ou les
        administrateurs. Les réponses ont le même public que le message.</li>
      <li><b>Signé ou anonyme.</b> Un message anonyme s'adresse à tous les visiteurs ; votre nom n'apparaît pas (seul
        l'administrateur peut le voir, pour la modération).</li>
      <li><b>Brouillon</b> : préparez votre message et envoyez-le quand il est prêt. <b>Modifier ou supprimer</b> : tant
        que personne n'a répondu (une réponse : tant qu'elle est la dernière du fil).</li>
      <li><b>Respect</b> : un message déplacé se signale en un clic ; les modérateurs veillent.</li>
    </ul>
    <p>Vous préférez votre messagerie habituelle ? <a href="mailto:${COURRIEL_CONTACT}">${COURRIEL_CONTACT}</a>.</p>`);
}
const courrielDirect = () => `<p class="courriel-direct">Vous préférez votre messagerie habituelle ? Écrivez à
  <a href="mailto:${COURRIEL_CONTACT}">${COURRIEL_CONTACT}</a> <span class="aide">(réponse par courriel, hors de cette page)</span></p>`;

// ---------- Liste ----------
const objetAffiche = (m) => (m.masque ? 'Message masqué par un modérateur' : m.objet || (m.brouillon ? 'Brouillon sans objet' : 'Sans objet'));
const lienMessage = (m) => (m.brouillon ? `#/contact/nouveau?brouillon=${m.id}` : `#/contact/message/${m.id}`);
const etiquettePour = (a) => `<span class="pour p${a}">à : ${POUR[a] || '?'}</span>`;

async function vueListe(contenu) {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  try { await charger(); } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  const n = session.niveau;
  const onglets = [...ONGLETS, ...(n >= 2 ? [ONGLET_SIGNALES] : [])];
  // Onglet retenu pendant la visite, remis à « Non lus » quand la personne connectée change ; un visiteur voit tout
  // (sans onglets), sans changer celui du membre.
  if (ongletDe !== etat.cle) { onglet = 'nonlus'; filtreTexte = ''; ongletDe = etat.cle; }
  if (membre() && !onglets.some(([k]) => k === onglet)) onglet = 'nonlus';
  const ongletVu = () => (membre() ? onglet : 'tous');
  const ecrire = membre()
    ? '<a class="btn principal" href="#/contact/nouveau">+ Ajouter un message</a>'
    : '';
  const invitation = !session.utilisateur
    ? `<p class="message">Pour écrire ici ou répondre, connectez-vous ou créez un compte (gratuit). Vous voyez les messages
        adressés à tous les visiteurs.<br><button class="btn principal" data-compte="connexion">Se connecter</button>
        <button class="btn" data-compte="inscription">Créer un compte</button></p>`
    : !membre() ? `<p class="message">Vérifiez d'abord le courriel de votre compte pour écrire et répondre.
        <button type="button" class="lien-bouton" data-compte="verifier">Que faire ?</button></p>` : '';
  contenu.innerHTML = `<div class="titre"><h1>Contact</h1>${bienvenue()}<span class="resume">messagerie d'Alfamous · aucun courriel envoyé</span></div>
    ${courrielDirect()}${invitation}
    <div class="barre-msg"><input class="art-recherche filtre-contact" type="search" dir="auto" autocomplete="off" spellcheck="false"
      data-aide="filtre-contact" placeholder="Filtrer les messages…" value="${echapper(filtreTexte)}" aria-label="Filtrer les messages">${ecrire}</div>
    ${membre() ? `<div class="filtres onglets-msg">${onglets.map(([k, l]) => `<button type="button" data-onglet="${k}">${l}<span class="nb"></span></button>`).join('')}</div>` : ''}
    <div class="liste-fils liste-msg"></div>
    ${membre() ? '<p class="actions-art"><button type="button" class="btn" data-tout-lu>Tout marquer comme lu</button></p>' : ''}`;

  let chargement = null;
  const chargerReponses = () => {
    chargement ||= (async () => {
      const { db, F } = await firebase();
      await Promise.all(etat.messages.filter((m) => !m.brouillon && m.nbReponses).map(async (m) => {
        const cle = `${m.nbReponses}|${ms(m.activiteLe)}`;
        if (reponsesLues.get(m.id)?.cle === cle) return;
        const s = await F.getDocs(F.collection(db, `messages/${m.id}/reponsesMessage`)).catch(() => null);
        reponsesLues.set(m.id, { cle, reps: s ? s.docs.map(avecId).filter((r) => !r.masque) : [] });
      }));
    })();
    return chargement;
  };
  const reps = (m) => reponsesLues.get(m.id)?.reps || [];
  const dessiner = () => {
    const t = filtreTexte.trim();
    if (t && !chargement) chargerReponses().then(() => { if (contenu.querySelector('.filtre-contact')) dessiner(); });
    const c = ctx();
    contenu.querySelectorAll('[data-onglet]').forEach((b) => {
      b.classList.toggle('actif', b.dataset.onglet === onglet);
      const k = b.dataset.onglet;
      b.querySelector('.nb').textContent = k === 'nonlus' || k === 'signales' ? ` ${etat.messages.filter((m) => dansOnglet(k, m, c)).length}` : '';
    });
    const dansLOnglet = etat.messages.filter((m) => dansOnglet(ongletVu(), m, c));
    const liste = dansLOnglet.filter((m) => !t || plages(texteFiltre({ ...m, objet: objetAffiche(m), texte: m.masque ? '' : m.texte }, reps(m)), t).length > 0);
    compteFiltre(contenu.querySelector('.filtre-contact'), liste.length, dansLOnglet.length);
    const zone = contenu.querySelector('.liste-msg');
    zone.innerHTML = liste.map((m) => {
      const nonLu = estNonLu(m, etat.lus);
      // Filtre trouvé seulement dans une réponse : on montre cette réponse.
      const der = t && !m.masque && !plages(`${objetAffiche(m)} ${m.texte || ''}`, t).length
        ? reps(m).find((r) => plages(`${signature(r, { reponse: true })} ${r.texte}`, t).length) : null;
      const ext = m.masque ? '' : der ? `↪ ${signature(der, { reponse: true })} : ${extrait(der.texte, 140, t)}` : extrait(m.texte || '', 160, t);
      const qui = mien(m) ? (m.anonyme ? 'Moi (anonyme)' : 'Moi') : signature(m);
      return `<a class="fil-ligne${nonLu ? ' non-lu' : ''}${m.masque ? ' masque' : ''}" href="${lienMessage(m)}">
        <div><div class="fil-titre" dir="auto">${echapper(objetAffiche(m))}</div>
          <div class="fil-meta">${m.brouillon ? '<span class="etat brouillon">brouillon</span>' : ''}<span>${echapper(qui)}</span>${etiquettePour(m.a)}
            ${n >= 2 && m.nbSignalements ? `<span class="signal">⚑ ${pluriel(m.nbSignalements, 'signalement')}</span>` : ''}</div>
          ${ext ? `<div class="fil-extrait" dir="auto">${echapper(ext)}</div>` : ''}</div>
        <div class="fil-droite">${m.brouillon ? `modifié<br>${dateCourte(m.modifieLe)}` : `<b>${m.nbReponses || 0}</b>réponse${m.nbReponses > 1 ? 's' : ''}<br>${dateCourte(m.activiteLe)}`}</div></a>`;
    }).join('') || `<p class="vide">${t ? 'Aucun message ne correspond.' : ongletVu() === 'nonlus' ? 'Rien de nouveau depuis votre dernière visite.' : 'Aucun message.'}</p>`;
    if (t) zone.querySelectorAll('.fil-titre, .fil-extrait, .fil-meta span:first-of-type').forEach((el) => surlignerDans(el, t));
  };
  contenu.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => { onglet = b.dataset.onglet; dessiner(); }));
  contenu.querySelector('.filtre-contact').addEventListener('input', (e) => { filtreTexte = e.target.value; dessiner(); });
  contenu.querySelector('[data-tout-lu]')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    const { db, F } = await firebase();
    try {
      await avecDelai(F.setDoc(F.doc(db, `lus/${session.utilisateur.uid}`), { depuis: F.serverTimestamp(), vus: {} }));
      etat.lus = { depuis: Date.now() + 1000, vus: {} };
      majPastille(); dessiner();
    } catch (err) { e.target.textContent = messageErreur(err); }
    e.target.disabled = false;
  });
  dessiner();
}

// ---------- Formulaire : nouveau message, brouillon, modification ----------
async function vueFormulaire(contenu, { brouillon = null, modifier = null }) {
  if (!membre()) {
    contenu.innerHTML = `<p class="message">Connectez-vous (courriel vérifié) pour écrire.
      <button class="btn principal" data-compte="connexion">Se connecter</button></p>`;
    return;
  }
  const { db, F } = await firebase();
  let d = { anonyme: false, a: 1, objet: '', texte: '' };
  try {
    if (brouillon) {
      const s = await avecDelai(F.getDocFromServer(F.doc(db, `brouillonsMessages/${brouillon}`)));
      if (!s.exists()) { contenu.innerHTML = '<p class="message">Brouillon introuvable. <a href="#/contact">Contact</a></p>'; return; }
      d = s.data();
    }
    if (modifier) {
      if (!etat) await charger();
      const s = await avecDelai(F.getDocFromServer(F.doc(db, `messages/${modifier}`)));
      const m = s.exists() ? { id: s.id, ...s.data() } : null;
      if (!m || !messageModifiable(m, mien(m))) {
        contenu.innerHTML = `<p class="message">Ce message ne peut plus être modifié (une réponse y est attachée, ou il n'est pas à vous).
          <a href="#/contact/message/${echapper(modifier)}">Revenir au message</a></p>`;
        return;
      }
      d = m;
    }
  } catch (e) { contenu.innerHTML = erreurHtml(e); return; }
  const opt = (v, l, choisi) => `<option value="${v}"${choisi ? ' selected' : ''}>${l}</option>`;
  contenu.innerHTML = `
    <div class="titre"><h1>${modifier ? 'Modifier le message' : brouillon ? 'Brouillon' : 'Nouveau message'}</h1></div>
    <form class="editeur form-message" novalidate>
      <div class="ligne-2">
        <label>De<select name="de"${modifier ? ' disabled' : ''}>${opt('moi', `${echapper(session.nom)} (moi)`, !d.anonyme)}${opt('anonyme', 'Anonyme', d.anonyme)}</select></label>
        <label>À<select name="a">${POUR.map((l, i) => opt(i, l, d.a === i)).join('')}</select></label>
      </div>
      <p class="aide aide-pour"></p>
      <label>Objet<input type="text" name="objet" maxlength="${LIMITES_MESSAGE.objet}" dir="auto" value="${echapper(d.objet)}" placeholder="En quelques mots"></label>
      <label>Texte<textarea name="texte" maxlength="${LIMITES_MESSAGE.texte}" dir="auto" data-aide="message" placeholder="Votre message…">${echapper(d.texte)}</textarea></label>
      <div class="editeur-bas">
        <div class="gauche"></div>
        <div class="droite">
          ${brouillon ? '<button type="button" class="btn" data-action="effacer">Supprimer le brouillon</button>' : ''}
          ${modifier ? '' : '<button type="button" class="btn" data-action="brouillon">Enregistrer le brouillon</button>'}
          <button type="submit" class="btn principal">${modifier ? 'Enregistrer' : 'Envoyer'}</button></div>
      </div>
      <p class="form-msg" role="alert"></p>
    </form>
`;
  const f = contenu.querySelector('.form-message');
  const msg = f.querySelector('.form-msg');
  const majPour = () => {
    const anonyme = champ(f, 'de').value === 'anonyme';
    if (anonyme) champ(f, 'a').value = '0';
    champ(f, 'a').disabled = anonyme;
    f.querySelector('.aide-pour').textContent = anonyme ? AIDE_ANONYME : AIDE_POUR[Number(champ(f, 'a').value)];
  };
  // Texte écrit sans connexion lors d'une visite précédente (texte-garde.js) : il revient ici.
  const cleGarde = modifier ? `message:${modifier}` : brouillon ? `brouillon:${brouillon}` : 'message:nouveau';
  const retrouve = retrouverTexte(f, cleGarde);
  if (retrouve) msg.textContent = retrouve;
  const garderSiSansReseau = () => {
    if (!sansReseau()) return false;
    garderTexte(cleGarde, { de: champ(f, 'de').value, a: champ(f, 'a').value, objet: champ(f, 'objet').value, texte: champ(f, 'texte').value });
    msg.textContent = MESSAGE_GARDE;
    return true;
  };
  champ(f, 'de').addEventListener('change', majPour);
  champ(f, 'a').addEventListener('change', majPour);
  majPour();
  const valeurs = () => ({ anonyme: champ(f, 'de').value === 'anonyme', a: Number(champ(f, 'a').value), objet: champ(f, 'objet').value.trim(), texte: champ(f, 'texte').value.trim() });
  let idBrouillon = brouillon;
  const occupe = (oui) => f.querySelectorAll('button').forEach((b) => { b.disabled = oui; });

  f.querySelector('[data-action="brouillon"]')?.addEventListener('click', async () => {
    const v = valeurs();
    const err = verifierMessage(v, { brouillon: true });
    if (err) { msg.textContent = err; return; }
    if (garderSiSansReseau()) return;
    occupe(true);
    try {
      const ref = idBrouillon ? F.doc(db, `brouillonsMessages/${idBrouillon}`) : F.doc(F.collection(db, 'brouillonsMessages'));
      await avecDelai(F.setDoc(ref, { auteurUid: session.utilisateur.uid, ...v, modifieLe: F.serverTimestamp() }));
      if (!idBrouillon) { idBrouillon = ref.id; history.replaceState(history.state, '', `#/contact/nouveau?brouillon=${ref.id}`); }
      oublierTexte(cleGarde);
      msg.textContent = `Brouillon enregistré à ${new Date().toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })} (onglet Envois).`;
      etat = null;
    } catch (e) { msg.textContent = messageErreur(e); }
    occupe(false);
  });
  f.querySelector('[data-action="effacer"]')?.addEventListener('click', async () => {
    if (!confirm('Supprimer ce brouillon ?')) return;
    try { await avecDelai(F.deleteDoc(F.doc(db, `brouillonsMessages/${idBrouillon}`))); location.hash = '#/contact'; } catch (e) { msg.textContent = messageErreur(e); }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = valeurs();
    const err = verifierMessage(v);
    if (err) { msg.textContent = err; return; }
    if (garderSiSansReseau()) return;
    occupe(true); msg.textContent = '';
    try {
      if (modifier) {
        await avecDelai(F.updateDoc(F.doc(db, `messages/${modifier}`), { objet: v.objet, texte: v.texte, a: v.a, modifieLe: F.serverTimestamp() }));
        oublierTexte(cleGarde);
        location.hash = `#/contact/message/${modifier}`;
        return;
      }
      const lot = F.writeBatch(db);
      const ref = F.doc(F.collection(db, 'messages'));
      const uid = session.utilisateur.uid;
      lot.set(ref, {
        a: v.a, anonyme: v.anonyme, auteurUid: v.anonyme ? null : uid, auteurNom: v.anonyme ? '' : session.nom,
        objet: v.objet, texte: v.texte, creeLe: F.serverTimestamp(), modifieLe: null, activiteLe: F.serverTimestamp(),
        nbReponses: 0, numDerniere: 0, nbReponsesAutrui: 0, nbSignalements: 0, retiree: null, masque: null,
      });
      if (v.anonyme) lot.set(F.doc(db, `messages/${ref.id}/auteurMessage/${uid}`), { uid, nom: session.nom });
      if (idBrouillon) lot.delete(F.doc(db, `brouillonsMessages/${idBrouillon}`));
      await ajouterLimite(lot, db, F, session);
      await avecDelai(lot.commit());
      oublierTexte(cleGarde);
      etat = null;
      await F.updateDoc(F.doc(db, `lus/${uid}`), { [`vus.${ref.id}`]: F.serverTimestamp() }).catch(() => {});
      location.hash = `#/contact/message/${ref.id}`;
    } catch (err2) { msg.textContent = messageErreur(err2); occupe(false); }
  });
  (modifier || brouillon ? champ(f, 'texte') : champ(f, 'objet')).focus();
}

// ---------- Un message et ses réponses ----------
async function lireFil(id) {
  const { db, F } = await firebase();
  const s = await avecDelai(F.getDocFromServer(F.doc(db, `messages/${id}`)));
  if (!s.exists()) return null;
  const m = { id, ...s.data() };
  const n = session.niveau;
  const facultatif = (p) => p.catch(() => null);
  const [reps, prive, signalements, auteurs] = await Promise.all([
    F.getDocsFromServer(F.collection(db, `messages/${id}/reponsesMessage`)),
    m.masque && n >= 2 ? facultatif(F.getDocFromServer(F.doc(db, `messages/${id}/prive/texte`))) : null,
    n >= 2 && m.nbSignalements ? facultatif(F.getDocsFromServer(F.collection(db, `messages/${id}/signalements`))) : null,
    m.anonyme && n >= 3 ? facultatif(F.getDocsFromServer(F.collection(db, `messages/${id}/auteurMessage`))) : null,
  ]);
  m.reps = reps.docs.map(avecId).sort((a, b) => Number(a.id) - Number(b.id));
  m.prive = prive?.exists() ? prive.data() : null;
  m.signalements = signalements ? signalements.docs.map(avecId) : [];
  // Auteur réel d'un anonyme : montré à l'admin seulement.
  m.auteurReel = auteurs?.docs[0]?.data() || null;
  if (n >= 2) {
    await Promise.all(m.reps.filter((r) => r.masque).map(async (r) => {
      const p = await facultatif(F.getDocFromServer(F.doc(db, `messages/${id}/reponsesMessage/${r.id}/prive/texte`)));
      r.prive = p?.exists() ? p.data() : null;
    }));
  }
  return m;
}

function bulle(x, m, { tete, mienne }) {
  const n = session.niveau;
  const modifiable = tete ? messageModifiable(m, mienne) : reponseModifiable(x, m, mienne);
  const cible = tete ? 'message' : x.id;
  const acts = [];
  if (modifiable) acts.push(tete ? `<a href="#/contact/modifier/${m.id}">Modifier</a>` : `<button data-act="modifier" data-cible="${cible}">Modifier</button>`);
  if (modifiable) acts.push(`<button class="danger" data-act="supprimer" data-cible="${cible}">Supprimer</button>`);
  if (membre() && !mienne && !x.masque) acts.push(`<button data-act="signaler" data-cible="${cible}">Signaler</button>`);
  if (n >= 2) acts.push(`<button data-act="${x.masque ? 'demasquer' : 'masquer'}" data-cible="${cible}">${x.masque ? 'Démasquer' : 'Masquer'}</button>`);
  if (n >= 3 && !modifiable) acts.push(`<button class="danger" data-act="supprimer" data-cible="${cible}">Supprimer (admin)</button>`);
  const qui = tete ? signature(x) : signature(x, { reponse: true });
  const moiTexte = mienne ? ' (moi)' : '';
  let corps = texteEnParagraphes(x.texte);
  if (x.masque && n < 2) corps = `<p class="com-texte placeholder">${tete ? 'Message masqué par un modérateur.' : 'Réponse masquée par un modérateur.'}</p>`;
  else if (x.masque) {
    corps = `<div class="com-texte barre">${texteEnParagraphes(x.prive?.texte ?? '')}</div>
      <span class="bandeau-masque">Masqué par ${echapper(x.masque.parNom)} le ${dateCourte(x.masque.le)}</span>`;
  }
  return `<div class="bulle${tete ? '' : ' reponse'}${x.masque ? ' masque' : ''}" data-bulle="${cible}">
    <div class="entete-bulle"><b>${signatureHtml(qui, x.anonyme ? null : x.auteurUid)}${moiTexte}</b><span>${dateCourte(x.creeLe)}</span>
      ${tete ? etiquettePour(m.a) : ''}${x.modifieLe ? `<span>modifié le ${dateCourte(x.modifieLe)}</span>` : ''}
      ${tete && n >= 3 && m.anonyme && m.auteurReel ? `<span class="aide">admin : auteur réel ${echapper(m.auteurReel.nom)}</span>` : ''}</div>
    <div class="corps-msg" dir="auto">${corps}</div>
    ${acts.length ? `<div class="com-actions">${acts.join('')}</div>` : ''}
    ${tete && mienne && !modifiable && !m.masque && m.nbReponses ? '<p class="aide">Une réponse y est attachée : le message ne se modifie plus.</p>' : ''}</div>`;
}

async function vueMessage(contenu, id) {
  contenu.innerHTML = '<p class="message">Chargement…</p>';
  let m;
  try {
    if (!etat || etat.cle !== `${membre() ? session.utilisateur.uid : null}|${session.niveau}`) await charger();
    m = await lireFil(id);
  } catch (e) {
    contenu.innerHTML = e?.code === 'permission-denied'
      ? '<p class="message">Ce message ne vous est pas adressé (ou il faut vous connecter). <a href="#/contact">Contact</a></p>'
      : erreurHtml(e);
    return;
  }
  if (!m) { contenu.innerHTML = '<p class="message">Message introuvable (supprimé ?). <a href="#/contact">Contact</a></p>'; return; }
  marquerLu(id);
  const estMien = mien(m);
  const uid = membre() ? session.utilisateur.uid : null;
  const mienneRep = (r) => !!uid && (r.auteurUid === uid || (r.anonyme && estMien));
  const n = session.niveau;
  const titre = m.masque ? (n >= 2 ? `${m.prive?.objet ?? ''} (masqué)` : 'Message masqué par un modérateur') : m.objet;
  const peutRepondre = membre() && !m.masque;
  const lecteurs = POUR[m.a].toLowerCase();
  contenu.innerHTML = `
    <div class="titre"><h1 dir="auto">${echapper(titre)}</h1></div>
    ${bulle({ ...m, texte: m.texte }, m, { tete: true, mienne: estMien })}
    ${m.reps.map((r) => bulle(r, m, { tete: false, mienne: mienneRep(r) })).join('')}
    ${n >= 2 && m.signalements.length ? `<section class="panneau signalements"><h2>Signalements (${m.signalements.length})</h2>
      ${m.signalements.map((s) => `<p>⚑ ${s.cible === 'message' ? 'le message' : `la réponse ${echapper(s.cible)}`} · ${dateCourte(s.le)}${s.motif ? ` — ${echapper(s.motif)}` : ''}</p>`).join('')}
      <p><button type="button" class="btn" data-act="examines">Signalements examinés (retirer de « Signalés »)</button></p></section>` : ''}
    ${peutRepondre ? `<form class="editeur form-reponse" novalidate>
      <label>Votre réponse <span class="aide">(lue par : ${lecteurs}${estMien ? '' : ', et l’auteur'})</span>
        <textarea name="texte" maxlength="${LIMITES_MESSAGE.texte}" dir="auto" data-aide="message-reponse" style="min-height:110px"></textarea></label>
      <div class="editeur-bas"><div class="gauche"><span class="aide">${m.anonyme && estMien ? 'Vous répondez sous « Anonyme (auteur du message) ».' : `Signée ${echapper(session.nom)}.`}</span></div>
        <div class="droite"><button class="btn principal" type="submit">Répondre</button></div></div>
      <p class="form-msg" role="alert"></p></form>`
      : !membre() ? '<p class="aide">Connectez-vous (courriel vérifié) pour répondre.</p>' : ''}
    <p class="form-msg global" role="alert"></p>`;
  const msgGlobal = contenu.querySelector('.form-msg.global');
  const { db, F } = await firebase();
  const base = `messages/${id}`;
  const recharger = () => { etat = null; return vueMessage(contenu, id); };

  contenu.querySelector('.form-reponse')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const texte = champ(f, 'texte').value.trim();
    const err = verifierReponse(texte);
    if (err) { f.querySelector('.form-msg').textContent = err; return; }
    f.querySelector('button').disabled = true;
    try {
      const anonyme = m.anonyme && estMien;
      const num = (m.numDerniere || 0) + 1;
      const lot = F.writeBatch(db);
      lot.set(F.doc(db, `${base}/reponsesMessage/${num}`), {
        auteurUid: anonyme ? null : uid, auteurNom: anonyme ? '' : session.nom, anonyme, parAuteur: estMien, texte,
        creeLe: F.serverTimestamp(), modifieLe: null, masque: null,
      });
      lot.update(F.doc(db, base), {
        nbReponses: F.increment(1), numDerniere: F.increment(1), nbReponsesAutrui: F.increment(estMien ? 0 : 1), activiteLe: F.serverTimestamp(),
      });
      await ajouterLimite(lot, db, F, session);
      await avecDelai(lot.commit());
      await F.updateDoc(F.doc(db, `lus/${uid}`), { [`vus.${id}`]: F.serverTimestamp() }).catch(() => {});
      return recharger();
    } catch (err2) {
      f.querySelector('.form-msg').textContent = err2?.code === 'permission-denied'
        ? 'Réponse refusée : quelqu’un a peut-être répondu entre-temps. Rechargez la page.' : messageErreur(err2);
      f.querySelector('button').disabled = false;
    }
  });

  contenu.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
    const tete = b.dataset.cible === 'message';
    const r = tete ? null : m.reps.find((x) => x.id === b.dataset.cible);
    const chemin = tete ? base : `${base}/reponsesMessage/${r?.id}`;
    const signatureMasque = { par: uid, parNom: session.nom, le: F.serverTimestamp() };
    try {
      switch (b.dataset.act) {
        case 'modifier': {
          const zone = contenu.querySelector(`[data-bulle="${r.id}"] .corps-msg`);
          zone.innerHTML = `<form class="editeur"><textarea name="texte" maxlength="${LIMITES_MESSAGE.texte}" dir="auto" data-aide="message-reponse">${echapper(r.texte)}</textarea>
            <div class="editeur-bas"><span></span><div class="droite"><button type="button" class="btn" data-annuler>Annuler</button>
            <button class="btn principal">Enregistrer</button></div></div><p class="form-msg" role="alert"></p></form>`;
          const f = zone.querySelector('form');
          f.querySelector('[data-annuler]').addEventListener('click', () => vueMessage(contenu, id));
          f.addEventListener('submit', async (e) => {
            e.preventDefault();
            const texte = champ(f, 'texte').value.trim();
            const err = verifierReponse(texte);
            if (err) { f.querySelector('.form-msg').textContent = err; return; }
            try { await avecDelai(F.updateDoc(F.doc(db, chemin), { texte, modifieLe: F.serverTimestamp() })); recharger(); } catch (err2) { f.querySelector('.form-msg').textContent = messageErreur(err2); }
          });
          champ(f, 'texte').focus();
          return;
        }
        case 'supprimer': {
          if (tete) {
            if (!confirm(m.nbReponses ? 'Supprimer définitivement ce message et toutes ses réponses ?' : 'Supprimer définitivement ce message ?')) return;
            await supprimerMessage(db, F, m, estMien);
            etat = null; location.hash = '#/contact';
            return;
          }
          if (!confirm('Supprimer cette réponse ?')) return;
          const lot = F.writeBatch(db);
          lot.delete(F.doc(db, chemin));
          if (r.masque) lot.delete(F.doc(db, `${chemin}/prive/texte`));
          lot.update(F.doc(db, base), { nbReponses: F.increment(-1), nbReponsesAutrui: F.increment(r.parAuteur ? 0 : -1), retiree: r.id });
          await avecDelai(lot.commit());
          return recharger();
        }
        case 'signaler':
          return fenetreSignalement(db, F, m, tete ? null : r.id, () => recharger());
        case 'masquer': {
          const x = tete ? m : r;
          const lot = F.writeBatch(db);
          lot.set(F.doc(db, `${chemin}/prive/texte`), tete ? { objet: x.objet, texte: x.texte } : { texte: x.texte });
          lot.update(F.doc(db, chemin), tete ? { objet: '', texte: '', masque: signatureMasque } : { texte: '', masque: signatureMasque });
          await avecDelai(lot.commit());
          return recharger();
        }
        case 'demasquer': {
          const x = tete ? m : r;
          const lot = F.writeBatch(db);
          lot.delete(F.doc(db, `${chemin}/prive/texte`));
          lot.update(F.doc(db, chemin), tete ? { objet: x.prive?.objet ?? '', texte: x.prive?.texte ?? '', masque: null } : { texte: x.prive?.texte ?? '', masque: null });
          await avecDelai(lot.commit());
          return recharger();
        }
        case 'examines': {
          const lot = F.writeBatch(db);
          m.signalements.forEach((s) => lot.delete(F.doc(db, `${base}/signalements/${s.id}`)));
          lot.update(F.doc(db, base), { nbSignalements: 0 });
          await avecDelai(lot.commit());
          return recharger();
        }
        default:
      }
    } catch (err) { msgGlobal.textContent = messageErreur(err); }
  }));
}

// Supprimer un message : son auteur (sans réponse) ; l'admin, avec tout ce qui en dépend.
async function supprimerMessage(db, F, m, estMien) {
  const base = `messages/${m.id}`;
  const lot = F.writeBatch(db);
  if (session.niveau >= 3) {
    const [sig, prive, auteurs] = await Promise.all(['signalements', 'prive', 'auteurMessage'].map((c) => F.getDocsFromServer(F.collection(db, `${base}/${c}`))));
    [sig, prive, auteurs].forEach((s) => s.docs.forEach((d) => lot.delete(d.ref)));
    for (const r of m.reps) {
      lot.delete(F.doc(db, `${base}/reponsesMessage/${r.id}`));
      if (r.masque) lot.delete(F.doc(db, `${base}/reponsesMessage/${r.id}/prive/texte`));
    }
  } else if (m.anonyme && estMien) {
    lot.delete(F.doc(db, `${base}/auteurMessage/${session.utilisateur.uid}`));
  }
  lot.delete(F.doc(db, base));
  await avecDelai(lot.commit());
}

function fenetreSignalement(db, F, m, rid, apres) {
  ouvrirFenetre(`<h2>Signaler ${rid ? 'cette réponse' : 'ce message'}</h2>
    <p>Le signalement va aux modérateurs, qui décident de le masquer ou non. L'auteur n'est pas prévenu.</p>
    <form class="form-signalement"><label>Motif (facultatif)<textarea name="motif" maxlength="${LIMITES_MESSAGE.motif}" rows="3"></textarea></label>
    <p class="form-msg" role="alert"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">Signaler</button></div></form>`);
  const f = document.querySelector('#fenetre .form-signalement');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const uid = session.utilisateur.uid;
    const lot = F.writeBatch(db);
    lot.set(F.doc(db, `messages/${m.id}/signalements/${rid ? `${uid}_${rid}` : uid}`), { cible: rid || 'message', motif: champ(f, 'motif').value.trim(), le: F.serverTimestamp() });
    lot.update(F.doc(db, `messages/${m.id}`), { nbSignalements: F.increment(1) });
    try {
      await ajouterLimite(lot, db, F, session);
      await avecDelai(lot.commit());
      fermerFenetre(); apres();
    } catch (err) {
      f.querySelector('.form-msg').textContent = err?.code === 'permission-denied' ? 'Vous avez déjà signalé ce contenu.' : messageErreur(err);
    }
  });
}
