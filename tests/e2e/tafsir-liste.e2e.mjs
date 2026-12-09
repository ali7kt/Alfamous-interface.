// Essai de bout en bout : liste Tafsir et fiche du verset (chantier Tafsir 4, 4 déc. 2026).
// Visiteur : liste de tous les auteurs, filtre « 112:2 », clic → fiche (Alfamous dépliées, Tanzil repliées, commentaires
// ouverts, racines du verset), verset suivant, verset introuvable, racines de 2:155. Membre Essai : modifier son
// interprétation d'une racine, en ajouter une sur une autre. Admin Essai (interprétations d'essai sur 112:1 et 112:2) : « Mes versets » par
// défaut, menu Auteur, « Modifier » et historique dans la fiche ; lien « Fiche du verset » depuis Lecture.
export const titre = 'Tafsir : liste des versets interprétés (Mes versets, auteur, filtre) et fiche du verset';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, connecter } = n;
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
  const cles = () => evaluer("return [...document.querySelectorAll('#tafsir-liste .lex-ligne')].map((a) => a.dataset.cle);");
  const existe = (sel) => `document.querySelector(${JSON.stringify(sel)})`;
  const ligneRacine = (r) => `.racines-verset .rv-ligne[data-racine="${r}"]`;
  const listePrete = "document.querySelector('#tafsir-liste .lex-ligne, #tafsir-liste .vide, #tafsir-liste .erreur')";

  // Visiteur : tous les auteurs par défaut.
  await aller('#/tafsir/versets');
  await attendre(listePrete, 15000);
  verifier('visiteur : « Tous les auteurs » par défaut', (await evaluer("return document.querySelector('#tafsir-filtre-auteur').value;")) === 'tous');
  const tous = await cles();
  verifier('liste : 112:1 et 112:2 (Admin Essai)', tous.includes('112:1') && tous.includes('112:2'), tous.join(' '));
  verifier('liste : nom de l\'auteur et extrait', /Admin Essai — \[Texte d'essai\]/.test(await texteDe('#tafsir-liste .lex-ligne[data-cle="112:2"]')));
  await evaluer("const c = document.querySelector('#filtre-tafsir'); c.value = '112:2'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  verifier('filtre « 112:2 » : une seule ligne', JSON.stringify(await cles()) === '["112:2"]', JSON.stringify(await cles()));
  await capture('tafsir-liste1-visiteur');
  // Filtre sur un verset pas encore interprété (« 3.5 ») : lien vers sa fiche (9 déc. 2026).
  await evaluer("const c = document.querySelector('#filtre-tafsir'); c.value = '3.5'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  verifier('filtre « 3.5 » sans interprétation : lien vers la fiche de 3:5', await evaluer("const a = document.querySelector('#tafsir-liste .tafsir-proposer a'); return !!a && a.getAttribute('href') === '#/tafsir/3:5' && /personne/.test(a.parentElement.textContent);"));
  await capture('tafsir-liste1b-proposer');
  await evaluer("const c = document.querySelector('#filtre-tafsir'); c.value = '112:2'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");

  // Fiche du verset.
  await clic('#tafsir-liste .lex-ligne[data-cle="112:2"]');
  await attendre("location.hash === '#/tafsir/112:2' && document.querySelector('.fiche-tafsir .interp .interp-cat')", 15000);
  verifier('fiche : titre « Tafsir 112:2 »', /Tafsir 112:2/.test(await texteDe('#contenu h1')));
  verifier('fiche : une sortie (flèche ← de l’en-tête)', await evaluer("return !!document.querySelector('.nav-hist [data-nav=\"precedent\"]:not(:disabled)') && !document.querySelector('#contenu a.retour');"));
  verifier('fiche : interprétation d\'Admin Essai dépliée', /verset suivant/.test(await texteDe('.fiche-tafsir .com.interp-item.ouvert')));
  verifier('fiche : Alfamous dépliées, Tanzil repliées', (await evaluer("return document.querySelectorAll('.fiche-tafsir .interp-item:not(.tanzil):not(.ouvert), .fiche-tafsir .interp-item.tanzil.ouvert').length;")) === 0);
  await attendre(existe(ligneRacine('صمد')), 15000);
  verifier('fiche : racines du verset (الله, صمد)', (await evaluer("return [...document.querySelectorAll('.racines-verset .rv-ligne')].map((x) => x.dataset.racine).join(' ');")) === 'الله صمد');
  verifier('visiteur : pas de bouton Ajouter, invitation à se connecter', !(await evaluer(`return ${existe('.rv-ajouter')} ? 1 : 0;`)) && /Connectez-vous/.test(await texteDe('.racines-verset')));
  verifier('fiche : pas de lien vers elle-même', !(await evaluer("return document.querySelector('.fiche-tafsir .interp-fiche') ? 1 : 0;")));
  await attendre("document.querySelector('.fiche-tafsir .commentaires .com-entete, .fiche-tafsir .commentaires h3')", 15000);
  verifier('fiche : commentaires ouverts', true);
  await capture('tafsir-liste2-fiche');

  await clic('.tafsir-nav a[href="#/tafsir/112:3"]');
  await attendre("location.hash === '#/tafsir/112:3' && document.querySelector('.fiche-tafsir .interp .interp-cat')", 15000);
  verifier('verset suivant : aucune interprétation de membre', /Aucune interprétation de membre/.test(await texteDe('.fiche-tafsir .interp')));
  await aller('#/tafsir/112:9');
  await attendre("/introuvable/.test(document.querySelector('#contenu').textContent)", 15000);
  verifier('verset inexistant : message et lien vers la liste', !!(await evaluer("return document.querySelector('#contenu a[href=\"#/tafsir/versets\"]') ? 1 : 0;")));

  // Racines de 2:155 : بشر a 2 interprétations au lexique (Amha Nathali, Membre Essai).
  await aller('#/tafsir/2:155');
  await attendre(existe(`${ligneRacine('بشر')} .rv-interp`), 20000);
  verifier('racine بشر : ses 2 interprétations du lexique', (await evaluer(`return document.querySelectorAll(${JSON.stringify(`${ligneRacine('بشر')} .rv-interp`)}).length;`)) === 2);

  // Membre Essai : Modifier sur la sienne (بشر), Ajouter sur une autre racine (صبر), jamais Supprimer.
  await connecter('membre@essai.local');
  await attendre(existe(`${ligneRacine('بشر')} [data-rv-act="modifier"]`), 15000);
  verifier('membre : Modifier sur la sienne, ni Ajouter ni Supprimer', !(await evaluer(`return ${existe(`${ligneRacine('بشر')} .rv-ajouter, .racines-verset [data-rv-act="supprimer"]`)} ? 1 : 0;`)));
  const SABR = ligneRacine('صبر');
  if (!(await evaluer(`return ${existe(`${SABR} .a-moi`)} ? 1 : 0;`))) { // rejoué après un échec : déjà publiée
    await clic(`${SABR} .rv-ajouter`);
    await attendre(existe('dialog form[data-rv-form] textarea'), 10000);
    await evaluer("document.querySelector('dialog form[data-rv-form] textarea').value = '[Essai] Endurer avec constance.'; return 1;");
    await clic('dialog form[data-rv-form] .principal');
  }
  await attendre(existe(`${SABR} .a-moi`), 15000);
  verifier('Ajouter : interprétation de صبر publiée, à son nom', /Endurer avec constance/.test(await texteDe(`${SABR} .a-moi`)));
  verifier('Ajouter : plus de bouton Ajouter pour cette racine', !(await evaluer(`return ${existe(`${SABR} .rv-ajouter`)} ? 1 : 0;`)));
  await clic(`${SABR} [data-rv-act="modifier"]`);
  await attendre(existe('dialog form[data-rv-form] textarea'), 10000);
  await evaluer("document.querySelector('dialog form[data-rv-form] textarea').value = '[Essai] Endurer avec constance, sans se plaindre.'; return 1;");
  await clic('dialog form[data-rv-form] .principal');
  await attendre(`/sans se plaindre/.test(document.querySelector(${JSON.stringify(`${SABR} .a-moi`)})?.textContent)`, 15000);
  verifier('Modifier : nouveau texte affiché', true);

  // Interprétation vide : la racine خوف est marquée « À étudier », et le Lexique la range dans son filtre « À étudier ».
  const KHAWF = ligneRacine('خوف');
  if (!(await evaluer(`return ${existe(`${KHAWF} .a-moi`)} ? 1 : 0;`))) {
    await clic(`${KHAWF} .rv-ajouter`);
    await attendre(existe('dialog form[data-rv-form] textarea'), 10000);
    await clic('dialog form[data-rv-form] .principal');
  }
  await attendre(existe(`${KHAWF} .a-moi .a-etudier`), 15000);
  verifier('interprétation vide : « À étudier » sur la racine', /À étudier/.test(await texteDe(`${KHAWF} .a-moi`)));
  verifier('en-tête du bloc : nombre de racines à étudier', /à étudier/.test(await texteDe('.racines-verset h2')));
  await aller('#/lexique');
  await attendre(existe('[data-filtre-lex="etudier"]'), 15000);
  await clic('[data-filtre-lex="etudier"]');
  await attendre("document.querySelector('#liste-lex .lex-ligne')", 15000);
  const etudier = await evaluer("return [...document.querySelectorAll('#liste-lex .lex-ligne')].map((a) => a.querySelector('.lex-cle').textContent).join(' | ');");
  verifier('Lexique, filtre « À étudier » : خوف, et pas صبر (interprétée)', /خوف/.test(etudier) && !/صبر/.test(etudier), etudier);
  await capture('tafsir-liste5-a-etudier');
  await capture('tafsir-liste4-racines-membre');

  // Admin Essai : « Mes versets » par défaut.
  await connecter('admin@essai.local');
  await aller('#/tafsir/versets');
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
  await aller('#/tafsir/2:155');
  await attendre(existe('.racines-verset [data-rv-act="supprimer"]'), 20000);
  verifier('admin : Supprimer sur les interprétations des racines', true);

  // Depuis Lecture : lien « Fiche du verset » dans la section Interprétations.
  await aller('#/q/112%3A2');
  await attendre("document.querySelector('.verset[data-cle=\"112:2\"] .bouton-int')", 15000);
  await clic('.verset[data-cle="112:2"] .bouton-int');
  await attendre("document.querySelector('.verset[data-cle=\"112:2\"] .interp-fiche')", 15000);
  await clic('.verset[data-cle="112:2"] .interp-fiche');
  await attendre("location.hash === '#/tafsir/112:2' && document.querySelector('.fiche-tafsir')", 15000);
  verifier('Lecture → « Fiche du verset » ouvre la fiche', true);
}
