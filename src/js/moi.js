// Bouton 👤 « Mon compte » (6 déc. 2026, demande de l'auteur ; en haut à droite, à la place de « Se connecter ») : l'en-tête n'a plus le nom, le statut ni « Se déconnecter »
// (ils prenaient trois lignes sur téléphone). La page #/moi les regroupe : nom, statut, courriel, Mon compte (nom,
// courriel, mot de passe), Qui suis-je (profil public), Membres (admin), Se déconnecter. Le second bandeau du groupe :
// Mon compte · Qui suis-je · Membres (admin, déplacé de Communauté) ; notes.js.
import { session, NOMS_NIVEAUX } from './compte.js';
import { echapper } from './commentaires-format.js';

export const estRouteMoi = (hash) => hash === '#/moi';

export function routeMoi(contenu) {
  document.title = 'Mon compte — Alfamous';
  const u = session.utilisateur;
  if (!u) {
    contenu.innerHTML = `<div class="titre"><h1>Mon compte</h1></div>
      <p class="message">Vous n'êtes pas connecté. <button type="button" class="btn principal" data-compte="connexion">Se connecter</button></p>`;
    return;
  }
  const n = session.niveau;
  const statut = NOMS_NIVEAUX[n] || `niveau ${n}`;
  contenu.innerHTML = `<div class="titre"><h1>Mon compte</h1></div>
    <section class="moi-carte">
      <p class="moi-nom"><b>${echapper(session.nom || '(sans nom)')}</b> <span class="badge-niveau" title="Statut">${echapper(statut)}</span></p>
      <p class="moi-courriel">${echapper(u.email || '')}</p>
      ${!session.nom ? '<p class="moi-alerte">Choisissez un nom : il signe vos contenus. <button type="button" class="lien-bouton alerte" data-compte="moncompte">choisir un nom</button></p>' : ''}
      ${!session.verifie ? '<p class="moi-alerte">Votre courriel n\'est pas encore vérifié. <button type="button" class="lien-bouton alerte" data-compte="verifier">vérifier le courriel</button></p>' : ''}
      <div class="moi-actions">
        <button type="button" class="btn" data-compte="moncompte">Nom, courriel, mot de passe</button>
        <button type="button" class="btn" data-compte="recitation">Ma récitation</button>
        <button type="button" class="btn" data-compte="notifications">🔔 Notifications</button>
        <a class="btn" href="#/profil/${encodeURIComponent(u.uid)}">Qui suis-je (profil public)</a>
        ${n >= 3 ? '<a class="btn" href="#/membres">Membres</a>' : ''}
        <button type="button" class="btn" data-compte="deconnexion">Se déconnecter</button>
      </div>
    </section>`;
}
