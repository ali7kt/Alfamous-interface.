# Données du texte

Ces fichiers sont la référence (depuis le 3 déc. 2026, le classeur Lexique-Coran ne l'est plus ; il a servi à les
produire une première fois). On les corrige ici, de préférence par un script qui garde tout cohérent :
- **Texte arabe** (`texte/` et `mots/`) : celui de Tanzil, aligné par `npm run tanzil -- --ecrire` (voir `TANZIL.md`) ;
  la translittération suit. Les racines et les sens d'Alfamous ne changent pas.
- **Racines** : `npm run racines:corriger -- --ecrire` applique `corrections-racines.json` (racine fausse, racine juste,
  formes exactes du mot) et reconstruit `racines.json`. Une correction ponctuelle se fait dans `texte/` et `mots/`, puis
  `npm run racines:corriger -- --ecrire` pour reconstruire l'index.
- **Index des syllabes** : `npm run syllabes` après toute modification de `mots/`.
La version des données (cache de 24 h) est calculée par `npm run construire` : rien à changer à la main.
`npm test` vérifie que, pour chaque verset, les mots de `mots/` redonnent exactement le texte de `texte/`, une racine par mot.

| Fichier | Contenu |
| --- | --- |
| `texte/NNN.json` | `{ sourate, versets: [{ v, ar, racines[], page, tr }] }` — arabe, racines du verset, page Warsh, translittération |
| `mots/NNN.json` | `{ sourate, versets: { "v": [[translittération, racine, arabe, sens], …] } }` — mot à mot de l'auteur (produit d'abord par sa fonction VBA), arabe de Tanzil |
| `racines.json` | `{ racine: ["s:v:n", …] }` — toutes les occurrences de chaque racine |
| `syllabes.json` | `{ mots, syllabes, nonPrononcees, cles: { "بَ": { son, v, long, n, ex[], mots[] } } }` — index des syllabes du Coran, produit par `npm run syllabes` (voir `docs/SONS.md`) |
| `sourates.json` | `[{ n, versets, pageDebut, pageFin }]` |
| `traductions/` | Traductions tanzil.net (fichiers non versionnés) |

Provenance du texte arabe (graphie uthmanie) : Tanzil (tanzil.net, CC BY 3.0, copie verbatim) ; version et avis de droits
dans `TANZIL.md`. Alignement du 3 déc. 2026 sur Tanzil 1.1 : 3 423 versets de `texte/` (trait d'allongement d'une copie
plus ancienne : إِلَـٰهَ → إِلَٰهَ) et 890 mots de `mots/` (hamza : ٱلْءَاخِرَةِ → ٱلْـَٔاخِرَةِ ; vraies fautes aussi :
لِلَّهِ en 23:87 et 23:89, يَبْصُۜطُ en 2:245…) ; 5 mots fusionnés dans le mot à mot séparés comme chez Tanzil (بَعْدَ مَا…).

## Translittération
Calculée par Alfamous1 (`scripts/lib/translitteration.mjs`) à partir du texte arabe vocalisé,
selon un système proche de la norme DIN 31635 : ā ī ū ṯ ǧ ḥ ḫ ḏ š ṣ ḍ ṭ ẓ ʿ ġ ʾ.
Chaque mot est translittéré isolément (forme de citation). Exemple (1:1) : `bismi allāhi ar-raḥmāni ar-raḥīmi`.

## Sources exclues du dépôt
- Traductions : tanzil.net (voir `traductions/`).
- Transcriptions de coran-seul.com : remplacées par la translittération d'Alfamous1.
- Définitions de racines « CSC-Tradition » (coran-seul.com) : écartées du lexique, car traditionnelles.
