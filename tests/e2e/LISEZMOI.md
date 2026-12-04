# Essais de bout en bout

Chrome sans fenêtre, piloté par le protocole DevTools (aucune bibliothèque à installer), essaie l'application comme un
visiteur : il clique, tape, enregistre sa voix (faux micro), et vérifie ce qui s'affiche. Largeur d'un téléphone (420 px)
sauf mention contraire.

```
npm run test:e2e              tous les scénarios (2 à 3 minutes)
npm run test:e2e -- menu      les scénarios dont le nom contient « menu »
```

- Émulateurs neufs à chaque lancement (projet `demo-alfamous1` : rien ne part vers l'essai ni la production), peuplés
  par `npm run emulateurs:peupler`, puis serveur local `npm run servir` (http://localhost:5050, `src/`).
- `dist/` est construit avant chaque lancement et servi aussi (http://localhost:5070) : les scénarios avec
  `options = { dist: true }` y tournent, service worker compris (`hors-ligne`). Pas 5060 : port refusé par Chrome.
- Rapport et captures d'écran : `.e2e-captures/` (non versionné) ; `rapport.txt` résume les vérifications en échec.
- Ports occupés par un essai précédent : `npm run fermer:emulateurs`.
- Chrome ailleurs que dans `C:/Program Files/Google/Chrome/Application/` : variable `CHROME`.

## Écrire un scénario

Un fichier `nom.e2e.mjs` par parcours :

```js
export const titre = 'Ce que le scénario essaie';
export const options = { micro: true };   // facultatif : largeur, hauteur, micro, dist

export default async function (n) {
  const { aller, attendre, clic, evaluer, verifier } = n;
  await aller('#/apropos');
  await attendre("document.querySelector('.aide-sommaire')", 15000);
  verifier('sommaire présent', await evaluer("return !!document.querySelector('.aide-sommaire');"));
}
```

Outils fournis par `navigateur.mjs` : `aller(adresse)`, `attendre(condition, ms)`, `evaluer(code)` (corps d'une fonction
async exécutée dans la page), `clic`, `texte`, `val`, `visible` (sélecteur CSS), `connecter(courriel)` (comptes d'essai),
`capture(nom)`, `pause(ms)`, `cmd(méthode, paramètres)` (protocole DevTools brut), `verifier(nom, ok, détail)`.
Le lanceur ajoute à chaque scénario « aucune erreur JS dans la page » et une capture `erreur.png` s'il s'arrête.

Chaque chantier qui change l'interface ajoute ou met à jour son scénario ici, et `npm run test:e2e` passe avant la mise
en ligne sur l'essai.
