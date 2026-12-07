// Avis discret en bas de l'écran (robustesse, 7 déc. 2026) : un échec qui n'a pas d'autre place pour s'afficher (son
// muet, voix injoignable, envoi en attente…) le dit ici au lieu de rester silencieux. Un seul avis à la fois ; il se
// ferme seul (duree, ms) ou par ×. role="status" : lu par les lecteurs d'écran sans voler le focus.
let boite = null;
let minuterie = null;
const dejaDits = new Set();

export function avis(message, { duree = 8000, cle = null } = {}) {
  if (typeof document === 'undefined' || !message) return;
  // cle : avis donné une seule fois par visite (ex. « pas de voix arabe sur cet appareil »).
  if (cle) { if (dejaDits.has(cle)) return; dejaDits.add(cle); }
  if (!boite) {
    boite = document.createElement('div');
    boite.className = 'avis';
    boite.setAttribute('role', 'status');
    boite.innerHTML = '<span class="avis-texte"></span><button type="button" class="avis-fermer" aria-label="Fermer">×</button>';
    boite.querySelector('.avis-fermer').addEventListener('click', fermerAvis);
    document.body.append(boite);
  }
  boite.querySelector('.avis-texte').textContent = message;
  boite.hidden = false;
  clearTimeout(minuterie);
  if (duree) minuterie = setTimeout(fermerAvis, duree);
}

export function fermerAvis() {
  clearTimeout(minuterie);
  if (boite) boite.hidden = true;
}
