# Modèle de données Firestore

Règles : `firestore.rules` (tout fermé par défaut) ; tests : `tests/regles/` (`npm run test:regles`).
Droits : `docs/DROITS.md`.

## Niveau d'un compte
Lu dans le jeton Firebase Auth par les règles :
- pas connecté, ou courriel non vérifié → **0** ;
- courriel vérifié, sans revendication → **1** (aucune Cloud Function nécessaire) ;
- revendication `niveau` (2 ou 3) posée côté serveur (script admin ou Cloud Function) → **2** ou **3**.

Le nom affiché (signature) vient de la revendication **`nom`** du jeton, posée seulement par la Cloud Function
`changerNom` (inscription, fenêtre « Mon compte ») ou par `scripts/migrer-noms.mjs` : un contenu ne peut pas être signé
d'un autre nom. Le `displayName` du profil (champ `name` du jeton), modifiable depuis le navigateur, n'est jamais lu
par les règles. Un compte sans revendication `nom` ne publie rien. Les contenus déjà publiés gardent le nom de leur
publication (rien n'est réécrit quand on change de nom).

## `commentaires/{id}` — commentaires Alfamous (versets, lexique, articles, sons)
| Champ | Type | Contenu |
| --- | --- | --- |
| `type` | `'verset'` \| `'lexique'` \| `'article'` \| `'son'` | Ce qui est commenté |
| `cle` | texte | Verset `s:v` (ex. `112:1`), expression du lexique (≤ 200 caractères), identifiant de l'article, ou son (`ḥ`, `ʿ`… : un des 35 identifiants de `src/js/sons-donnees.js`) |
| `auteurUid` | texte \| null | Compte de l'auteur (null pour les commentaires importés de l'ancienne application) |
| `auteurNom` | texte | Nom affiché (signature) |
| `texte` | texte | 1 à 4 000 caractères, texte simple ; vide si le commentaire est masqué ; `lexique` : vide permis (0 à 4 000) = racine « à étudier » (4 déc. 2026) |
| `creeLe` | horodatage serveur | Publication |
| `modifieLe` | horodatage serveur \| null | Dernière modification |
| `nbVersions` | entier | 1 à la création, +1 à chaque modification |
| `masque` | `{ par, parNom, le }` \| null | Masquage par un modérateur |

Lecture publique. Affichage : les plus récents en premier (`where type/cle`, `orderBy creeLe desc`).

### Sous-collections
| Chemin | Contenu | Lecture | Écriture |
| --- | --- | --- | --- |
| `versions/{n}` | `{ texte, le }` : texte de la version n (1 = première) | tous, sauf si le commentaire est masqué (modérateurs) | créée par l'auteur dans le même lot que la modification ; jamais modifiée |
| `prive/texte` | `{ texte }` : texte original d'un commentaire masqué | niveaux 2–3 | créé au masquage, supprimé au démasquage (même lot) |
| `signalements/{uid}` | `{ motif, le }` : un signalement par membre (motif ≤ 500 caractères, facultatif) | niveaux 2–3 | niveau ≥ 1, pas sur son propre commentaire, une seule fois |

### Opérations (toujours en un seul lot)
- **Publier** : créer le document (`nbVersions` 1, dates serveur).
- **Modifier** (auteur, commentaire non masqué) : créer `versions/{nbVersions}` avec l'ancien texte et l'ancienne date, puis mettre à jour `texte`, `modifieLe`, `nbVersions + 1`.
- **Masquer** (niveau ≥ 2) : créer `prive/texte` avec le texte, puis `texte = ''` et `masque = { par, parNom, le }`.
  Tout le monde voit la mention « Commentaire masqué par un modérateur » ; seuls les niveaux 2–3 lisent le texte.
- **Démasquer** (niveau ≥ 2) : remettre `texte` depuis `prive/texte`, `masque = null`, supprimer `prive/texte`.
- **Supprimer définitivement** (niveau 3) : supprimer les sous-collections puis le document.

## `interpretations/{s-v}_{uid}` — interprétations de versets (tafsīr, 4 déc. 2026)
Une interprétation par membre et par verset ; elle couvre **tout** le verset (un commentaire peut n'en couvrir qu'une
partie). Identifiant imposé par les règles : `{sourate}-{verset}_{uid}` (ex. `2-255_abc`) ; un deuxième texte du même
membre sur le même verset est une modification (historique), jamais un second document.
| Champ | Type | Contenu |
| --- | --- | --- |
| `cle` | texte | Verset `s:v` (ex. `112:1`) |
| `auteurUid`, `auteurNom` | texte | Auteur (nom du jeton) |
| `texte` | texte | 1 à 4 000 caractères ; vide si l'interprétation est masquée |
| `creeLe`, `modifieLe` | horodatage serveur \| null | Publication, dernière modification |
| `nbVersions` | entier | 1 à la création, +1 à chaque modification |
| `masque` | `{ par, parNom, le }` \| null | Masquage par un modérateur |

