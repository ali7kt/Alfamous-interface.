// Envoi de courriels par l'application (Cloud Functions, secret CONFIG_COURRIEL : docs/COURRIEL.md).
// false (solution provisoire décidée par l'auteur le 28 nov. 2026) : les messages de Contact sont enregistrés et lus
// dans l'application, la réponse s'écrit dans Gmail (bouton « Répondre dans Gmail ») ; l'infolettre est cachée
// (case du formulaire, de la création de compte, « Mon compte », page admin).
// true : réponses envoyées par l'application, infolettre visible — après avoir rempli le secret CONFIG_COURRIEL.
export const ENVOI_COURRIEL = false;

// Lien « Répondre dans Gmail » : fenêtre de rédaction de Gmail (compte connecté dans le navigateur), destinataire,
// sujet et message cité déjà remplis. Le corps est raccourci (les adresses trop longues sont refusées).
export function lienReponseGmail({ courriel, sujet, nom, message, le = '' }) {
  const cite = String(message || '').slice(0, 1500).split('\n').map((l) => `> ${l}`).join('\n');
  const corps = `Bonjour ${nom || ''},\n\n\n\n—\nAlfamous — l'atelier du codex\n\n${nom || ''} a écrit${le ? ` le ${le}` : ''} :\n${cite}`;
  const su = /^re\s*:/i.test(sujet || '') ? sujet : `Re: ${sujet || ''}`;
  const p = new URLSearchParams({ view: 'cm', fs: '1', to: courriel, su, body: corps });
  return { gmail: `https://mail.google.com/mail/?${p}`, mailto: `mailto:${encodeURIComponent(courriel)}?subject=${encodeURIComponent(su)}&body=${encodeURIComponent(corps)}` };
}
