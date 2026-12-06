// Essai de bout en bout (6 déc. 2026) : section « Interprétations » d'un verset → bloc « Racines du verset », replié par
// défaut, racines sans répétition, chacune repliable avec les noms de ses interprètes ; Ajouter depuis le bloc.
export const titre = 'Interprétations d\'un verset : racines du verset repliées, avec leurs interprétations du lexique';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, clic, pause, connecter } = n;
  const BLOC = '.verset[data-cle="2:155"] .interp details.racines-verset';
  const ligne = (r) => `${BLOC} details.rv-ligne[data-racine="${r}"]`;
  const ouvrirSection = async (ref) => {
    await aller(`#/q/${ref}`);
    await attendre(`document.querySelector('.verset[data-cle="${ref}"] .bouton-int')`, 15000);
    await clic(`.verset[data-cle="${ref}"] .bouton-int`);
    await attendre(`document.querySelector('.verset[data-cle="${ref}"] .interp details.racines-verset')`, 15000);
  };

  // 1:1 : رحم deux fois dans le verset → une seule ligne.
  await ouvrirSection('1:1');
  const b11 = '.verset[data-cle="1:1"] .interp details.racines-verset';
  verifier('bloc « Racines du verset » replié par défaut, rien de chargé', await evaluer(`const d = document.querySelector('${b11}'); return !d.open && !d.dataset.charge;`));
  await clic(`${b11} > summary`);
  await attendre(`document.querySelector('${b11} .rv-ligne')`, 15000);
  const r11 = await evaluer(`return [...document.querySelectorAll('${b11} .rv-ligne')].map((x) => x.dataset.racine).join(' ');`);
  verifier('1:1 : racines sans répétition (رحم une fois)', r11.split(' ').filter((x) => x === 'رحم').length === 1 && r11.split(' ').length === 3, r11);

  // 2:155 : بشر a deux interprétations au lexique (Amha Nathali, Membre Essai).
  await ouvrirSection('2:155');
  await clic(`${BLOC} > summary`);
  await attendre(`document.querySelector('${ligne('بشر')}')`, 20000);
  verifier('racines repliées une à une par défaut', await evaluer(`return [...document.querySelectorAll('${BLOC} details.rv-ligne')].every((d) => !d.open);`));
  const qui = await evaluer(`return document.querySelector('${ligne('بشر')} .rv-qui').textContent;`);
  verifier('racine repliée : noms des membres qui l\'ont interprétée', /Amha Nathali/.test(qui) && /Membre Essai/.test(qui), qui);
  verifier('racine sans interprétation : « aucune interprétation »', await evaluer(`return [...document.querySelectorAll('${BLOC} .rv-qui')].some((x) => /aucune interprétation/.test(x.textContent));`));
  verifier('résumé : nombre de racines et d\'interprétations', /racines · \d+ interprétation/.test(await evaluer(`return document.querySelector('${BLOC} .rv-resume').textContent;`)));
  await evaluer(`document.querySelector('${BLOC}').scrollIntoView({ block: 'start' }); return 1;`);
  await capture('r1-replie');
  await clic(`${ligne('بشر')} > summary`);
  await pause(300);
  verifier('racine dépliée : ses 2 interprétations signées', (await evaluer(`return document.querySelectorAll('${ligne('بشر')} .rv-interp').length;`)) === 2);
  await evaluer(`document.querySelector('${ligne('بشر')}').scrollIntoView({ block: 'start' }); return 1;`);
  await capture('r2-deplie');

  // Membre : ajouter son interprétation d'une racine depuis la section du verset.
  await connecter();
  await pause(1500);
  await attendre(`document.querySelector('${BLOC}[open] .rv-ajouter')`, 15000);
  const cible = await evaluer(`return [...document.querySelectorAll('${BLOC} details.rv-ligne')].find((d) => d.querySelector('.rv-ajouter') && /aucune/.test(d.querySelector('.rv-qui').textContent))?.dataset.racine;`);
  verifier('membre : « Ajouter mon interprétation » proposé', !!cible, cible);
  await evaluer(`const d = document.querySelector('${ligne(cible)}'); d.open = true; d.querySelector('.rv-ajouter').click(); return 1;`);
  await attendre("document.querySelector('dialog form[data-rv-form] textarea')", 10000);
  await evaluer("document.querySelector('dialog form[data-rv-form] textarea').value = '[Essai] Interprétation depuis la section du verset.'; return 1;");
  await clic('dialog form[data-rv-form] .principal');
  await attendre(`/Membre Essai/.test(document.querySelector('${ligne(cible)} .rv-qui')?.textContent || '')`, 15000);
  verifier('après publication : le bloc se recharge, la racine reste ouverte, signée Membre Essai', await evaluer(`const d = document.querySelector('${ligne(cible)}'); return d.open && /Interprétation depuis la section/.test(d.textContent);`));
  await capture('r3-ajoutee');
}
