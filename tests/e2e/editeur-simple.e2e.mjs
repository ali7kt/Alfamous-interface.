// Essai de bout en bout (9 déc. 2026) : éditeur commun, réglage Simple (docs/maquettes/editeur-unique.html).
// Commentaire d'un verset : barre au-dessus du champ ; frappe, + Verset, Tout effacer ; ↶ ↷ et Ctrl+Z / Ctrl+Y ;
// le libellé vise toujours le champ ; le texte reste du texte simple. Motif de signalement : ancienne barre Copier / Effacer.
export const titre = 'Éditeur commun (Simple) : annuler, rétablir, verset, tout effacer, raccourcis';
export const options = { largeur: 420 };

const CHAMP = 'form[data-com-form] textarea[name=texte]';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause, cmd: cdp } = n;
  const valeur = () => evaluer(`return document.querySelector('${CHAMP}').value;`);
  const clic = (ed) => evaluer(`document.querySelector('${CHAMP}').closest('form').querySelector('[data-ed="${ed}"]').click(); return 1;`);
  const desactive = (ed) => evaluer(`return document.querySelector('${CHAMP}').closest('form').querySelector('[data-ed="${ed}"]').disabled;`);

  await aller('#/');
  await connecter('membre@essai.local');
  await aller('#/q/' + encodeURIComponent('112:1'));
  await attendre(`document.querySelector('.bouton-com[data-com-cle="112:1"]')`, 15000);
  await evaluer(`document.querySelector('.bouton-com[data-com-cle="112:1"]').click(); return 1;`);
  await attendre(`document.querySelector('${CHAMP}')`, 15000);
  await pause(300);

  verifier('barre au-dessus du champ (↶ ↷ @ + Verset 🗑 📋)', await evaluer(`const t = document.querySelector('${CHAMP}'); const b = t.closest('form').querySelector('.ed-barre-simple');
    return !!b && ['annuler', 'retablir', 'mention', 'verset', 'effacer', 'copier'].every((k) => b.querySelector('[data-ed="' + k + '"]'))
      && b.getBoundingClientRect().bottom <= t.getBoundingClientRect().top + 1 && !t.closest('form').querySelector('.outils-champ');`));
  verifier('au départ : ↶ et ↷ grisés', (await desactive('annuler')) && (await desactive('retablir')));

  // Frappe réelle (événements du navigateur), puis + Verset.
  await evaluer(`document.querySelector('${CHAMP}').focus(); return 1;`);
  await cdp('Input.insertText', { text: 'Voir' });
  await pause(900);
  await clic('verset');
  await attendre(`!document.querySelector('${CHAMP}').closest('form').querySelector('.ed-verset').hidden`, 3000);
  await cdp('Input.insertText', { text: '2:999' });
  await evaluer(`document.querySelector('${CHAMP}').closest('form').querySelector('[data-ed="verset-ok"]').click(); return 1;`);
  await pause(300);
  verifier('+ Verset : référence inconnue refusée', (await valeur()) === 'Voir' && /inconnue/.test(await evaluer(`return document.querySelector('${CHAMP}').closest('form').querySelector('.ed-etat').textContent;`)));
  await evaluer(`const i = document.querySelector('${CHAMP}').closest('form').querySelector('.ed-verset input'); i.value = '2:255'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1;`);
  await pause(300);
  verifier('+ Verset : 2:255 inséré au curseur, avec espace', (await valeur()) === 'Voir 2:255 ', JSON.stringify(await valeur()));
  await capture('esi1-verset');

  // Tout effacer, puis ↶ ↶ ↷.
  await clic('effacer');
  verifier('🗑 Tout effacer', (await valeur()) === '');
  await clic('annuler');
  verifier('↶ remet le texte effacé', (await valeur()) === 'Voir 2:255 ');
  await clic('annuler');
  verifier('↶ retire la référence insérée', (await valeur()) === 'Voir');
  await clic('retablir');
  verifier('↷ rétablit la référence', (await valeur()) === 'Voir 2:255 ');

  // Raccourcis clavier.
  await evaluer(`document.querySelector('${CHAMP}').focus(); return 1;`);
  const touche = (key, code, modifiers) => cdp('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) });
  await touche('z', 'KeyZ', 2);
  await pause(100);
  verifier('Ctrl+Z annule', (await valeur()) === 'Voir', JSON.stringify(await valeur()));
  await touche('y', 'KeyY', 2);
  await pause(100);
  verifier('Ctrl+Y rétablit', (await valeur()) === 'Voir 2:255 ', JSON.stringify(await valeur()));

  // @ : insère « @ » et propose les noms dès la première lettre.
  await clic('mention');
  await cdp('Input.insertText', { text: 'Adm' });
  await pause(800);
  verifier('@ : suggestions des membres', await evaluer(`return [...document.querySelectorAll('.mention-liste li')].some((li) => /Admin Essai/.test(li.textContent));`));
  verifier('texte simple, sans balise', !/[<>]/.test(await valeur()));
  await capture('esi2-mention');
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });

  // Libellé : un clic sur le texte d'un <label> autour du champ vise le champ, pas un bouton de la barre.
  await aller('#/contact/nouveau');
  await attendre("document.querySelector('.form-message textarea[name=texte]')", 15000);
  await pause(300);
  verifier('Contact : barre posée, libellé lié au champ', await evaluer(`const t = document.querySelector('.form-message textarea[name=texte]'); const l = t.closest('label');
    return !!t.closest('form').querySelector('.ed-barre-simple') && (!l || l.control === t);`));
}
