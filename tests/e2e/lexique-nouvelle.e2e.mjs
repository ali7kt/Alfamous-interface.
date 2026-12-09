// Essai de bout en bout (9 déc. 2026, demandes de l'auteur) : Lexique, nouvelle entrée = fiche avec la clé à saisir
// (#/lexique/?saisir). Sans clé, rien ne s'écrit ; la clé est vérifiée à chaque changement et la fiche de cette clé
// s'affiche dessous (interprétations de tous les auteurs ; la sienne à modifier ; sinon le champ pour écrire) ; le
// brouillon d'une clé est gardé quand on en change. Filtre de la liste : « + Nouvelle entrée » pour une clé absente.
export const titre = 'Lexique, nouvelle entrée : fiche avec la clé à saisir, vérifiée à chaque changement, rien d\'écrasé';
export const options = { largeur: 420 };

const FICHE = '.lex-fiche-saisie';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause } = n;
  const texteDe = (sel) => evaluer(`return document.querySelector(${JSON.stringify(sel)})?.textContent || '';`);
  const existe = (sel) => evaluer(`return !!document.querySelector(${JSON.stringify(sel)});`);
  // Change la clé puis attend la fiche (formulaire pour écrire, ou « Modifier la vôtre »).
  const cle = async (v) => {
    await evaluer(`const c = document.querySelector('#lex-cle'); c.value = ${JSON.stringify(v)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
    if (v.trim()) await attendre(`!document.querySelector('${FICHE}').inert && document.querySelector('${FICHE} [data-com-form] textarea, ${FICHE} [data-com-act="modifier"]')`, 15000);
    else await pause(700);
  };
  const champTexte = `${FICHE} [data-com-form] textarea`;

  await aller('#/');
  await connecter('membre@essai.local');
  await aller('#/lexique');
  await attendre(`document.querySelector('[data-lex="nouvelle"]')`, 15000);
  await evaluer(`document.querySelector('[data-lex="nouvelle"]').click(); return 1;`);
  await attendre(`location.hash === '#/lexique/?saisir' && document.querySelector('#lex-cle')`, 10000);
  await pause(300);
  verifier('+ Nouvelle entrée : la fiche avec la clé à saisir, pas de fenêtre', !(await existe('#fenetre[open]')) && (await existe('#lex-cle')));
  verifier('sans clé : rien à écrire', !(await existe(champTexte)) && /clé/.test(await texteDe('[data-cle-etat]')));

  // Clé nouvelle : fiche vide d'interprétations, champ pour écrire ; adresse à jour.
  await cle('نور');
  verifier('clé nouvelle : champ pour écrire, « nouvelle entrée », adresse de la fiche #/lexique/<clé>', (await existe(champTexte))
    && /nouvelle entrée/.test(await texteDe('[data-cle-etat]')) && (await evaluer(`return decodeURIComponent(location.hash);`)) === '#/lexique/نور');
  await evaluer(`const t = document.querySelector('${champTexte}'); t.value = 'Brouillon pour nour'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);

  // Clé déjà interprétée par le membre (voyelles retirées) : les autres auteurs et la sienne, « Modifier la vôtre ».
  await cle('بَشَر');
  verifier('clé à soi : « Modifier la vôtre », pas de champ vide', (await existe(`${FICHE} [data-com-act="modifier"]`)) && !(await existe(champTexte)));
  verifier('clé à soi : la sienne et celle de l\'autre auteur affichées', /Interprétation du membre/.test(await texteDe(FICHE)) && /Interprétation importée/.test(await texteDe(FICHE)));
  verifier('état : entrée existante, dont la vôtre', /dont la vôtre/.test(await texteDe('[data-cle-etat]')));
  await capture('ln1-existante');

  // Clé d'un autre auteur seulement : son texte, et le champ pour ajouter la sienne.
  await cle('أرض');
  verifier('clé d\'un autre : son interprétation et le champ pour écrire', /Interprétation d'une autre racine/.test(await texteDe(FICHE)) && (await existe(champTexte)));
  await capture('ln1b-autre-auteur');

  // Retour à la clé nouvelle : brouillon gardé ; clé vidée : plus rien à écrire.
  await cle('نور');
  verifier('retour à la clé nouvelle : brouillon gardé', (await evaluer(`return document.querySelector('${champTexte}').value;`)) === 'Brouillon pour nour');
  await cle('');
  verifier('clé vidée : rien à écrire', !(await existe(champTexte)) && !(await existe(`${FICHE} .commentaires`)));

  // Suggestions sous le champ (clés de tous les auteurs) : « أ » propose أرض (Admin Essai) ; un clic ouvre sa fiche.
  await evaluer(`const c = document.querySelector('#lex-cle'); c.focus(); c.value = 'أ'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await attendre(`document.querySelector('#lex-suggestions:not([hidden]) a')`, 10000);
  verifier('suggestions : أرض, avec son auteur', /أرض/.test(await texteDe('#lex-suggestions')) && /Admin Essai/.test(await texteDe('#lex-suggestions')));
  verifier('suggestions : hauteur limitée, défilement', await evaluer(`const z = document.querySelector('#lex-suggestions'); const s = getComputedStyle(z);
    return s.overflowY === 'auto' && parseFloat(s.maxHeight) > 0 && parseFloat(s.maxHeight) <= 340;`));
  await capture('ln1c-suggestions');
  await evaluer(`[...document.querySelectorAll('#lex-suggestions a')].find((a) => /أرض/.test(a.textContent)).click(); return 1;`);
  await attendre(`document.querySelector('#lex-suggestions').hidden && /Interprétation d'une autre racine/.test(document.querySelector('${FICHE}').textContent)`, 15000);
  verifier('suggestion choisie : clé remplie, fiche de أرض', (await evaluer(`return document.querySelector('#lex-cle').value;`)) === 'أرض' && (await evaluer(`return decodeURIComponent(location.hash);`)) === '#/lexique/أرض');
  // Fiche ouverte depuis un lien (adresse simple) : la clé reste modifiable pour un membre.
  await aller('#/lexique/' + encodeURIComponent('بشر'));
  await attendre(`document.querySelector('#lex-cle') && document.querySelector('${FICHE} [data-com-act="modifier"]')`, 15000);
  verifier('fiche par lien : clé modifiable (page unique)', (await evaluer(`return document.querySelector('#lex-cle').value;`)) === 'بشر');

  // Filtre de la liste : clé absente → « + Nouvelle entrée » ; clé existante → pas de proposition.
  await aller('#/lexique');
  await attendre(`document.querySelector('#filtre-lexique')`, 15000);
  const filtrer = (v) => evaluer(`const c = document.querySelector('#filtre-lexique'); c.value = ${JSON.stringify(v)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await filtrer('نور');
  await pause(200);
  verifier('filtre « نور » : + Nouvelle entrée vers la fiche', await evaluer(`const a = document.querySelector('#liste-lex .lex-proposer'); return !!a && decodeURIComponent(a.getAttribute('href')) === '#/lexique/نور';`));
  await capture('ln2-filtre');
  await filtrer('بشر');
  await pause(200);
  verifier('filtre « بشر » (entrée existante) : pas de proposition', !(await existe('#liste-lex .lex-proposer')));
  // « Mes entrées » (par défaut) : أرض n'est interprétée que par Admin Essai → lien pour l'ouvrir et écrire la sienne.
  await filtrer('أرض');
  await pause(200);
  verifier('filtre « أرض » (entrée d\'un autre) : lien pour comparer et écrire la sienne', await evaluer(`const a = document.querySelector('#liste-lex .lex-proposer');
    return !!a && /autres auteurs/.test(a.textContent) && decodeURIComponent(a.getAttribute('href')) === '#/lexique/أرض';`));
  await filtrer('');
}
