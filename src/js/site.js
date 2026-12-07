// Site d'essai (6 déc. 2026) : quand la page est marquée <html data-site="essai"> (construction pour alfamous-essai,
// scripts/lib/site-essai.mjs), chaque titre de page commence par « ESSAI · » : la fenêtre de l'application installée
// dit toujours si l'on travaille sur l'essai ou sur la production.
export const PREFIXE_ESSAI = 'ESSAI · ';
export const titreEssai = (t) => (String(t).startsWith(PREFIXE_ESSAI) ? String(t) : PREFIXE_ESSAI + t);

export function initSite(doc = document) {
  if (doc.documentElement.dataset.site !== 'essai') return;
  const corriger = () => { const t = titreEssai(doc.title); if (doc.title !== t) doc.title = t; };
  corriger();
  const titre = doc.querySelector('title');
  if (titre) new MutationObserver(corriger).observe(titre, { childList: true, characterData: true, subtree: true });
}
