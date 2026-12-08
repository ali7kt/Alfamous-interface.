// Essai de bout en bout : page Tafsir, import et export au format tanzil (chantier Tafsir 3, 4 déc. 2026).
// Visiteur : export des interprétations d'Admin Essai, invitation à se connecter pour importer. Membre : fichier choisi
// → aperçu (nouvelles, erreurs, doublon), Annuler, puis Importer ; les interprétations apparaissent sous le verset ;
// second import du fichier modifié → une remplacée (historique), les autres identiques.
export const titre = 'Tafsir : export et import au format tanzil (aperçu, Annuler, import, remplacement)';

// Rejoué après un échec (lancer.mjs) : les données du premier essai restent ; le second prend une autre sourate.
let essai = 0;

export default async function (n) {
  const S = [113, 114][essai++ % 2];
  const { evaluer, attendre, capture, verifier, aller, clic, connecter } = n;
  // Fichier choisi « comme l'utilisateur » : un File dans le champ, puis l'événement change.
  const choisir = (nom, texte) => evaluer(`const i = document.querySelector('#tafsir-fichier'); const dt = new DataTransfer();
    dt.items.add(new File([${JSON.stringify(texte)}], ${JSON.stringify(nom)}, { type: 'text/plain' })); i.files = dt.files;
    i.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);

  // Visiteur : export ouvert à tous, import réservé aux membres.
  await aller('#/tafsir/versets');
  await attendre("document.querySelector('#tafsir-auteur option')", 15000);
  verifier('export : Admin Essai dans la liste des interprètes', /Admin Essai/.test(await texteDe('#tafsir-auteur')));
  verifier('page ouverte en premier : flèches de l’en-tête présentes, plus de « ← Retour »', await evaluer("return !!document.querySelector('.nav-hist [data-nav=\"precedent\"]') && !document.querySelector('#contenu a.retour');"));
  await evaluer("const s = document.querySelector('#tafsir-auteur'); s.value = [...s.options].find((o) => o.textContent.startsWith('Admin Essai')).value; return 1;");
  await clic('[data-tafsir="exporter"]');
  await attendre("/Fichier Interpretations-Admin-Essai\.txt : 2 versets/.test(document.querySelector('#tafsir-export-msg')?.textContent)", 15000);
  verifier('export : fichier de 2 versets (112:1 et 112:2)', true);
  verifier('visiteur : invité à se connecter pour importer', /connectez-vous/.test(await texteDe('.tafsir-bloc:last-of-type')));
  await capture('tafsir1-visiteur');

  // Membre : aperçu, Annuler, puis import.
  await connecter('membre@essai.local');
  await aller('#/tafsir/versets');
  await attendre("document.querySelector('#tafsir-fichier')", 15000);
  const FICHIER = [`# essai`, `${S}|1|[Essai] Dis : je cherche refuge auprès du Seigneur de l'aube.`,
    `${S}|2|[Essai] Contre le mal de ce qu'Il a créé.`, `${S}|9|verset inexistant`, `${S}|3|[Essai] Premier jet.`,
    `${S}|3|[Essai] Contre le mal de l'obscurité quand elle s'étend.`, 'n\'importe quoi', ''].join('\n');
  await choisir('mes-interpretations.txt', FICHIER);
  await attendre("document.querySelector('[data-tafsir=\"importer\"]')", 15000);
  const chiffres = await texteDe('.chiffres');
  verifier('aperçu : 3 nouvelles, 2 lignes en erreur', /3\s*nouvelles/.test(chiffres) && /2\s*lignes en erreur/.test(chiffres));
  verifier('aperçu : doublon signalé (la dernière ligne l\'emporte)', new RegExp(`${S}:3 : lignes 5, 6`).test(await texteDe('#contenu')));
  verifier('aperçu : rien n\'est publié, bouton « Importer 3 interprétations »', /Importer 3 interprétations/.test(await texteDe('[data-tafsir="importer"]')));
  await capture('tafsir2-apercu');
  await clic('[data-tafsir="annuler"]');
  await attendre("document.querySelector('#tafsir-fichier')", 10000);
  verifier('Annuler : retour à la page, rien d\'importé', true);

  await choisir('mes-interpretations.txt', FICHIER);
  await attendre("document.querySelector('[data-tafsir=\"importer\"]')", 15000);
  await clic('[data-tafsir="importer"]');
  await attendre("/Import terminé/.test(document.querySelector('#contenu').textContent)", 20000);
  verifier('import : 3 nouvelles, 0 remplacée', /3 nouvelles interprétations publiées,\s*0 remplacée/.test(await texteDe('#contenu')));
  await capture('tafsir3-termine');

  // Sous le verset : l'interprétation importée, signée « vous », dernière ligne du doublon retenue.
  await aller(`#/q/${S}%3A3`);
  await attendre(`document.querySelector('.verset[data-cle="${S}:3"] .bouton-int')`, 15000);
  await clic(`.verset[data-cle="${S}:3"] .bouton-int`);
  await attendre(`document.querySelector('.verset[data-cle="${S}:3"] .interp .toi')`, 15000);
  verifier('sous le verset : interprétation importée, à son nom', /obscurité quand elle s'étend/.test(await texteDe(`.verset[data-cle="${S}:3"] .interp-item.ouvert`)));

  // Second import : verset 1 modifié → remplacé (nouvelle version), les autres identiques.
  await aller('#/tafsir/versets');
  await attendre("document.querySelector('#tafsir-fichier')", 15000);
  await choisir('v2.txt', FICHIER.replace('auprès du Seigneur de l\'aube', 'auprès du Seigneur du point du jour'));
  await attendre("document.querySelector('[data-tafsir=\"importer\"]')", 15000);
  const c2 = await texteDe('.chiffres');
  verifier('second aperçu : 0 nouvelle, 1 remplacée, 2 identiques', /0\s*nouvelle/.test(c2) && /1\s*remplacée/.test(c2) && /2\s*identiques/.test(c2));
  verifier('second aperçu : avant / après montrés', /Avant :.*aube.*Après :.*point du jour/s.test(await texteDe('.tafsir-details:has(.tafsir-avant)')));
  await clic('[data-tafsir="importer"]');
  await attendre("/Import terminé/.test(document.querySelector('#contenu').textContent)", 20000);
  verifier('remplacement : 0 nouvelle, 1 remplacée', /0 nouvelle interprétation publiée,\s*1 remplacée/.test(await texteDe('#contenu')));
  await aller(`#/q/${S}%3A1`);
  await attendre(`document.querySelector('.verset[data-cle="${S}:1"] .bouton-int')`, 15000);
  await clic(`.verset[data-cle="${S}:1"] .bouton-int`);
  await attendre(`document.querySelector('.verset[data-cle="${S}:1"] .interp .toi')`, 15000);
  verifier('ancienne version dans l\'historique (2 versions)', /Historique \(2 versions\)/.test(await texteDe(`.verset[data-cle="${S}:1"] .interp-item.ouvert`)));
  await capture('tafsir4-remplacee');
}
