// Essai de bout en bout : liste Tafsir et fiche du verset (chantier Tafsir 4, 4 déc. 2026).
// Visiteur : liste de tous les auteurs, filtre « 112:2 », clic → fiche (interprétations dépliées, commentaires ouverts),
// verset suivant, verset introuvable. Admin Essai (interprétations d'essai sur 112:1 et 112:2) : « Mes versets » par
// défaut, menu Auteur, « Modifier » et historique dans la fiche ; lien « Fiche du verset » depuis Lecture.
export const titre = 'Tafsir : liste des versets interprétés (Mes versets, auteur, filtre) et fiche du verset';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, connecter } = n;
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
  const cles = () => evaluer("return [...document.querySelectorAll('#tafsir-liste .lex-ligne')].map((a) => a.dataset.cle);");
  const listePrete = "document.querySelector('#tafsir-liste .lex-ligne, #tafsir-liste .vide, #tafsir-liste .erreur')";

  // Visiteur : tous les auteurs par défaut.
  await aller('#/tafsir');
  await attendre(listePrete, 15000);
  verifier('visiteur : « Tous les auteurs » par défaut', (await evaluer("return document.querySelector('#tafsir-filtre-auteur').value;")) === 'tous');
  const tous = await cles();
  verifier('liste : 112:1 et 112:2 (Admin Essai)', tous.includes('112:1') && tous.includes('112:2'), tous.join(' '));
  verifier('liste : nom de l\'auteur et extrait', /Admin Essai — \[Texte d'essai\]/.test(await texteDe('#tafsir-liste .lex-ligne[data-cle="112:2"]')));
  await evaluer("const c = document.querySelector('#filtre-tafsir'); c.value = '112:2'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  verifier('filtre « 112:2 » : une seule ligne', JSON.stringify(await cles()) === '["112:2"]', JSON.stringify(await cles()));
  await capture('tafsir-liste1-visiteur');

  // Fiche du verset.
  await clic('#tafsir-liste .lex-ligne[data-cle="112:2"]');
  await attendre("location.hash === '#/tafsir/112:2' && document.querySelector('.fiche-tafsir .interp .interp-cat')", 15000);
  verifier('fiche : titre « Tafsir 112:2 »', /Tafsir 112:2/.test(await texteDe('#contenu h1')));
  verifier('fiche : une sortie (← Retour)', !!(await evaluer("return document.querySelector('#contenu a.retour') ? 1 : 0;")));
  verifier('fiche : interprétation d\'Admin Essai dépliée', /verset suivant/.test(await texteDe('.fiche-tafsir .com.interp-item.ouvert')));
  verifier('fiche : rien de replié (Tanzil compris)', (await evaluer("return document.querySelectorAll('.fiche-tafsir .interp-item:not(.ouvert)').length;")) === 0);
  verifier('fiche : pas de lien vers elle-même', !(await evaluer("return document.querySelector('.fiche-tafsir .interp-fiche') ? 1 : 0;")));
  await attendre("document.querySelector('.fiche-tafsir .commentaires .com-entete, .fiche-tafsir .commentaires h3')", 15000);
  verifier('fiche : commentaires ouverts', true);
  await capture('tafsir-liste2-fiche');

  await clic('.tafsir-nav a[href="#/tafsir/112:3"]');
  await attendre("location.hash === '#/tafsir/112:3' && document.querySelector('.fiche-tafsir .interp .interp-cat')", 15000);
  verifier('verset suivant : aucune interprétation de membre', /Aucune interprétation de membre/.test(await texteDe('.fiche-tafsir .interp')));
  await aller('#/tafsir/112:9');
  await attendre("/introuvable/.test(document.querySelector('#contenu').textContent)", 15000);
  verifier('verset inexistant : message et lien vers la liste', !!(await evaluer("return document.querySelector('#contenu a[href=\"#/tafsir\"]') ? 1 : 0;")));

  // Admin Essai : « Mes versets » par défaut.
  await connecter('admin@essai.local');
  await aller('#/tafsir');
  await attendre("document.querySelector('#tafsir-filtre-auteur option[value=\"moi\"]')", 15000);
  await attendre(listePrete, 15000);
  verifier('membre : « Mes versets » par défaut', (await evaluer("return document.querySelector('#tafsir-filtre-auteur').value;")) === 'moi');
  await evaluer("const c = document.querySelector('#filtre-tafsir'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  const miens = await cles();
  verifier('mes versets : 112:1 et 112:2', miens.includes('112:1') && miens.includes('112:2'), miens.join(' '));
  verifier('mes versets : pas de nom d\'auteur répété', !/Admin Essai —/.test(await texteDe('#tafsir-liste')));
  await evaluer("const s = document.querySelector('#tafsir-filtre-auteur'); s.value = 'tous'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("/Admin Essai —/.test(document.querySelector('#tafsir-liste').textContent)", 15000);
  verifier('menu Auteur : tous les auteurs', true);
  await capture('tafsir-liste3-admin');

  await aller('#/tafsir/112:1');
  await attendre("document.querySelector('.fiche-tafsir .interp .toi')", 15000);
  const actions = await texteDe('.fiche-tafsir .com.interp-item.ouvert .com-actions');
  verifier('fiche : Modifier et Historique (2 versions) pour l\'auteur', /Modifier/.test(actions) && /Historique \(2 versions\)/.test(actions), actions);

  // Depuis Lecture : lien « Fiche du verset » dans la section Interprétations.
  await aller('#/q/112%3A2');
  await attendre("document.querySelector('.verset[data-cle=\"112:2\"] .bouton-int')", 15000);
  await clic('.verset[data-cle="112:2"] .bouton-int');
  await attendre("document.querySelector('.verset[data-cle=\"112:2\"] .interp-fiche')", 15000);
  await clic('.verset[data-cle="112:2"] .interp-fiche');
  await attendre("location.hash === '#/tafsir/112:2' && document.querySelector('.fiche-tafsir')", 15000);
  verifier('Lecture → « Fiche du verset » ouvre la fiche', true);
}
