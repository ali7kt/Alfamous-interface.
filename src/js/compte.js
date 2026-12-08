// Comptes : connexion, inscription (courriel vérifié = niveau 1), déconnexion, fenêtre « Mon compte ».
// Le niveau vient du jeton (docs/DROITS.md) : jamais modifiable par le client.
// Le nom affiché (signature) aussi : revendication « nom », posée seulement par la Cloud Function changerNom
// (unique, un changement tous les 30 jours). Maquette validée le 29 nov. 2026 : docs/maquettes/mon-compte.html.
import { firebase, LOCAL, avecDelai } from './firebase.js';
import { avis } from './avis.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { corpsRecitation, remplirRecitation, resumeRecitation } from './recitation.js';

const $ = (s) => document.querySelector(s);
const abonnes = new Set();
// everyayah : permission de lire la récitation depuis EveryAyah (revendication posée par un admin dans Membres).
export const session = { utilisateur: null, niveau: 0, nom: '', verifie: false, everyayah: false, pret: false };
export const NOMS_NIVEAUX = ['visiteur', 'membre', 'modérateur', 'admin'];
const DELAI_NOM_JOURS = 30; // même délai que functions/noms-outils.js (vérifié par le serveur)
const dateCourte = (ms) => new Date(ms).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric' });

async function appeler(nom, data) {
  const { fonctions, Fn } = await firebase();
  return (await Fn.httpsCallable(fonctions, nom, { timeout: 30000 })(data)).data;
}

export function surChangement(f) { abonnes.add(f); }
const prevenir = () => abonnes.forEach((f) => f(session));

async function lireJeton(u, forcer = false) {
  if (!u) return Object.assign(session, { utilisateur: null, niveau: 0, nom: '', verifie: false, everyayah: false });
  const r = await u.getIdTokenResult(forcer);
  const verifie = r.claims.email_verified === true;
  return Object.assign(session, {
    // Signature : seulement la revendication « nom » (les règles refusent toute autre signature).
    utilisateur: u, verifie, nom: typeof r.claims.nom === 'string' ? r.claims.nom : '',
    niveau: verifie ? (Number.isInteger(r.claims.niveau) ? r.claims.niveau : 1) : 0,
    everyayah: verifie && r.claims.everyayah === true,
  });
}

// ---------- En-tête ----------
const ICONE_CLOCHE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
const ICONE_MOI = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
function dessinerEntete() {
  const zone = $('#compte');
  if (!session.pret) { zone.innerHTML = ''; return; }
  if (!session.utilisateur) {
    zone.innerHTML = '<button type="button" class="lien-bouton" data-compte="connexion">Se connecter</button>';
    return;
  }
  // Connecté : à la place de « Se connecter », le bouton 👤 vers la page Mon compte (#/moi, moi.js, 6 déc. 2026) qui
  // regroupe nom, statut, Qui suis-je, Membres (admin) et « Se déconnecter » ; « ! » s'il reste un nom à choisir ou un
  // courriel à vérifier. Actif sur les pages du groupe 👤 (notes.js, menuNotes).
  const alerte = !session.nom || !session.verifie;
  const titre = `Mon compte (${echapper(session.nom || session.utilisateur.email)})${alerte ? ' — à régler : nom ou courriel' : ''}`;
  // Cloche des notifications (8 déc. 2026, docs/maquettes/notifications.html), à gauche du 👤 ; nombre de non lues
  // tenu par notifications.js (majCloche).
  zone.innerHTML = `<a href="#/notifications" class="bouton-icone cloche" title="Notifications" aria-label="Notifications">${ICONE_CLOCHE}<span class="onglet-nb" hidden></span></a>
    <a href="#/moi" class="bouton-icone compte-moi" title="${titre}" aria-label="${titre}">${ICONE_MOI}${alerte ? '<span class="onglet-nb">!</span>' : ''}</a>`;
  import('./notifications.js').then((m) => m.majCloche()).catch(() => {});
}

// ---------- Fenêtre ----------
const fenetre = () => $('#fenetre');
export function ouvrirFenetre(html) {
  const f = fenetre();
  f.classList.remove('large'); // fenêtres larges des articles (aperçu, historique)
  f.innerHTML = `<button type="button" class="fermer" data-fermer aria-label="Fermer">×</button>${html}`;
  if (!f.open) f.showModal();
  f.querySelector('input, textarea')?.focus();
}
export const fermerFenetre = () => fenetre().close();

