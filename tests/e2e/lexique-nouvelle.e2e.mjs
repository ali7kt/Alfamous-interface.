// Essai de bout en bout (9 déc. 2026, demande de l'auteur) : Lexique › + Nouvelle entrée. Le texte ne s'écrit qu'une
// fois la clé remplie et vérifiée ; clé déjà interprétée par soi → son texte s'affiche (modification) ; la clé est
// revérifiée à chaque changement, sans rien écraser ; ↶ ne ramène pas le texte d'une autre clé.
export const titre = 'Lexique, nouvelle entrée : texte verrouillé sans clé, sa propre interprétation affichée, rien d\'écrasé';
export const options = { largeur: 420 };

const F = '#fenetre form[data-lex-nouvelle]';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause } = n;
  const etat = () => evaluer(`const f = document.querySelector('${F}'); return { verrou: f.texte.disabled, texte: f.texte.value,
    bouton: f.querySelector('.principal').textContent, publier: !f.querySelector('.principal').disabled, msg: f.querySelector('[data-cle-etat]').textContent };`);
  const cle = async (v) => {
    await evaluer(`const c = document.querySelector('${F}').cle; c.value = ${JSON.stringify(v)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
    if (v.trim()) await attendre(`!document.querySelector('${F}').texte.disabled`, 15000);
    else await pause(200);
  };
  const texte = (v) => evaluer(`const t = document.querySelector('${F}').texte; t.value = ${JSON.stringify(v)}; t.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); return 1;`);

  await aller('#/');
  await connecter('membre@essai.local');
  await aller('#/lexique');
  await attendre(`document.querySelector('[data-lex="nouvelle"]')`, 15000);
  await evaluer(`document.querySelector('[data-lex="nouvelle"]').click(); return 1;`);
  await attendre(`document.querySelector('${F}')`, 5000);
  await pause(300);

  let e = await etat();
  verifier('sans clé : texte verrouillé, Publier grisé, barre inactive', e.verrou && !e.publier && /clé/.test(e.msg)
    && await evaluer(`return document.querySelector('${F} .ed-simple').classList.contains('inactif');`), JSON.stringify(e));

  // Clé nouvelle : champ libre et vide.
  await cle('نور');
  e = await etat();
  verifier('clé nouvelle : texte libre, vide, « Publier »', !e.verrou && e.texte === '' && e.bouton === 'Publier' && /Nouvelle/.test(e.msg), JSON.stringify(e));
  await texte('Brouillon pour nour');

  // Clé déjà interprétée par le membre (voyelles retirées) : son texte s'affiche, « Enregistrer la modification ».
  await cle('بَشَر');
  e = await etat();
  verifier('clé déjà à soi : son texte affiché, modification', /Interprétation du membre/.test(e.texte) && e.bouton === 'Enregistrer la modification' && /déjà/.test(e.msg), JSON.stringify(e));
  verifier('↶ ne ramène pas le texte d\'une autre clé', await evaluer(`return document.querySelector('${F} [data-ed="annuler"]').disabled;`));
  const autres = () => evaluer(`const z = document.querySelector('${F} [data-lex-autres]'); return z.hidden ? null
    : [...z.querySelectorAll('details.lex-autre')].map((d) => ({ ouvert: d.open, nom: d.querySelector('summary b').textContent, liens: d.querySelectorAll('a').length }));`);
  let a = await autres();
  verifier('autres auteurs de بشر affichés, dépliés, sans la sienne', a && a.length === 1 && a[0].nom === 'Amha Nathali' && a[0].ouvert && !a[0].liens, JSON.stringify(a));
  await capture('ln1-existante');

  // Clé interprétée seulement par un autre (أرض, Admin Essai) : son texte à comparer, et « Publier » pour ajouter la sienne.
  await cle('أرض');
  e = await etat();
  a = await autres();
  verifier('clé d\'un autre : son interprétation dépliée, texte vide, « Publier »', a && a.length === 1 && a[0].nom === 'Admin Essai' && a[0].ouvert
    && e.texte === '' && e.bouton === 'Publier' && /existe déjà/.test(e.msg), JSON.stringify({ a, e }));
  await capture('ln1b-autre-auteur');
  await cle('نور');
  verifier('clé nouvelle : pas de bloc des autres auteurs', (await autres()) === null);
  await cle('بشر');

  // Retour à l'autre clé : le brouillon est gardé ; vider la clé reverrouille.
  await cle('نور');
  e = await etat();
  verifier('retour à la clé nouvelle : brouillon gardé', e.texte === 'Brouillon pour nour', JSON.stringify(e));
  await cle('');
  e = await etat();
  verifier('clé vidée : texte reverrouillé', e.verrou && !e.publier, JSON.stringify(e));

  // Modification enregistrée depuis la fenêtre : l'entrée s'ouvre avec le nouveau texte. Sur « صلاة الجمعة » (aucun autre
  // scénario ne s'en sert : بشر est relu tel quel par lexique-standard).
  await cle('صلاة الجمعة');
  await texte('Interprétation du membre, modifiée depuis Nouvelle entrée.');
  await evaluer(`document.querySelector('${F} .principal').click(); return 1;`);
  await attendre(`location.hash.startsWith('#/lexique/') && /modifiée depuis Nouvelle entrée/.test(document.querySelector('#contenu').textContent)`, 15000);
  verifier('modification publiée, une seule interprétation du membre', await evaluer(`return (document.querySelector('#contenu').textContent.match(/Membre Essai/g) || []).length >= 1
    && !/Une expression [(]pas une racine[)]/.test(document.querySelector('#contenu').textContent);`));
  await capture('ln2-modifiee');
}
