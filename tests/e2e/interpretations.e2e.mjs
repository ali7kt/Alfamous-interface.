// Essai de bout en bout : interprétations de versets (tafsīr, chantier Tafsir 2, 4 déc. 2026). Bouton sous le verset,
// catégories Tanzil et Alfamous, interprétation repliée sous le nom de son auteur, publication puis modification par un
// membre (une par verset), menu de l'en-tête (groupe Alfamous) et recherche latine dans l'interprétation choisie.
export const titre = 'Interprétations de versets : bouton, catégories Tanzil / Alfamous, publier, modifier, en-tête';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter } = n;
  const zone = (sel = '') => `document.querySelector('.verset[data-cle="112:1"] > .interp${sel ? ` ${sel}` : ''}')`;

  // Visiteur : 1 interprétation (Admin Essai), repliée sous son nom.
  await aller('#/q/112%3A1');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .bouton-int .court')?.textContent === '1'", 15000);
  verifier('bouton sous le verset : nombre seul sur téléphone, à gauche de Commentaires', await evaluer(
    "const p = document.querySelector('.verset[data-cle=\"112:1\"] .pied-boutons'); return p.firstElementChild.classList.contains('bouton-int') && p.lastElementChild.classList.contains('bouton-com') && getComputedStyle(p.querySelector('.bouton-int .long')).display === 'none';"));
  await clic('.verset[data-cle="112:1"] .bouton-int');
  await attendre(`${zone('.interp-cat')}`, 15000);
  const tanzil = await evaluer("return !!document.querySelector('.interp .interp-item.tanzil');");
  verifier('catégories : Alfamous toujours, Tanzil si ses fichiers sont déployés', await evaluer(
    `return [...document.querySelectorAll('.interp h4')].map((h) => h.firstChild.textContent.trim()).join('|') === ${JSON.stringify(tanzil ? 'Tanzil|Alfamous' : 'Alfamous')};`));
  verifier('interprétation d\'un autre membre : repliée sous son nom', await evaluer(
    "const b = document.querySelector('.interp [data-int-ouvrir]:not(.tanzil *)'); return b?.textContent.trim() === 'Admin Essai' && b.getAttribute('aria-expanded') === 'false';"));
  verifier('visiteur : invité à se connecter pour interpréter', /connectez-vous/.test(await evaluer(`return ${zone('.ecrire')}?.textContent || '';`)));
  await clic('.interp .interp-item:not(.tanzil) [data-int-ouvrir]');
  await attendre(`${zone('.com-texte')}?.textContent.includes('sans semblable')`, 10000);
  verifier('un clic sur le nom ouvre l\'interprétation (historique : 2 versions)', /Historique \(2 versions\)/.test(await evaluer(`return ${zone()}.textContent;`)));
  await capture('interp1-visiteur');

  // Membre : publie son interprétation (une seule), puis la modifie.
  await connecter('membre@essai.local');
  await attendre(`${zone('form[data-int-form]')}`, 15000);
  await evaluer(`const t = ${zone('form[data-int-form] textarea')}; t.value = "[Essai] Mon interprétation : dis, il est unique."; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await clic('.verset[data-cle="112:1"] .interp form[data-int-form] .principal');
  await attendre(`${zone('.toi')}`, 15000);
  verifier('publiée : la sienne en premier, signée « vous », formulaire retiré', await evaluer(
    `const z = ${zone()}; return z.querySelector('.interp-item.ouvert .toi') && z.querySelector('.interp-item.ouvert').textContent.includes('Mon interprétation') && !z.querySelector('form[data-int-form]');`));
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .bouton-int .court')?.textContent === '×'", 5000);
  verifier('menu de l\'en-tête : « Membre Essai (vous) » ajouté au groupe Alfamous', await attendre(
    "[...document.querySelectorAll('#traduction optgroup[label=\"Alfamous\"] option')].map((o) => o.textContent).join('|') === 'Membre Essai (vous)|Admin Essai'", 10000).then(() => true, () => false));
  await clic('.interp [data-int-act="modifier"]');
  await attendre(`${zone('form[data-int-edition] textarea')}`, 5000);
  await evaluer(`${zone('form[data-int-edition] textarea')}.value = "[Essai] Mon interprétation, version 2."; return 1;`);
  await clic('.interp form[data-int-edition] .principal');
  await attendre(`${zone('.interp-item.ouvert .com-texte')}?.textContent.includes('version 2')`, 15000);
  verifier('modifiée : l\'ancienne version reste dans l\'historique', /Historique \(2 versions\)/.test(await evaluer(`return ${zone('.interp-item.ouvert')}.textContent;`)));
  verifier('pas de bouton Supprimer pour l\'auteur (admin seulement)', !(await evaluer(`return !!${zone('[data-int-act="supprimer"]')};`)));
  await capture('interp2-membre');

  // En-tête : choisir Admin Essai (Alfamous) ; la recherche latine trouve un mot de son interprétation.
  await evaluer("const s = document.querySelector('#traduction'); s.value = [...s.options].find((o) => o.textContent === 'Admin Essai').value; s.dispatchEvent(new Event('change')); return 1;");
  await pause(500);
  await aller('#/q/semblable');
  await attendre("document.querySelector('.verset[data-cle=\"112:1\"] .trad')", 15000);
  verifier('recherche latine : trouvé dans l\'interprétation Alfamous choisie', await evaluer(
    "const v = document.querySelector('.verset[data-cle=\"112:1\"]'); return v.querySelector('.trad .trad-source').textContent === 'Admin Essai (Alfamous)' && /interprétation Alfamous \\(Admin Essai\\)/.test(v.querySelector('.trouve-dans').textContent) && !!v.querySelector('.trad .surligne');"));
  await clic('.verset[data-cle="112:1"] .bouton-int');
  await attendre(`${zone('.interp-item.ouvert')}`, 15000);
  verifier('section : l\'interprétation choisie dans l\'en-tête est ouverte d\'office', await evaluer(
    `return [...${zone()}.querySelectorAll('.interp-item.ouvert .auteur')].map((a) => a.textContent.trim()).join('|') === 'Membre Essai|Admin Essai';`));
  await capture('interp3-entete');
  await evaluer("const s = document.querySelector('#traduction'); s.value = ''; s.dispatchEvent(new Event('change')); return 1;");
}