const formulaireConnexion = (mode = 'connexion', msg = '') => {
  const inscription = mode === 'inscription';
  ouvrirFenetre(`<h2>${inscription ? 'Créer un compte' : 'Se connecter'}</h2>
    <form class="form-compte" data-mode="${mode}">
      ${inscription ? '<label>Nom affiché (signature de vos commentaires)<input name="nom" required maxlength="60" autocomplete="name"></label>' : ''}
      <label>Courriel<input name="email" type="email" required autocomplete="email"></label>
      <label>Mot de passe<input name="mdp" type="password" required minlength="6" autocomplete="${inscription ? 'new-password' : 'current-password'}"></label>
      <p class="form-msg" role="alert">${msg}</p>
      <div class="fenetre-bas">
        ${inscription
          ? '<button type="button" class="lien-bouton" data-compte="connexion">J\'ai déjà un compte</button>'
          : '<button type="button" class="lien-bouton" data-compte="oubli">Mot de passe oublié</button><button type="button" class="lien-bouton" data-compte="inscription">Créer un compte</button>'}
        <button class="btn principal">${inscription ? 'Créer le compte' : 'Se connecter'}</button>
      </div>
      ${LOCAL ? '<p class="aide">Essai local : comptes d\'essai <code>membre@essai.local</code>, <code>modo@essai.local</code>, <code>admin@essai.local</code> (mot de passe <code>essai123</code>), créés par <code>npm run emulateurs:peupler</code>.</p>' : ''}
    </form>`);
};

function fenetreVerification(msg = '') {
  ouvrirFenetre(`<h2>Vérifiez votre courriel</h2>
    <p>Un lien de vérification a été envoyé à <b>${echapper(session.utilisateur?.email)}</b>. Après avoir cliqué dessus, vous pourrez écrire.</p>
    ${LOCAL ? '<p class="aide">Essai local : le lien s\'affiche dans la fenêtre des émulateurs ; la console (http://localhost:4000, onglet Authentication) permet aussi de cocher « Email verified ».</p>' : ''}
    <p class="form-msg" role="alert">${msg}</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-compte="renvoyer">Renvoyer le lien</button>
      <button type="button" class="btn principal" data-compte="verifie">J'ai vérifié</button></div>`);
}

async function soumettre(form) {
  const { auth, A } = await firebase();
  const d = Object.fromEntries(new FormData(form));
  const msg = form.querySelector('.form-msg');
  const bouton = form.querySelector('.principal');
  bouton.disabled = true; msg.textContent = '';
  try {
    if (form.dataset.mode === 'inscription') {
      // Nom vérifié libre par le serveur AVANT de créer le compte ; puis posé par le serveur (changerNom).
      const { nom, libre } = await appeler('nomLibre', { nom: d.nom });
      if (!libre) throw new Error('Ce nom est déjà utilisé par un autre membre : choisissez-en un autre.');
      const { user } = await A.createUserWithEmailAndPassword(auth, d.email.trim(), d.mdp);
      let avis = '';
      try { await appeler('changerNom', { nom }); } catch (e) {
        avis = `Votre nom n'a pas pu être enregistré (${echapper(messageErreur(e))}) : choisissez-en un dans « Mon compte » (bouton 👤 en haut à droite).`;
      }
      await A.sendEmailVerification(user);
      await lireJeton(user, true); dessinerEntete(); prevenir();
      fenetreVerification(avis);
    } else {
      await A.signInWithEmailAndPassword(auth, d.email.trim(), d.mdp);
      fermerFenetre();
    }
  } catch (e) { msg.textContent = messageErreur(e); } finally { bouton.disabled = false; }
}

