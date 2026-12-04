# Données du texte

Produites par `node scripts/convertir-classeur.mjs <dossier des CSV>` à partir du classeur Lexique-Coran.
Ne pas modifier à la main : corriger le classeur, exporter, relancer le script.
Exception : `corrections-racines.json`, racines corrigées après coup (règle : racine fausse, racine juste, formes exactes
du mot), appliquées par le script de conversion et par `npm run racines:corriger -- --ecrire` ; à reporter aussi dans
le classeur. Autre exception : `complements-mots.json`, mot à mot des versets absents de la feuille 22 (9:128-129),
appliqué par le script de conversion et par `npm run mots:completer -- --ecrire` ; à reporter aussi dans le classeur.
La version des données (cache de 24 h) est calculée par `npm run construire` : rien à changer à la main.

| Fichier | Contenu |
| --- | --- |
| `texte/NNN.json` | `{ sourate, versets: [{ v, ar, racines[], page, tr }] }` — arabe, racines du verset, page Warsh, translittération |
| `mots/NNN.json` | `{ sourate, versets: { "v": [[translittération, racine, arabe, sens], …] } }` — mot à mot produit par la fonction VBA de l'auteur (référence pour les racines) |
| `racines.json` | `{ racine: ["s:v:n", …] }` — toutes les occurrences de chaque racine |
| `syllabes.json` | `{ mots, syllabes, nonPrononcees, cles: { "بَ": { son, v, long, n, ex[], mots[] } } }` — index des syllabes du Coran, produit par `npm run syllabes` (voir `docs/SONS.md`) |
| `sourates.json` | `[{ n, versets, pageDebut, pageFin }]` |
| `traductions/` | Traductions tanzil.net (fichiers non versionnés) |

Provenance du texte arabe (graphie uthmanie) : Tanzil (tanzil.net, CC BY 3.0, copie verbatim). Vérifié le 3 déc. 2026
contre « Uthmani » de Tanzil 1.1 : les 6 236 versets sont identiques, à une différence d'écriture près dans 3 422
versets, le trait d'allongement (ـ) que notre copie, plus ancienne, met devant le petit alif (إِلَـٰهَ, Tanzil : إِلَٰهَ).
Le mot à mot (`mots/`) suit déjà l'écriture actuelle de Tanzil, sans ce trait.

## Translittération
Calculée par Alfamous1 (`scripts/lib/translitteration.mjs`) à partir du texte arabe vocalisé,
selon un système proche de la norme DIN 31635 : ā ī ū ṯ ǧ ḥ ḫ ḏ š ṣ ḍ ṭ ẓ ʿ ġ ʾ.
Chaque mot est translittéré isolément (forme de citation). Exemple (1:1) : `bismi allāhi ar-raḥmāni ar-raḥīmi`.

## Sources exclues du dépôt
- Traductions : tanzil.net (voir `traductions/`).
- Transcriptions de coran-seul.com : remplacées par la translittération d'Alfamous1.
- Définitions de racines « CSC-Tradition » (coran-seul.com) : écartées du lexique, car traditionnelles.
