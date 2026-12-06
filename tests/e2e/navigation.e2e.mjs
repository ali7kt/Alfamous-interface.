// Essai de bout en bout : flèches ← → et ⟳ de l'en-tête, flèches du bas de page (6 déc. 2026), pour l'application
// installée qui n'a pas les boutons du navigateur.
export const titre = 'Navigation : page précédente, suivante, actualiser ; en-tête sur une ligne au téléphone';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, clic, pause, cmd } = n;
  const etat = () => evaluer("const q = (s) => document.querySelector(s); return JSON.stringify({ h: location.hash, p: !q('.nav-hist [data-nav=\"precedent\"]').disabled, s: !q('.nav-hist [data-nav=\"suivant\"]').disabled, pp: !q('.pied-nav [data-nav=\"precedent\"]').disabled, pied: getComputedStyle(q('.pied-nav')).display !== 'none' });");
  const vers = async (h) => { await evaluer(`location.hash = '${h}'; return 1;`); await pause(500); };

  await aller('#/');
  await attendre("document.querySelector('#menu a')", 15000);
  let e = JSON.parse(await etat());
  verifier('première page : ← et → inactifs, flèches du bas cachées', !e.p && !e.s && !e.pied, JSON.stringify(e));
  verifier('en-tête : ←, →, ⟳ ; plus de « ← Retour » dans les pages', (await evaluer("return [...document.querySelectorAll('.nav-hist button')].map((b) => b.textContent).join('');")) === '←→⟳');
  const deborde = () => evaluer("const h = document.querySelector('.entete-haut'); return h.scrollWidth > h.clientWidth + 1 || h.getBoundingClientRect().height > 60;");
  verifier('420 px : en-tête sur une ligne, sans débordement', !(await deborde()));
  await capture('n1-accueil');

  await vers('#/aide');
  await vers('#/apropos');
  e = JSON.parse(await etat());
  verifier('deux pages ouvertes : ← actif, → inactif, flèches du bas visibles', e.h === '#/apropos' && e.p && !e.s && e.pp && e.pied, JSON.stringify(e));
  await clic('.nav-hist [data-nav="precedent"]');
  await attendre("location.hash === '#/aide'", 5000);
  await pause(300);
  e = JSON.parse(await etat());
  verifier('← : retour à Aide, → devient actif', e.p && e.s, JSON.stringify(e));
  await clic('.pied-nav [data-nav="suivant"]');
  await attendre("location.hash === '#/apropos' && document.querySelector('#contenu h1')?.textContent.includes('propos')", 5000);
  await pause(300);
  e = JSON.parse(await etat());
  verifier('→ du bas de page : de nouveau À propos, → inactif', e.p && !e.s, JSON.stringify(e));
  await clic('.nav-hist [data-nav="precedent"]');
  await attendre("location.hash === '#/aide'", 5000);
  await clic('.nav-hist [data-nav="precedent"]');
  await attendre("location.hash === '#/' || location.hash === ''", 5000);
  await pause(300);
  e = JSON.parse(await etat());
  verifier('retour à la première page : ← inactif (on ne sort pas de l\'application)', !e.p && e.s, JSON.stringify(e));
  await vers('#/stats');
  e = JSON.parse(await etat());
  verifier('nouveau lien après des retours : les pages suivantes sont perdues', e.p && !e.s, JSON.stringify(e));

  // ⟳ : rechargement à la même adresse, historique gardé.
  await evaluer("window.__avant = 1; return 1;");
  await clic('.nav-hist [data-nav="actualiser"]');
  await pause(1500);
  await attendre("!window.__avant && document.querySelector('#menu a')", 15000);
  await pause(500);
  e = JSON.parse(await etat());
  verifier('⟳ : page rechargée à la même adresse, ← toujours actif', e.h === '#/stats' && e.p && !e.s, JSON.stringify(e));

  // Téléphone étroit (360 px) : toujours une seule ligne.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
  await pause(400);
  verifier('360 px : en-tête sur une ligne, sans débordement', !(await deborde()));
  await capture('n2-360');
}