// ---------- Mon compte : nom, courriel, mot de passe ----------
// Une section ouverte à la fois (<details name>) ; msg = { section, texte (HTML sûr), ok }.
async function fenetreMonCompte(msg = null, ouverte = 'nom') {
  const u = session.utilisateur;
  if (!u) return formulaireConnexion();
  let h = {};
  // Attente limitée (essai de l'auteur sur iPhone, 7 déc. 2026 : la fenêtre ne s'ouvrait pas) : une lecture Firestore
  // qui ne répond pas ne doit jamais empêcher la fenêtre de s'ouvrir.
  try {
    h = await avecDelai((async () => {
      const { db, F } = await firebase();
      return (await F.getDoc(F.doc(db, `nomsHistorique/${u.uid}`))).data() || {};
    })(), 4000);
  } catch { /* historique illisible : le serveur vérifie le délai de toute façon */ }
  const depuis = h.depuis?.toMillis?.() || 0;
  const prochain = session.nom && depuis ? depuis + DELAI_NOM_JOURS * 864e5 : 0;
  const bloque = prochain > Date.now();
  const anciens = [...(h.anciens || [])].sort((a, b) => (b.jusqua?.toMillis?.() || 0) - (a.jusqua?.toMillis?.() || 0));
  const m = (section) => (msg?.section === section ? `<p class="form-msg${msg.ok ? ' ok' : ''}" role="alert">${msg.texte}</p>` : '<p class="form-msg" role="alert"></p>');
  const sec = (id, titre, actuel, corps) => `<details class="mc-section" name="moncompte"${ouverte === id ? ' open' : ''}>
      <summary><b>${titre}</b><span class="actuel">${actuel}</span></summary>${corps}</details>`;
  ouvrirFenetre(`<h2>Mon compte</h2>
    <p class="mc-profil">Courriel et mot de passe : visibles de vous seul. Ce que tout le monde voit :
      <a href="#/profil/${encodeURIComponent(u.uid)}" data-fermer>mon profil public (Qui suis-je)</a>.</p>
    ${sec('nom', 'Nom affiché', echapper(session.nom || '(aucun)'), `<form class="form-moncompte" data-mc="nom">
        <label>${session.nom ? 'Nouveau nom' : 'Nom'} (signature de vos prochains contenus)<input name="nom" required maxlength="60" autocomplete="name" value="${echapper(session.nom)}"${bloque ? ' disabled' : ''}></label>
        <p class="mc-limite">${bloque ? `<b>Prochain changement possible le ${dateCourte(prochain)}</b> (un changement tous les ${DELAI_NOM_JOURS} jours).`
          : `${session.nom ? `Vos contenus déjà publiés gardent la signature « ${echapper(session.nom)} ». ` : ''}Un changement tous les ${DELAI_NOM_JOURS} jours ; nom unique parmi les membres.`}</p>
        ${anciens.length ? `<p class="mc-anciens">Noms précédents : ${anciens.map((a) => `${echapper(a.nom)}${a.jusqua ? ` (jusqu'au ${dateCourte(a.jusqua.toMillis())})` : ''}`).join(' · ')}.</p>` : ''}
        ${m('nom')}
        <div class="fenetre-bas"><button class="btn principal"${bloque ? ' disabled' : ''}>${session.nom ? 'Changer le nom' : 'Enregistrer le nom'}</button></div></form>`)}
    ${sec('courriel', 'Courriel', echapper(u.email || ''), msg?.section === 'courriel' && msg.ok ? m('courriel') : `<form class="form-moncompte" data-mc="courriel">
        <label>Nouveau courriel<input name="email" type="email" required autocomplete="email"></label>
        <label>Mot de passe actuel (confirmation)<input name="mdp" type="password" required autocomplete="current-password"></label>
        <p class="mc-limite">Un lien est envoyé à la <b>nouvelle</b> adresse ; le courriel ne change qu'après le clic sur ce lien. Vous serez ensuite déconnecté : reconnectez-vous avec la nouvelle adresse.</p>
        ${LOCAL ? '<p class="aide">Essai local : le lien s\'affiche dans la fenêtre des émulateurs.</p>' : ''}
        ${m('courriel')}
        <div class="fenetre-bas"><button class="btn principal">Envoyer le lien</button></div></form>`)}
    ${sec('mdp', 'Mot de passe', '••••••••', `<form class="form-moncompte" data-mc="mdp">
        <label>Mot de passe actuel<input name="mdp" type="password" required autocomplete="current-password"></label>
        <label>Nouveau mot de passe (6 caractères ou plus)<input name="nouveau" type="password" required minlength="6" autocomplete="new-password"></label>
        <label>Nouveau mot de passe (encore)<input name="nouveau2" type="password" required minlength="6" autocomplete="new-password"></label>
        ${m('mdp')}
        <div class="fenetre-bas"><button class="btn principal">Changer le mot de passe</button></div></form>`)}
    ${sec('recitation', 'Ma récitation', echapper(resumeRecitation()), corpsRecitation())}
    ${sec('notifications', '🔔 Notifications', '', '<div class="notif-reglages"><p class="aide">Chargement…</p></div>')}`);
  remplirRecitation(fenetre()).catch(() => {});
  import('./notifications.js').then((m) => m.remplirReglages(fenetre())).catch(() => {});
  // Focus dans la section ouverte seulement (pas dans un champ désactivé ou replié).
  const champ = fenetre().querySelector('details[open] input:not([disabled])');
  if (champ) champ.focus(); else document.activeElement?.blur?.();
}

