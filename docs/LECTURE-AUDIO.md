# Écouter et suivre la lecture — cadrage (25 nov. 2026)

Chantier : reprendre de l'ancienne application la fonction « écouter et suivre la lecture », avec une interface
adaptée à Alfamous1. Branche `lecture/ecouter-suivre`. Maquette : `docs/maquettes/lecteur.html`.
Le 25 nov., l'auteur a demandé de coder l'essentiel (§ 4) avec EveryAyah sur `alfamous-essai` : c'est fait sur cette
branche (voir CHANGELOG). Rien n'est fusionné ni déployé.

## 1. Ce que fait l'ancienne application (lecture seule, dépôt `amhanathali/alfamous`)

Deux fonctions distinctes, qui ne se parlent pas :

| Fonction | Code | Ce qu'elle fait | Limites |
| --- | --- | --- | --- |
| Récitation de Saad al-Ghamidi | `public/jsZC/Ghamidi.js` : `lireAudio` → `playSurah` ; liens `lienAudioFb` dans `fTabNomSouraNombreVersets.js` | un mp3 par sourate (114 liens vers Storage d'`alfamous-amha`, dossier `MesDonnes/Coran`, jeton dans chaque lien) ; enchaîne avec la sourate suivante (114 → 1) ; option boucle sur la sourate | commence toujours au début de la sourate ; aucun repère par verset, donc ni départ en 3.14 ni surlignage |
| « Suivre la lecture » | `Ghamidi.js` : `litAfficheVerset`, `lireCoranPopup` ; appelé depuis `pageWarshJpg.js` | synthèse vocale du navigateur (`speechSynthesis`, voix `ar-SA`), verset par verset, surlignage mot à mot (`onboundary`, avec repli par blocs), enchaînement automatique, pause/reprise | ce n'est pas la voix de Ghamidi ; qualité selon l'appareil ; l'orthographe coranique (ٱ, ـٰ, petites lettres) est mal lue |

Les données d'Alfamous1 sont numérotées comme Hafs (6 236 versets, basmala = 1:1, 286 versets en 2), comme la
récitation de Ghamidi : un audio par verset s'aligne donc sans conversion.

## 2. Décisions de l'auteur (25 nov.)

1. **Source audio** : un audio par verset maintenant (option A) ; la synthèse vocale avec suivi mot à mot (option C)
   pourra être ajoutée plus tard comme option. Les repères temps/verset sur les mp3 actuels (option B) sont écartés
   pour l'instant (6 236 repères à produire ; dépendance envers `alfamous-amha`).
2. **Verset hors de la page** : en lecture d'une sourate ou d'une page, la page ouvre la sourate suivie (fin de
   sourate → sourate suivante) ; depuis des résultats de recherche, la liste reste à l'écran et la fenêtre affiche le
   verset avec « Aller au verset ».
3. **Vitesses** : 0,75 · 1 · 1,25 · 1,5 (hauteur de la voix conservée).
4. **Récitateur pour l'essai** : Muhammad Ayyoub, récitateur du complexe du roi Fahd, lu sur EveryAyah
   (`Muhammad_Ayyoub_128kbps`), car les fichiers du Complexe ne sont plus téléchargeables (§ 3 bis). Mêmes voix,
   mais EveryAyah ne cite pas le Complexe comme source : son autorisation écrite ne couvre pas forcément ces
   fichiers. Pour la production : fichiers du Complexe quand ils reviendront, ou confirmation écrite du Complexe.

## 3. Source audio retenue (option A)

- Première idée : Saad al-Ghamidi (EveryAyah, `Ghamadi_40kbps`, seul débit disponible). Remplacé le 25 nov. par
  Muhammad Ayyoub (`Muhammad_Ayyoub_128kbps`, décision 4). Fichiers `SSSVVV.mp3` (ex. `003014.mp3`).
- **Lue sur place** : rien n'est copié dans le dépôt ni dans Storage, rien n'est déplacé d'`alfamous-amha`.
- **Droits** : la page d'EveryAyah n'affiche aucune licence. À vérifier par l'auteur avant la mise en production
  (contact EveryAyah, ou autre source dont la licence est connue). La source est isolée dans une seule fonction
  (`urlAudio(s, v)` de `lecteur-outils.js`) : changer de source ou de récitateur ne touche pas au lecteur.
- Pas de règle Firestore ni Storage à modifier. Le site n'a pas de Content-Security-Policy : l'audio externe est
  permis sans changer `firebase.json`.

## 3 bis. Sources de récitations humaines verset par verset (recherche du 25 nov.)

| Source | Droits constatés |
| --- | --- |
| Complexe du roi Fahd (qurancomplex.gov.sa) | Seule autorisation écrite trouvée : usage général gratuit dans les applications et sites, sans attribution exigée (page « Audios », archive du 3 sept. 2025). **Mais** le site refait annonce les récitations « bientôt » (قريباً التلاوات الصوتية) : anciennes pages en 404, serveur `download.qurancomplex.gov.sa` sans réponse le 25 nov. L'archive listait 5 récitateurs Hafs avec un paquet verset par verset : Mohammed Ayyoub (916,75 Mo), Ali Al-Huthaify (803,55 Mo), Maher Al-Muaiqly (724,25 Mo), Ibrahim Al-Akhdar (1,18 Go), Khalid Al-Muhanna (1,04 Go). **Ghamidi n'y figure pas.** |
| EveryAyah | Aucune licence affichée. Source de presque tous les autres sites (AlQuran.cloud, Tanzil, Ayat de l'université du roi Saoud). |
| AlQuran.cloud (cdn.islamic.network) | Récitations « propriété des récitateurs » ; écoute, intégration et téléchargement admis pour un usage personnel et éducatif ; fichiers venus d'EveryAyah. |
| Quran Foundation (Quran.com) | Licence de développeur, mais API avec identifiants secrets côté serveur (Cloud Function à prévoir) ; horaires mot à mot disponibles. |

## 4. Périmètre essentiel (codé après acceptation de la maquette)

1. **Bouton « écouter »** rond, juste à droite de la référence de chaque verset (`carteVerset` dans `app.js`) ;
   nom accessible « Écouter à partir du verset 3:14 » ; zone de toucher de 44 px.
2. **Lecture continue** : verset suivant à la fin de chaque verset, y compris d'une sourate à l'autre (114:6 = fin) ;
   le verset en cours est encadré et surligné ; la page défile pour le garder visible au-dessus de la fenêtre ;
   le verset suivant est préchargé pour réduire le silence entre deux versets.
3. **Fenêtre de lecture** flottante (carte en bas à droite sur ordinateur, panneau en bas sur iPhone) :
   référence et sourate, texte arabe et translittération du verset (copiés des données), lecture/pause,
   précédent/suivant, vitesse, réduire (pastille ⏯ + référence), fermer (= arrêt). Elle reste ouverte quand on
   change d'onglet (Lecture, Articles, Forum…).
4. **« Reprendre à »** : champ dans la fenêtre, analysé par `analyserRequete` de `recherche.js` (la même fonction,
   pas une copie) : `p3` / `p 3` / `page 3` → premier verset de la page 3 ; `3` → 3:1 ; `3.14` ou `3:14` → 3:14 ;
   `2:1-5` → 2:1 (la plage elle-même viendra avec « répéter ») ; tout autre texte est refusé avec un message.
5. **Accessibilité et iPhone de base** : boutons étiquetés, ordre de tabulation, Échap réduit la fenêtre, annonce
   discrète du verset en cours au lecteur d'écran (`aria-live="polite"`), champ à 16 px, lecture lancée par un geste
   (exigence de Safari), `playsinline`.
6. **Erreurs** : fichier introuvable ou réseau coupé → message dans la fenêtre et lecture en pause (pas de saut
   silencieux au verset suivant).

## 5. Plus tard (sur accord de l'auteur)

| Proposition | Intérêt | Remarque |
| --- | --- | --- |
| Répéter un verset ou une plage (`2:1-5`, n fois) | mémorisation, étude | l'analyse de `2:1-5` existe déjà |
| Minuterie d'arrêt (15, 30, 60 min, fin de sourate) | écoute du soir | |
| Raccourcis clavier globaux (espace, ← →) | ordinateur | à éviter quand on écrit dans un champ |
| Reprise à la dernière position | confort | `localStorage`, rien dans Firestore |
| Écran verrouillé et commandes de l'iPhone (Media Session) | iPhone | l'enchaînement de fichiers peut être freiné par iOS écran verrouillé ; à essayer sur un vrai iPhone |
| Mise en cache hors ligne d'une sourate | voyage | service worker, poids à surveiller |
| Interface en arabe, de droite à gauche | lecteurs arabophones | à faire pour toute l'application, pas seulement la fenêtre |
| Synthèse vocale avec suivi mot à mot (option C) | suivre mot par mot | à partir de la logique de `Ghamidi.js` (lecture seule) |
| Choix du récitateur | goût | une ligne par récitateur dans `urlAudio` |

## 6. Fichiers

| Fichier | Rôle |
| --- | --- |
| `src/js/lecteur-outils.js` (nouveau) | fonctions pures : point de départ d'une saisie, verset suivant/précédent, fin du texte, URL audio, vitesses |
| `src/js/lecteur.js` (nouveau) | fenêtre, élément `<audio>`, enchaînement, suivi dans la page |
| `src/js/app.js` | bouton dans `carteVerset`, suivi (sourate suivante) |
| `src/index.html`, `src/css/app.css` | fenêtre et styles (thèmes clair et sombre) |
| `tests/lecteur.test.mjs` (nouveau) | analyse de saisie, enchaînement, changement de sourate, arrêt (lecteur avec un faux audio) |
| `CHANGELOG.md` | entrée « Ajouté — écouter et suivre la lecture » |

Données coraniques : les versets affichés viennent de `donnees/texte/*.json` ; `fTabVersets1.js` et
`fTabLexique1.js` ne sont ni lus ni modifiés.

## 7. EveryAyah sur permission et « Ma récitation » (7 déc. 2026)

Maquette : `docs/maquettes/recitation.html`, validée par l'auteur le 7 déc. 2026 (« OK pour tout »). Révision de
l'auteur du 7 déc. (8 h 30 et 8 h 36, boîte de dépôt Notion) : EveryAyah est gardé, mais seulement pour les membres qui
en ont la permission ; chacun peut indiquer sa propre récitation ; les visiteurs n'écoutent pas.

| Qui | Ce qui est lu |
| --- | --- |
| Visiteur non connecté | rien : message de l'auteur, « Créez un compte pour indiquer votre propre récitation. » |
| Membre autorisé (case EveryAyah de Membres) | EveryAyah quand le réseau est là ; sinon (ou si un verset échoue) sa récitation |
| Autre membre | sa récitation : cet appareil, puis son lien personnel ; sans récitation : message de l'auteur |

- **Permission** : revendication `everyayah: true` du jeton, posée par la Cloud Function `changerEveryayah` (admins) ;
  prise en compte au rechargement de la page du membre. Elle n'empêche personne d'aller soi-même sur everyayah.com :
  elle fait qu'Alfamous ne diffuse pas la récitation à qui n'est pas autorisé.
- **Sur cet appareil** (`src/js/recitation-appareil.js`) : ordinateur avec Chrome ou Edge → dossier ou zip lu sur place
  (poignée gardée dans IndexedDB, accès redemandé une fois par session au clic sur écouter) ; ailleurs (iPhone, iPad,
  Firefox, Safari) → fichiers copiés dans IndexedDB (`alfamous-recitation`), `navigator.storage.persist()` demandé.
  Safari n'a pas `showDirectoryPicker` : pas d'accès durable à un dossier sur iPhone ; le **zip** est le plus simple
  (l'application lit sa table et extrait un fichier à la fois, jamais tout en mémoire). Retirer l'application de
  l'écran d'accueil ou manquer de place peut effacer la copie : refaire le réglage.
- **Noms reconnus** : `SSSVVV.mp3` (EveryAyah), `S_V.mp3`, `S-V.mp3`, dans tout sous-dossier ; `SSS.mp3` = toute la
  sourate (lecture sans suivi verset par verset, puis sourate suivante). `SSS000.mp3` ignoré (la basmala est 1:1).
  `000_checksum.md5` : vérification facultative (MD5 calculé dans le navigateur, lent sur iPhone).
- **Lien personnel** : modèle avec `{SSS}{VVV}` ou `{S}{V}`, `https` seulement ; Google Drive refusé (adresses sans
  rapport avec le nom des fichiers). Gardé dans `recitationsPerso/{uid}` (privé) et sur l'appareil.
- **Lecture** (`lecteur-outils.js`) : la source est recalculée à chaque verset (`recitation-source.js`) ; une adresse
  qui arrive après une attente (fichiers de l'appareil) est jouée sur un élément audio débloqué dans le geste par un son
  vide (Safari) ; échec d'un verset → source suivante (« EveryAyah ne répond pas : lecture depuis votre récitation »).
- Le retrait complet d'EveryAyah (point 5 du prompt d'origine) est **annulé** par la révision de l'auteur.
