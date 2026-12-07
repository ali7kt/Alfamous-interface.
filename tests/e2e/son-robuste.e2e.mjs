// Essai de bout en bout (7 déc. 2026, robustesse) : la récitation n'est jamais muette. Trois pannes provoquées :
// fichier bloqué (erreur), hors connexion (dit avant d'essayer), son qui ne vient jamais (chien de garde, 10 s).
export const titre = 'Son jamais muet : fichier bloqué, hors connexion, rien après 10 s ; avis';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller } = n;
  const etat = () => evaluer("return document.querySelector('#lecteur [data-l=\"etat\"]').textContent;");
  const reessayerVisible = () => evaluer("return !document.querySelector('#lecteur [data-l=\"echec\"]').hidden;");
  const ecouter = async () => {
    await evaluer("document.querySelector('#lecteur [data-l=\"fermer\"]')?.click(); document.querySelector('[data-ecouter=\"1:1\"]').click(); return 1;");
  };

  await aller('#/q/1');
  // Récitation d'EveryAyah : réservée aux membres autorisés (7 déc. 2026) ; le compte admin d'essai l'est.
  await n.connecter('admin@essai.local');
  await n.attendre("document.querySelector('.compte-moi')", 15000);
  await attendre("document.querySelector('[data-ecouter=\"1:1\"]')", 15000);

  // 1. Fichier bloqué : erreur → message « indisponible » + Réessayer.
  await cmd('Network.enable');
  await cmd('Network.setBlockedURLs', { urls: ['*everyayah.com*'] });
  await ecouter();
  await attendre("document.querySelector('#lecteur [data-l=\"etat\"].echec')", 10000);
  const m1 = await etat();
  verifier('fichier bloqué : message « indisponible » et Réessayer', /indisponible pour 1:1/.test(m1) && await reessayerVisible(), m1);
  await capture('s1-indisponible');

  // 2. Hors connexion : dit avant d'essayer.
  await evaluer("Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); return 1;");
  await ecouter();
  await pause(300);
  const m2 = await etat();
  verifier('hors connexion : « Pas de connexion » sans essayer', /Pas de connexion/.test(m2) && await reessayerVisible(), m2);
  await evaluer("delete navigator.onLine; return navigator.onLine;");

  // 3. Le son ne vient jamais (requête suspendue) : après 10 s, message avec pistes.
  await cmd('Network.setBlockedURLs', { urls: [] });
  await cmd('Fetch.enable', { patterns: [{ urlPattern: '*everyayah.com*' }] });
  await ecouter();
  await pause(1500);
  verifier('pendant l\'attente : pas encore d\'alerte', !(await reessayerVisible()));
  await attendre("/Aucun son après 10 secondes/.test(document.querySelector('#lecteur [data-l=\"etat\"]').textContent)", 15000);
  const m3 = await etat();
  verifier('rien après 10 s : pistes (bouton silencieux, redémarrer) et Réessayer', /bouton silencieux/.test(m3) && /redémarrez/.test(m3) && await reessayerVisible(), m3);
  await capture('s2-silence');
  await cmd('Fetch.disable');
  await evaluer("document.querySelector('#lecteur [data-l=\"fermer\"]').click(); return 1;");

  // 4. Avis : affiché, fermé par ×, une seule fois par clé.
  await evaluer("const { avis } = await import('./js/avis.js'); avis('Essai d\\u2019avis', { cle: 'essai' }); return 1;");
  verifier('avis affiché', await evaluer("const a = document.querySelector('.avis'); return !!a && !a.hidden && /Essai/.test(a.textContent);"));
  await evaluer("document.querySelector('.avis .avis-fermer').click(); const { avis } = await import('./js/avis.js'); avis('Encore', { cle: 'essai' }); return 1;");
  verifier('avis à clé : une seule fois par visite', await evaluer("return document.querySelector('.avis').hidden;"));
}
