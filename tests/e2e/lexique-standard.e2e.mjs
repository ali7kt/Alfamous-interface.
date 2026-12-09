// Essai de bout en bout : page Lexique standardisée sur Versets (chantier B, 8 déc. 2026,
// docs/maquettes/tafsir-standard.html). Visiteur : tous les auteurs, noms et date sur les lignes, ordre « Plus récentes »,
// export ; import réservé aux membres. Membre : « Mes entrées » par défaut, aperçu d'import (nouvelle, à étudier,
// erreur, identique), import, puis remplacement ; fiche : la sienne d'abord et « Modifier la vôtre » au lieu d'un
// second formulaire ; « + Nouvelle entrée » sur une clé déjà interprétée renvoie à la fiche.
export const titre = 'Lexique standardisé : menu Auteur, ordre, export, import, une interprétation par membre';
export const options = { largeur: 1100 };

let essai = 0; // rejoué après un échec : autres clés

export default async function (n) {
  const [K1, K2] = [['نجم', 'قمر'], ['شمس', 'ليل']][essai++ % 2];
  const { evaluer, attendre, capture, verifier, aller, clic, connecter } = n;
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
  const choisir = (nom, texte) => evaluer(`const i = document.querySelector('#lex-fichier'); const dt = new DataTransfer();
    dt.items.add(new File([${JSON.stringify(texte)}], ${JSON.stringify(nom)}, { type: 'text/plain' })); i.files = dt.files;
    i.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  const cles = () => evaluer("return [...document.querySelectorAll('#liste-lex .lex-ligne .lex-cle')].map((e) => e.textContent.trim()).join(' | ');");

  // Visiteur : tous les auteurs, noms sur la ligne, ordre, export.
  await aller('#/lexique');
  await attendre("document.querySelector('#liste-lex .lex-ligne')", 15000);
  verifier('visiteur : « Tous les auteurs » (pas de « Mes entrées »)', await evaluer("const s = document.querySelector('#lex-filtre-auteur'); return s.value === 'tous' && !s.querySelector('option[value=\"moi\"]');"));
  // Filtre pleine largeur : clavier, ampoule et compteur à l'intérieur du champ (comme les autres filtres), Lexique et Versets.
  const dedans = (id) => evaluer(`const f = document.querySelector('#${id}'); const c = f.getBoundingClientRect();
    return ['.bouton-clavier', '.bouton-aide', '.compteur-filtre'].map((s) => { const e = f.parentElement.querySelector(s);
      if (!e) return s + ' absent'; const r = e.getBoundingClientRect(); return r.left >= c.left && r.right <= c.right + 1 ? 'ok' : s + ' hors du champ'; }).join(', ');`);
  const lex = await dedans('filtre-lexique');
  verifier('Lexique : clavier, ampoule et compteur dans le filtre', /^ok, ok, ok$/.test(lex), lex);
  await aller('#/tafsir/versets');
  await attendre("document.querySelector('#filtre-tafsir')?.dataset.compte && document.querySelector('#filtre-tafsir').parentElement.querySelector('.compteur-filtre')", 15000);
  const ver = await dedans('filtre-tafsir');
  verifier('Versets : clavier, ampoule et compteur dans le filtre', /^ok, ok, ok$/.test(ver), ver);
  await aller('#/lexique');
  await attendre("document.querySelector('#liste-lex .lex-ligne')", 15000);
  verifier('ampoule du titre', await evaluer("return !!document.querySelector('.titre .ampoule-titre');"));
  verifier('ligne de بشر : les deux auteurs nommés', /Membre Essai, Amha Nathali/.test(await evaluer("return [...document.querySelectorAll('#liste-lex .lex-ligne')].find((a) => /بشر/.test(a.textContent))?.textContent || '';")));
  const alpha = await cles();
  await clic('[data-lex-ordre="recent"]');
  const recent = await cles();
  verifier('ordre « Plus récentes » : بشر (23 j) avant أرض (15 j)', recent.indexOf('بشر') < recent.indexOf('أرض') && alpha !== recent, recent);
  await evaluer("const s = document.querySelector('#lex-export-auteur'); s.value = [...s.options].find((o) => o.textContent.startsWith('Membre Essai')).value; return 1;");
  await clic('[data-lex="exporter"]');
  await attendre("/Lexique-Membre-Essai\\.txt : \\d+ entrées/.test(document.querySelector('#lex-export-msg')?.textContent)", 15000);
  verifier('export : fichier du membre', true);
  verifier('visiteur : invité à se connecter pour importer', /connectez-vous/.test(await texteDe('.tafsir-bloc:last-of-type')));
  await capture('lexique1-visiteur');

  // Membre : « Mes entrées » par défaut.
  await connecter('membre@essai.local');
  await aller('#/lexique');
  await attendre("document.querySelector('#lex-filtre-auteur option[value=\"moi\"]') && document.querySelector('#liste-lex .lex-ligne')", 15000);
  verifier('membre : « Mes entrées » par défaut', (await evaluer("return document.querySelector('#lex-filtre-auteur').value;")) === 'moi');
  const mes = await cles();
  verifier('membre : ses entrées seulement (pas أرض)', /بشر/.test(mes) && !/أرض/.test(mes), mes);

  // Import : aperçu.
  const FICHIER = ['# essai', `${K1}|[Essai] Astre qui guide.`, `${K2}|`, 'sans barre', 'بشر|[Texte d\'essai] Interprétation du membre, la plus récente.', ''].join('\n');
  await choisir('lexique.txt', FICHIER);
  await attendre("document.querySelector('[data-lex=\"importer\"]')", 15000);
  const chiffres = await texteDe('.chiffres');
  verifier('aperçu : 2 nouvelles, 1 identique, 1 ligne en erreur', /2\s*nouvelles/.test(chiffres) && /1\s*identique/.test(chiffres) && /1\s*ligne en erreur/.test(chiffres), chiffres);
  await capture('lexique2-apercu');
  await clic('[data-lex="annuler"]');
  await attendre("document.querySelector('#lex-fichier')", 10000);
  await choisir('lexique.txt', FICHIER);
  await attendre("document.querySelector('[data-lex=\"importer\"]')", 15000);
  await clic('[data-lex="importer"]');
  await attendre("/Import terminé|interrompu/.test(document.querySelector('#contenu').textContent)", 20000);
  verifier('import sans erreur', !/interrompu/.test(await texteDe('#contenu')), await texteDe('#lex-import-msg'));
  verifier('import : 2 nouvelles, 0 remplacée', /2 nouvelles interprétations publiées,\s*0 remplacée/.test(await texteDe('#contenu')));
  await clic('[data-lex="annuler"]');
  await attendre("document.querySelector('#liste-lex .lex-ligne')", 15000);
  await clic('[data-filtre-lex="etudier"]');
  verifier(`liste : ${K2} « à étudier »`, new RegExp(K2).test(await cles()));
  await clic('[data-filtre-lex="toutes"]');

  // Second import : K1 modifiée → remplacée.
  await choisir('v2.txt', FICHIER.replace('Astre qui guide', 'Astre qui indique le chemin'));
  await attendre("document.querySelector('[data-lex=\"importer\"]')", 15000);
  verifier('second aperçu : 1 remplacée, avant / après', /1\s*remplacée/.test(await texteDe('.chiffres')) && /Avant :.*guide.*Après :.*chemin/s.test(await texteDe('.tafsir-details:has(.tafsir-avant)')));
  await clic('[data-lex="importer"]');
  await attendre("/Import terminé|interrompu/.test(document.querySelector('#contenu').textContent)", 20000);
  verifier('import sans erreur', !/interrompu/.test(await texteDe('#contenu')), await texteDe('#lex-import-msg'));
  verifier('remplacement : 0 nouvelle, 1 remplacée', /0 nouvelle interprétation publiée,\s*1 remplacée/.test(await texteDe('#contenu')));

  // Fiche de بشر : la sienne d'abord, « Modifier la vôtre », pas de second formulaire.
  await aller(`#/lexique/${encodeURIComponent('بشر')}`);
  await attendre("document.querySelector('.commentaires .com')", 15000);
  verifier('fiche : votre interprétation en premier', await evaluer("return !!document.querySelector('.commentaires .com-liste .com:first-child .toi');"));
  verifier('fiche : « Modifier la vôtre », pas de formulaire de publication', await evaluer("return !!document.querySelector('.commentaires .ecrire [data-com-act=\"modifier\"]') && !document.querySelector('form[data-com-form]');"));
  verifier('fiche : « les vôtres d’abord »', /les vôtres d’abord/.test(await texteDe('.com-entete')));
  await clic('.commentaires .ecrire [data-com-act="modifier"]');
  await attendre("document.querySelector('form[data-com-edition] textarea')", 10000);
  verifier('« Modifier la vôtre » ouvre la modification', true);
  await capture('lexique3-fiche');

  // + Nouvelle entrée sur une clé déjà interprétée : son texte s'affiche, à modifier (9 déc. 2026 ; détail : lexique-nouvelle).
  await aller('#/lexique');
  await attendre("document.querySelector('[data-lex=\"nouvelle\"]')", 15000);
  await clic('[data-lex="nouvelle"]');
  await attendre("document.querySelector('form[data-lex-nouvelle]')", 10000);
  await evaluer("const f = document.querySelector('form[data-lex-nouvelle]'); f.cle.value = 'بشر'; f.cle.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await attendre("!document.querySelector('form[data-lex-nouvelle]').texte.disabled", 10000);
  verifier('Nouvelle entrée sur بشر : « Vous avez déjà une interprétation », texte affiché',
    await evaluer("const f = document.querySelector('form[data-lex-nouvelle]'); return /déjà une interprétation/.test(f.querySelector('[data-cle-etat]').textContent) && f.texte.value.length > 0;"));
  await capture('lexique4-deja');
}