Lecture publique. Sous-collections et opérations **identiques aux commentaires** : `versions/{n}`, `prive/texte`,
`signalements/{uid}` ; publier (avec la limite de fréquence), modifier, masquer, démasquer ; suppression définitive par
l'admin seulement. Requêtes : `where cle ==` (section sous le verset), `where auteurUid ==` (texte d'un membre choisi
dans l'en-tête) ; index simples, aucun index composé.

### `interpretes/{uid}` — annuaire des interprètes
`{ nom, dernier, majLe }` : membres qui ont interprété au moins un verset (catégorie **Alfamous** du menu de l'en-tête).
Lecture publique. Écrit par le membre dans le lot où il publie une interprétation : `dernier` = identifiant de cette
interprétation, qui doit exister après le lot et être la sienne ; `nom` = nom du jeton. Effacé par l'admin seulement.

### Import et export au format tanzil (chantier Tafsir 3)
- **Page Tafsir** : un membre importe ses propres interprétations (`sourate|verset|texte`) avec les mêmes écritures que
  depuis le verset : création (+ `interpretes/{uid}` + `limites/{uid}`) par lots de 20, remplacement (`versions/{n}` +
  nouveau texte) par lots de 5 (les règles lisent 3 documents par remplacement ; 20 au plus par requête).
- **Script** `npm run importer:interpretations` (hors règles) : champ supplémentaire `import` :
  `{ source: 'Fichier-tanzil', fichier, origine: 'classeur'|'article'|'fichier', le }` ; `creeLe` = date de la source
  (midi à Montréal). Auteur sans compte : `auteurUid` = `import-<nom>` (ex. `import-afrukh-ifereles`), signature
  affichée sans lien de profil. Les commentaires tirés des articles sont des `commentaires/imp-r-<s>-<v>-<empreinte>`
  avec `article: { id, slug, titre, url }` (lien « Tiré de l'article … » ; `id` null si l'article n'est pas dans
  l'application, lien vers le blog) et `import: { source: 'Blog-rendus', url, le }`.

### Catégorie Tanzil
Les textes de tanzil.net (fichiers `donnees/traductions/`, jamais commités) sont présentés comme des interprétations de
niveau 1, non vérifiées (catégorie **Tanzil**). Ce ne sont pas des documents Firestore.

## `audios/{langue}_{n}` et `compteursAudio/{langue}` — banque de voix (onglet Sons, docs/SONS.md)
| Champ | Type | Contenu |
| --- | --- | --- |
| `langue` | texte | Code de la langue (`LANGUES_AUDIO` de `src/js/sons-donnees.js` : ar, fr, en, kab…) |
| `n` | nombre | Numéro dans la langue (l'identifiant est `{langue}_{n}`) |
| `son` | texte \| null | Son de la syllabe enregistrée (`ḥ`, `b`…) ; null pour un mot ou un terme |
| `syllabe` | texte | Terme enregistré (≤ 40 caractères) : syllabe ou lettre (`بَ`, `ba`, sous sa forme de base), mot (`بِسْمِ`) ou expression |
| `nature` | texte (facultatif) | `syllabe`, `mot` ou `terme` (absent des enregistrements antérieurs au 2 déc. 2026) |
| `mot` | texte | Champ facultatif (≤ 60 caractères) : pour une syllabe, le mot où on l'entend (« clavier ») ; pour un mot arabe, ses syllabes (`بِ سْ مِ`) |
| `fichier` | texte | Nom du fichier Storage `sons/…` : `{langue}_{n}.webm` (ou `.m4a`, `.ogg`, `.mp3`, `.wav`) |
| `type` | texte | `audio/webm`, `audio/mp4`, `audio/ogg`, `audio/mpeg` ou `audio/wav` (morceaux de l'enregistrement en série) |
| `duree` | nombre | Secondes (≤ 15) |
| `auteurUid`, `auteurNom` | texte | Auteur (nom du jeton) |
| `creeLe` | horodatage | Heure du serveur |

`compteursAudio/{langue}` `{ n }` : dernier numéro donné, augmenté dans la même transaction que la fiche (lisible des
membres connectés seulement). Pas de modification d'une fiche ; suppression par l'auteur ou un modérateur.

## `notes/{id}` — Mes Notes et forum
Une note est **privée** (`publie: false`, lue par son auteur seulement) ; « Publier » en fait un **fil du forum**
(`publie: true`, lu par tous, visiteurs compris).

| Champ | Type | Contenu |
| --- | --- | --- |
| `auteurUid`, `auteurNom` | texte | Compte et signature de l'auteur |
| `titre` | texte | ≤ 140 caractères ; obligatoire pour publier ; vide si le fil est masqué |
| `texte` | texte | 1 à 20 000 caractères ; vide si le fil est masqué. Note riche : le texte sans balises de `html` (filtres, mentions, notifications) |
| `html` | texte, facultatif | Note riche (8 déc. 2026) : texte mis en forme, assaini comme les articles, ≤ 300 000 caractères ; vide si masqué |
| `pieces` | liste, facultative | Pièces jointes `{ nom, chemin, url, type, taille }`, 10 au plus ; vide si masqué |
| `lien` | `{ type, cle }` \| null | `verset` (`112:1`), `racine` ou `lexique` (≤ 200 caractères), ou rien |
| `publie` | booléen | Note privée ou fil publié |
| `creeLe`, `modifieLe` | horodatage serveur | Création, dernière modification |
| `publieLe` | horodatage \| null | Publication |
| `activiteLe` | horodatage | Dernière activité (création, publication, réponse) : tri du forum |
| `nbReponses`, `nbReponsesAutrui` | entier | Réponses (toutes / d'autres membres que l'auteur : bloque la dépublication) |
| `nbVersions` | entier | Historique du fil publié |
| `masque` | `{ par, parNom, le }` \| null | Masquage par un modérateur |

Sous-collections : `versions/{n}` (fil publié : `{ titre, texte, lien, le }`, plus `html` et `pieces` d'une note riche),
`atelier/contexte` (panneau Contexte, 9 déc. 2026 : `{ contexte, majLe }`, lu et écrit par l'auteur seulement, même si la
note est publiée), `prive/texte` (fil masqué : `{ titre, texte }`, plus `html` et `pieces`, niveaux 2–3), `signalements/{uid}`, et
`reponses/{n}` (n = 1, 2, 3…).

Fichiers d'une note riche (Storage) : `notes/{uid}/{id}/images/` (png, jpeg, gif, webp ; réduites à 1600 px ; 5 Mo) et
`notes/{uid}/{id}/fichiers/` (pièces jointes, 10 Mo, ni HTML ni SVG ni script). Lus par l'auteur, par tous si la note est
publiée et non masquée, par les modérateurs ; effacés par l'auteur (retirés de la note, note supprimée) ou l'admin.

### `notes/{id}/reponses/{n}`
`{ auteurUid, auteurNom, texte (≤ 4 000), creeLe, modifieLe, nbVersions, masque }`, avec `versions/`, `prive/texte`,
`signalements/` comme les commentaires. Le numéro `n` vaut `nbReponses + 1` : la réponse et la mise à jour des
compteurs du fil (`nbReponses`, `nbReponsesAutrui`, `activiteLe`) se font dans le même lot, vérifié par les règles.

### Opérations
- **Note privée** : création, modification, suppression libres par l'auteur.
- **Publier** : `publie: true`, `publieLe`, `activiteLe` (titre obligatoire). **Dépublier** : seulement si
  `nbReponsesAutrui == 0`.
- **Modifier un fil publié** : `versions/{nbVersions}` + mise à jour, dans le même lot.
- **Masquer / démasquer** (2+), **supprimer** un fil publié et ses réponses (3).

## Lexique (phase 3)
Pas de collection à part : une **entrée** du lexique est l'ensemble des commentaires `type: 'lexique'` de même `cle`
(mot, racine ou expression). La clé est enregistrée **sans voyelles** (harakat, signes coraniques et tatwīl retirés par
`normaliserCle`, `src/js/lexique-outils.js`), espaces simples, 200 caractères au plus. Créer une entrée = publier sa
première définition. Mêmes règles, mêmes opérations que les commentaires de versets (ci-dessus).

Lecture : la liste (`#/lexique`) lit une fois par visite toutes les définitions (`where type == 'lexique'`, environ 360
documents après l'import) ; la fiche (`#/lexique/<clé>`) lit les définitions de la clé ; l'encadré des résultats et la
fiche d'un mot n'utilisent qu'une requête de comptage. À revoir (document d'index par clé) si le lexique dépasse
quelques milliers de définitions.

## `compteurs/{id}` — journal des clics (chantier 3)
Compteurs publics affichés sur chaque contenu (œil + nombre abrégé : 999, 1,2 k, 3,4 M, 1,2 Md).
`{ type, cle, n, maj }` ; `type` : `verset` · `recherche` · `lexique` · `article` · `fil` · `temoignage` · `biblio` ·
`profil` ; `cle` : `verset:2:255`, `recherche:r:صوم` (requête canonique, minuscules), `lexique:<clé enregistrée>`,
`article:<id>`, `fil:<id>`, `temoignage:<id>`, `biblio:<id>`, `profil:<uid>` ; identifiant du document :
`verset-2-255`, `article-<id>`…, `recherche-` et `lexique-<empreinte SHA-256, 32 car.>`.
**Fermé au navigateur** (règles : rien d'ouvert) : seules les Cloud Functions `clics` (compter et lire, ouverte à
tous, visiteurs anonymes compris) et `palmares` (« Les plus consultés » de la page Statistiques) y accèdent. Ce qui
compte : un verset demandé par sa référence (plage de 10 versets au plus ; ni une sourate entière, ni une page),
dont on ouvre les commentaires ou dont on clique un mot ; une recherche de mots ou de racines qui donne des résultats ;
une entrée du lexique ouverte (si elle a au moins une interprétation) ; un article publié, un fil publié non masqué,
un témoignage non masqué, une ressource publiée de la Biblio, un profil ; chaque commentaire non masqué affiché (verset,
lexique, article : `commentaire:<id>`). L'auteur compte aussi ; une modification enregistrée compte +1 même dans la même
session. Par appel : 10 versets, 40 commentaires et 3 autres objets au plus. Les
listes (articles, forum, lexique, témoignages, Biblio) affichent les compteurs sans rien compter. Une fois par session de navigation (sessionStorage,
`src/js/clics.js`). Palmarès : recherches montrées à partir de 5, sans adresse ni numéro. Index `compteurs
(type, n desc)`. Code : `functions/clics-outils.js`, `src/js/clics-outils.js` ; tests : `tests/clics.test.mjs`.

## `historiques/{uid}` — historique des recherches
`{ recherches: [{ q, t }], majLe }` : 50 recherches au plus (`q` ≤ 200 caractères, `t` en millisecondes), la plus récente
en premier. Lu, écrit et effacé par son seul titulaire (tout compte connecté, même au courriel non vérifié) ; personne
d'autre, modérateurs et admin compris. Le navigateur garde une copie locale ; à la connexion et à chaque recherche
(après 1,5 s), copie locale et document sont fusionnés dans une transaction (`fusionnerHistoriques`). Les visiteurs ont
seulement la copie locale. Pas de limite de fréquence (document privé, réécrit sur place).
Champ facultatif `retirees: [{ q, t }]` (6 déc. 2026, 50 au plus) : recherches retirées une à une (× de la liste, ou
« Effacer » pour toutes), `t` = moment du retrait. Fusionné comme `recherches` ; une recherche dont la date est
antérieure à son retrait est ôtée (`sansRetirees`), pour qu'une autre machine ne la ramène pas ; refaite après, elle
revient. Copie locale : `historique-retirees:<uid|visiteur>`.

## `avancements/{uid}` — étoiles d'iqraʾ
`{ vues: [1…4], score: 0…10 | null, majLe }` : étapes ouvertes et meilleur score d'« Écouter et choisir » (point 3.3,
4 déc. 2026). Mêmes droits que l'historique : lu, écrit et effacé par son seul titulaire. Le navigateur garde une copie
par compte (`sonsApprendre:<uid>`) et une pour le visiteur (`sonsApprendre`) ; à la connexion et après chaque étoile
(1,5 s), copies et document sont fusionnés dans une transaction (`fusionnerAvancements` : étapes réunies, meilleur
score) ; les étoiles gagnées sans compte sur l'appareil rejoignent le compte.

## `journalNiveaux/{id}` — changements de niveau
`{ le, parUid, parNom, cibleUid, cibleNom, cibleCourriel, avant, apres }`, écrit par la Cloud Function
`changerNiveau` ; lu par la Cloud Function `membres` (50 derniers). Fermé à tous les clients (règles par défaut).
La liste des comptes (Firebase Auth) n'est lisible que par la Cloud Function `membres`, réservée aux admins.
Index : `reponses.auteurUid` en portée « groupe de collections » (nombre de réponses par membre).

## `nomsMembres/{uid}` et `nomsHistorique/{uid}` — noms affichés
Maquette : `docs/maquettes/mon-compte.html` (validée le 29 nov. 2026). Écrits seulement par la Cloud Function
`changerNom` (et `scripts/migrer-noms.mjs`) ; aucune page n'y écrit.

| Chemin | Contenu | Lecture |
| --- | --- | --- |
| `nomsMembres/{uid}` | `{ nom, cle, anciennes }` : nom actuel, clé de comparaison (sans majuscules, accents ni espaces superflues), clés des noms précédents | membres connectés (unicité des noms ; l'annuaire des mentions est maintenant `profils`) |
| `nomsHistorique/{uid}` | `{ nom, depuis, anciens: [{ nom, jusqua }] }` : `depuis` = dernier changement (null = jamais changé) | le membre lui-même, admins |

Un nom est **unique** : refusé si un autre compte le porte ou l'a porté (même clé). **Un changement tous les
30 jours** (le premier nom, à l'inscription ou à la migration, ne compte pas). L'onglet Membres affiche les noms
précédents et le journal des changements de nom (Cloud Function `membres`).

## `recitationsPerso/{uid}` — Ma récitation (privé)
Maquette : `docs/maquettes/recitation.html` (validée le 7 déc. 2026) ; voir `docs/LECTURE-AUDIO.md` § 7.

| Champ | Contenu |
| --- | --- |
| `lien` | modèle d'adresse du lien personnel (`https://…/{SSS}{VVV}.mp3`), `''` = aucun |
| `appareils` | `{ idAppareil: { nom, versets, le } }` : sur quels appareils une récitation est réglée (jamais les fichiers) ; 20 au plus |
| `majLe` | heure du serveur |

Lu et écrit par le membre seul (courriel vérifié, non bloqué) ; personne d'autre, admins compris. Les fichiers
« sur cet appareil » restent dans le navigateur (IndexedDB `alfamous-recitation`) et ne sont jamais envoyés.
La permission EveryAyah est une revendication du jeton (`everyayah: true`), posée par la Cloud Function
`changerEveryayah` (admins), inscrite dans `journalNiveaux` (`permission: 'everyayah'`).

## `profils/{uid}` — profil public « Qui suis-je »
Décision du 30 nov. 2026 : visible par tous ; courriel et mot de passe seulement dans « Mon compte ». Route `#/profil/<uid>`
(l'uid ne change jamais, le nom peut changer), ouverte par une mention `@Nom` ou par la signature d'un contenu.

| Champ | Type | Contenu | Écrit par |
| --- | --- | --- | --- |
| `nom`, `cle` | texte | Nom affiché actuel et sa clé (comme `nomsMembres`) | serveur (`changerNom`, `migrer-noms`) |
| `inscritLe` | horodatage | Création du compte (« Membre depuis ») | serveur, à la création du profil |
| `presentation` | texte | « Qui suis-je », 0 à 3 000 caractères, texte simple (renvois et mentions) | le titulaire (niveau ≥ 1) |
| `majLe` | horodatage \| null | Dernière écriture de la présentation (heure du serveur) | titulaire ou modérateur |
| `efface` | `{ par, parNom, le }` \| null | Présentation effacée par un modérateur ; remis à null quand le titulaire réécrit | modérateur (niveau ≥ 2) |

Lecture publique, liste comprise : c'est aussi l'**annuaire des mentions** (`src/js/mentions.js`), chargé pour tous
les lecteurs afin que `@Nom` devienne un lien. Aucune création ni suppression par une page. Les contributions
affichées sur le profil sont lues dans les collections publiques (commentaires, fils publiés, articles publiés) ;
index `commentaires (auteurUid, creeLe desc)`, `notes (auteurUid, publie, publieLe desc)`,
`articles (auteurUid, statut, publieLe desc)`. Les témoignages ne sont pas listés (anonymat). Tests :
`tests/regles/profils.test.mjs`.

## `limites/{uid}` — limite de fréquence
`{ debut, n, dernier }` : début de la fenêtre d'une heure, nombre de publications, dernière publication.
Chaque publication d'un membre (commentaire, note, réponse, signalement) écrit ce document dans le même lot :
`n + 1` dans la fenêtre (20 au plus), ou nouvelle fenêtre (`n = 1`) une heure après `debut`. Lu par son seul titulaire.
Modérateurs et admin exemptés.

## Notifications (cloche, page `#/notifications`, 8 déc. 2026)
Maquette validée : `docs/maquettes/notifications.html`. Écrites par les Cloud Functions de `functions/notifs.js`
(déclencheurs Firestore sur commentaires, interprétations, notes et réponses, messages et réponses, témoignages,
articles, profils), jamais par une page.

`notifications/{uid}/recues/{id}` — une notification. Id `type~source` (`/` remplacé par `~`), ou `reponse~<fil>` pour
regrouper les réponses d'un même fil (« 3 nouvelles réponses… »).

| Champ | Type | Contenu |
| --- | --- | --- |
| `type` | texte | `mention`, `reponse`, `commentaire`, `interpretation` |
| `deUid`, `deNom` | texte | Auteur de l'action (« Un membre » pour un message anonyme) |
| `phrase`, `extrait` | texte | Phrase affichée ; extrait sans balises, 140 caractères au plus |
| `lien` | texte | Adresse dans l'application (`#/tafsir/2:255`, `#/notes/…`) |
| `source` | texte | Chemin du document à l'origine (pour retirer la notification s'il est supprimé) |
| `prive` | booléen | Message privé : aucun extrait envoyé à l'appareil |
| `nb` | nombre | Réponses regroupées |
| `lu` | booléen | Seul champ que le titulaire peut changer |
| `creeLe` | horodatage | Effacée après 30 jours (`menageNotifs`, chaque jour à 4 h) |

`notifications/{uid}/appareils/{id}` — abonnement Web Push d'un appareil (`endpoint` https, `cles {p256dh, auth}`,
`nom`, `creeLe`) ; id = empreinte SHA-256 de l'endpoint. Créé et supprimé par le titulaire (niveau ≥ 1) ; supprimé par
le serveur quand le service de push répond 404 ou 410. Clés VAPID : publique dans `src/js/push-cles.js`, privée dans
Secret Manager (secret `VAPID`, JSON `{publique, privee}`), jamais dans Git.

`reglagesNotifs/{uid}` — `{ mention, reponse, commentaire, interpretation, tout }` (booléens ; par défaut tout vrai
sauf `interpretation`, `tout` = tout couper). Lu et écrit par le titulaire seul.

`limitesNotifs/{uid}` — serveur seul : 10 mentions au plus par texte, 30 notifications par heure et par auteur.
Tests : `tests/notifications.test.mjs`, `tests/regles/notifications.test.mjs`.

## Commentaires importés (phase 4)
Écrits par `npm run importer` (script admin, hors règles) dans `commentaires/`, avec la même forme que ceux du site,
plus un champ `import` : `{ source: 'Lexique-Coran', origine, ordre, dateBrute, dateEstimee, le }` (`origine` = verset
`s:v` ou clé du lexique telle qu'écrite dans le classeur, avec voyelles). Identifiants stables : `imp-v-<s>-<v>-<ordre>`
et `imp-l-<empreinte de la clé d'origine>-<ordre>`. `creeLe` = date de la signature (heure de Montréal), ou 1er janvier
2024 si elle manque (`dateEstimee: true`). `auteurUid` = compte de l'auteur pour Amha Nathali, sinon null.
Le champ `import` n'est jamais modifié : les règles (modification, masquage) ne contrôlent que les champs changés.

## Articles (onglet Articles, docs/ARTICLES.md)
Rédacteurs = niveau ≥ 2 ; un modérateur modifie ses articles, l'admin tous. Règles : `firestore.rules`,
`storage.rules` ; tests : `tests/regles/articles.test.mjs`.

### `articles/{id}` — partie publique
`{ titre, slug, famille, libelles, resume, image, corps, statut, auteurUid, auteurNom, creeLe, modifieLe, publieLe,
republieLe, versets, sourates, racines, lexique, sources, liens, nbVersions }` (+ `import` pour les articles importés
de Blogger, écrit par le script). `statut` : `brouillon` (jamais publié) · `publie` · `retire`. `famille` : `racines`,
`critiques`, `identite`, `reflexions`. Limites : titre 200, résumé 500, 10 libellés, corps 300 000 caractères,
300 versets. Lecture : tous si publié, rédacteurs sinon (les listes publiques filtrent `statut == 'publie'`).

Opérations (en un seul lot, sauf la création) :
- **Créer** (niveau ≥ 2) : brouillon sans adresse, `nbVersions` 0, **puis** `atelier/brouillon` dans une seconde
  requête (dans un même lot, les deux règles dépassent la limite de 1 000 expressions par requête de Firestore ;
  l'éditeur recrée l'atelier s'il manque).
- **Brouillon jamais publié** : contenu du document public modifiable par son auteur (liste des rédacteurs).
- **Enregistrer une version** : `versions/{n}` (`publiee: false`) + `nbVersions + 1`.
- **Première publication** : contenu + `statut: 'publie'`, `slug`, `publieLe` + `versions/{n}` (`publiee: true`,
  même titre et texte) + `slugs/{slug}` (`{ article }`).
- **Publier les modifications** ou republier un article retiré : contenu + `republieLe` + `versions/{n}` ; l'adresse
  ne change plus. Un article publié n'est jamais modifié en direct.
- **Retirer** : `statut: 'retire'`. **Supprimer** : admin.

### `articles/{id}/atelier/brouillon` — version de travail (privée)
`{ titre, famille, libelles, resume, image, corps, contexte, majLe, majPar }` ; `contexte` = panneau Contexte (objet
libre : versets `{ ref, note, cite }`, racines, lexique, fichiers, sources, fils, notes, vérification, définition
proposée, recherches, articles liés). Lu par les rédacteurs, écrit par l'auteur ou l'admin.

### `articles/{id}/versions/{n}` — historique
`{ titre, corps, resume, famille, libelles, le, parUid, parNom, publiee }`, n = 1, 2, 3… ; lu par les rédacteurs ;
jamais modifié (supprimé par l'admin avec l'article). Une version `publiee` est identique à ce qui est mis en ligne.

### `slugs/{slug}` — adresses réservées
`{ article }`, créé à la première publication, jamais modifié ni réattribué. Lecture publique.

### Commentaires et forum
Commentaires d'articles : `commentaires/{id}` avec `type: 'article'`, `cle` = identifiant de l'article (publié).
Fil du forum lié à un article : `lien: { type: 'article', cle }`.

### Storage
- `articles/{id}/images/{fichier}` : lecture publique ; envoi par l'auteur de l'article ou l'admin ; PNG, JPEG, GIF,
  WebP (pas de SVG), 5 Mo au plus.
- `articles/{id}/fichiers/{fichier}` : lus par les rédacteurs ; envoyés par l'auteur ou l'admin ; 25 Mo au plus.
- L'auteur est lu dans Firestore par les règles Storage (`firestore.get`) : au premier déploiement, accepter le rôle
  « Firebase Rules Firestore Service Agent » proposé par la CLI.

Index : `firestore.indexes.json` (statut + publieLe ; famille ; libellés, sourates, versets, racines, lexique en
`array-contains` ; statut + modifieLe).

## Témoignages (onglet Témoignages)
Publiés tout de suite par un membre (niveau ≥ 1), lus par tous. Règles : `firestore.rules` ; tests :
`tests/regles/temoignages.test.mjs`.

### `temoignages/{id}` — partie publique
| Champ | Type | Contenu |
| --- | --- | --- |
| `titre` | texte | 1 à 200 caractères ; vide si masqué |
| `texte` | texte | 40 à 20 000 caractères, texte simple (ligne vide = paragraphe) ; vide si masqué |
| `anonyme` | booléen | Case « Masquer mon nom (publier en Anonyme) » |
| `auteurUid`, `auteurNom` | texte \| null | Compte et nom de l'auteur ; **`null` et `''` si anonyme** (le document est public : l'uid permettrait de retrouver la personne par ses commentaires) |
| `creeLe`, `modifieLe` | horodatage | Publication, dernière modification (`null` au départ) |
| `nbVersions` | entier | 1 à la création, +1 à chaque modification |
| `masque` | `{ par, parNom, le }` \| null | Masquage par un modérateur |
| `import` | objet | Témoignages importés seulement : `{ source: 'alfamous-amha', ancienId, publieLe, le }` |

Sous-collections :
| Chemin | Contenu | Lecture | Écriture |
| --- | --- | --- | --- |
| `prive/auteur` | `{ auteurUid, auteurNom }` : auteur réel, même anonyme | l'auteur lui-même, l'admin | créé dans le même lot que le témoignage, jamais ajouté à un témoignage existant |
| `versions/{n}` | `{ titre, texte, le }` (sans nom : l'anonymat est gardé) | tous, sauf témoignage masqué (2+) | l'auteur, dans le lot de la modification |
| `prive/texte` | `{ titre, texte }` d'un témoignage masqué | niveaux 2–3 | au masquage / démasquage |

Opérations (en un seul lot) :
- **Publier** : document + `prive/auteur` + `limites/{uid}`.
- **Modifier** (auteur réel d'après `prive/auteur`, témoignage non masqué) : `versions/{nbVersions}` + titre, texte,
  case anonyme (et donc `auteurUid`/`auteurNom`), `modifieLe`, `nbVersions + 1`.
- **Masquer / démasquer** (2+) : comme les fils du forum. **Supprimer** : admin (sous-collections comprises).
- **Retirer** (auteur réel, témoignage non masqué) : suppression définitive, dans un même lot, de `versions/{n}`, de
  `prive/auteur` et du témoignage ; les règles refusent un retrait partiel (ni `prive/auteur` ni l'historique seuls).

Import : `npm run importer:temoignages` lit publiquement l'ancienne collection `alfamous-amha/temoignages` (jamais
modifiée) ; approuvés seulement ; identifiants stables `imp-t-<ancien id>` ; courriel jamais recopié ; `prive/auteur`
relié au compte de l'auteur pour « Amha », sinon `auteurUid: null` (non modifiable depuis le site).

## Contact : messagerie d'Alfamous (onglet Contact)
Aucun courriel n'est envoyé : les messages et leurs réponses restent dans l'application, comme au forum. Maquette :
`docs/maquettes/contact-messagerie.html` ; règles : `firestore.rules` ; tests : `tests/regles/messages.test.mjs`,
`tests/messages.test.mjs` (`src/js/messages-outils.js`). Écritures depuis le navigateur (aucune Cloud Function).

### `messages/{id}`
| Champ | Type | Contenu |
| --- | --- | --- |
| `a` | entier 0–3 | Public (« À ») : 0 tous les visiteurs, 1 membres connectés, 2 modérateurs (et admin), 3 admin. Lecture : niveau ≥ `a`, ou l'auteur |
| `anonyme` | booléen | Anonyme : `a` vaut 0, `auteurUid` null, `auteurNom` vide ; auteur réel dans `auteurMessage/{uid}` |
| `auteurUid`, `auteurNom` | texte \| null | Auteur signé (nom du compte) |
| `objet`, `texte` | texte | 140 et 8 000 caractères au plus ; vides si masqué (original dans `prive/texte`) |
| `creeLe`, `modifieLe`, `activiteLe` | horodatage | Envoi, dernière modification, dernière activité (envoi ou nouvelle réponse : rend le message non lu) |
| `nbReponses`, `nbReponsesAutrui` | entier | Réponses présentes ; réponses d'un autre que l'auteur (onglet Réception) |
| `numDerniere` | entier | Numéro de la dernière réponse écrite (ne diminue jamais) : seule elle est modifiable par son auteur |
| `retiree` | texte \| null | Numéro de la dernière réponse supprimée (preuve, pour les règles, que les compteurs suivent une suppression) |
| `nbSignalements` | entier | Signalements non examinés (onglet Signalés des modérateurs) |
| `masque` | objet \| null | `{ par, parNom, le }` si un modérateur l'a masqué |

Sous-collections :
- `reponsesMessage/{n}` (n = 1, 2, 3…) : `{ auteurUid, auteurNom, anonyme, parAuteur, texte, creeLe, modifieLe, masque }` ;
  même public que le message ; `anonyme` seulement pour l'auteur d'un message anonyme (« Anonyme (auteur du message) ») ;
  `prive/texte` si masquée. Nom distinct de `reponses` (forum), compté pour les membres par la page Membres.
- `auteurMessage/{uid}` : `{ uid, nom }`, auteur réel d'un message anonyme, créé avec le message ; lu par lui seul (requête
  de groupe « Envois ») et par l'admin.
- `signalements/{uid}` (le message) ou `signalements/{uid}_{n}` (la réponse n) : `{ cible, motif, le }` ; lus par les
  niveaux 2–3, effacés quand ils sont examinés.
- `prive/texte` : `{ objet, texte }` d'un message masqué (niveaux 2–3).

### `brouillonsMessages/{id}` et `lus/{uid}`
| Chemin | Contenu |
| --- | --- |
| `brouillonsMessages/{id}` | `{ auteurUid, anonyme, a, objet, texte, modifieLe }`, privé à son auteur ; « Envoyer » crée le message et efface le brouillon dans le même lot |
| `lus/{uid}` | `{ depuis, vus: { idMessage: date } }`, privé : `depuis` = première visite ou « Tout marquer comme lu » (les messages plus anciens comptent comme lus) ; `vus` = dernière ouverture de chaque message |

Anciennes collections (Contact par courriel et infolettre, jusqu'au 29 nov. 2026) : `contact` est converti en `messages`
(public « Modérateurs ») et `abonnes`, `infolettre`, `envoisInfolettre`, `limitesContact`, `courrielsEssai` sont
effacés par `scripts/migrer-contact.mjs`.

## Biblio (onglet Biblio)
Ressources gratuites et légales (articles, livres, audio, vidéos, sites) utiles à la recherche coranique. Un membre
(niveau ≥ 1) propose ; un modérateur (≥ 2) publie, refuse avec motif ou masque ; l'admin supprime. Maquette :
`docs/maquettes/biblio.html` ; règles : `firestore.rules` ; tests : `tests/regles/biblio.test.mjs`,
`tests/biblio.test.mjs` (`src/js/biblio-outils.js`).

### `biblio/{id}`
| Champ | Type | Contenu |
| --- | --- | --- |
| `titre` | texte | 1 à 200 caractères |
| `type` | texte | `article`, `livre`, `audio`, `video`, `site` |
| `auteurs`, `annee` | texte | facultatifs (200 et 20 caractères au plus) |
| `langue` | texte | `fr`, `en`, `ar`, `ber` (tamazight), `autre` |
| `url` | texte | `https://…`, 1 000 caractères au plus |
| `resume` | texte | **300** à 3 000 caractères : de quoi ça traite, ce que ça apporte, ses limites |
| `utilite` | texte | « Pourquoi c'est utile à la recherche coranique », facultatif (1 000 au plus) |
| `liens` | liste | 20 au plus : `2:153` (verset), `r:صبر` (racine), `l:clé` (entrée du lexique) |
| `gratuit` | booléen | Attestation « accès gratuit et légal » : toujours `true` |
| `statut` | texte | `proposee`, `publiee`, `refusee`, `masquee` |
| `motifRefus` | texte | Motif d'un refus (obligatoire) ou d'un masquage (facultatif) ; `''` sinon |
| `proposeParUid`, `proposeParNom` | texte | Compte et nom (du jeton) de la personne qui propose |
| `valideParNom`, `valideLe` | texte, horodatage | Dernière décision d'un modérateur (publier, refuser, masquer) |
| `creeLe`, `modifieLe` | horodatage | Proposition, dernière modification (`null` au départ) |
| `nbVersions` | entier | 1 à la création, +1 à chaque modification |

Sous-collections :
| Chemin | Contenu | Lecture | Écriture |
| --- | --- | --- | --- |
| `versions/{n}` | contenu de la version n (`titre` … `liens`) et `le` | comme la fiche | dans le lot de la modification |
| `signalements/{uid}` | `{ nom, le }` : lien mort signalé | modérateurs, et son auteur | un par membre, fiche publiée ; effacés par les modérateurs |

Lecture : une fiche publiée est lue par tous ; une fiche proposée, refusée ou masquée seulement par la personne qui
l'a proposée et par les modérateurs. Requêtes du site : `statut == 'publiee'`, `proposeParUid == <moi>`, et pour les
modérateurs `statut == 'proposee'` / `'masquee'` (tri dans le navigateur : aucun index composite).

Opérations :
- **Proposer** : fiche (`statut: 'proposee'`) + `limites/{uid}` en un lot.
- **Modifier** : `versions/{nbVersions}` + nouveau contenu, `modifieLe`, `nbVersions + 1`, en un lot. La personne qui
  propose modifie sa fiche tant qu'elle est proposée ou refusée (une fiche refusée redevient « proposee », motif
  effacé) ; un modérateur modifie toute fiche (contenu seulement).
- **Décider** (2+) : `statut`, `motifRefus`, `valideParNom`, `valideLe` : publier (proposée ou masquée), refuser
  avec motif (proposée), masquer (publiée).
- **Retirer sa proposition** (proposée ou refusée) ou **supprimer** (admin) : la fiche et son historique, en un lot.
- **Articles** : « + Depuis Biblio » (panneau Contexte) ajoute une source `{ titre, url, note, publique, biblio, resume }` ;
  le résumé passe dans le Dossier pour Claude, jamais dans le document public de l'article.