async function soumettreMonCompte(form) {
  const { auth, A } = await firebase();
  const d = Object.fromEntries(new FormData(form));
  const section = form.dataset.mc;
  const msg = form.querySelector('.form-msg');
  const bouton = form.querySelector('.principal');
  const u = auth.currentUser;
  bouton.disabled = true; msg.textContent = ''; msg.classList.remove('ok');
  // Le courriel et le mot de passe demandent le mot de passe actuel (Firebase exige une connexion récente).
  const reconfirmer = () => A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, d.mdp));
  try {
    if (section === 'nom') {
      const r = await appeler('changerNom', { nom: d.nom });
      await u.getIdToken(true); // nouveau jeton : la nouvelle signature est lue par les règles
      await lireJeton(u); dessinerEntete(); prevenir();
      return await fenetreMonCompte({ section, ok: true, texte: `Nom changé : vos prochains contenus seront signés « ${echapper(r.nom)} ».` }, section);
    }
    if (section === 'courriel') {
      const email = d.email.trim();
      if (email.toLowerCase() === (u.email || '').toLowerCase()) throw new Error('C\'est déjà votre courriel.');
      await reconfirmer();
      await A.verifyBeforeUpdateEmail(u, email);
      return await fenetreMonCompte({ section, ok: true, texte: `Lien envoyé à <b>${echapper(email)}</b>. Cliquez-le pour confirmer : l'adresse actuelle reste valable d'ici là. L'ancienne adresse reçoit aussi un avis, avec un lien pour annuler.` }, section);
    }
    if (section === 'mdp') {
      if (d.nouveau !== d.nouveau2) throw new Error('Les deux nouveaux mots de passe ne sont pas identiques.');
      if (d.nouveau === d.mdp) throw new Error('Le nouveau mot de passe est identique à l\'actuel.');
      await reconfirmer();
      await A.updatePassword(u, d.nouveau);
      form.reset();
      msg.classList.add('ok'); msg.textContent = 'Mot de passe changé.';
    }
  } catch (e) {
    msg.classList.remove('ok');
    msg.textContent = ['auth/invalid-credential', 'auth/wrong-password'].includes(e?.code) ? 'Mot de passe actuel incorrect.' : messageErreur(e);
  } finally { bouton.disabled = false; }
}

async function action(nom) {
  const { auth, A } = await firebase();
  if (nom === 'connexion' || nom === 'inscription') return formulaireConnexion(nom);
  if (nom === 'moncompte') return fenetreMonCompte();
  if (nom === 'recitation') return fenetreMonCompte(null, 'recitation');
  if (nom === 'notifications') return fenetreMonCompte(null, 'notifications');
  if (nom === 'deconnexion') return A.signOut(auth);
  if (nom === 'verifier') return fenetreVerification();
  if (nom === 'renvoyer') {
    try { await A.sendEmailVerification(auth.currentUser); fenetreVerification('Lien renvoyé.'); } catch (e) { fenetreVerification(messageErreur(e)); }
    return;
  }
  if (nom === 'verifie') {
    await auth.currentUser.reload();
    await lireJeton(auth.currentUser, true); dessinerEntete(); prevenir();
    if (session.verifie) fermerFenetre(); else fenetreVerification('Le courriel n\'est pas encore vérifié.');
    return;
  }
  if (nom === 'oubli') {
    const email = document.querySelector('.form-compte [name=email]')?.value.trim();
    if (!email) return formulaireConnexion('connexion', 'Indiquez votre courriel, puis cliquez « Mot de passe oublié ».');
    try { await A.sendPasswordResetEmail(auth, email); formulaireConnexion('connexion', 'Si ce compte existe, un lien de réinitialisation a été envoyé.'); } catch (e) { formulaireConnexion('connexion', messageErreur(e)); }
  }
}

// Demander la connexion (depuis les commentaires).
export const demanderConnexion = (mode = 'connexion') => action(mode);

export async function initCompte() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-compte]');
    // Un échec se dit à l'écran (jamais seulement dans la console).
    if (b) { e.preventDefault(); action(b.dataset.compte).catch((err) => { console.error(err); avis(`Mon compte : action impossible (${messageErreur(err)}).`, { duree: 15000 }); }); }
    if (e.target.closest('[data-fermer]')) fermerFenetre();
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('.form-compte');
    if (form) { e.preventDefault(); soumettre(form); }
    const mc = e.target.closest('.form-moncompte');
    if (mc) { e.preventDefault(); soumettreMonCompte(mc); }
  });
  try {
    const { auth, A } = await firebase();
    // Au premier chargement, jeton rafraîchi : un niveau changé par l'admin est pris en compte en rechargeant la page.
    let premier = true;
    A.onIdTokenChanged(auth, async (u) => {
      await lireJeton(u, premier && !!u).catch(() => lireJeton(null));
      if (u) premier = false;
      session.pret = true; dessinerEntete(); prevenir();
    });
  } catch (e) {
    console.warn('Firebase indisponible :', e);
  }
}
