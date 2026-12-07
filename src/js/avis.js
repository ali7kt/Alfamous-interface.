// Avis discret en bas de l'écran (robustesse, 7 déc. 2026) : un échec qui n'a pas d'autre place pour s'afficher (son
// muet, voix injoignable, envoi en attente…) le dit ici au lieu de rester silencieux. Un seul avis à la fois ; il se
// ferme seul (duree, ms) ou par ×. role="status" : lu par les lecteurs d'écran sans voler le focus.
let boite = null;
let minuterie = null;
const dejaDits = new Set();

// compte : bouton facultatif { texte, action } qui ouvre une fenêtre de compte (data-compte de compte.js : « recitation »,
// « inscription »…), puis ferme l'avis.
export function avis(message, { duree = 8000, cle = null, compte = null } = {}) {
  if (typeof document === 'undefined' || !message) return;
  // cle : avis donné une seule fois par visite (ex. « pas de voix arabe sur cet appareil »).
  if (cle) { if (dejaDits.has(cle)) return; dejaDits.add(cle); }
  if (!boite) {
    boite = document.createElement('div');
    boite.className = 'avis';
    boite.setAttribute('role', 'status');
    boite.innerHTML = '<span class="avis-texte"></span><span class="avis-action"></span><button type="button" class="avis-fermer" aria-label="Fermer">×</button>';
    boite.querySelector('.avis-fermer').addEventListener('click', fermerAvis);
    boite.querySelector('.avis-action').addEventListener('click', (e) => { if (e.target.closest('button')) fermerAvis(); });
    document.body.append(boite);
  }
  boite.querySelector('.avis-texte').textContent = message;
  const action = boite.querySelector('.avis-action');
  action.innerHTML = '';
  if (compte) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lien-bouton'; b.dataset.compte = compte.action; b.textContent = compte.texte;
    action.append(b);
  }
  boite.hidden = false;
  clearTimeout(minuterie);
  if (duree) minuterie = setTimeout(fermerAvis, duree);
}

export function fermerAvis() {
  clearTimeout(minuterie);
  if (boite) boite.hidden = true;
}
