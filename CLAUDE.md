# Alfamous1 — règles de travail (obligatoires)

Nouvelle application « atelier du codex » (recherche, racines, commentaires signés).
L'ancienne application (dépôt `amhanathali/alfamous`, projet Firebase `alfamous-amha`)
ne doit JAMAIS être modifiée depuis ce dépôt.

## Projets Firebase
- `alfamous-essai` : tests (alias `essai`, par défaut).
- `alfamous-atelier` : production (alias `prod`), sous-domaine prévu `atelier.alfamous.ca`.
- Région des données : `northamerica-northeast1` (Montréal).

## Règles
1. Accord permanent de l'auteur (30 nov. 2026) : **ne jamais lui demander de confirmation** pour fusionner une PR
   dans `main`, ni pour déployer sur l'**essai** ou en **production**. Claude met en ligne sur l'essai la branche du
   chantier dès que ses tests passent ; quand l'auteur dit que l'essai est bon, Claude fusionne la PR puis met en
   production dans la foulée, et dit ce qu'il a fait. Ne pas fusionner une PR que l'auteur n'a pas encore essayée.
2. Travailler sur une branche, puis pull request vers `main`.
3. Aucun secret dans Git (clés de compte de service, `.env`, mots de passe SMTP).
   La configuration Web Firebase (`src/config/*.json`) n'est pas un secret.
4. Règles Firestore et Storage fermées par défaut ; toute ouverture est testée avec l'émulateur.
5. Les fichiers de traduction de tanzil.net ne sont jamais commités (voir `donnees/traductions/`).
6. Les données éditoriales (commentaires) vivent dans Firestore, pas dans des fichiers du dépôt.
7. Expliquer chaque changement ; tenir `CHANGELOG.md` à jour.
8. Langue du projet : français (code commenté en français, noms de variables en anglais ou français cohérents).
9. Essai par l'auteur sur le **site d'essai** https://alfamous-essai.web.app (plus d'essai local, 29 nov. 2026).
   Déroulement : Claude lance tous les tests (unitaires, règles, bout en bout dans les émulateurs), pousse la
   branche (remise à jour sur `main` si nécessaire), ouvre la PR, met la branche en ligne sur l'essai, puis dit à
   l'auteur quoi essayer → l'auteur essaie → si c'est bon, Claude fusionne la PR et met en production avec
   **deployerAlfamous1.bat prod** (toujours `main` ; le script attend « PROD », que Claude fournit lui-même :
   `printf 'PROD
' | ./deployerAlfamous1.bat prod`). `deployerAlfamous1.bat` sans argument met
   en ligne sur l'essai la branche modifiée le plus récemment sur GitHub. Un seul chantier à la fois sur l'essai.
   Une migration de données (ex. `npm run migrer:noms`) se lance juste après la mise en ligne, sur l'essai puis en
   prod. ESSAI_LOCAL.bat reste disponible en secours.
10. Émulateurs ou serveur local d'un essai qui occupent encore les ports (tests des règles, déploiement) : Claude
    les ferme avec `npm run fermer:emulateurs` (seulement ce qui écoute sur les ports d'Alfamous1 ; `--voir` pour
    vérifier d'abord), jamais avec un `taskkill` général. Les données saisies pendant l'essai ne sont pas réexportées.

## Répartition du travail
Deux pages Notion font foi (aiguillage décidé le 6 déc. 2026) :
- « Qui fait quoi — claude.ai et Claude Code » (sous « Tableau de bord — Projets Alfamous ») : la répartition
  entre Claude Code (le code d'Alfamous1) et Claude sur claude.ai (édition, pilotage), et le modèle de prompt.
- « Boîte de dépôt — claude.ai ⇄ Claude Code » (hub « Alfamous.ca — application (hub) ») : les demandes
  d'un agent pour l'autre.

**Avant chaque demande, classer selon Qui fait quoi** : à moi → traiter ; à claude.ai → ne pas traiter, rédiger le
prompt (modèle de la page), le déposer dans la boîte (état « À faire ») et le donner à l'auteur, prêt à coller ;
mixte → ma part + le prompt pour l'autre part ; doute → une seule question à l'auteur. Une simple question
d'explication peut recevoir une réponse en lecture seule ; toute modification revient à l'agent responsable.
**Au début de chaque chantier, lire la boîte** et traiter les entrées « À faire » pour Claude Code ; **à la fin**, les
passer à « Fait » (PR, commit).

Journal : une ligne par chantier dans le tableau « Journal Alfamous1 » du hub Notion « Alfamous.ca — application
(hub) », en fin de conversation (Notion = source de vérité). Dans Notion, ne rien modifier d'autre que ce journal et
l'état des entrées de la boîte sans accord de l'auteur.

Inchangé : fusion dans `main` et déploiement en production après l'essai réussi de l'auteur (sans lui redemander
confirmation, règle 1) ; jamais de secret dans Git ; `fTabVersets1.js` et `fTabLexique1.js` intouchables ; une
conversation = un chantier.
