// Texte gardé sur l'appareil quand on ne peut pas l'envoyer (robustesse, 7 déc. 2026).
// Témoignages et messages Contact n'ont pas de file d'attente (décision de l'auteur : Notes et commentaires seulement) :
// sans réseau, rien n'est envoyé, le texte est gardé ici et revient tout seul en rouvrant le même formulaire.
// Rien n'est donc perdu, et rien ne part en double au retour du réseau.
const PREFIXE = 'alfamous-texte-garde:';

export const sansReseau = () => typeof navigator !== 'undefined' && navigator.onLine === false;

export const MESSAGE_GARDE = 'Pas de connexion : rien n’est envoyé. Votre texte est gardé sur cet appareil (il reviendra en rouvrant cette page) ; envoyez-le une fois connecté.';

export function garderTexte(cle, valeurs) {
  try { localStorage.setItem(PREFIXE + cle, JSON.stringify({ valeurs, le: Date.now() })); } catch { /* stockage refusé */ }
}

export function texteGarde(cle) {
  try { return JSON.parse(localStorage.getItem(PREFIXE + cle) || 'null'); } catch { return null; }
}

export function oublierTexte(cle) {
  try { localStorage.removeItem(PREFIXE + cle); } catch { /* stockage refusé */ }
}

// Remplit les champs nommés du formulaire avec le texte gardé ; renvoie la phrase à afficher (ou '').
export function retrouverTexte(form, cle) {
  const g = texteGarde(cle);
  if (!g?.valeurs) return '';
  for (const [nom, v] of Object.entries(g.valeurs)) {
    const champ = form.elements[nom];
    if (!champ) continue;
    if (champ.type === 'checkbox') champ.checked = !!v; else champ.value = v;
  }
  const quand = new Date(g.le).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' });
  return `Texte retrouvé sur cet appareil (écrit sans connexion, ${quand}) : vérifiez-le puis envoyez-le.`;
}
