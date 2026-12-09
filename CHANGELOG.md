# Journal des changements

## [Non publié]
### Ajouté — éditeur unique, étapes 3 et 4 (branche `editeur/notes-articles`, 9 déc. 2026)
- Notes et Articles sur un même module, `src/js/editeur-riche.js` : même barre, même collage (images réduites, fichiers
  joints ; dans un article, un fichier va au contexte), même assainissement.
- ↶ ↷ (Ctrl+Z, Ctrl+Y) : un seul historique pour la barre et le clavier à l'écran ; il suit frappe, collage, verset,
  image, import, mode HTML. 🗑 et 📋 agissent sur ce qui est affiché. @ propose les membres dans ces éditeurs aussi.
- Articles : la barre Copier / Effacer posée sous le code HTML caché est retirée ; ampoule d'aide ajoutée.
- L'ampoule et le clavier ont leur propre ligne : jamais par-dessus le texte. Téléphone : barre sur une ligne qui défile ; éditeur à la largeur de l'écran.
- Des blocs collés ou insérés coupent le paragraphe au curseur (avant : après le paragraphe, ou imbriqués).
- Notes : copie de secours sur l'appareil ; panneau **Contexte** (versets, racines, lexique, sources, vérification,
  recherches) dans `notes/{id}/atelier/contexte`, lu par l'auteur seulement même si la note est publiée ;
  **Dossier pour Claude** ; **Transformer en article** (niveau 2 et plus ; images et pièces recopiées, note intacte).
- Essai de bout en bout `editeur-riche` ; règles testées.

### Modifié — champs de saisie plus visibles ; clavier à l'écran (branche `clavier/champs-contrastes`, 9 déc. 2026)
- Demande de l'auteur : les champs se distinguaient mal de la page. Tous (texte, listes déroulantes, éditeurs) ont
  maintenant un bord de 2 px contrasté (3:1 au moins, clair et sombre), un fond propre et un halo quand on écrit ; bord
  en pointillé si le champ est verrouillé. Une seule règle, à la fin de `app.css` (`--champ-fond`, `--champ-bord`).
- Clavier, barre du haut : ↶ annuler, ↷ rétablir, 🗑 effacer tout le champ (↶ le remet), dans tous les champs. Champ de
  l'éditeur commun : le même historique que sa barre ; Notes et Articles : celui du navigateur ; un filtre redessiné à
  chaque frappe garde son historique.
- « : » et « @ » dans la rangée du bas, donc dans toutes les pages du clavier.
- Chiffres arabes retirés du clavier (remplacés par $ ` – — ’ “ ” ° € § × ÷) ; tapés ou collés depuis ailleurs (٠-٩ et
  ۰-۹), ils deviennent 0-9 (`src/js/chiffres.js`), sauf dans les mots de passe, le code HTML et le dossier pour Claude.
- Aide à jour ; tests unitaires (clavier) et essai de bout en bout `clavier-outils`.

### Ajouté — Versets : interpréter un verset trouvé par le filtre (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Demande de l'auteur : un filtre qui désigne un seul verset (« 3:5 », « 3.5 ») absent de la liste affiche, au lieu de
  « Aucun verset ne correspond », « Le verset 3:5 n'est encore interprété par personne » (ou « Aucune interprétation de
  3:5 dans cette liste » pour un auteur choisi) et un lien vers sa fiche : « + Interpréter 3:5 » (membre) ou « Voir le
  verset 3:5 » (visiteur). Fonction pure `versetAInterpreter` (tests/tafsir-liste.test.mjs) ; essai tafsir-liste.

### Modifié — Lexique : une seule page pour la fiche et la nouvelle entrée (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Demandes de l'auteur (9 déc.) : ne rien écraser, voir les autres auteurs pour comparer, une seule page au lieu de la
  fenêtre « Nouvelle entrée » et de la fiche, et des suggestions sous la clé. La fenêtre est retirée.
- `#/lexique/<clé>` : pour un membre (courriel vérifié), la clé est un champ ; à chaque changement (voyelles retirées,
  courte pause), la fiche de cette clé s'affiche dessous : chiffres et liens, interprétations de tous les auteurs, la
  vôtre avec « Modifier la vôtre » ou le champ pour écrire, articles liés, racines proches. Pendant la frappe, l'ancienne
  fiche est grisée et inerte. Le brouillon de chaque clé est gardé quand on en change. Visiteur : la clé en titre.
- « + Nouvelle entrée » : `#/lexique/?saisir` (clé vide : rien ne s'écrit). L'adresse suit la clé (`#/lexique/<clé>`).
- Suggestions sous le champ (entrées de tous les auteurs, comme la liste Lexique de la recherche) : début de clé d'abord,
  puis contenu (30 au plus, liste à hauteur limitée qui défile) ; nombre d'interprétations et auteurs ; ↑ ↓ Entrée Échap
  ou clic (`suggestionsCles`, testée).
- Filtre de la liste : clé sans entrée → « + Nouvelle entrée « X » » ; clé interprétée seulement par d'autres auteurs
  (liste « Mes entrées ») → lien pour l'ouvrir, comparer et écrire la vôtre.
- Connexion ou déconnexion sur une fiche : la page est redessinée (clé saisissable ou non).
- Éditeur commun : événement `editeur:base` (texte remplacé par la page : ↶ n'y revient pas) et barre inactive quand le
  champ est verrouillé. Champs de contribution dans une fenêtre : même police que le reste. Essais `lexique-nouvelle`
  (nouveau) et `lexique-standard` (adapté).

### Ajouté — éditeur commun, réglage Simple (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Maquette `docs/maquettes/editeur-unique.html`, validée par l'auteur le 9 déc. : un seul éditeur de base (réglages
  Simple, Note, Article) ; texte simple dans les champs courts ; bouton ⇐ RTL retiré.
- `src/js/editeur.js` : barre au-dessus de chaque champ de contribution (commentaires, réponses, forum, interprétations
  du Lexique, des Versets et des racines, témoignages, Biblio, Contact, Profil) : ↶ annuler, ↷ rétablir (Ctrl+Z,
  Ctrl+Y, Ctrl+Maj+Z, ⌘Z, ⇧⌘Z), @ mention, + Verset (référence vérifiée : 2:255, 2:255-257), 🗑 tout effacer
  (annulable), 📋 copier. Remplace la barre Copier / Effacer de ces champs ; les motifs, le dossier pour Claude et le
  tableau du clavier parlant la gardent. Données, formulaires et règles inchangés.
- `src/js/historique-saisie.js` (fonctions pures, `tests/historique-saisie.test.mjs`) : frappe continue regroupée,
  collage et insertions en étapes à part, curseur rendu, point de départ remis si le texte change hors de l'éditeur.
- Un champ placé dans un `<label>` reste la cible du libellé (la barre est posée avant lui).
- Notes et Articles : bouton ⇐ RTL retiré (le sens ligne par ligne le remplace) ; Aide : rubrique « Écrire (barre des
  textes) ». Essai de bout en bout : `tests/e2e/editeur-simple.e2e.mjs`.

### Corrigé — sens d'écriture ligne par ligne dans les éditeurs (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Dans les éditeurs mis en forme (Notes, Articles), tout le texte suivait la première lettre du texte entier : la
  règle `unicode-bidi: plaintext` ne valait que pour la zone, pas pour ses paragraphes (elle ne s'hérite pas).
- Chaque paragraphe, élément de liste, titre, citation ou case de tableau suit maintenant sa propre première lettre
  (arabe à droite, latin à gauche), comme dans les champs depuis le 6 déc. ; une ligne mixte suit sa première lettre.
  Même règle pour les notes affichées. Un bloc au sens fixé (bouton ⇐, verset inséré) garde son sens.
- Essai de bout en bout : `tests/e2e/editeur-sens.e2e.mjs` (Notes, Articles, note affichée).
- Première étape du chantier « Éditeur unique » (boîte de dépôt, 9 déc.) ; l'affichage des articles publiés est inchangé.
### Corrigé — cases à cocher des réglages de notifications (branche `correctif/notif-cases`, 8 déc. 2026)
- Dans Mon compte › 🔔 Notifications, chaque case à cocher prenait toute la largeur (règle générale
  `.fenetre input { width: 100% }`) et le texte était écrasé dans une colonne étroite à droite.
- Les cases gardent maintenant 20 px, le texte occupe le reste de la ligne ; même chose pour « Tout couper ».
- Règle générale ajoutée : dans toutes les fenêtres, les cases à cocher et boutons radio ne prennent plus jamais
  toute la largeur (ex. « Vérifier avec 000_checksum.md5 » dans Mon compte › Ma récitation).

### Corrigé — test e2e file-attente stable (branche `tests/file-attente-stable`, 8 déc. 2026)
- Sur GitHub (machine plus lente), l'avis « envoi au retour du réseau » était lu une fraction de seconde trop tôt :
  il est maintenant attendu (8 s au plus).
- Au 2e essai du lanceur, l'interprétation du 1er essai occupait la racine كتب (une par membre et par entrée) et le
  scénario échouait toujours : il prend désormais la première racine libre (كتب, سمع, بصر, نور).
- Aucun changement de l'application.

### Modifié — lenteur de l'application installée sur iPhone, chantier D (branche `perf/app-installee-iphone`, 8 déc. 2026)
- Constat de l'auteur : pages lentes dans l'application installée, instantanées dans Chrome sur iPhone (où il n'y a pas
  de service worker). Mesures sur ordinateur (Chrome, processeur ralenti ×4, version construite) : ni le service worker
  ni le téléchargement du Coran ne ralentissent les pages ; la cause est propre à WebKit (iPhone), à mesurer sur l'appareil.
- **À propos › Mesurer la vitesse** : huit pages ouvertes deux fois et chronométrées, avec le contexte (application
  installée ou navigateur, service worker, Coran gardé ou en téléchargement, espace utilisé) ; bouton Copier.
- Service worker : données et polices cherchées dans leur seul cache (caches.match() sans cacheName parcourait tous les
  caches, images des articles comprises : coûteux avec WebKit).
- Coran gardé d'office (application installée) : 20 s après l'ouverture, au premier moment libre, 2 fichiers à la fois
  (au lieu de 8), sans repasser par les fichiers déjà gardés.
- **Garde de navigation** (retour de l'auteur sur iPhone, 8 déc.) : un article lent, puis l'onglet Lexique ; l'article
  finissait par s'afficher dans le Lexique (copie « Hors connexion » après 8 s), puis « Lexique indisponible : Service
  injoignable ». Chaque onglet a maintenant sa propre zone (`.vue-page`) : au changement d'onglet, l'ancienne page
  disparaît aussitôt (« Chargement… ») et ce qu'une requête en retard écrit ne se voit plus ; son erreur et son retour
  en haut de page sont ignorés. Les requêtes Firestore déjà parties ne s'annulent pas (le SDK ne le permet pas).
- Mesures de l'auteur (8 déc., 14 h 30) : dans l'application installée sur iPhone, les pages locales (Coran, racines,
  iqraʾ) s'ouvrent en 50 à 100 ms, mais Lexique, Versets et Articles dépassent 15 s ; Chrome sur le même iPhone et
  l'ordinateur (navigateur et application installée) restent rapides. Cause : le client Firestore ne répond pas dans
  l'application installée sur iPhone.
- **Diagnostic de la connexion** dans le rapport de mesure : ouverture d'IndexedDB, démarrage de Firebase, session prête,
  lecture Firestore par le SDK et la même lecture directe (REST), chacune chronométrée (8 s au plus).
- **Réglage de connexion** (À propos, sous la mesure ; gardé sur l'appareil, appliqué au rechargement) : copie locale
  Firestore partagée entre onglets, réservée à un onglet ou aucune ; canal continu ou interrogations successives
  (« long polling ») ; session dans IndexedDB ou le stockage local. Par défaut : le fonctionnement habituel.
- Mesures suivantes (8 déc., 15 h 30) : lecture directe 40-70 ms, lecture par le SDK tantôt 58 ms, tantôt > 8 s, avec
  les mêmes réglages : le **canal de Firestore reste coincé** par moments (connexion continue morte pendant la mise en
  veille d'iOS) jusqu'au prochain démarrage à neuf. Remède : **relance du canal** (disableNetwork / enableNetwork) quand
  une lecture serveur (lireDocs, lireDoc) dépasse 6 s alors que l'appareil est en ligne, puis second essai ; et
  d'office au retour dans l'application après plus de 20 s en arrière-plan ; Lexique et Versets lisent avec relance (avecRelance). Le diagnostic mesure aussi la lecture
  « après relance ». Jamais de relance sur une écriture en attente (avecDelai sert aussi aux écritures : e2e file-attente).
- Mesure suivante (8 déc., 16 h 17) : lecture SDK et lecture après relance toutes deux > 8 s, lecture directe 412 ms :
  la relance ne suffit pas. Le diagnostic essaie désormais, dans la même mesure, deux instances de Firebase à part
  **sans copie locale** (canal continu, puis interrogations successives) pour départager la copie IndexedDB et le canal.
- Essai de l'auteur (16 h 27) : application désinstallée puis réinstallée (stockage effacé) → tout répond (lecture
  SDK 87 ms, pages 50-550 ms). Cause : la **copie locale « partagée entre onglets »** de l'ancienne installation restait
  bloquée (instance mise en veille par iOS gardant le rôle principal). **Application installée : copie réservée à un
  seul onglet, qui en prend la propriété au démarrage** (persistentSingleTabManager({ forceOwnership: true })) ; la
  lecture hors connexion reste. Navigateur : inchangé (plusieurs onglets).
- Réglage de connexion : boutons simples avec confirmation (sur l'iPhone, le choix n'était pas enregistré).
- Sommaire d'À propos : la rubrique visée est recalée en fin de défilement si la page s'est allongée entre-temps.
- Tests : e2e canal-coince (canal sans réponse simulé : échoue sans la relance, passe avec), mesure-vitesse (diagnostic, réglage appliqué puis effacé), apropos-sommaire, navigation-lente (article retardé puis Lexique : échoue sur l'ancien routeur, passe avec
  la garde) ; hors-ligne, hors-ligne-communaute, recitation verts.

### Modifié — Articles : liste sans colonne Date (branche `articles/ligne-auteur-date`, 8 déc. 2026)
- Demande E de la boîte de dépôt (8 déc.), présentation tranchée par l'auteur : plus de colonne Date à droite ; chaque
  article de la liste se termine par une ligne discrète « Auteur · 8 déc. 2026 » (brouillon ou retiré :
  « Auteur · modifié le … »), sur ordinateur comme sur iPhone (390 px).
- Même ligne dans les articles liés d'un article, la liste « Articles qui citent cette entrée » (Lexique) et la liste
  publique `/articles/` (date courte française). Tri par date et filtre inchangés.
- Tests : `tests/articles-liste.test.mjs` ; e2e `articles-recherche` (ordinateur et 390 px).

### Ajouté — Notes : coller tout le presse-papiers (branche `notes/coller-tout`, 8 déc. 2026)
- Demande C de la boîte de dépôt (8 déc.), maquette `docs/maquettes/notes-coller.html` ; décisions de l'auteur : fichiers
  joints (pas refusés), réponses du forum en texte simple, fichier retiré = effacé.
- **Éditeur riche** des notes (zone mise en forme, barre G, I, listes, citation, lien, ⇐ RTL, 🖼 Image, 📎 Joindre) ;
  HTML collé assaini comme les articles (couleurs, polices, scripts retirés) ; renvois (2:255, r:…) en liens dans le fil.
- **Images** collées, déposées ou choisies : réduites à 1600 px (HEIC converti), rangées dans Storage
  `notes/{uid}/{id}/images/` ; images d'une page web recopiées si le site le permet, sinon un lien.
- **Pièces jointes** (PDF, Word, audio…) : `notes/{uid}/{id}/fichiers/`, 10 Mo, 10 par note ; HTML, SVG et scripts refusés.
- Privées comme la note, lisibles par tous quand elle est publiée (storage.rules) ; un fichier retiré est effacé à
  l'enregistrement ; note supprimée : ses fichiers aussi.
- Messages clairs pour ce qui ne passe pas (images de Word, fichier de l'app Fichiers sur iPhone, hors connexion,
  limites). Notes existantes inchangées (texte simple) ; filtres, mentions et notifications lisent le texte sans balises.
- Données : champs `html` et `pieces` des notes (aussi dans `versions/` et `prive/texte`) ; règles Firestore et Storage.
- Aide (Mes Notes, ampoule de la note) à jour. Boutons de l'éditeur inactifs tant qu'il n'est pas prêt.
- Tests : tests/notes-riches.test.mjs, tests/regles/notes-riches.test.mjs, e2e notes-coller ; e2e champs, champs-sens,
  file-attente adaptés.

### Corrigé — filtre du Lexique et des Versets pleine largeur (branche `tafsir/filtre-lexique`, 8 déc. 2026)
- Signalé par l'auteur : le filtre était limité à 520 px, et le clavier, l'ampoule et le compteur restaient hors du
  champ, au bout de la ligne. Il prend maintenant toute la largeur, comme les autres filtres.
- Tests : e2e lexique-standard (clavier, ampoule et compteur dans le champ, Lexique et Versets).

### Modifié — Tafsir : pages Lexique et Versets standardisées (branche `tafsir/pages-standard`, 8 déc. 2026)
- Demande B de la boîte de dépôt (8 déc.), maquette `docs/maquettes/tafsir-standard.html` ; décisions de l'auteur
  (8 déc.) : une interprétation par membre et par entrée, fichier `clé|texte`, « Plus récentes » = dernière
  publication ou modification.
- **Lexique** aligné sur Versets : ampoule du titre, menu **Auteur** (« Mes entrées » par défaut pour un membre
  connecté, tous les auteurs, ou un membre), ordre alphabétique ou **plus récentes**, noms des auteurs et date sur
  chaque ligne, filtre aussi par nom d'auteur, « Afficher plus » (100 à la fois). Filtres Racines, Expressions,
  À étudier, « + Nouvelle entrée », occurrences et consultations gardés.
- **Exporter** les interprétations d'un membre (`Lexique-Nom.txt`, une ligne `clé|texte`, vide = « à étudier ») et
  **Importer** les siennes (courriel vérifié) après un aperçu : nouvelles, remplacées (ancienne version dans
  l'historique), identiques, masquées, lignes en erreur, doublons ; rien n'est écrit avant « Importer ».
- **Une interprétation par membre et par entrée** : dans la fiche, « Modifier la vôtre » remplace le formulaire quand
  vous en avez déjà une, et vos interprétations viennent en premier ; « + Nouvelle entrée » sur une clé déjà
  interprétée renvoie à sa fiche. Les doubles qui existaient restent tels quels (l'import remplace la plus récente).
  Aucune donnée modifiée, aucune règle changée.
- Imports (lexique et versets) : délai de 30 s par lot au lieu de 8 s (un premier lot lent se disait interrompu à tort).
- Aide (Tafsir) et ampoule de Versets à jour.
- Tests : tests/lexique-standard.test.mjs, e2e lexique-standard ; e2e champs (fiche sur أرض).

### Ajouté — notifications : mentions, réponses, cloche (branche `notifications/mentions`, 8 déc. 2026)
- Demande A de la boîte de dépôt (8 déc.), maquette validée par l'auteur (`docs/maquettes/notifications.html`).
- **Cloche 🔔** dans l'en-tête (pastille des non lues) et page **Notifications** (`#/notifications`, aussi dans Moi) :
  Non lues / Toutes, Tout marquer comme lu ; un clic ouvre le contenu et marque lu.
- **Déclencheurs** (Cloud Functions `functions/notifs.js`, région Montréal) : mention `@Nom` dans un commentaire, une
  interprétation, une note publiée, une réponse, un message, un témoignage, un article ou un « Qui suis-je » ; réponse à
  son fil ou à son message (regroupées : « 3 nouvelles réponses… ») ; commentaire sur son article ou sa racine ;
  nouvelle interprétation (au choix, désactivé par défaut). Contenu supprimé : notification retirée. Effacement après
  30 jours (`menageNotifs`).
- **Garde-fous** : jamais pour soi-même, droits de lecture vérifiés (message à niveau restreint, anonymat du Contact),
  10 mentions par texte, 30 notifications par heure et par auteur, aucun extrait de message privé sur l'appareil.
- **Réglages** (Mon compte › Notifications) : types voulus, tout couper ; **notifications sur cet appareil** (Web Push,
  service worker `push` / `notificationclick`, pastille de l'icône) ; sur iPhone, seulement dans l'application
  installée (iOS 16.4+), avec explication sinon.
- Données : `notifications/{uid}/recues`, `notifications/{uid}/appareils`, `reglagesNotifs`, `limitesNotifs` (voir
  docs/MODELE-DONNEES.md) ; règles fermées sauf lecture/`lu`/suppression par le titulaire ; clé VAPID privée dans
  Secret Manager (`VAPID`), publique dans `src/js/push-cles.js`.
- Aide : sous-rubrique Notifications, Mentions (« la personne est prévenue »).
- Tests : tests/notifications.test.mjs, tests/regles/notifications.test.mjs, e2e notifications.

### Modifié — menu sur une seule ligne au téléphone (branche `interface/menu-une-ligne`, 8 déc. 2026)
- Demande de l'auteur : sur iPhone, les sept onglets tiennent sur une ligne (ils passaient sur deux à 390 px).
  Pastilles serrées (marges 7 px, texte 14 px, loupe 17 px) réparties sur toute la largeur ; deux lignes seulement
  sous 360 px. Vérifié à 390 et 375 px, avec une marge d'au moins 30 px pour la pastille des non lus.
- Tests : e2e menu.

### Modifié — menu principal : Tafsir et Articles (branche `app/menu-tafsir-articles`, 7 déc. 2026)
- Décision de l'auteur (7 déc., 22 h 46, boîte de dépôt) : le menu devient Loupe (Lecture) · **Tafsir** · Notes ·
  **Articles** · 🎓 iqraʾ · Communauté · ?.
- L'onglet « Lexique » devient **Tafsir**, avec deux pages : **Lexique** (racines et expressions, `#/lexique` inchangé)
  et **Versets** (l'ancienne page Tafsir, liste des versets interprétés). Nouvelle adresse `#/tafsir/versets` ;
  l'ancienne `#/tafsir` y renvoie (sans entrée de plus dans l'historique) ; la fiche d'un verset garde `#/tafsir/2:255`.
- **Articles** quitte Communauté pour un onglet à lui, sans second bandeau. Communauté garde Biblio, Forum,
  Témoignages et Contact (et ouvre Biblio au départ).
- Aide : rubriques dans l'ordre du nouveau menu, phrase du menu (sept onglets), rubrique « Tafsir (Lexique et Versets) »
  avec une sous-rubrique Versets, liens vers `#/tafsir/versets`.
- Tests : tests/tafsir-liste.test.mjs ; e2e menu, tafsir-liste, tafsir-import, champs-sens.

### Modifié — récitation : EveryAyah sur permission, « Ma récitation » (branche `recitation/source-personnelle`, 7 déc. 2026)
- **Qui écoute** (décision de l'auteur, maquette `docs/maquettes/recitation.html`) : la récitation d'EveryAyah n'est plus
  lue que pour les membres qu'un admin a autorisés (**case EveryAyah** de l'onglet Membres, décochée pour tous au départ,
  filtre et journal « niveau et permission » ; Cloud Function `changerEveryayah`, revendication `everyayah` du jeton,
  prise en compte au rechargement de la page). Visiteur, ou membre sans permission ni récitation : message de l'auteur
  (« L'écoute de la récitation n'est pas encore ouverte… ») avec Créer un compte / Se connecter ou Ouvrir Ma récitation ;
  aucune requête vers everyayah.com.
- **Mon compte › Ma récitation** : récitation personnelle, privée, jamais envoyée à Alfamous. **Sur cet appareil** :
  zip (celui d'EveryAyah compris, décompressé par l'application), fichiers ou dossier ; lus sur place sur ordinateur
  avec Chrome ou Edge, copiés dans l'espace de l'application ailleurs (iPhone : ≈ 1,9 Go) ; versets comptés, liste de
  ce qui manque, lecture d'essai, vérification facultative avec `000_checksum.md5` ; marche sans connexion.
  **Lien personnel** : modèle `https://…/{SSS}{VVV}.mp3`, essayé sur 1:1, 2:255 et 114:6, gardé dans le compte
  (`recitationsPerso/{uid}`, règle fermée à tout autre).
- **Ordre d'écoute** : EveryAyah (si autorisé et en ligne), puis cet appareil, puis le lien ; si un verset échoue sur le
  réseau, la source suivante prend le relais. Fichier par sourate accepté (sans suivi verset par verset). La fenêtre de
  lecture dit d'où vient le son. Même règle dans Apprendre › Lire un verset (avis avec bouton).
- Aide (Écouter le Coran, sans réseau) et À propos (sources) à jour ; docs/LECTURE-AUDIO.md § 7, MODELE-DONNEES.md.
- Essai de l'auteur sur iPhone (7 déc.) : « Choisir le zip… » ne réagissait pas. Sur iPhone, iPad, Firefox et Safari, les
  boutons de choix sont désormais le champ de fichier lui-même (Safari ignore parfois un clic par programme sur un champ
  caché), sans filtre de type pour le zip (zip de Google Drive mal typé) ; message dès le toucher (téléchargement
  depuis Google Drive ou iCloud avant qu'Alfamous reçoive le fichier), puis « Fichier reçu : … » ; section jamais vide.
- Essai de l'auteur sur iPhone (7 déc., suite) : « Nom, courriel, mot de passe » n'ouvrait pas Mon compte. La fenêtre
  attendait une lecture Firestore sans fin : attente limitée à 4 s (5 s pour Ma récitation, 6 s pour le stockage de
  l'appareil, avec message), et un échec d'une action du compte s'affiche (avis) au lieu de rester dans la console.
  Page 👤 : nouveau bouton **Ma récitation**.
- Tests : tests/recitation.test.mjs, tests/lecteur.test.mjs, tests/membres.test.mjs ; règles (recitations) ;
  e2e recitation (et scénarios du son connectés avec un compte autorisé).
### Modifié — robustesse : son jamais muet, lecture et écriture hors connexion (branche `robustesse/hors-ligne`, 7 déc. 2026)
- **Son** : la récitation dit toujours pourquoi elle se tait (hors connexion, fichier injoignable, appareil qui refuse,
  rien après 10 s : pistes volume, bouton silencieux de l'iPhone, redémarrer) avec **Réessayer** ; même chose dans
  Apprendre et la réécoute. Voix des membres et voix de l'appareil : un **avis** en bas de l'écran en cas d'échec.
  Clavier parlant : l'option « voix des membres » est enfin utilisée (elle ne l'était jamais).
- **Lire hors connexion** : copie Firestore sur l'appareil ; articles, témoignages, Mes Notes, forum et commentaires déjà
  lus restent lisibles en mode avion (bandeau « copie gardée ») ; À propos › **Garder les articles et témoignages**
  (et leurs images) ; message clair pour une page jamais gardée.
- **Écrire hors connexion** (décision de l'auteur : Notes et commentaires) : note et commentaire écrits sans réseau
  partent seuls au retour ; compteur **⏳** dans l'en-tête, « en attente d'envoi » sur la page ; un envoi refusé
  (droits, 20 publications par heure, contenu modifié ailleurs) garde son texte (**⚠**, Copier, Ouvrir, Retirer).
  Témoignages et messages Contact : rien n'est envoyé, le texte est gardé et revient en rouvrant la page ; articles :
  message clair, copie locale de l'éditeur. Limite de fréquence : compteur juste hors connexion (increment).
- **Échecs silencieux** triés : mot à mot, profil (« aucune contribution » quand le réseau manquait), exemples du
  clavier parlant, interprétations d'un membre choisies, racines de l'éditeur, propositions de la Biblio, voix déjà
  enregistrées : désormais un avis ou un message. « Service injoignable » ne parle plus des émulateurs en ligne.
- Tests : tests/lecteur.test.mjs, tests/file-attente.test.mjs, tests/e2e/son-robuste, hors-ligne-communaute,
  file-attente ; règles (limite).
### Modifié — articles : recherche dans le texte, résumé jamais en double (branche `articles/recherche-resume`, 7 déc. 2026)
- **Filtre de la liste** : cherche aussi dans le **texte complet** (plus seulement le titre et le résumé), sans
  majuscules, accents ni voyelles arabes. Mot trouvé seulement dans le texte : un court **extrait** du passage, mot
  surligné, remplace le résumé (comme Mes Notes) ; l'article ouvert depuis le filtre surligne le mot. Aide du filtre
  mise à jour. Le corps était déjà chargé avec la liste : aucun poids en plus.
- **Résumé en double** : le chapeau n'est plus affiché quand le texte commence déjà par le résumé (résumés importés de
  Blogger faits des premiers mots du texte, « … » final ignoré) : onglet Articles, aperçu de l'éditeur, pages
  publiques. **Aucune donnée modifiée** : le résumé reste pour la liste, la description et Open Graph des pages
  publiques et le Dossier pour Claude (src/js/articles-outils.js : texteDuCorps, chapeauUtile).
- Tests : tests/articles-corps.test.mjs, tests/e2e/articles-recherche.e2e.mjs ; article d'essai « critique » au
  résumé repris du texte.
### Modifié — règle d'aiguillage dans CLAUDE.md (branche `docs/aiguillage`, 7 déc. 2026)
- La section « Répartition du travail » renvoie aux pages Notion « Qui fait quoi — claude.ai et Claude Code » et
  « Boîte de dépôt — claude.ai ⇄ Claude Code » : classer chaque demande (à moi, à claude.ai, mixte, doute), déposer
  un prompt dans la boîte pour l'autre agent, lire la boîte au début de chaque chantier et passer les entrées à
  « Fait » à la fin. Aucun changement de l'application.
### Modifié — bouton 👤 « Mon compte » (branche `interface/onglet-moi`, 6 déc. 2026)
- L'en-tête n'a plus le nom, le statut ni « Se déconnecter » (trois lignes sur téléphone) : il tient sur une ligne.
- Connecté, un bouton **👤** prend la place de « Se connecter » (en haut à droite) ; le menu ne change pas. Il ouvre la
  page **Mon compte** (#/moi, src/js/moi.js) : nom, statut, courriel, « Nom, courriel, mot de passe » (la fenêtre Mon
  compte), Qui suis-je, Membres (admin) et Se déconnecter ; second bandeau **Mon compte · Qui suis-je · Membres**
  (admin) ; le 👤 est actif sur ces pages. **Membres** quitte Communauté. Un « ! » rouge sur le 👤 quand il reste un nom
  à choisir ou un courriel à vérifier. Aide mise à jour.
- Test : tests/e2e/onglet-moi.e2e.mjs.
### Corrigé — أُمّ « mère » sous أمم (même branche, 6 déc. 2026)
- Les 7 أُمّ (أُمَّ, أُمُّ, أُمِّ : 6:92, 7:150, 13:39, 28:7, 28:10, 42:7, 43:4) passent de **أم** à **أمم**, avec les
  autres أُمّ, أُمَّة et إِمَام. **أم** ne garde que la particule أَمْ (« ou bien ») et أَمَّن.
- Leur mot à mot disait partout « (ma) mère! » : devant un complément (أُمَّ ٱلْقُرَىٰ, أُمُّ ٱلْكِتَٰبِ, أُمِّ مُوسَىٰ) il
  dit maintenant « la mère (de) » ; 7:150 (ٱبْنَ أُمَّ, « fils de ma mère ») est inchangé.
### Corrigé — sens de أَمَّن en 27:60-64 (même branche, 6 déc. 2026)
- **أَمَّن** = **أَمْ** (« ou bien ») + **مَنْ** (« celui qui ») : le mot à mot de 27:60 à 27:64 le traduisait
  « on fait confiance » (confusion avec أَمِنَ). Corrigé en « ou bien celui qui ». Il reste sous **أم**, comme les
  autres mots soudés gardent la racine de leur premier élément (مِمَّا → من, عَمَّا → عن).
- `donnees/corrections-racines.json` accepte désormais des **corrections de sens** (`sens` : racine, sens fautif,
  sens juste, versets), appliquées par `npm run racines:corriger -- --ecrire`.
### Ajouté — site d'essai reconnaissable (branche `app/essai-distinct`, 6 déc. 2026)
- Installées, l'application d'essai et celle de production portaient le même nom, la même icône et le même titre.
  La construction pour l'essai (`npm run construire -- --projet essai`, donc `deployerAlfamous1.bat`) marque
  désormais `dist/` (scripts/lib/site-essai.mjs) : nom **« Alfamous ESSAI »**, couleur de fenêtre **rouge**
  (#c62828), icônes avec un **bandeau « ESSAI »** (src/img/essai/, produites par scripts/icones-essai.mjs), pastille
  rouge « ESSAI » à côté du logo, et **chaque titre de page commence par « ESSAI · »** (src/js/site.js). La
  production n'est pas touchée (vérifié : aucune trace d'ESSAI, dossier img/essai retiré). Test :
  tests/site-essai.test.mjs.
### Corrigé — racine de مِن et de مَن (même branche, 6 déc. 2026)
- La préposition **مِن** (« de, issu de ») et le pronom **مَن** (« qui ») étaient rangés sous **أم** (centre, mère)
  quand ils n'avaient pas de préfixe (2 759 mots), sous **من** avec préfixe (وَمِنَ, مِنْهُم, وَمَن, لِمَن…). Décision de
  l'auteur : sous **من**. Au passage : **أَمِنَ** (2:283, faire confiance) → **أمن** ; **مَنَّ** (octroyer des faveurs,
  4 fois) → **منن**. Quatre règles dans `donnees/corrections-racines.json`, appliquées par `npm run racines:corriger`
  (2 763 racines dans `texte/`, 2 764 dans `mots/`) ; `racines.json` et `syllabes.json` reconstruits. أم passe de
  2 903 à 140 occurrences (أُمّ, أَمْ « ou bien », أَمَّن) ; من de 1 292 à 4 050. Restent sous أم, en attente de
  l'avis de l'auteur : أَمْ / أَمِ (« ou bien ») et أَمَّن.
### Ajouté — racines du verset dans la section Interprétations (branche `tafsir/racines-interpreter`, 6 déc. 2026)
- Sous les interprétations d'un verset (bouton **Interprétations**), un bloc **Racines du verset**, **replié par défaut**
  et chargé à sa première ouverture : les racines du verset sans répétition, chacune **repliable**. Repliée, elle montre
  ses mots dans le verset (avec leur sens) et les **noms des membres** qui l'ont interprétée (ou « aucune
  interprétation ») ; dépliée, leurs interprétations signées du lexique, avec Ajouter / Modifier / « À étudier »
  comme dans la fiche Tafsir. Le bloc reste ouvert quand la section est redessinée, la racine ouverte aussi après une
  publication. La fiche Tafsir garde son bloc déplié. (`racines-verset.js` : option repliée, `blocRacinesReplie` ;
  actions rattachées à leur propre bloc quand plusieurs versets sont ouverts.)
- Tests : nouvel essai de bout en bout `racines-interpreter` (replié par défaut, رحم une fois en 1:1, noms des
  interprètes, dépliage, ajout par un membre). Aucune migration.
### Modifié — champs, ampoules et menu (branche `interface/champs-ampoules`, 6 déc. 2026)
- **Sens d'écriture des champs** : chaque champ de texte reçoit `dir="auto"` (clavier.js) et, ligne par ligne,
  `unicode-bidi: plaintext` + `text-align: start` : une ligne qui commence par une lettre arabe va à droite, les
  autres à gauche (zones de texte comprises). Vérifié dans toutes les pages à champs : aucune icône (clavier, ampoule,
  ×, compteur) ne recouvre le texte. **Corrigé** : dans le Clavier parlant, l'ampoule recouvrait 23 px du tableau
  (marge droite portée de 44 à 74 px).
- **Menu des termes dans les champs** (champs d'une ligne, zones de texte, éditeur d'article) : sélectionner du texte
  ouvre le menu (Écouter, Rechercher, En arabe, Enregistrer, Copier) sous le champ ; il se cache dès qu'on tape.
- **Recherche principale** : l'ampoule remplace le « ? », comme partout ailleurs.
- **Ampoules des titres de pages** (`ampouleTitre`, aides-outils.js) : les paragraphes d'introduction passent dans une
  bulle ouverte par une ampoule à côté du titre : iqraʾ et ses quatre étapes, Sons, Clavier parlant, Enregistrer ma
  voix, Biblio, Tafsir, Témoignages ; **Contact** : le « Bienvenue » pliable devient l'ampoule du titre. Règle
  désormais constante : une ampoule plutôt qu'un long descriptif.
- **Menu principal en pastilles**, comme les seconds bandeaux (onglet ouvert plein, couleur d'accent) ; **🎓 lisible en
  thème sombre** (halo clair, classe `emoji-sombre`, aussi sur le bouton 🎓 des versets et le second bandeau).
- Tests : `aides.test.mjs` (ampoule de la recherche, `ampouleTitre`, plus d'introductions sous les titres), nouveau
  `selection-champ.test.mjs` ; nouvel essai de bout en bout `champs-sens` (icônes hors du texte et sens sur 14
  pages, menu des termes dans un champ, ampoules des titres, pastilles, thème sombre) ; `champs` adapté. Aucune migration.
### Ajouté — navigation de l'application installée (branche `interface/navigation-historique`, 6 déc. 2026)
- **← et →** en **en-tête** (à côté du compte) et en **bas de page** (« ← Page précédente », « Page suivante → ») :
  un **historique général**, celui du navigateur (la souris, Alt+← / Alt+→ et le bouton retour du téléphone le suivent
  aussi). Chaque entrée reçoit sa position (`history.state.navI`) : **←** ne sort jamais de l'application (inactif sur
  la première page ouverte), **→** n'est actif qu'après un retour, un nouveau lien efface les pages suivantes. Les
  flèches du bas sont cachées tant que les deux sont inactives. Module `navigation.js` (+ `navigation-outils.js`).
- **⟳ Actualiser** (en-tête) : cherche une nouvelle version d'Alfamous, attend qu'elle soit prête, puis recharge la page
  à la même adresse (données relues, historique gardé).
- **Nouvelle version cherchée pendant que l'application reste ouverte** : toutes les 30 minutes et au retour dans la
  fenêtre (au plus toutes les 5 minutes) ; une version trouvée fait paraître le bandeau « Recharger » existant.
  Auparavant, elle n'était cherchée qu'à l'ouverture.
- Téléphone (≤ 480 px) : logo plus petit, sous-titre « l'atelier du codex » caché, pour garder l'en-tête sur une ligne.
### Retiré
- Les liens « ← Retour », « ← Articles », « ← Biblio », « ← La fiche », « ← Notes », « ← Forum », « ← Tous les sons »,
  « ← Tout le lexique », « ← Iqraʾ »… en haut des pages, et leur mécanisme (`LIEN_RETOUR`, `data-retour`, pile
  des adresses d'`app.js`) : les flèches générales les remplacent. Les fenêtres gardent leur × ou « Annuler », et
  les boutons « Annuler » des formulaires restent. Les `history.replaceState` gardent désormais `history.state`.
- Tests : nouveau `navigation.test.mjs` ; `profil.test.mjs` (flèches dans index.html, plus aucun lien de retour) ;
  nouvel essai de bout en bout `navigation` (←, →, bas de page, ⟳, 420 et 360 px) ; `menu`, `apprendre-onglet`,
  `sons`, `tafsir-liste`, `tafsir-import`, `clavier-parlant` adaptés. Aucune migration.
### Modifié — quatre améliorations d'interface (branche `interface/ameliorations-6dec`, 6 déc. 2026)
- **iqraʾ** : l'icône 🎒 (cartable) devient 🎓 (mortier des diplômés), partout (menu, bouton de chaque verset, Aide).
- **iqraʾ › 3. Écouter et choisir** : le verdict « ✓ Juste » s'affiche en **vert** (classe `ok` déjà utilisée par les
  formulaires, thème sombre automatique compris) ; « ✗ C'était … » reste rouge.
- **Signatures liées au profil** (`signatureHtml`) là où le nom était en texte simple : bulle d'un message ou d'une
  réponse de **Contact** (anonyme : sans lien), « Proposée par » d'une ressource **Biblio**, auteur d'une **voix des
  membres** (fiches des sons). Les lignes de liste restent sans lien (la ligne entière est déjà un lien).
- **Menu des termes** : il ne disparaît plus au-delà de 40 caractères sélectionnés. De 41 à **500 caractères** (un verset
  entier, par exemple), il propose **🔊 Écouter**, **🔍 Rechercher ces mots** et **📋 Copier** (l'enregistrement reste
  limité à 40 caractères ; fiche, racine et son visent un terme court) ; au-delà de 500, pas de menu. Il reste dans
  l'écran même si la sélection déborde. Aide (« Menu des termes ») complétée.
- **Recherches récentes** (liste sous le champ Lecture) : chaque recherche se retire seule avec **×** au bout de sa
  ligne, ou au clavier (↓ puis **Suppr**) ; « Effacer » les retire toutes. Membre connecté : le retrait vaut pour toutes
  ses machines (nouveau champ `retirees` de `historiques/{uid}`, règle Firestore ouverte à ce champ, 50 au plus) ; une
  recherche refaite ensuite revient. Aide (« Rechercher ») et `docs/MODELE-DONNEES.md` complétées.
- Tests : `termes.test.mjs` (long passage, 500 caractères), `historique.test.mjs` (`sansRetirees`), test de règles
  (`retirees`) ; essais de bout en bout `apprendre-onglet` (couleur du verdict), `termes` (long passage, Rechercher,
  plus de 500), nouveaux `liens-profil` (message de Contact) et `historique` (×, Suppr, membre, autre machine).
  Aucune migration (champ facultatif).
### Corrigé — page À propos : arabe copié de `donnees/texte/` (branche `app/a-propos`, 6 déc. 2026)
- Texte de la boîte de dépôt claude.ai ⇄ Claude Code (« Page À propos », rédigé le 2 déc.) : il était déjà en place
  depuis le 2 déc. ; seules les lignes arabes de **14:7** et **76:3** avaient été retapées (chadda et fatha dans l'ordre
  inverse, un caractère de trop dans 76:3). Les trois versets cités (2:152, 14:7, 76:3) sont maintenant copiés
  caractère pour caractère de `donnees/texte/`. Références s:v déjà cliquables (vers le verset), inchangées.
- Tests : `apropos.test.mjs` (4 tests : arabe identique à `donnees/texte/`, liens des références, liste des sept
  versets qui réunissent شكر et كفر recalculée à partir des racines) ; essai de bout en bout `apropos` complété
  (versets de droite à gauche, clic sur 14:7 → le verset s'ouvre avec le même texte). Aucune migration.
### Ajouté — liste Tafsir et fiche du verset (branche `tafsir/liste-fiche`, chantier Tafsir 4, 4 déc. 2026)
- **Page Tafsir** : liste **Versets interprétés** en tête de page. Membre connecté : **Mes versets** par défaut
  (décision de l'auteur) ; visiteur : tous les auteurs. Menu **Auteur** (mes versets, tous, chaque membre interprète),
  ordre **du Coran** ou **plus récentes**, filtre texte (`2` = sourate, `2:255` ou `2.255` = verset, sinon nom de
  sourate, auteur ou mot ; compteur « affichés / total » et infobulle). Une ligne par verset : référence, sourate,
  auteurs, extrait, nombre d'interprétations, date ; 100 lignes puis « Afficher plus ». Une interprétation masquée n'est
  listée que pour un modérateur.
- **Fiche du verset** (`#/tafsir/2:255`) : le verset (même carte que dans Lecture), ses interprétations (celles des
  membres **dépliées**, avec Modifier, Historique, Signaler… ; celles de **Tanzil repliées**, ouvertes d'un clic) et ses
  **commentaires**, ouverts d'office ; bloc **Racines du verset** : chaque racine (lien vers son entrée du lexique), ses
  mots dans le verset avec leur sens, ses interprétations du lexique ; membre au courriel vérifié : **+ Ajouter mon
  interprétation** s'il n'en a pas pour cette racine, **Modifier** sur la sienne (historique) ; **Supprimer** pour l'admin
  seulement (règle inchangée). L'interprétation d'une racine peut être **vide** : la racine est alors marquée
  **À étudier** (dans la fiche, sur l'entrée du Lexique, et nouveau filtre **À étudier** dans la liste du Lexique) ;
  « Modifier » la complète ensuite ; navigation verset précédent / suivant, « Liste Tafsir », « Lecture » ; ← Retour ; verset inexistant :
  message et lien vers la liste.
- Sous chaque verset, la section Interprétations a un lien **Fiche du verset**.
- **Règles Firestore** : une interprétation du lexique (commentaire `lexique`) peut être vide, à la création comme à la
  modification ; un commentaire de verset, d'article ou de son, toujours pas (test de règles ajouté).
- Aide (« Interpréter un verset ») complétée. Tests : `tafsir-liste.test.mjs` (7 tests), essai de bout en bout
  `tafsir-liste`. Aucune migration.
### Ajouté — import et export des interprétations au format tanzil (branche `tafsir/import-tanzil`, chantier Tafsir 3, 4 déc. 2026)
- **Page Tafsir** (Lexique › Tafsir) : **Exporter** les interprétations d'un membre (vous par défaut ; ouvert à tous) dans
  un fichier `sourate|verset|texte`, le format de tanzil.net ; **Importer vos interprétations** depuis un tel fichier
  (membre au courriel vérifié). Import partiel accepté. **Aperçu** d'abord : nouvelles, remplacées (avant / après),
  identiques et masquées (ignorées), lignes en erreur avec leur numéro, versets en double (la dernière ligne l'emporte) ;
  rien n'est publié avant « Importer », « Annuler » ramène à la page. Une interprétation remplacée garde l'ancienne
  version dans son historique. Écriture par lots (20 créations ou 5 remplacements) ; un lot de créations compte pour une
  publication dans la limite de fréquence ; un import interrompu se termine en réimportant le même fichier.
- **Script de migration** `npm run importer:interpretations` (à blanc, `--ecrire`, `--purger` ; `--projet essai|prod`),
  à partir des fichiers relus dans `import/interpretations/` (hors Git) : interprétations d'**Amha Nathali** (255) et
  d'**Afrukh Ifereles** (9), datées de leur source ; le commentaire du classeur qui a servi à chaque ligne est
  **supprimé** (250) ; les **115 rendus de versets trouvés dans les articles** deviennent des commentaires signés de
  l'auteur, avec la mention « Tiré de l'article … » et son lien. Afrukh Ifereles, sans compte : identifiant
  `import-afrukh-ifereles`, signature sans lien de profil.
- Tests : `interpretations-tanzil.test.mjs`, `import-interpretations.test.mjs` (11 tests), 2 tests de règles (lots de
  l'import), essai de bout en bout `tafsir-import` ; migration essayée dans les émulateurs (écriture, relance sans
  effet, retrait).
### Modifié — bandeau d'iqraʾ (branche `interface/iqra-sous-menu`, demande de l'auteur du 4 déc. 2026)
- Le second bandeau de **🎒 iqraʾ** devient : iqraʾ · 🎵 Sons · **⌨️ Clavier parlant** · **🎙 Enregistrer ma voix**.
- **Clavier parlant** : nouvelle adresse `#/clavier` (l'ancienne, `#/sons/clavier`, y renvoie), « ← Retour ».
- **Enregistrer ma voix** (`#/voix`) : page qui ouvre d'elle-même l'enregistreur pour un membre (bouton pour le rouvrir) ;
  un visiteur est invité à se connecter.
- Page **Sons** : les boutons à droite du filtre (« Apprendre à lire », superflu ; « Clavier parlant » et « Enregistrer ma
  voix », montés dans le bandeau) sont retirés.
- Aide et essais de bout en bout `menu`, `clavier-parlant`, `apprendre-onglet`, `enregistreur` adaptés.
### Ajouté — interprétations de versets, tafsīr (branche `tafsir/interpretations`, chantier Tafsir 2, 4 déc. 2026)
- **Bouton « Interprétations »** sous chaque verset, à gauche de « Commentaires » (sur téléphone : crayon et nombre).
  Une interprétation **par membre et par verset**, qui couvre tout le verset ; publiée tout de suite (niveau 1), modifiable
  (historique des versions), signalable, masquable par un modérateur ; supprimée par l'admin seulement (règle inchangée).
- La section montre **deux catégories** : **Tanzil** (textes de tanzil.net, niveau 1, non vérifiés) et **Alfamous**
  (membres). La vôtre et celle choisie dans l'en-tête sont ouvertes ; les autres sont listées par nom et s'ouvrent d'un clic.
- **Menu de l'en-tête** (« No Comment » par défaut) : groupes **Tanzil** et **Alfamous** ; un membre y apparaît dès sa
  première interprétation (annuaire `interpretes`). L'interprétation choisie est montrée sous chaque verset et cherchée
  avec le latin (« Trouvé dans : interprétation Alfamous (…) »). Le mot « traduction » et « commentaire traditionnel »
  ne sont plus affichés ; le texte Tanzil n'est plus compté parmi les commentaires.
- Données et règles : collections `interpretations/{s-v}_{uid}` (identifiant imposé) et `interpretes/{uid}`, fermées par
  défaut, 11 tests de règles ; tests unitaires `interpretations.test.mjs` ; essai de bout en bout `interpretations` ;
  interprétations d'essai dans les émulateurs. Copie de versets : « Interprétation (nom, Tanzil|Alfamous) ».
- Page Tafsir : annonce ce qui est déjà possible et la suite (liste, fiche du verset, import et export tanzil).

### Modifié — menu à 6 onglets (branche `interface/menu-six-onglets`, demande de l'auteur du 4 déc. 2026)
- **9 onglets → 6** : Lecture · **🎒 iqraʾ** (iqraʾ, Sons) · **Lexique** (Lexique, Tafsir) · Notes · **Communauté**
  (Articles, Biblio, Forum, Témoignages, Contact, et Membres pour l'admin) · **?** (Aide, À propos). Chaque groupe montre
  ses pages dans le second bandeau ; son onglet mène à la dernière page ouverte du groupe (sa première page au départ :
  iqraʾ, Lexique, Articles, Aide). Sur téléphone, le menu tient sur une ligne.
- **Tafsir** (`#/tafsir`) : page d'attente avec ← Retour, en attendant le chantier des interprétations de versets.
- Lexique : la liste, si on la quitte pendant son chargement, n'écrase plus la page ouverte entre-temps (vu en passant
  vite de Lexique à Tafsir).
- Aide : menu et groupes de chaque page décrits à nouveau. Essais de bout en bout `menu`, `sons` et `aide` adaptés.

### Ajouté — tests sur GitHub à chaque PR (branche `ci/github`, 4 déc. 2026) — invisible pour les visiteurs
- `.github/workflows/tests.yml` : à chaque pull request et à chaque fusion dans `main`, GitHub lance les tests unitaires,
  les tests des règles (émulateurs) et les essais de bout en bout (Chrome) ; en cas d'échec, captures et rapport en pièce
  jointe. Aucun secret : projet d'émulateurs `demo-alfamous1`.

### Ajouté — étoiles d'iqraʾ liées au compte (branche `apprendre/etoiles-compte`, point 3.3, 4 déc. 2026)
- Connecté, ses étoiles (étapes ouvertes, meilleur score) **suivent le compte sur tous ses appareils** : document privé
  `avancements/{uid}` (règles : son seul titulaire, forme contrôlée), fusionné avec le navigateur à la connexion et après
  chaque étoile ; rien ne se perd (étapes réunies, meilleur score gardé). Les étoiles gagnées sans compte sur l'appareil
  rejoignent le compte ; deux comptes sur une même tablette gardent chacun les leurs.
- Accueil d'iqraʾ : « Vos étoiles suivent votre compte » ou, pour un visiteur, invitation à se connecter.
- Essais : `fusionnerAvancements` (`tests/apprendre.test.mjs`), règles (`tests/regles/avancements.test.mjs`), scénario
  `etoiles-compte` (navigateur vidé, étoiles retrouvées).

### Ajouté — application installable et lisible sans réseau (branche `interface/hors-ligne`, point 3.2, 4 déc. 2026)
- **Installable** (`manifest.webmanifest`, icônes 192 et 512 px, dont une « maskable ») : icône sur l'écran d'accueil d'un
  téléphone, d'une tablette ou d'un ordinateur ; s'ouvre comme une application. Icônes agrandies depuis le logo de 96 px
  (`src/img/icone-*.png`) : à remplacer par une version haute définition du logo.
- **Service worker** (`src/sw.js`, préparé par `npm run construire` : `scripts/lib/hors-ligne.mjs`) : l'application
  (page, styles, modules, SDK Firebase, icônes) et les petites données sont gardées dès la première visite ; le texte
  du Coran est gardé à la lecture. Polices Google gardées. Firebase, récitation et voix des membres : réseau seul.
  Nouvelle version mise en ligne → bandeau « Nouvelle version d'Alfamous · Recharger ».
- **À propos › Installer et lire sans réseau** : bouton « Installer Alfamous » (Chrome, Edge, Android ; consignes pour
  iPhone) et « Garder le Coran sur cet appareil » (texte, mot à mot et racines des 114 sourates, environ 9 Mo), fait
  d'office dans l'application installée. Sans réseau : bandeau « Hors ligne » ; Coran, recherche et iqraʾ restent lisibles.
- **Essais** : `tests/hors-ligne.test.mjs` (liste gardée, versions, manifeste) ; scénario `hors-ligne` (Coran gardé,
  réseau coupé : sourate, recherche par racine, iqraʾ). Les essais de bout en bout construisent `dist/` et le servent
  sur le port 5070 (`options = { dist: true }`) ; `npm run fermer:emulateurs` ferme aussi ce port.

### Modifié — racine de إله, titre Iqraʾ (branche `donnees/racine-ilah`, décisions de l'auteur du 4 déc. 2026)
- **إِلَٰهَ en 9:129 revient sous أله**, comme les 151 autres إله et ءَالِهَة du Coran (152 occurrences sous أله).
  Remplace la décision du 3 déc. (الله).
- **Page Apprendre** : titre « 🎒 Iqraʾ » (et « Iqraʾ — Alfamous » dans l'onglet du navigateur), comme l'onglet du menu.
- Sens validés par l'auteur, sans changement : « à Dieu » en 23:87 et 23:89, mots séparés de 2:181, 8:6, 13:37, 37:130, 96:5.

### Modifié — menu regroupé (branche `interface/menu-regroupe`, demande de l'auteur du 3 déc. 2026)
- **12 onglets → 9** : Forum, Témoignages et Contact sont réunis sous **Communauté** ; Aide et À propos sous **?**.
  L'onglet du groupe ouvre la dernière page visitée du groupe (Forum, Aide au départ) ; un **second bandeau** en
  pastilles montre les pages du groupe ouvert. Le nombre de messages non lus s'affiche sur Communauté et sur Contact.
- **Téléphone** : même à 9, les onglets ne tenaient pas sur une ligne (620 px pour 390) ; sous 520 px de large, ils passent
  sur deux lignes : rien de caché, plus de flèches ‹ ›. Sur ordinateur, tout tient sur une ligne.
- **Libellés** (demande de l'auteur du 3 déc.) : l'onglet Apprendre devient **🎒 iqraʾ** (« lis ») ; Communauté est une icône
  (deux bulles de dialogue), son nom reste dans l'infobulle et pour les lecteurs d'écran.
- Aide : les groupes du menu sont expliqués (Lecture et recherche, Témoignages, Contact).
- Essais de bout en bout `menu` (regroupement, second bandeau, dernière page retenue, deux lignes à 420 px, une ligne à
  1000 px) et `apropos` adaptés.

### Modifié — Tanzil devient la référence du texte arabe ; mot à mot de 9:128 et 9:129 (branche `donnees/mot-a-mot-9-128`, demandes de l'auteur du 3 déc. 2026)
- **Le classeur Lexique-Coran n'est plus la référence** : les fichiers `donnees/` le sont, et leur texte arabe est celui de
  la dernière version de Tanzil (Uthmani 1.1). Retirés : `scripts/convertir-classeur.mjs`, le complément
  `donnees/complements-mots.json` et son script (`npm run convertir`, `npm run mots:completer`).
- **`npm run tanzil`** (nouveau, `scripts/tanzil.mjs`) : télécharge Tanzil et aligne `texte/` et `mots/` (à blanc par défaut,
  `--ecrire` pour appliquer) ; racines et sens ne bougent pas ; un verset dont le nombre de mots diffère est refusé.
  `donnees/TANZIL.md` garde la version et l'avis de droits de Tanzil (CC BY 3.0).
- **Alignement fait** : 3 423 versets de `texte/` (trait d'allongement d'une copie plus ancienne) et 890 mots de `mots/`
  (surtout l'écriture de la hamza : ٱلْـَٔاخِرَةِ). De vraies fautes du mot à mot disparaissent : لِلَّهِ en 23:87 et 23:89
  (sens « à Dieu »), يَبْصُۜطُ (2:245), بَصْۜطَةً (7:69), يَٰصَٰحِبَىِ (12:39, 12:41), نٓ (68:1). Cinq mots fusionnés sont
  séparés comme chez Tanzil : بَعْدَ / مَا (2:181, 8:6, 13:37), إِلْ / يَاسِينَ (37:130), مَا / لَمْ (96:5).
- **9:128 et 9:129** manquaient au mot à mot (« Verset introuvable » dans Apprendre) : arabe de Tanzil, racines et sens
  de l'auteur. Décisions du 3 déc. : إِلَـٰهَ (9:129) sous la racine **الله** (pas لهو) ; عَزِيزٌ « puissant » (à étudier) ;
  حَرِيصٌ « alerte (très vigilant) » (à confirmer après étude).
- **Découpage en syllabes** : la hamza posée sur un trait d'allongement (ـَٔ) et le petit yā ـۧ de Tanzil sont lus
  comme ء et ۦ ; le mot écrit est gardé tel quel (surlignage juste dans le clavier parlant). Index : 77 433 mots,
  290 769 syllabes (inchangé).
- **Tests** : `tests/tanzil.test.mjs` (lecture de Tanzil, basmala, `texte/` = `mots/` sur les 6 236 versets, une racine
  par mot, décisions de 9:128-129, syllabes) ; essai de bout en bout `mot-a-mot-9-128`.

### Modifié — solidité (branche `solidite`, 3 déc. 2026) — invisible pour les visiteurs
- **Essais de bout en bout dans le dépôt** (`tests/e2e/`, `npm run test:e2e`) : les scripts qui pilotent Chrome à chaque
  chantier vivaient dans un dossier temporaire de Claude. Ils sont regroupés autour d'un harnais commun (Chrome sans
  fenêtre, protocole DevTools, faux micro) et d'un lanceur qui démarre des émulateurs neufs, les peuple, sert
  l'application et passe chaque scénario dans un Chrome neuf : 14 scénarios, 203 vérifications, environ 2 min 30.
  Rapport et captures dans `.e2e-captures/` (non versionné). Scénarios caducs retirés (anciennes fenêtres d'enregistrement,
  ancien parcours `#/sons/apprendre`), les autres actualisés. Mode d'emploi : `tests/e2e/LISEZMOI.md`.
- **Version des données calculée à la construction** (`scripts/lib/version-donnees.mjs`) : `npm run construire` écrit
  dans `dist/js/donnees.js` l'empreinte de tous les fichiers de `dist/donnees`. Plus de numéro à changer à la main
  (l'oubli gardait les anciennes données 24 h dans le navigateur) ; le `?v=2` des syllabes devient inutile. 4 tests.
- **storage.rules** : la fiche Firestore (article, fiche d'un son) est lue une fois et testée avant usage ; mêmes refus
  qu'avant, sans les avertissements « Null value error » des tests et des déploiements.
- **Dépendances** : `npm audit fix` (Functions : 0 faille), firebase-tools 15.38.1, DOMPurify 3.5.1, @grpc/grpc-js forcé
  en 1.14.7 (`overrides` : Firebase 13.4.0, la dernière, impose encore 1.9). Ce qui part dans le navigateur : 0 faille
  (`npm audit --omit=dev`) ; le SDK servi ne contenait de toute façon ni gRPC ni websocket-driver (code pour Node).
  Restent 14 alertes dans l'outillage de firebase-tools (tar, uuid, glob…), sur le PC seulement, à suivre aux prochaines
  versions de firebase-tools.
### Modifié — onglet À propos, sources et remerciements (branche `interface/apropos`, demande de l'auteur du 3 déc. 2026)
- **Onglet « À propos »** dans le menu (en dernier, après Aide), qui ouvre la page À propos actuelle (`#/apropos`).
- **Menu plus large que l'écran** (12 onglets) : flèches ‹ › et fondu sur le bord où des onglets sont cachés, molette
  qui fait défiler de côté sur ordinateur, et l'onglet ouvert est toujours ramené en vue (avant, « À propos » était
  coupé et rien n'indiquait qu'on pouvait faire défiler).
- **À propos › sommaire en tête**, comme dans l'Aide : 🔑 Le mot maître · 🎯 La mission · 🤝 Comment y prendre part
  (Chercher · Comprendre · Partager) · 🙏 Sources et remerciements (une entrée par source). Les liens font défiler la
  page sans changer d'adresse ; « ↑ Sommaire » au bas de chaque rubrique. Le sommaire est tiré des titres de la page
  (`sommaireAPropos`), il suit donc le texte s'il change.
- **Pied de page** : la mention « commentaires traditionnels (comparaison) : tanzil.net » est retirée de toutes les pages.
- **À propos › Sources et remerciements** : texte du Coran (projet Tanzil, CC BY 3.0, sans modification), commentaires
  traditionnels (tanzil.net/trans, usage non commercial), récitation (Muhammad Ayyoub, Complexe du roi Fahd, diffusée par
  EveryAyah), mot à mot et racines (classeur de l'auteur), polices (Amiri, Noto Sans Tifinagh, Source Sans 3 ; SIL OFL),
  **voix des membres** (liste nominative tirée de la banque de voix, avec le nombre d'enregistrements) et contributions des membres.
- Tests : 1 de plus (`contributeursVoix`) ; essai dans Chrome (7 vérifications).
### Ajouté — lecture mot à mot (branche `apprendre/mot-a-mot`, chantier D, demande de l'auteur du 2 déc. 2026)
- **Apprendre › Lire un verset : « ▶ Lire »**, chaque mot encadré au fil de la lecture, avec sa lecture et son sens dessous,
  de deux façons (essai de l'auteur : la lecture mot par mot était trop hachée) :
  **Normale** (par défaut) : le verset dit d'un trait par la voix de l'appareil, le mot suivi grâce aux événements de la voix
  (« boundary »), ou, sans eux, selon un calendrier estimé d'après la longueur des mots (sans voix arabe : encadré sans être dit) ;
  **Mot à mot** : chaque mot dit (voix d'un membre s'il y en a une), puis une **pause réglable de 0 à 1,5 s**, ou le temps de
  le **répéter** (1,2 à 4 s selon ses syllabes). **Continuer au verset suivant** vaut pour les trois lectures (▶ Lire,
  syllabe par syllabe et **récitateur**, qui s'arrêtait au bout du verset : essai de l'auteur). Réglages gardés dans le navigateur.
- **Pause et reprise** (demande de l'auteur) : ⏸ Pause / ▶ Reprendre (au mot en cours) pour ▶ Lire et syllabe par syllabe,
  et pour le récitateur (l'enregistrement reprend où il s'est arrêté). **Toucher un mot** : pendant une lecture, elle repart de
  ce mot ; à l'arrêt, il est dit et devient le point de départ (encadré en pointillé) ; « ⏮ Du début » revient au premier mot.
  Toucher la lecture d'un mot le fait entendre en entier. « Syllabe par syllabe » et le récitateur restent.
- **Depuis la lecture** : bouton 🎒 dans chaque verset, et « 🎒 Lire ce verset mot à mot » dans la fiche d'un mot : ouvrent
  l'étape sur ce verset et lancent la lecture (`#/apprendre/4?v=s:v&lire=mots`).
- Tests : 3 de plus (`versetVoisin`, `dureeRepeter`, `positionsMots` / `motAuCaractere` / `calendrierMots`) ; essai dans
  Chrome (14 vérifications).
### Modifié — Apprendre devient un onglet (branche `apprendre/onglet`, chantier E, demande de l'auteur du 3 déc. 2026)
- **Onglet « 🎒 Apprendre »** juste après la loupe (`#/apprendre`, `#/apprendre/<n>`), pour un large public, enfants compris ;
  il n'est plus un bouton de la page Sons. Les anciennes adresses `#/sons/apprendre…` y mènent (verset compris).
- **Accueil** : quatre grandes cartes illustrées (ا ب ت, بَ بِ بُ, 👂, ﴿ ﴾), **étoiles** d'avancement (une par étape ouverte,
  jusqu'à trois pour « Écouter et choisir » selon le meilleur score ; 6 en tout), peu de texte, grandes zones à toucher.
- **Fin de partie** : « Bravo ! », étoiles gagnées, score ; « ← Apprendre » sur chaque étape.
- Sons : bouton « 🎒 Apprendre à lire ». Aide : rubrique Apprendre à part.
- Tests : 1 de plus (`etoiles`) ; essai dans Chrome (11 vérifications). Avancement toujours gardé dans le navigateur.
### Corrigé — racine de qul (branche `donnees/racine-qwl`, signalé sur le forum, 3 déc. 2026)
- **قُلْ, قُل, قُلِ, أَقُل, أَقُلْ, وَأَقُل, قَٰلَ** (303 occurrences) étaient rattachés à **قلل** (peu) au lieu de **قول**
  (dire) : 112:1 « qul » en tête. قول passe de 1 419 à 1 722 occurrences, قلل de 379 à 76 (qalīl, aqalla…).
- **Table de corrections** `donnees/corrections-racines.json` (racine fausse, racine juste, formes exactes du mot),
  appliquée par `convertir-classeur.mjs` à chaque conversion du classeur et par `npm run racines:corriger` sur les
  données en place (`texte/`, `mots/`, `racines.json` reconstruit). Le tatweel est ignoré (قَـٰلَ = قَٰلَ).
- **Version des données** (`donnees.js`) ajoutée à chaque adresse : les fichiers de `donnees/` sont gardés 24 h par le
  navigateur ; la changer à chaque modification des données.
- **Liste ouverte sur un verset** (`?v=`) : chaque lot de versets est attendu avant le suivant (un même lot pouvait
  partir deux fois) et la recherche n'abandonne plus avant le verset (r:قول → 112:1, 1 383 versets).
- **Audit des racines** (racine à lettre doublée pour un mot qui ne l'a pas) : 22 autres règles validées par l'auteur,
  94 occurrences corrigées : كنن → كون (تَكُن), ألل → أول (ءَال), عدد → عدو / عود / وعد, شقق → شقو, تبب → توب,
  ردد → ردي / ريد, ذرر → ذرو, أمم → أمن, خفف → خوف, سرر → سري, مسس → مسك, كفف → كفي / كفأ, تمم → ولي,
  لدد → لدي, ضلل → فضل, ربب → ربو, عضض → عضو, سنن → سنه (سَنَة) / وسن (سِنَة), قرر → وقر (وَقَرْنَ).
- **أراد / يُرِيدُ sous ريد** (le classeur les rangeait tantôt sous رود) : 28 formes, 57 occurrences ; يُرَدُّ → ردد ;
  رود garde رَاوَدَ et رُوَيْدًا. آية reste sous أيي (décision de l'auteur). Restent justes : حيي, ظلل, عيي. Tests : 3 de plus.
### Ajouté — menu des termes, navigateur de mots (branche `sons/termes`, chantier C, demandes de l'auteur du 2 déc. 2026)
- **Menu des termes** (`selection-voix.js`, `termes-outils.js`) : un double-clic sur un mot (ou toute sélection) ouvre un
  menu dont les commandes dépendent du terme : 🔊 Écouter, 🔍 Rechercher, 📄 Fiche du mot et 🌱 Racine (mot d'un verset),
  🎵 Fiche du son (syllabe arabe), 🔍 En arabe (latin : kitab → كتب), 🎙 Enregistrer (membres), 📋 Copier. **Plusieurs
  mots** : « Rechercher ces mots » (versets qui les contiennent tous). Remplace la pastille « 🎙 Enregistrer ».
- **Simple clic** sur un mot d'un verset : sa fiche, après un court délai (un double-clic l'annule). La **fiche du mot**
  a 🔊 🎙 sur le mot et sur chacune de ses **syllabes**, et « Chercher ce mot » ouvre la liste sur le verset d'origine.
- **Recherche ouverte sur un verset** : `#/q/…?v=s:v` fait défiler la liste des résultats jusqu'au verset (surligné
  4 secondes), en chargeant les pages qu'il faut.
- **Fiche d'un son** : sous chaque syllabe, **un seul mot du Coran à la fois** (au lieu d'une liste), ◀ ▶ pour avancer
  ou reculer dans tous les mots qui la contiennent (« 6 / 3 270 », chargés sourate par sourate), 🔊 et 🎙 sur le mot ;
  le toucher cherche ce mot et ouvre la liste sur son verset. Index des syllabes : nombre de mots par syllabe (`nm`).
- L'index des syllabes est demandé en `syllabes.json?v=2` : les fichiers de `donnees/` sont gardés 24 h par le
  navigateur, l'ancien index (sans `nm`) masquait le navigateur de mots (essai de l'auteur) ; repli sur `n` s'il revient.
- Tests : 3 de plus (commandes du menu) ; essai dans Chrome (20 vérifications). Aucune migration, règles inchangées.
### Ajouté — un seul enregistreur (branche `sons/enregistreur-unique`, chantier B)
- **Une seule fenêtre « Enregistrer ma voix »** (essai de l'auteur : depuis une syllabe, les mots n'étaient pas proposés,
  contrairement à la série) : l'ancien formulaire et la série sont fusionnés en un enregistreur appelé avec des arguments
  qui le préremplissent, en trois modes : **Libre**, **Syllabes**, **Mots du Coran**. 🎙 d'une syllabe ouvre le mode Syllabes
  sur elle, avec ses deux mots ; le bouton de la fiche d'une lettre, sa première syllabe ; la pastille, le mode Libre.
  Ce que devient la prise dépend de la nature du terme : syllabe suivie de mots → découpée (la syllabe et chaque mot,
  avec ses syllabes) ; mot ou terme → une seule prise. Tout part en WAV.
- **Enregistrer ma voix** : un seul champ « Ce que je lis ». La langue (écriture arabe, tifinagh ou latine), la nature
  (**syllabe**, **mot** ou **terme**) et le champ facultatif se déduisent en direct : pour une syllabe, « Dans le mot » ;
  pour un mot arabe, **ses syllabes**, remplies seules ; pour une expression, une note. Une syllabe est enregistrée sous
  sa forme de base (أَ → ءَ), celle que 🔊 retrouve.
- **N'importe quel terme** : en sélectionnant un mot ou une expression dans la page (versets, fiches, articles…), un
  membre voit une pastille « 🎙 Enregistrer » qui ouvre le formulaire prérempli.
- **Série « Mots du Coran »** (onglet de la fenêtre En série, et bouton « 🎙 Enregistrer les mots de ce verset » dans
  Apprendre › Lire un verset) : ◀ ▶ parcourent les mots d'un verset à l'autre, « Verset » pour y aller ; la prise est
  le mot seul (blancs retirés), ses syllabes vont dans le champ facultatif. En série de syllabes, les mots enregistrés
  ont désormais la nature « mot » (sans son).
- Données : champ `nature` (facultatif, pour les versions déjà ouvertes de l'application) ; terme jusqu'à 40 caractères.
  Règles Firestore mises à jour et testées dans l'émulateur.
- Tests : 1 de plus (`analyserTerme`), 1 de plus dans les règles ; essai dans Chrome (16 vérifications) ; essais
  voix, série, fenêtres, Aide, Apprendre, clavier, Sons repassés. Aucune migration.
### Modifié — fenêtres, Aide, À propos (branche `interface/fenetres-aide`, demandes de l'auteur du 2 déc. 2026)
- **Bulles au premier plan** (`src/js/superposition.js`) : une fenêtre modale passe au-dessus de tout z-index ; une bulle
  (infobulle, clavier à l'écran, liste des mentions) liée à une fenêtre ouverte se place donc dans cette fenêtre, et
  chaque bulle prend « zmax + 1 » (règle de l'ancienne application) : la dernière ouverte passe devant. Les infobulles
  ne passent plus sous les fenêtres ; elles se ferment avec leur fenêtre.
- **Menu** : 🎵 devant Sons.
- **Aide** refaite : sommaire en tête, une rubrique par onglet dans l'ordre du menu (Lecture et recherche, Lexique, Sons,
  Articles, Notes et Forum, Biblio, Témoignages, Contact, Mon compte, Outils communs), chacune avec ses sous-rubriques ;
  rubriques ajoutées (Lexique, Articles, Notes et Forum, Écouter le Coran, Statistiques). Dans Sons, la réflexion de
  l'auteur « De la lettre au texte » (lettre = proton, syllabe = atome, mot, phrase = molécule… ; ʿarabī = construction
  logique et sophistiquée).
- **À propos** (`#/apropos`, lien dans l'Aide et le pied de page) : la mission et le mot maître chokr (شكر), contraire
  de kofr (كفر). Texte rédigé avec Claude Auteur (2 déc. 2026) : les 7 versets qui réunissent les deux racines
  (2:152, 5:89, 14:7, 27:40, 31:12, 39:7, 76:3, vérifiés dans racines.json), trois cités en arabe (vérifiés dans
  donnees/texte) avec une traduction de travail à valider (شكر = manifester, كفر = voiler) ; mission ; comment y prendre part.
- Page Sons : « 35 lettres (28 de l'alphabet coranique + 7 d'autres langues) · 196 syllabes (sons) du Coran ».
- Tests : `tests/superposition.test.mjs` (2) ; essai dans Chrome (11 vérifications) ; essais Sons, clavier parlant,
  voix, Apprendre, fenêtres repassés.
### Ajouté — enregistrement en série (branche `sons/serie-voix`, proposé par l'auteur)
- Bouton **« 🎙 En série »** (liste des sons ; fiche d'une lettre pour commencer par elle) : une fenêtre préremplie
  parcourt les **196 syllabes** (◀ ▶) : lettre par lettre, fatha, fatha longue, kasra, kasra longue, damma, damma
  longue, **soukoun** ; pour chacune, **2 mots du Coran** proposés (modifiables) ; « sauter celles déjà faites ».
- **Une prise par syllabe** : « syllabe … mot … mot » ; la prise est **découpée sur les silences**, chaque morceau
  s'écoute (▶), puis la syllabe et chaque mot partent comme des enregistrements à part (WAV 16 kHz, `ar_N.wav`) ;
  la fenêtre passe ensuite à la syllabe suivante. Mauvais nombre de morceaux : message, prise entière possible.
- `donnees/syllabes.json` : 2 mots proposés par syllabe (`mots`), calculés par `npm run syllabes`.
- Règles Firestore : format `audio/wav` (extension `.wav`) accepté.
- Tests : `tests/serie-voix.test.mjs` (5), 1 de plus dans les règles ; essai dans Chrome avec un faux micro (un WAV
  « son … son … son ») : 16 vérifications. Aucune migration.
### Ajouté — Apprendre (branche `sons/apprendre`)
- Chantier 5 (`docs/SONS.md`, § 5). Bouton **Apprendre** dans l'onglet Sons (`#/sons/apprendre`), quatre étapes :
  **l'alphabet** (nom de chaque lettre dit au toucher, formes en fin, milieu et début de mot, lettres qui ne se
  lient pas, lien vers la fiche) ; **les voyelles** (une lettre au choix : fatha, kasra, damma, soukoun, voyelles
  longues, shadda, tanwin) ; **Écouter et choisir** (10 syllabes à reconnaître parmi quatre : voyelles, lettres
  voisines, ou tout ; meilleur score gardé) ; **Lire un verset** (Al-Fatiha par défaut, tout verset au choix ; lecture
  et sens sous chaque mot ; chaque syllabe à écouter ; lecture syllabe par syllabe surlignée ; récitateur).
- Voix des membres quand l'option est choisie, sinon voix de l'appareil. Avancement gardé dans le navigateur.
- Tests : `tests/apprendre.test.mjs` (6) ; essai dans Chrome sans fenêtre (20 vérifications) ; essais de l'onglet
  Sons, du clavier parlant et de la banque de voix repassés. Aucune migration.
### Corrigé — clavier à l'écran dans les fenêtres, et sur téléphone (essai de l'auteur, 1er déc. 2026)
- **Fenêtres** (Enregistrer ma voix, Nouvelle entrée du lexique, Mon compte…) : une fenêtre modale passe au-dessus de
  tout et rend le reste de la page inactif ; le clavier à l'écran restait donc derrière, inutilisable. Il s'installe
  maintenant **dans la fenêtre** (devant, cliquable) et revient dans la page à la fermeture ; en mode ancré, la fenêtre
  se raccourcit au-dessus du clavier et défile si besoin.
- **Téléphone** : en touchant l'icône du clavier, le clavier du système se ferme (sur écran tactile, le focus est rendu
  au champ un instant après, sinon l'iPhone le laissait ouvert).
- Toucher un bouton (Annuler, Envoyer…) ne ferme plus le clavier : la page changeait de taille sous le doigt et il
  fallait toucher deux fois. Le clavier se ferme avec la fenêtre, en passant à un autre champ ou en changeant d'écran.
- **Enregistrer ma voix** compacte : langue et syllabe sur une ligne ; les explications passent dans l'infobulle
  (ampoule) ; « Public, signé … » reste à côté des boutons.
- Tests : 1 de plus dans `tests/clavier.test.mjs` ; essai dans Chrome en mode tactile (13 vérifications) ; essais
  Sons, clavier parlant, banque de voix et Apprendre repassés.
### Corrigé — repérage des syllabes dans le texte du Coran
- Le texte du Coran écrit la shadda avant la voyelle (لّ puis َ) ; le repérage des syllabes parlées (clavier parlant,
  Lire un verset) comparait avec la forme normalisée et se décalait après chaque shadda (ٱللَّهِ mal découpé quand on
  collait un verset dans le tableau). Il avance désormais lettre par lettre, signes compris, quel que soit leur ordre.
  Test sur toute la sourate 2 et la sourate 112.
### Ajouté — banque de voix (branche `sons/banque-voix`, construite sur le clavier parlant)
- Chantier 4 (`docs/SONS.md`). Sur la fiche d'un son : **🔊** sur chaque syllabe (la voix d'un membre s'il y en a
  une, sinon la voix de l'appareil), **🎙** pour enregistrer cette syllabe, section **« Voix des membres »** (écouter,
  supprimer la sienne en deux clics) et « Enregistrer ma voix » (syllabe libre, toute langue).
- **Enregistrement** (membre au courriel vérifié) : langue, syllabe ou lettre, mot-exemple facultatif (« k comme dans
  clavier »), 10 s au plus, écoute avant l'envoi, « Recommencer » ; fenêtre avec × et Annuler (le micro est coupé).
- **Nommage voulu par l'auteur** : code de la langue + compteur (`fr_1.webm`, `ar_12.webm`, `kab_3.m4a`) ; le compteur
  `compteursAudio/{langue}` est augmenté dans la même transaction que la fiche `audios/{langue}_{n}`, puis le fichier
  part dans Storage (`sons/…`) ; si l'envoi échoue, la fiche est retirée.
- **Clavier parlant** : option « Voix des membres quand il y en a » active (voix de l'appareil par défaut) : une
  syllabe arabe (un mot latin) enregistrée par un membre est jouée à sa place.
- **Règles Firestore et Storage** (nouvelles collections `audios`, `compteursAudio` ; dossier Storage `sons/`) :
  lecture publique ; création par un membre, numéro suivant obligatoire, langues et sons connus, 15 s, limite de
  fréquence ; fichier envoyé une fois, par l'auteur de la fiche, audio, 1 Mo ; suppression par l'auteur ou un modérateur.
- Aide, `docs/SONS.md`, `docs/MODELE-DONNEES.md`, `docs/DROITS.md`. Tests : `tests/banque-voix.test.mjs` (6),
  `tests/regles/audios.test.mjs` (7, Firestore et Storage dans l'émulateur) ; essai dans Chrome sans fenêtre avec
  micro simulé (16 vérifications : enregistrer, ar_1 puis ar_2, écouter depuis Storage, clavier parlant avec la voix
  du membre, supprimer). Aucune migration.
### Ajouté — clavier parlant (branche `sons/clavier-parlant`)
- Chantier 3 (`docs/SONS.md`). Bouton **Clavier parlant** dans l'onglet Sons (`#/sons/clavier`) : un **tableau** (zone
  de notes) au-dessus du clavier à l'écran, ouvert d'office et ancré en bas le temps de cet écran (la préférence
  flottant / ancré revient en sortant ; la changer sur cet écran l'enregistre).
- **Mode muet** (par défaut) : saisie libre, comme l'ancien clavier, conversion arabe ⇄ latin comprise.
- **Mode parlant** (bouton haut-parleur) : une lettre arabe, française, kabyle ou tifinagh, tapée au clavier à l'écran
  ou au clavier de l'ordinateur, insère sa **fiche complète sur une nouvelle ligne** et dit le nom de la lettre ;
  voyelles, signes et espace s'écrivent normalement. **« Toutes les fiches »** insère un alphabet entier (arabe,
  français, kabyle, tifinagh).
- **▶ Lire depuis le curseur** : le texte est dit unité par unité et chaque unité est **surlignée** (calque posé
  derrière la zone de texte, aux mêmes mesures). Unité = syllabe parlée pour l'arabe (lettre + voyelle, avec ses
  consonnes à soukoun : بِسْ·مِ ; lettres non prononcées surlignées avec leur voisine ; lettre doublée dite) et pour le
  tifinagh (lu avec la voix arabe : ⵃⴰ → حَ) ; mot entier pour le latin (la voix prononce mal un morceau de mot
  français). Nombres, références et symboles ne sont pas lus. **■ Arrêter** laisse le curseur après la dernière
  unité lue.
- **Voix** : synthèse vocale de l'appareil, voix arabe et voix française au choix, vitesse 0,5 à 1,25 (gardées dans
  le navigateur) ; message si l'appareil n'a pas de voix arabe. Option « voix des membres » annoncée (chantier 4).
- Le texte du tableau est gardé dans le navigateur (rien n'est envoyé) ; « Effacer » demande un second clic.
- `clavier.js` : événement annulable `clavier-touche` envoyé au champ avant chaque touche (un écran peut la prendre à
  sa charge) ; `ouvrir(champ, { ancre })`.
- Tests : `tests/clavier-parlant.test.mjs` (6 tests), 1 de plus dans `tests/clavier.test.mjs` ; essai dans Chrome sans
  fenêtre à 420 px (24 vérifications : clavier ancré, muet / parlant, clavier physique, toutes les fiches, lecture
  surlignée et alignée, arrêt, texte gardé, effacement, retour) ; essai de l'onglet Sons repassé. Aucune migration.
### Ajouté — onglet Sons (branche `sons/onglet`)
- Chantier 2 (`docs/SONS.md`). Nouvel onglet **Sons** dans le menu, après Lexique (`#/sons`).
- **Liste** : une carte par son (lettre, translittération, nom, écritures française, kabyle et tifinagh, nombre de
  syllabes dans le Coran). Filtre comme celui du Lexique : par n'importe quelle écriture (ح, ḥ, ħ, ⵃ, kh), par syllabe
  (ba, bou, ḥi : la fiche s'ouvre sur cette syllabe), par mot-exemple (clavier → k), avec le compteur « affichés / total »
  et son infobulle ; boutons Tous · Sons de l'arabe · Absents de l'arabe.
- **Fiche d'un son** (`#/sons/<son>`) : écritures (API, translittération, français, anglais, kabyle, tifinagh), note ;
  les **7 syllabes** (a, ā, i, ī, u, ū, soukoun) avec leur nombre dans le Coran et 5 mots où elles se trouvent (la syllabe
  en couleur, la lecture syllabe par syllabe, le clic ouvre le verset) ; **« Plus d'exemples »** en ajoute 20 à la fois,
  dans l'ordre du Coran ; langues qui ont ce son, mots-exemples, sons voisins, lettres du français qui le donnent.
- **Commentaires des membres** sur chaque son (type `son`, clé = le son ; même fonctionnement que ceux des versets :
  modifier, historique, signaler, masquer). Règles Firestore : le type `son` n'accepte que les 35 sons des fiches
  (un test vérifie que la liste des règles reste celle des données).
- Aide : section « Sons ». Police Noto Sans Tifinagh ajoutée. Le serveur local sert `donnees/syllabes.json`.
- Tests : 5 de plus dans `tests/sons.test.mjs`, 1 de plus dans les règles (`tests/regles/commentaires.test.mjs`) ;
  essai dans Chrome sans fenêtre à 420 px de large sur les émulateurs (24 vérifications : filtre, fiche, exemples,
  « Plus d'exemples », son inconnu, commentaire publié, aucune erreur dans la console). Aucune migration.
### Ajouté — fiches des sons (branche `sons/fiches`)
- Chantier 1 de l'onglet **Sons** (cadrage : `docs/SONS.md`). Rien de visible dans l'application pour l'instant :
  ce sont les données et les fonctions qui serviront à l'onglet Sons et au clavier parlant.
- `src/js/sons-donnees.js` : **35 sons** (28 de l'arabe + p, v, g, j, tch, gn, ng), chacun avec ses écritures (API,
  translittération savante, arabe, français, anglais, kabyle, tifinagh), les langues qui ont ce son (maltais ħ pour ح,
  allemand ch pour خ, anglais th, h…), mots-exemples, sons voisins ; voyelles arabes, françaises et kabyles ;
  syllabes des lettres françaises avec mot-exemple et équivalent arabe exact ou approchant (bè ≈ بَ 🐑).
- `src/js/sons-outils.js` : `syllabes(mot)` découpe un mot du Coran selon les décisions de l'auteur (syllabe =
  lettre + fatha, kasra, damma ou soukoun ; shadda = lettre doublée ; tanwin = voyelle + n ; voyelle longue = forme
  dérivée), avec les petits signes du texte uthmani (alif suscrit, petit waw et ya, madda, petit zéro, iqlāb) ;
  `fiche(touche, langue)` (arabe, français, kabyle, tifinagh) ; `chercherSons` par n'importe quelle écriture.
- `npm run syllabes` → `donnees/syllabes.json` (20 ko, copié par la construction) : 290 659 syllabes prononcées,
  **196 syllabes distinctes = 28 sons × 7 formes**, chacune avec son nombre et ses 5 premiers exemples.
- Tests : `tests/sons.test.mjs` (9 tests, dont la vérification que l'index est à jour). Aucune migration.
### Modifié — règles de travail (CLAUDE.md)
- Règles 1 et 9 : accord permanent de l'auteur (30 nov. 2026), Claude ne demande plus de confirmation pour fusionner
  une PR ni pour déployer sur l'essai ou en production (après l'essai réussi de l'auteur).
### Ajouté — clavier latin et conversion (branche `clavier/translitteration`)
- Le clavier à l'écran a un **mode latin** (bouton **abc** / **أبج** dans la rangée du bas ; l'alphabet choisi est
  gardé dans le navigateur). Page latine : QWERTY en minuscules + à â î ô ç ā ẗ ʾ ã #, avec la lettre arabe obtenue
  rappelée en petit sur chaque touche et une ligne de rappel des formes à deux ou trois lettres (th, kh, ddh…).
- **Le clavier suit la langue du mot visé par le curseur** (déplacement, clic, frappe) : mot arabe → clavier arabe,
  mot latin → clavier latin ; sur la page des symboles ou des signes, on y reste.
- **Bouton de conversion** (**ع→a** / **a→ع**) : il translittère la sélection ; sans sélection, le seul mot qui touche
  le curseur (dedans, au début ou à la fin). **Jamais tout le champ** (texte mixte arabe, latin, français ; décision de
  l'auteur) ; rien si le curseur n'est collé à aucun mot. **Le sens vient de la langue détectée du texte visé** (lettres
  arabes ou latines majoritaires), pas du mode du clavier : convertir un autre mot du même texte marche toujours.
  Après la conversion, le clavier passe à la langue du mot converti.
- Table reprise de l'ancienne application (`public/jsZC/FR-AR.js`), dans `src/js/translitteration.js`. Écarts
  voulus : « à » ne donne plus que أ (plus ء) ; ٱ s'écrit « ã » (« â » = آ) ; ة ajouté (« ẗ », norme ISO 233) ;
  espace et « + » ne sont plus échangés ; chiffres arabes → latins, mais les chiffres latins restent (références
  `2:255`) ; la shadda est gardée (« # »). Limite connue de la table d'origine : ط + ه (« tthh ») est relu ظ + ح.
- Aide (section « Clavier arabe ») complétée. Tests : `tests/translitteration.test.mjs` (4 tests), un test de plus dans
  `tests/clavier.test.mjs`. Essai dans Chrome sans fenêtre à 420 px de large (16 vérifications, dont le suivi du
  curseur et l'éditeur d'article). Aucune migration.
### Ajouté — journal des clics (branche `interface/journal-clics`)
- Chantier 3 du plan d'ergonomie (`docs/DECISIONS.md`, 30 nov. 2026). **Compteurs publics** (œil + nombre, grands
  nombres abrégés : 999 · 1,2 k · 12 k · 3,4 M · 1,2 Md ; nombre exact au survol) sur :
  les **versets** (en-tête de chaque carte), les **recherches** de mots et de racines (ligne de résumé), les
  **articles** publiés, les **fils** du forum et les **profils**. Compteur caché tant qu'il vaut 0.
- **Dans les listes aussi** (après essai de l'auteur) : articles, forum, lexique, témoignages et Biblio affichent le
  compteur de chaque élément, pour voir d'un coup d'œil ce qui est le plus lu.
- Ce qui compte : un verset demandé par sa référence (`2:255`, ou une plage de 10 versets au plus ; une sourate
  entière ou une page ne compte pas pour chacun de ses versets), cliqué dans une liste, dont on ouvre les commentaires
  ou dont on clique un mot ; une recherche qui donne des résultats ; une entrée du lexique (mot, racine ou expression)
  ouverte ; la lecture d'un article publié, d'un témoignage ; l'ouverture d'un fil du forum, d'une ressource de la
  Biblio ; la visite d'un profil. **Visiteurs anonymes compris** ;
  **une fois par session** de navigation (`sessionStorage`) ; **l'auteur compte aussi**, et **chaque modification
  enregistrée** compte +1, même dans la même session (« ça prouve un intérêt », décision de l'auteur).
- **Un compteur par commentaire** (verset, interprétation du lexique, article) : chaque commentaire affiché compte
  une lecture quand on ouvre les commentaires ; le tout part en un seul appel au serveur.
- **« Les plus consultés »** en tête de la page Statistiques : 10 versets, recherches, entrées du lexique, articles et fils du forum
  (une recherche n'y paraît qu'à partir de 5 sessions, jamais si elle ressemble à une adresse ou à un numéro).
- Serveur : Cloud Functions `clics` (compter et lire, regroupe les demandes d'une page en un appel) et `palmares`
  (`functions/clics-outils.js`) ; collection `compteurs` **fermée au navigateur** (personne ne peut gonfler un
  compteur ni lire les recherches des autres). Index `compteurs (type, n desc)`. Modèle : `docs/MODELE-DONNEES.md`.
- Navigateur : `src/js/clics.js` (regroupement des appels, remplissage automatique des compteurs qui entrent dans la
  page), `src/js/clics-outils.js` (abréviation, clés). Aide : ligne « Œil et nombre ». Aucune migration.
- Tests : `tests/clics.test.mjs` (13 tests), test de fermeture de `compteurs` dans `tests/regles/fermeture.test.mjs`.
  Essai de bout en bout dans les émulateurs : fonction appelée directement (18 vérifications : anonyme, connecté,
  brouillon, fil masqué, note privée, clés invalides, palmarès) et Chrome sans fenêtre (22 + 20 + 10 vérifications :
  session, abréviation, listes, lexique, témoignages, Biblio, commentaires et mots d'un verset, compteur de chaque
  commentaire, l'auteur qui compte, +1 à chaque modification enregistrée, palmarès, 390 px).

### Ajouté — profil public « Qui suis-je » (branche `compte/profil-public`)
- Chantier 2 du plan d'ergonomie (`docs/DECISIONS.md`, 30 nov. 2026) : le profil d'un membre est **visible par tous**,
  visiteurs compris ; courriel et mot de passe restent dans « Mon compte », pour le propriétaire seulement.
- **Page `#/profil/<uid>`** (`src/js/profil.js`, `profil-outils.js`) : nom, « Membre depuis … », présentation
  « Qui suis-je » écrite par le membre (3 000 caractères, renvois `2:255`, `r:…` et mentions `@`), contributions
  publiques (nombres, derniers commentaires et interprétations, fils du forum, articles ; pas les témoignages, par
  respect de l'anonymat). Sur son propre profil : « Écrire / Modifier ma présentation » et « Mon compte ».
- **`@Nom` devient un lien** vers le profil, pour tous les lecteurs (avant : couleur seulement, et seulement pour les
  membres connectés). La **signature** des commentaires, interprétations, réponses du forum, articles et témoignages
  signés ouvre aussi le profil (les commentaires importés sans compte restent sans lien).
- « Mon compte » : lien « mon profil public (Qui suis-je) ».
- **Modération** : un modérateur peut effacer une présentation ; le membre et les modérateurs voient qui l'a effacée,
  le membre peut en écrire une autre.
- Données : `profils/{uid}` (`docs/MODELE-DONNEES.md`), lecture publique ; nom, clé et date d'inscription posés par le
  serveur (`changerNom`) ; la page n'écrit que la présentation. Il sert aussi d'annuaire des mentions. 3 index ajoutés
  (contributions d'un membre triées par date). Droits : `docs/DROITS.md`.
- **Déploiement** : juste après la mise en ligne, relancer `npm run migrer:noms -- --projet essai --ecrire` (puis
  `prod`) : crée le profil de chaque compte existant (relançable sans risque, la présentation n'est jamais touchée).
- Tests : `tests/profil.test.mjs` (6 tests), `tests/regles/profils.test.mjs` (4 tests de règles). Essai de bout en bout
  dans les émulateurs (Chrome sans fenêtre) : 29 vérifications (visiteur, membre, modérateur, largeur 390 px).
- Aide : section « Mon compte, profil et mentions » ; infobulle de la présentation.
- **Toujours une sortie** (règle de l'auteur) : vérification de toutes les fenêtres (la fenêtre commune, la fiche d'un
  mot, le lecteur audio, le clavier arabe et les infobulles avaient déjà leur ×). Ajouts : « ← Retour » sur le profil,
  l'Aide et les Statistiques (page précédente de l'application, sinon l'accueil ; jamais de sortie du site) ; lien
  vers la liste dans les messages « Note introuvable », « Fil introuvable » et « Article introuvable » de l'éditeur.
  Test qui garde la règle (`tests/profil.test.mjs`) ; essai de bout en bout porté à 36 vérifications.

### Modifié — champs allégés, « interprétation », compteur des filtres (branche `interface/champs-alleges`)

- **Ampoule au lieu de la loupe** dans les filtres (décision de l'auteur après essai) : l'ampoule, à droite à côté du clavier, ouvre l'aide de chaque filtre ; le compteur « affichés / total » se place juste avant elle. Le « ? » reste dans la recherche principale.
- **Aide de la recherche** : on peut écrire un verset `3:1` ou `3.1`, plusieurs versets `3:1-2` ou `3.1-2` (exemples cliquables ajoutés).
- Maquette validée le 30 nov. 2026 : `docs/maquettes/champs-alleges.html` (5 vues). Chantier 1 du plan d'ergonomie
  (`docs/DECISIONS.md`, 30 nov. 2026).
- **Infobulles des champs** (`src/js/aides.js`, `aides-outils.js`) : les explications longues quittent les champs et
  leurs abords. Une icône au trait, dans le style du clavier, ouvre une courte aide (×, Échap, clic ailleurs ou
  défilement pour la fermer) :
  - **ampoule** au bout de chaque filtre (Accueil, Lexique, Articles, Notes, Forum, Biblio, Témoignages, Contact,
    Membres) : ce que le filtre cherche, surlignage, compteur ;
  - **ampoule** à côté du clavier dans les zones d'écriture (commentaires, interprétations, nouvelle entrée du lexique,
    notes, réponses du forum, messages et réponses de Contact, témoignages, résumé et liens de la Biblio) : renvois
    (`3:14`, `r:1`, `p50`, `r:رحم`, `m:…`), mentions `@`, règles de publication propres à l'écran ;
  - **?** dans le champ de recherche (onglet Lecture) : exemples cliquables (ils remplissent le champ), préfixes `r:`
    et `m:`, ME et MC, lien vers l'Aide.
  Les champs gardent un texte court (« Verset, page, mot ou racine… », « Filtrer le lexique… », « Votre commentaire sur
  2:255… ») ; sous les zones d'écriture ne restent que la signature, le compteur et le bouton. Les écrans posent
  `data-aide="<clé>"` ; `champs.js` équipe les champs juste après l'icône du clavier.
- **Compteur des filtres** : « affichés / total » au bout de chaque filtre (« 12 / 357 », en couleur quand le filtre
  retire des éléments ; « 20+ » quand la liste n'est pas entièrement chargée). Il remplace les comptes dispersés
  (« 12 entrées sur 357 » du Lexique, « 4 sur 20 » de Membres et Biblio, nombre de sourates de l'Accueil) ; les titres
  gardent le total.
- **« Définition » devient « interprétation »** dans tout ce qui s'affiche (Lexique, commentaires, Membres, panneau
  Contexte et dossier pour Claude des articles, données d'essai). Les données Firestore et les noms internes ne
  changent pas : aucune migration.
- Tests : `tests/aides.test.mjs` (10 tests : choix de l'aide et de l'icône, compteur, chaque `data-aide` a son texte,
  plus de « définition » affichée, import de `compteFiltre`, ouverture et fermeture des infobulles dans jsdom). Essai de
  bout en bout dans les émulateurs (Chrome sans fenêtre) : 31 vérifications, dont la largeur d'un téléphone (390 px)
  et les suggestions `@` à côté de l'ampoule.
- Aide : ligne « Icônes des champs ».
### Ajouté — Mon compte : nom affiché, courriel, mot de passe ; mentions « @ » (branche `compte/parametres`)
- Maquette validée le 29 nov. 2026 : `docs/maquettes/mon-compte.html` (7 vues).
- **Fenêtre « Mon compte »** (`src/js/compte.js`) : le nom en haut de la page devient un bouton. Trois sections :
  **nom affiché** (noms précédents, date du prochain changement possible), **courriel** (mot de passe actuel demandé,
  lien de confirmation envoyé à la nouvelle adresse par Firebase, changement effectif au clic) et **mot de passe**
  (actuel + nouveau deux fois).
- **Nom affiché** : unique (sans majuscules ni accents ; un ancien nom reste réservé à son titulaire), **un changement
  tous les 30 jours**. Les contenus déjà publiés gardent leur signature (choix A) ; seuls les nouveaux portent le
  nouveau nom. Nouvelles Cloud Functions `nomLibre` et `changerNom` (`functions/noms-outils.js`, 8 tests).
- **Signature protégée** : les règles ne signent plus qu'avec la revendication `nom` du jeton, posée par le serveur ;
  le nom du profil, modifiable depuis la console du navigateur, est ignoré. **L'inscription** vérifie le nom auprès du
  serveur avant de créer le compte, puis le serveur le pose.
- **Onglet Membres** : icône « deux personnes » au lieu du mot ; sous chaque nom, « anciennement : … » (pris en
  compte par le filtre) ; journal des changements de nom ; le nom affiché est le nom officiel (signature).
- **Mentions « @ »** (`src/js/mentions.js`, `mentions-outils.js`, 4 tests) : dans les textes publiés, « @ » + une
  lettre propose les noms inscrits (↑ ↓, Entrée ou Tab, Échap) ; à l'affichage, « @Nom » d'un membre est en couleur.
  Aucune notification.
- Données : `nomsMembres/{uid}` (annuaire, lisible par les membres connectés) et `nomsHistorique/{uid}` (soi et
  admins), écrits seulement par le serveur (`docs/MODELE-DONNEES.md`). 3 tests de règles (`tests/regles/noms.test.mjs`) ;
  les profils des autres tests de règles portent maintenant `nom`. Essai de bout en bout dans les émulateurs
  (Auth, Firestore, Functions) : 23 vérifications.
- **Déploiement** : juste après les règles et les fonctions, lancer `npm run migrer:noms -- --projet essai --ecrire`
  (puis `prod`) : chaque compte existant reçoit son nom (doublons : « (2) », le plus ancien garde le nom). Sans cela,
  ces comptes ne peuvent plus publier. Le peuplement des émulateurs le fait tout seul.
- Aide : section « Mon compte et mentions ».
- **Déroulement des essais** (décision de l'auteur, 29 nov. 2026) : plus d'essai local ; la branche du chantier est
  mise en ligne sur le site d'essai (https://alfamous-essai.web.app), puis la production après fusion.
  `deployerAlfamous1.bat` : sans argument, la branche modifiée le plus récemment sur GitHub sur l'essai ;
  `<branche>` cette branche sur l'essai ; `prod` toujours `main`. CLAUDE.md (règles 1 et 9) mis à jour.

### Modifié — Contact devient la messagerie d'Alfamous, sans courriel ni infolettre (branche `contact/messagerie`)
- Décision de l'auteur (29 nov. 2026) : plus d'infolettre, plus aucun courriel envoyé par l'application ; les messages
  s'affichent dans Contact, comme au forum. Maquette validée le 29 nov. 2026 (`docs/maquettes/contact-messagerie.html`).
  La piste Brevo (PR n° 37) est abandonnée et fermée.
- **Onglet Contact** (`src/js/contact.js`) : message de bienvenue (boîte de messages propre au projet, aucun courriel)
  replié une fois lu ; **contact@alfamous.ca** en évidence pour écrire par courriel ; filtre (nom, objet, texte,
  réponses) ; onglets **Non lus** (par défaut), Réception, Envois, Répondus, Tous, et **Signalés** pour les modérateurs ;
  « Tout marquer comme lu » ; nombre de non lus sur l'onglet Contact du menu.
- **« + Ajouter un message »** : De (son nom ou Anonyme), À (Tous les visiteurs, Membres connectés, Modérateurs,
  Administrateurs — compris comme niveau ≥ 3), Objet, Texte ; « Enregistrer le brouillon » (privé, onglet Envois) et
  « Envoyer ». Anonyme : « À » bloqué sur « Tous les visiteurs », nom caché à tous sauf l'admin ; l'auteur répond dans
  son fil sous « Anonyme (auteur du message) ».
- **Règles de cohérence** : le public d'un message vaut pour ses réponses ; on modifie ou supprime son message tant
  qu'il n'a aucune réponse, sa réponse tant qu'elle est la dernière du fil ; tout membre signale (une fois, jamais son
  propre contenu) ; les modérateurs masquent (réversible) ; l'admin supprime. Non lu propre à chaque membre : un message
  redevient non lu à chaque nouvelle réponse ; à la première visite, les messages déjà présents comptent comme lus.
- Données (`docs/MODELE-DONNEES.md`) : `messages` (+ `reponsesMessage`, `auteurMessage`, `signalements`, `prive`),
  `brouillonsMessages`, `lus` ; index de groupe sur `auteurMessage.uid`. Règles fermées par défaut, **8 tests** avec
  l'émulateur (`tests/regles/messages.test.mjs`) ; logique pure `src/js/messages-outils.js` (5 tests). Essai de bout
  en bout du vrai code de l'onglet dans les émulateurs : 42 vérifications (visiteur, membre, anonyme, brouillon, non lus,
  filtre, signalement, masquage, suppression par l'auteur et par l'admin).
- **Retiré** : envoi de courriels et infolettre — Cloud Functions `envoyerMessage`, `repondreMessage`, `monAbonnement`,
  `infolettreAdmin`, `infolettre`, `infolettreAuto` (`functions/contact.js`, `contact-outils.js`, dépendance
  `nodemailer`), réécriture Hosting `/infolettre/**`, `src/js/courriel-config.js`, « Mon compte » et la case infolettre
  de la création de compte, `docs/COURRIEL.md`, secret de simulation des émulateurs. Le secret `CONFIG_COURRIEL` n'est
  plus utilisé (à supprimer de Secret Manager après le déploiement).
- `scripts/migrer-contact.mjs` (essayé dans les émulateurs) : les messages de l'ancien Contact deviennent des messages
  « Modérateurs » signés, avec leurs réponses (courriel de l'expéditeur sans compte ajouté au texte) ; collections de
  l'infolettre effacées. Émulateurs : 4 messages d'essai, non lus depuis le 20 nov.
- Corrigé au passage : la feuille de style de l'ancien Contact redéfinissait `.chiffres`, ce qui changeait l'affichage
  des chiffres du Lexique ; ils retrouvent leur style.
- Note : Contact et infolettre (PR n° 36) ont été déployés sur `alfamous-essai` puis `alfamous-atelier` le
  28 nov. 2026, avec l'accord de l'auteur (fonctions `envoyerMessage`, `repondreMessage`, `monAbonnement`,
  `infolettreAdmin`, `infolettre`, `infolettreAuto` ; secret `CONFIG_COURRIEL` à `{}`, solution provisoire sans envoi).

### Ajouté — Contact et infolettre (branche `contact/infolettre`)
- Maquette validée le 28 nov. 2026 (`docs/maquettes/contact.html`) ; décisions de l'auteur : envoi par Gmail (SMTP),
  expéditeur contact@alfamous.ca ; messages lus par les modérateurs et l'admin, réponse depuis l'application ;
  infolettre automatique, nouveaux articles seulement (le lundi à 9 h, heure de Montréal).
- **Onglet Contact** (`src/js/contact.js`, avant Aide) : formulaire ouvert aux visiteurs (nom et courriel du compte
  s'il est connecté), case infolettre jamais précochée, champ piège, 3 messages par heure par adresse IP et par
  courriel. Avis à contact@alfamous.ca à chaque message.
- **Messages reçus** (niveaux 2–3) : À traiter / Traités / Tous, filtre (nom, courriel, sujet, message **et réponses**)
  avec surlignage ; fil du message ; réponse envoyée par courriel et gardée dans le fil ; traité / à traiter ;
  suppression (admin).
- **Infolettre** : confirmation par courriel (Contact) ou par la vérification du compte (case de la création de
  compte, fenêtre « Mon compte » ouverte en cliquant son nom) ; trace du consentement ; envoi automatique des nouveaux
  articles (450 par jour au plus, suite le lendemain) ; pied LCAP (identité, adresse postale, contact) et lien de
  désabonnement en un clic, en-têtes `List-Unsubscribe` / `List-Unsubscribe-Post` ; page admin (totaux, envoi
  automatique, aperçu, envoi d'essai, envois passés). Liens `/infolettre/…` : réécriture Hosting vers la fonction.
- Cloud Functions `envoyerMessage`, `repondreMessage`, `monAbonnement`, `infolettreAdmin`, `infolettre`,
  `infolettreAuto` (`functions/contact.js`, nodemailer) ; secret `CONFIG_COURRIEL` hors Git (`docs/COURRIEL.md`).
  Émulateurs : aucun courriel ne part (collection `courrielsEssai`) ; 2 messages d'essai.
- Règles : `contact` lu par les niveaux 2–3 (seul « traité » modifiable), abonnés et infolettre fermés à tous ;
  3 tests avec l'émulateur. 7 tests des gabarits et validations ; essai de bout en bout dans les émulateurs
  (25 vérifications : message, confirmation, limite, réponse, infolettre, désabonnement en un clic, compte).
- Aide, `docs/MODELE-DONNEES.md`, `docs/DROITS.md`, `docs/COURRIEL.md`.
- **Solution provisoire (décision de l'auteur, 28 nov. 2026)** : `ENVOI_COURRIEL = false` (`src/js/courriel-config.js`).
  Les messages sont enregistrés et lus dans l'application ; « Répondre dans Gmail » ouvre la rédaction de Gmail
  (destinataire, « Re: sujet », message cité) avec le compte connecté ; « Autre messagerie » (mailto). L'infolettre est
  cachée (cases du formulaire et de la création de compte, « Mon compte », page admin) ; le code reste prêt. Le secret
  `CONFIG_COURRIEL` est créé vide (`{}`) pour que les fonctions se déploient ; pas d'avis par courriel à chaque message.
- **Compte obligatoire pour écrire (décision de l'auteur, 28 nov. 2026)** : `envoyerMessage` refuse les visiteurs et les
  comptes non vérifiés (`compteContact`, testé) ; nom et courriel viennent du jeton (plus d'adresse inventée ou
  usurpée). **Choix de la boîte pour répondre** : « Répondre depuis » (compte Gmail par défaut ou
  une boîte ajoutée, contact@alfamous.ca n'étant pas un compte), gardé dans le navigateur seulement (aucune adresse personnelle dans le code) ; paramètre
  `authuser` de Gmail.
- **Infolettre pour les membres, envoyée à la main (décisions de l'auteur, 28 nov. 2026)** : `INFOLETTRE = true`. Case
  « Recevoir l'infolettre » (jamais cochée d'avance) dans « Mon compte » (cliquer son nom), à la création de compte et
  dans Contact ; le courriel du compte vérifié vaut confirmation (aucun courriel envoyé). Page Infolettre (admin) :
  articles à annoncer (nouveaux depuis le dernier envoi), adresse postale (gardée dans le navigateur), sujet et texte
  prêts avec pied LCAP, « Copier les adresses (Cci) », « Ouvrir Gmail » (boîte choisie), « Marquer comme envoyée ».
  Désabonnement sans connexion : `/infolettre/desabonner` (on tape son adresse ; même réponse si elle n'est pas
  abonnée) ou décocher la case. `infolettreAdmin` : actions `liste` et `envoiManuel` ; tâche automatique inactive tant
  que l'envoi n'est pas configuré. Essai dans les émulateurs : 11 vérifications.
  contact@alfamous.ca n'existant pas (courriel refusé par Google : 550 5.1.1 NoSuchUser), le pied de l'infolettre donne
  comme contact la boîte d'envoi choisie (obligatoire, avec l'adresse postale, avant « Ouvrir Gmail »).
- Note : Biblio (PR n° 35) a été déployée sur `alfamous-essai` puis `alfamous-atelier` le 28 nov. 2026, avec l'accord
  de l'auteur (tests 129/129, règles 80/80).

### Ajouté — onglet Biblio (branche `biblio/onglet`)
- Maquette validée le 28 nov. 2026 (`docs/maquettes/biblio.html`) ; décisions de l'auteur : les membres proposent,
  un modérateur publie ; résumé de **300 caractères** au moins ; onglet entre Forum et Témoignages.
- **Onglet Biblio** (`src/js/biblio.js`) : ressources gratuites et légales (article, livre, audio, vidéo, site) ;
  liste des fiches publiées (plus récentes d'abord) avec filtre texte (titre, auteur, résumé, verset, racine ;
  surlignage, sans accents ni voyelles), filtre par type et par langue ; « Mes propositions non publiées ».
- **Fiche** : lien « Ouvrir la ressource », résumé, « pourquoi c'est utile », versets / racines / lexique liés
  (cliquables), qui a proposé et publié ; historique des versions ; « Signaler un lien mort ».
- **Proposer / modifier** : compteur du résumé, attestation « accès gratuit et légal » obligatoire, liens saisis
  « 2:153 · صبر · lexique:… » (`src/js/biblio-outils.js`, 5 tests). La personne qui propose modifie ou retire sa
  proposition tant qu'elle n'est pas publiée ; une fiche refusée redevient une proposition une fois corrigée.
- **Modérateurs** : publier, refuser (motif montré à la personne), masquer / republier, modifier toute fiche ;
  file « Biblio à valider » (propositions, liens signalés morts, fiches masquées) ; rappel des propositions en
  attente en tête de la liste. Admin : suppression définitive.
- **Articles** : « + Depuis Biblio… » dans le panneau Contexte ajoute une ressource aux sources ; son résumé passe
  dans le Dossier pour Claude (pas dans la page publique de l'article).
- Règles Firestore `biblio` (+ `versions`, `signalements`) fermées par défaut, 12 tests avec l'émulateur
  (`tests/regles/biblio.test.mjs`) ; aucun index composite (tri dans le navigateur).
- Émulateurs : 4 fiches d'essai (2 publiées, 1 proposée, 1 refusée). Aide, `docs/MODELE-DONNEES.md`, `docs/DROITS.md`.
- Note : le filtre de Membres (PR n° 34) a été déployé sur `alfamous-essai` puis `alfamous-atelier` le 28 nov. 2026,
  avec l'accord de l'auteur (tests 124/124, règles 68/68).

### Modifié — filtre de Membres aligné sur les autres onglets (branche `admin/filtre-membres`)
- Le champ existant (nom ou courriel, majuscules seulement ignorées) devient **« Filtrer les membres »** : nom,
  courriel et niveau (« modérateur », « bloqué »…), sans tenir compte des majuscules, des accents ni des voyelles
  arabes (`surligner.js`) ; se combine toujours avec Tous / Admins / Modérateurs / Bloqués / Courriel non vérifié.
- Terme surligné dans le nom et le courriel ; compteur « n sur N » inchangé.
- Seul le tableau est redessiné pendant la frappe (avant : toute la page, ce qui fermait le clavier arabe).
- Note : le filtre de Notes (PR n° 33) a été déployé sur `alfamous-essai` puis `alfamous-atelier` le 27 nov. 2026,
  avec l'accord de l'auteur (tests 124/124, règles 68/68).

### Ajouté — filtre de recherche dans Notes (branche `notes/filtre`)
- Champ **« Filtrer mes notes »** sous les boutons Toutes / Privées / Publiées : cherche dans le titre, le texte et la
  cible (verset, racine, entrée du lexique), sans tenir compte des majuscules, des accents ni des voyelles arabes
  (`surligner.js`, comme Forum et Témoignages). Se combine avec Toutes / Privées / Publiées.
- Terme surligné dans le titre et l'extrait ; quand il n'est pas dans le titre, l'extrait montre le passage trouvé.
  Compteur « n notes sur N ». Seule la liste est redessinée pendant la frappe (le champ garde le focus et le clavier
  arabe reste ouvert) ; le filtre est gardé au retour d'une note.
- Aide : Notes ajouté à la ligne « Filtres des listes ».
- Note : l'en-tête (PR n° 32) a été déployé sur `alfamous-essai` puis `alfamous-atelier` le 27 nov. 2026, avec
  l'accord de l'auteur (tests 124/124, règles 68/68, 207 pages d'articles).

### Modifié — en-tête affiné : logo, onglet Lecture en loupe, recherche seulement dans Lecture (branche `interface/entete-logo`)
- **Logo** : médaillon de `ZC2.png` (ancienne application, fichier seulement lu) recadré sans le texte « AL Famous »,
  réduit à 96 × 96 (`src/img/logo.png`, 25 Ko), affiché à 40 px devant « Alfamous » ; sert aussi d'icône d'onglet
  du navigateur et d'icône d'écran d'accueil (iPhone). Même logo sur les pages publiques des articles.
- **Onglet Lecture** : une loupe au lieu du mot (nom « Lecture et recherche » en infobulle et pour les lecteurs d'écran).
- **Champ de recherche principal et réglages (ME, MC, statistiques, commentaire traditionnel)** : affichés seulement
  dans Lecture (accueil, recherches, statistiques). Lexique, Articles, Notes, Forum, Témoignages, Membres et Aide ont
  leur propre filtre : l'en-tête collant y est plus bas, le contenu gagne de la place. La vue est calculée dès le
  `<head>` (pas de sursaut à l'ouverture), puis par le routeur (`vueDuLien`, `app.js`). Aide : une phrase.

### Ajouté — l'auteur retire son témoignage (branche `temoignages/retirer`)
- Bouton **« Retirer mon témoignage »** sur son propre témoignage (même publié en Anonyme), avec confirmation :
  suppression définitive du témoignage, de son historique et de `prive/auteur`, en un seul lot.
- Règles Firestore : retrait permis à l'auteur réel (d'après `prive/auteur`), témoignage non masqué ; retrait partiel
  refusé (`prive/auteur` ou historique seuls). L'admin garde « Supprimer définitivement ». 3 tests de plus (68/68).
- Aide, `docs/DROITS.md`, `docs/MODELE-DONNEES.md`.

### Ajouté — surlignage du filtre dans tous les onglets ; filtre du Forum (branche `temoignages/onglet`)
- Module commun `src/js/surligner.js` (tests `tests/surligner.test.mjs`) : surlignage sans majuscules, accents,
  voyelles arabes ni tatwīl, formes d'alif confondues ; seuls les nœuds de texte sont touchés (liens intacts).
- **Lecture** : la grille des sourates surligne le début du numéro, le nom arabe ou le nom latin (« kawthar » aussi).
- **Lexique** : clé et extrait surlignés (extrait pris près du passage trouvé) ; la fiche ouverte (`?q=`) surligne
  la clé et les définitions.
- **Articles** : titres et résumés surlignés ; l'article ouvert (`?q=`) surligne titre, chapeau et texte ; le filtre
  est gardé au retour à la liste.
- **Forum** : nouveau champ de filtre (titre, texte, **réponses**, auteur, verset ou racine) ; extrait du texte ou de
  la réponse trouvée (« ↪ Nom : … ») quand le terme n'est pas dans le titre. Les réponses sont lues fil par fil au
  premier terme tapé, puis gardées pendant la visite (relues si leur nombre change) : une requête « groupe de
  collections » demanderait d'ouvrir les règles, car la lecture d'une réponse dépend de son fil ; le fil ouvert (`?q=`) surligne titre et messages. Pendant la frappe, seule la liste est
  redessinée (le champ garde le focus).
- **Témoignages** : passent par le module commun (mêmes règles d'accents).
- Dans chaque cas, l'élément ouvert descend jusqu'au premier passage surligné. Aide : une ligne.

### Ajouté — onglet Témoignages et import depuis l'ancienne application (branche `temoignages/onglet`)
- Menu : onglet **Témoignages** avant Aide (`src/js/temoignages.js`, sur le modèle de l'onglet Articles) : liste
  (plus récents d'abord, filtre), lecture, « + Témoigner » (niveau ≥ 1, publié tout de suite, limite de fréquence),
  modification par l'auteur avec historique, masquage (2+), suppression (3).
- Case **« Masquer mon nom (publier en Anonyme) »** : la page affiche « Anonyme » ; le document public ne porte alors
  ni le nom ni le compte (sinon l'uid permettrait de retrouver la personne par ses commentaires). L'auteur réel est
  dans `temoignages/{id}/prive/auteur`, lu par lui seul et par l'admin ; c'est ce document qui lui donne le droit de
  modifier. La case peut être cochée ou décochée en modifiant.
- Règles Firestore `temoignages` (+ `versions`, `prive/auteur`, `prive/texte`) et 12 tests avec l'émulateur
  (`tests/regles/temoignages.test.mjs`).
- `npm run importer:temoignages` (`scripts/importer-temoignages.mjs`) : lit publiquement l'ancienne collection
  `temoignages` du projet `alfamous-amha` (API REST, aucune clé, rien n'y est écrit), copie locale dans
  `import/temoignages/` (hors Git). Seuls les témoignages approuvés sont repris (13 aujourd'hui) ; alias « anonyme »
  ou « moi » → Anonyme, « Amha » → Amha Nathali (relié à son compte) ; le courriel n'est jamais recopié ; HTML de
  l'ancien forum (`<br>`, liens) → texte simple. Modes à blanc, `--ecrire`, `--projet essai|prod`, `--verifier`,
  `--purger`, `--forcer`, comme l'import des articles. Tests : `tests/temoignages.test.mjs`.
- `npm run emulateurs:peupler` : deux témoignages d'essai du membre (un signé, un anonyme), puis import des vrais
  témoignages dans les émulateurs.
- Aide : section Témoignages.
- **27 nov. 2026, avec l'accord de l'auteur** : règles Firestore de cette branche déployées sur `alfamous-essai` puis
  `alfamous-atelier` ; 13 témoignages importés sur les deux projets (vérification : 13 conformes ; lecture publique
  contrôlée sans compte, aucun courriel, `prive/auteur` refusé aux visiteurs). Le code de l'onglet n'est pas encore
  déployé (Hosting) : il le sera après la fusion de la PR.
- Filtre de la liste : le terme est surligné (titre, extrait, signature) ; l'extrait commence près du passage trouvé
  s'il est loin dans le texte. Le témoignage ouvert depuis la liste filtrée (`#/temoignage/<id>?q=…`) surligne le
  terme dans le titre et le texte et défile jusqu'au premier passage ; le filtre est gardé au retour à la liste.
  Fonctions `surlignerDans` et `extrait` (`src/js/temoignages-outils.js`), testées.

### Ajouté — champ de recherche des sourates sur l'accueil (branche `interface/filtre-sourates`)
- Accueil (onglet Lecture) : un champ au-dessus de la grille filtre les sourates pendant la frappe, avec le nombre
  trouvé ; Entrée ouvre la première sourate affichée ; message si aucune ne correspond.
- Recherche par numéro (début du numéro), par nom latin (sans accents, tirets, ʿ ni ʾ ; ṯ ḏ ḫ š ġ aussi écrits
  th dh kh sh gh) ou par nom arabe (sans voyelles, formes d'alif confondues, avec ou sans l'article).
  Fonction `filtrerSourates` dans `src/js/sourates.js`, tests `tests/sourates.test.mjs`.
- Le champ a l'icône du clavier arabe ; la grille est filtrée sans être redessinée (le clavier reste ouvert).
- Aide : une ligne sur ce champ.

### Modifié — accueil Lecture sans explications (branche `interface/accueil-sans-aide`)
- L'encadré d'explications de l'accueil (onglet Lecture) est retiré : son contenu est dans l'onglet Aide, seule
  place des explications. L'accueil ne montre plus que la grille des sourates. Styles `.intro` retirés.

### Ajouté — fermeture des émulateurs par Claude (branche `outils/fermer-emulateurs`)
- `npm run fermer:emulateurs` (`scripts/fermer-emulateurs.mjs`) : ferme seulement les processus qui écoutent sur les
  ports d'Alfamous1 (émulateurs 4000, 4400, 4500, 5001, 5005, 8085, 9099, 9150, 9199 ; serveur local 5050), avec
  leurs enfants ; jamais le système. `--voir` affiche ce qui serait fermé. Tests : `tests/fermer-emulateurs.test.mjs`.
- `.claude/settings.json` : cette commande est autorisée sans confirmation (pas de `taskkill` général).
- `CLAUDE.md`, règle 10 : Claude l'utilise quand un essai local occupe les ports avant les tests des règles ou un
  déploiement.

### Modifié — en-tête compact et onglet Aide (branche `interface/entete-compacte`)
- Sous le champ de recherche, une seule ligne de réglages : cases **ME** (mot entier) et **MC** (mots contigus),
  avec info-bulle et nom accessible complets ; icône des statistiques (lien `#/stats`, sans libellé) ; menu des
  commentaires traditionnels sans libellé, valeur par défaut « No Comment » (rétrécit sur téléphone).
- Retirés de l'en-tête : la ligne d'exemples de saisie et la note « ℹ️ Le latin est cherché… », déplacées dans
  l'Aide.
- Nouvel onglet **Aide** (`#/aide`, dernier du menu) : explications de l'accueil Lecture, exemples de saisie, note
  sur la recherche en latin, rôle des réglages ME / MC / statistiques / commentaire. À compléter au fil de
  l'application.
- Menu : défile horizontalement sur téléphone (sept onglets possibles) ; le trait du bas devient une ombre
  intérieure pour ne pas être rogné.
- Textes mis à jour : accueil (ME / MC, lien vers l'Aide), bouton « décocher « MC » (mots contigus) ».
- **Clavier arabe à l'écran** (`src/js/clavier.js`) : icône collée au champ de recherche, aux champs « dir=auto »
  (filtres, clés du lexique, notes…) et aux zones de texte (dans la barre Copier / Effacer). Ouvert, il masque le
  clavier du système (`inputmode="none"`) ; fermé (bouton ×), l'inputmode d'avant est remis et le champ reprend le
  focus, ce qui rend le clavier du système. Suit le champ actif ; se ferme au changement d'écran. Rangée du bas :
  ×, +, espace, ⌫, ↵ (recherche ou retour à la ligne). Tests : `tests/clavier.test.mjs`.
- Clavier arabe, retours d'essai : icône sur **tous** les champs texte (titres, références, nom affiché, filtres…,
  plus seulement « dir=auto »), sur les zones de texte (en haut à droite, collée au champ, au lieu de la barre
  Copier / Effacer) et sur l'éditeur visuel des articles (masquée en mode HTML). Exclus : courriel, mot de passe,
  cases, lecteur audio, code HTML. Nouvelle page **123** : chiffres 0-9 et symboles : - ( ) { } [ ] | \ = * / < > etc.
  Le focus et le curseur sont rendus au champ quand l'icône est posée.
- Clavier arabe **compact et amovible** : petite fenêtre flottante (440 px au plus), déplaçable à la souris ou au doigt
  par sa barre du haut (nom, poignée, bouton ancrer / détacher, ×) ; mode **ancré** en bas, pleine largeur, au choix.
  Ancrage et position gardés dans le navigateur (`localStorage`, repli sans). S'il recouvre le champ, il se place
  dessous (ou dessus). Trois pages de trois rangées : lettres ; **123** chiffres et symboles ; **◌َ** voyelles et
  signes, chiffres arabes ١٢٣, ponctuation arabe et derniers symboles. Touches plus basses (36 px).
- Corrigé : dans le filtre de la liste des **Articles** (et celui des **Membres**), le clavier arabe se fermait à
  chaque lettre. Ces filtres redessinent leur champ à chaque frappe ; le clavier suit désormais le champ qui remplace
  le sien (clavier du système toujours masqué, icône reposée), au passage du focus ou, à défaut, à la frappe suivante.
  Test ajouté ; balayage dans Chrome des champs publics (recherche, Lexique, Articles, Forum, Notes, Aide).

### Ajouté — configuration de Claude Code et ménage (branche `outils/claude-config`)
- `.claude/settings.json` : réponses en français, mode auto ; commandes courantes autorisées (npm, node, git hors
  fusion, ouverture de PR, .bat d'essai) ; confirmation exigée pour fusionner, déployer et importer ; interdits :
  pousser sur main, forcer un push, `git reset --hard`, modifier `fTabVersets1.js` / `fTabLexique1.js`, lire les
  clés et secrets.
- `.gitignore` : ignore les exports d'émulateurs (`firebase-export-*/`) et les anciennes copies (`*.ancien.json`).
- Ménage local (fichiers non versionnés) : suppression de `package-lock.ancien.json` et de deux dossiers
  `firebase-export-*`.
- `CLAUDE.md` : nouvelle section « Répartition du travail » (Claude Code pour le code et le journal Notion du
  chantier ; Claude sur claude.ai pour le blog, les livres, le pilotage Notion et le cadrage ; l'auteur fait le lien).

### Modifié — tous les .bat : bon dossier et rien qui bloque (branche `outils/bat-robustes`)
- Les cinq .bat (`ESSAI_LOCAL`, `deployerAlfamous1`, `LANCER_ALFAMOUS1`, `LANCER_EMULATEURS`, `INVITE_ALFAMOUS1`) se
  placent explicitement dans le dossier Alfamous1 (celui du fichier, sinon `%USERPROFILE%\Desktop\Alfamous1`) et
  vérifient que c'est bien lui (package.json « alfamous1 ») ; sinon arrêt avec un message. Plus jamais le dossier par
  défaut de cmd (réglage AutoRun du PC vers Desktop\Alfamous).
- Avant de commencer, ils ferment ce qui peut les bloquer : processus qui écoutent sur les ports des émulateurs
  (4000, 4400, 4500, 5001, 5005, 8085, 9099, 9150, 9199) et du serveur local (5050). `ESSAI_LOCAL` et
  `deployerAlfamous1` ferment aussi les processus node/java d'Alfamous1 ou de Firebase et les autres fenêtres cmd
  (la leur et ses parents sont gardées). `LANCER_ALFAMOUS1` ne libère que le port 5050, `LANCER_EMULATEURS` que ceux
  des émulateurs.
- `deployerAlfamous1` remet aussi les `package-lock.json` (régénérés par npm) à leur version GitHub avant de passer
  sur main.

### Corrigé — `ESSAI_LOCAL.bat` restait sur main (branche `outils/essai-local-2`)
- Causes trouvées sur le PC : `functions/package-lock.json` modifié localement le 23 nov. (lien « alfamous1: file:.. »
  ajouté par une installation npm) faisait arrêter le script sur « modifications locales » ; et les commandes git
  lancées dans des sous-invites (`for /f`) subissaient le réglage AutoRun du PC, qui les renvoie vers Desktop\Alfamous.
- Correctifs : les deux `package-lock.json` (régénérés par npm) sont remis à leur version GitHub avant la
  vérification ; plus aucune commande git en sous-invite (fichiers temporaires dans %TEMP%\essai-alfamous1) ;
  la fermeture des fenêtres garde la fenêtre du script et tous ses parents ; journal `essai-local.log` dans le
  dossier (non versionné) pour le diagnostic à distance.

### Modifié — procédure fixe d'essai local (`ESSAI_LOCAL.bat`, branche `outils/essai-local`)
- Un double-clic : ferme toutes les autres fenêtres cmd.exe, les émulateurs et le serveur local ; récupère la
  dernière version préparée (branche la plus récente sur GitHub, ou `main`) et l'affiche ; s'arrête sans rien changer
  s'il y a des modifications locales ; puis outils, émulateurs, données d'essai, application et navigateur.
  `ESSAI_LOCAL.bat main` ou `ESSAI_LOCAL.bat <branche>` pour une version précise. Le script s'exécute depuis une
  copie dans %TEMP% (changer de branche ne le modifie pas en cours de route). README et CLAUDE.md (règle 9) à jour.
### Modifié — lecture, commentaires et champs (branche `interface/lecture-commentaires`, demande de l'auteur du 26 nov.)
- En-tête : le choix de la traduction passe sous la ligne des exemples et s'appelle « Commentaires traditionnels »
  (option « aucun ») ; une note ℹ️ sous les exemples : « Le latin est cherché dans la translittération, les
  commentaires Alfamous et le commentaire traditionnel choisi ». Le choix « Chercher le latin dans » est supprimé.
- Recherche en lettres latines (`chercherLatin`, `recherche.js`) : à la fois dans la translittération, dans le
  commentaire traditionnel choisi et dans les commentaires Alfamous des versets (lus une fois par session sur le
  serveur, masqués exclus, relus après chaque écriture). Chaque résultat indique « Trouvé dans : … » ; la
  translittération s'ouvre quand elle contient le mot, le commentaire traditionnel s'affiche surligné quand c'est lui.
- Le commentaire traditionnel choisi n'est plus sous chaque verset : il s'affiche en tête des commentaires du verset
  (bouton Commentaires), et le bouton le compte (ex. « 3 commentaires » = 2 Alfamous + 1 traditionnel).
- Translittération masquée par défaut ; bouton « Aa » à côté de ▶ sur chaque verset pour l'afficher ou la masquer.
- Onglet « Mes Notes » renommé « Notes », visible pour tous : sans connexion, « Connectez-vous pour utiliser Notes »
  avec Se connecter / Créer un compte ; courriel non vérifié, message dédié. « Mes Notes liées » → « Notes liées ».
- Icônes devant les boutons Modifier, Supprimer… et Enregistrer… de tous les écrans, et « Copier » / « Effacer »
  (avec « Annuler » pendant 8 s) sous chaque champ d'édition (commentaires, définitions, notes, réponses, motifs,
  article, Dossier pour Claude en copie seule) : module `src/js/champs.js`.
- Renvois dans les commentaires, définitions et notes : en plus de 3:14 et r:رحم, `r:3.14` (verset), `r:1`
  (sourate, dès 1:1), `p50` (page), `m:رحم+سلم` et `m:abc+xyz` (recherche de mots) ; un nombre seul reste du texte.
  Aide des champs mise à jour (`AIDE_RENVOIS`).
- Tests : `tests/lecture-commentaires.test.mjs` (recherche latine, icônes) et renvois ; `npm test` 96/96. Essai dans
  Chrome (ordinateur et 375 px), avec une traduction d'essai non versionnée.

### Ajouté — écouter et suivre la lecture (branche `lecture/ecouter-suivre`, cadrage `docs/LECTURE-AUDIO.md`)
- Bouton « écouter » rond à côté de la référence de chaque verset (onglet Lecture) : lit à partir de ce verset.
  Nom accessible « Écouter à partir du verset 3:14 », zone de toucher de 44 px.
- Lecture continue, un audio par verset : verset suivant à la fin de chaque verset, y compris d'une sourate à
  l'autre ; arrêt avec « Fin du texte » après 114:6 ; verset suivant préchargé. Récitation de Muhammad Ayyoub
  (récitateur du complexe du roi Fahd, choix de l'auteur), 128 kbps, publiée par EveryAyah
  (`Muhammad_Ayyoub_128kbps`), lue sur place, rien copié dans le dépôt ni dans Storage ; source isolée
  dans `urlAudio` (`src/js/lecteur-outils.js`) pour pouvoir en changer. Droits à vérifier avant la production.
- Suivi dans la page : le verset en cours est encadré et surligné, et placé entre l'en-tête et la fenêtre. Lecture
  lancée depuis une sourate ou une page : la page suit (versets de plus chargés, sourate ou page suivante ouverte,
  sans noter ces changements dans l'historique des recherches), seulement si elle suivait déjà (on peut consulter
  autre chose pendant l'écoute). Depuis une recherche : la liste reste, la fenêtre propose « Aller au verset ».
- Fenêtre de lecture (`src/js/lecteur.js`) attachée à la page entière : reste ouverte d'un onglet à l'autre.
  Référence et sourate, texte arabe et translittération (données du dépôt), lecture/pause, précédent/suivant,
  vitesse 0,75 · 1 · 1,25 · 1,5 (retenue dans le navigateur), réduire (pastille, aussi par Échap), fermer (= arrêt).
  Carte en bas à droite sur ordinateur, panneau en bas sur téléphone ; thèmes clair et sombre ; masquée à l'impression.
- « Reprendre à » : `p3` → premier verset de la page 3, `3` → 3:1, `3.14` → 3:14, analysés par `analyserRequete`
  (la même fonction que le champ de recherche) ; autre saisie refusée avec un message.
- Erreurs : fichier ou réseau indisponible → pause et message (pas de saut silencieux) ; lecture refusée par le
  navigateur → « Appuyez sur lecture pour démarrer ». Annonce du verset au lecteur d'écran (`aria-live`).
- `versetVoisin` partagé entre les boutons ⌃/⌄ des versets et le lecteur (plus de copie dans `app.js`).
- Tests `tests/lecteur.test.mjs` (14) : saisie, enchaînement, changement de sourate, fin du texte, pause, précédent/
  suivant, arrêt, erreurs, vitesse ; `npm test` 91/91. Essai dans Chrome (ordinateur et 375 px, sons de remplacement) :
  2:284 → 3:1 avec ouverture de la sourate 3, au-delà du 50e verset, onglet Forum, retour à Lecture, recherche puis
  « Aller au verset », Échap, fermeture sans son résiduel.

### Ajouté — sous-domaine forum.alfamous.ca
- Sur `forum.alfamous.ca` (même site Hosting que l'atelier), l'accueil ouvre directement l'onglet Forum (`/#/forum`), comme `blog.alfamous.ca` ouvre les articles. Aucun effet sur les autres domaines.

### Modifié — champ de recherche et champs de saisie (branche `interface/recherche`, maquette `docs/maquettes/recherche.html`)
- Bouton de recherche : une loupe (SVG intégré) au lieu du texte « Chercher » ; nom accessible « Chercher »
  (`aria-label`, info-bulle), la touche Entrée valide toujours. Bouton de 46 px au lieu de 102 px : le champ gagne
  56 px sur iPhone (233 → 289 px en largeur 375 px).
- Police d'au moins 16 px dans tous les champs de saisie (en dessous, l'iPhone zoome quand on touche le champ ; le zoom
  reste permis, pas de `maximum-scale` ni de `user-scalable=no`). Champs corrigés : « Comparer avec » et « Chercher
  le latin dans » (en-tête, 14 px), niveau d'un membre (14 px), panneau Contexte des articles — 11 champs « Ajouter »
  (14 px), type de point à vérifier et note d'un verset (13 px) —, code HTML de l'article et Dossier pour Claude
  (13 px), texte d'une note dans l'éditeur de Mes Notes (14 px : `font: inherit` reprenait la taille du libellé ; trouvé
  par le relevé dans le navigateur). Règle de base `input, select, textarea { font-size: max(16px, 1em) }` : un champ
  prend la taille de son parent, jamais moins de 16 px (couvre aussi les champs ajoutés plus tard). Les autres champs
  étaient déjà à 16, 17 ou 18 px.
- Thème sombre : la croix d'effacement du champ de recherche était de la couleur du fond (règle qui visait tous les
  boutons de la recherche) ; la règle ne vise plus que la loupe.
- Test `tests/champs-16px.test.mjs` : aucune règle de `app.css` ne met un champ sous 16 px, zoom non bloqué, loupe
  avec son nom accessible, champ en `font: inherit` sans taille ; `npm test` 77/77.
- Relevé dans le navigateur intégré sur les émulateurs du PC, connecté en admin d'essai : 82 champs en largeur 375 px
  et 65 en largeur ordinateur (lecture et commentaires, lexique et entrée, nouvelle entrée, articles, éditeur et
  panneau Contexte, Dossier pour Claude, insérer un verset, Mes Notes et nouvelle note, forum et fil, membres), tous à
  16 px ou plus. Recherche lancée par Entrée et par la loupe.
- Clavier arabe à l'écran : maquette faite, mise en œuvre remise à plus tard à la demande de l'auteur.

### Ajouté — onglet Articles, étape 6 : pages publiques, plan du site, flux, redirections de l'ancien blog
- `npm run construire -- --articles --projet essai|prod` : lit les articles publiés (clé de service hors dépôt) et écrit
  dans `dist/` une page par article (`/articles/<slug>/` : HTML assaini de nouveau, canonical, Open Graph, données
  structurées, date Blogger, versets liés vers l'atelier, « Lire et commenter dans l'atelier »), la liste par famille
  (`/articles/`, filtrée par libellé à `/articles/libelle/<libellé>/`), le flux Atom (`/articles/flux.xml`, 50 derniers
  articles), `/sitemap.xml` et `/robots.txt`. Feuille `src/css/articles-public.css`.
- alfamous-essai : pages `noindex` et `robots.txt` fermé ; seule la production (`blog.alfamous.ca`) est indexée.
- `firebase.json` : 213 redirections 301 de l'ancien blog (207 articles, libellés, flux, recherche, pages, archives)
  et la réécriture des pages de libellé ; vérifiées avec l'émulateur Hosting. Sur `blog.alfamous.ca`, l'accueil mène
  à `/articles/`.
- `deployerAlfamous1.bat` construit les pages avec la clé `%USERPROFILE%\cles\alfamous-<projet>.json` ; sans clé, il
  demande s'il faut continuer sans les pages. 13 tests (`tests/pages-articles.test.mjs`) ; `npm test` 72/72.

### Ajouté — onglet Articles, étape 5 : import du blog Blogger « Zoom-Coran »
- `npm run importer:articles` (`scripts/importer-articles.mjs`, `scripts/lib/import-articles.mjs`) : lit la sauvegarde
  Takeout `import/articles/feed.atom` et la fiche `import/articles/controle-familles.csv` (hors Git). À blanc par
  défaut (rapport `rapport-import.txt`, fiche `controle-import.csv`) ; `--ecrire`, `--verifier`, `--purger` ;
  émulateurs, `--projet essai`, `--projet prod` (confirmation PROD) ; `--forcer`.
- Articles : publiés → `publie` (adresse reprise de Blogger ; adresses identiques → titre complet), brouillons →
  `brouillon` ; signés Amha Nathali et reliés à son compte ; famille d'après la fiche ; libellés Blogger ; HTML
  assaini (34 `<style>`, 1 `<script>`, 3 cadres non YouTube retirés) ; versets repérés marqués « cités » ; version 1
  publiée, atelier, adresse réservée ; champ `import` (source, URL, dates et libellés Blogger).
- Images (205) téléchargées depuis Blogger et copiées dans Storage (`articles/<id>/images/blogger-…`), adresses
  réécrites ; une image introuvable garde son adresse Blogger et figure dans le rapport.
- Commentaires (51) : type `article`, « Anonymous » → Anonyme, « Amha NathAli » → Amha Nathali (relié à son compte),
  supprimés écartés (2), réponses précédées de « ↪ en réponse à … » ; les 14 de la page brouillon « Zoom-Coran » →
  fil du forum « Commentaires de l'ancienne page Zoom-Coran ».
- Un article modifié dans l'atelier depuis l'import n'est pas écrasé par un nouvel import (sauf `--forcer`).
- `deployerAlfamous1.bat` et le README déploient aussi les règles Storage (`--only hosting,firestore,functions,storage`),
  nécessaires aux images et fichiers des articles.
- Essai complet sur les émulateurs : 210 articles et 51 commentaires écrits, vérification conforme.
- `lireCsv` accepte un séparateur (« ; »). 6 tests (`tests/import-articles.test.mjs`) ; `npm test` 58/58.

### Ajouté — onglet Articles, étape 3b : panneau Contexte complet, liens, Dossier pour Claude
- Panneau **Contexte** (`src/js/articles-contexte.js`) : versets, racines (occurrences et versets d'après
  `racines.json`), entrées du lexique, sources, fichiers, discussions du forum (fils liés à l'article repérés
  automatiquement, ou ajoutés par leur adresse), Mes Notes liées, **vérification** (fait / déduction / hypothèse,
  « vérifié » ; rappel à la publication, sans bloquer), **définitions proposées** « à valider » (publiées au lexique
  seulement sur décision, avec confirmation), recherches Alfamous, articles liés (affichés en bas de l'article).
- **Dossier pour Claude** : brouillon et contexte en Markdown (consignes selon la famille, règle d'or, versets copiés
  de `donnees/texte`, occurrences des racines, définitions publiées du lexique, vérification, sources, notes, fils,
  articles liés, demande) ; modifiable, copier ou télécharger `.md`.
- **Articles sous les versets** (`src/js/articles-liens.js`) : ligne « Articles : … » sous chaque verset cité par un
  article publié (une requête par lot de 10 sourates affichées). **Fiche du lexique** : bloc « Articles ».
- **Ajouter au contexte…** (rédacteurs) : depuis la barre de sélection des versets et depuis la fiche du lexique.

### Ajouté — onglet Articles, étape 3a : liste, lecture, éditeur, publication
- Onglet **Articles** dans le menu (`src/js/articles.js`) : liste `#/articles` (familles, libellés, filtre des titres
  et résumés, 30 par page ; brouillons et articles retirés visibles des rédacteurs), lecture `#/article/<adresse>`
  (texte assaini, versets cités, sources, commentaires de type `article`, ligne du forum « cet article »).
- **Éditeur maison** (niveau ≥ 2) : modes Visuel et HTML, barre courte (titres, gras, italique, citation, listes,
  lien, image envoyée dans Storage, tableau, encadré, droite-à-gauche), « + Verset » (arabe et translittération copiés
  de `donnees/texte`), collage assaini, **import de fichiers** Word `.docx` (mammoth.js ; images envoyées dans
  Storage), HTML, Markdown, texte ; fichier d'origine rangé dans le contexte. Brouillon privé (`atelier/brouillon`),
  copie locale automatique (reprise proposée), « Enregistrer une version », historique (aperçu, restaurer),
  aperçu, publier (adresse vérifiée puis réservée), publier les modifications, retirer, republier.
- Panneau **Contexte** (étape 3a) : versets (cité, note, insérer), sources (publiées ou non), fichiers.
- `src/js/articles-assainir.js` (DOMPurify) : un seul assainissement pour l'affichage et l'enregistrement ;
  `src/js/articles-import.js` (Markdown, texte, Word). 8 tests (`tests/articles-assainir.test.mjs`,
  `tests/articles-import.test.mjs`, avec jsdom). `npm test` : 52/52.
- Bibliothèques servies par l'application (`vendor/`, `scripts/lib/vendor.mjs`) : DOMPurify 3.5 (MPL-2.0 ou
  Apache-2.0), mammoth.js 1.13 (BSD-2-Clause) ; SDK Firebase Storage ; relais de l'émulateur Storage (9199) dans
  `servir.mjs`. Index : libellé + famille.
- Articles d'essai dans `npm run emulateurs:peupler` (2 publiés, 1 brouillon, 1 commentaire).

### Ajouté — onglet Articles, étape 2 : données et règles (pas encore d'écran)
- `firestore.rules` : `articles/{id}` (lu par tous une fois publié, par les rédacteurs sinon), `atelier/brouillon`
  (version de travail privée), `versions/{n}` (historique), `slugs/{slug}` (adresses réservées) ; rédaction dès le
  niveau 2, un modérateur sur ses articles, l'admin sur tous ; publication en un seul lot (version « publiée » +
  adresse) ; un article publié n'est jamais modifié en direct. Commentaires de type `article` (article publié
  seulement) ; fil du forum lié à un article (`lien.type = 'article'`).
- `storage.rules` : `articles/{id}/images/` (lecture publique, images PNG/JPEG/GIF/WebP ≤ 5 Mo) et
  `articles/{id}/fichiers/` (rédacteurs, ≤ 25 Mo) ; propriétaire lu dans Firestore ; le reste reste fermé.
- `firestore.indexes.json` : 8 index pour les listes d'articles.
- `src/js/articles-outils.js` (slug, slug depuis Blogger, versets repérés dans un texte, sourates, libellés, versets
  cités) et 8 tests (`tests/articles.test.mjs`) ; 15 tests des règles (`tests/regles/articles.test.mjs`, à lancer sur
  le PC avec `npm run test:regles`).
- Sauvegarde Blogger examinée (`docs/ARTICLES.md` § 6) ; fiche `import/articles/controle-familles.csv` (hors Git).
- Création d'un article en deux requêtes (article, puis `atelier/brouillon`) : réunies dans un lot, les deux règles
  dépassaient la limite de 1 000 expressions par requête (tests sur le PC, 24 nov.). Comparaisons d'ensembles et
  garde-fou `resource != null` dans les règles des articles.

### Ajouté — onglet Articles : cadrage (rien de codé)
- `docs/ARTICLES.md` : modèle de données (`articles`, brouillon privé `atelier/brouillon`, `versions`, `slugs`,
  commentaires de type `article`, Storage), droits, éditeur, HTML assaini, import depuis Blogger, « Dossier pour
  Claude », pages publiques et redirection de blog.alfamous.ca ; 9 questions pour l'auteur.
- Maquette cliquable `docs/maquettes/articles.html` : liste et filtres, lecture et commentaires, éditeur et panneau
  Contexte, historique, Dossier pour Claude, ligne « Articles » sous un verset, fiche du lexique, page publique,
  fiche de contrôle de l'import. Titres et dates copiés de Blogger ; versets copiés de `donnees/` ; textes fictifs.
- Décisions de l'auteur du 24 nov. reportées (cadrage, maquette, `docs/DECISIONS.md`) : rédaction dès le niveau 2 ;
  éditeur maison simple avec « Importer un fichier » (Word `.docx`, HTML, Markdown, texte) ; commentaires Blogger
  importés (67 annoncés) ; éléments du panneau Contexte retenus. 7 questions restent ouvertes.
- Cadrage accepté par l'auteur (« ok pour tout ») ; import de tous les articles et commentaires depuis la sauvegarde
  complète de Blogger (.xml), articles signés Amha Nathali.

### Ajouté — phase 4 : import des commentaires de l'ancienne application
- `npm run importer` (`scripts/importer.mjs`) : lit les exports CSV de Versets1 et Lexique1 (dossier `import/`, hors Git)
  et écrit les commentaires dans `commentaires/` (types `verset` et `lexique`). À blanc par défaut (rapport
  `import/rapport-import.txt` et fiche de contrôle `import/controle-import.csv` avec un lien par commentaire) ;
  `--ecrire`, `--verifier` (Firestore relu et comparé au classeur), `--purger` (seulement les documents importés) ;
  émulateurs, `--projet essai` ou `--projet prod` (confirmation PROD).
- Décisions de l'auteur appliquées : seuls les commentaires d'Amha Nathali et d'Afrukh Ifereles ; signatures
  harmonisées ; clés du lexique sans voyelles (clés confondues regroupées et listées) ; date du 1er janvier 2024
  (midi, Montréal) pour les commentaires sans date, marquée `import.dateEstimee` ; commentaires d'Amha Nathali reliés
  à son compte (gmpcdz@gmail.com) ; comptes des anciens membres non importés ; ni les commentaires « Validé par »
  (commentaire validé et mention), ni les blocs non signés suivis d'une signature seule, ni les essais (lexique
  « todo », verset 5:1 « - »). Classeur du 22 nov. : 673 commentaires (320 de versets, 353 définitions sur 345 entrées).
- Identifiants stables (`imp-v-…`, `imp-l-…`) : relancer l'import remplace sans doublon. Champ `import`
  (source, clé d'origine, ordre, date brute, date estimée, date de l'import), toléré par les règles.
- 7 tests (`tests/import.test.mjs`).

### Corrigé — outils
- Dépendances des Cloud Functions installées par `npm ci` (ESSAI_LOCAL.bat, deployerAlfamous1.bat, `npm run emulateurs`) :
  `npm install` récrivait `functions/package.json` et `package-lock.json` sur le PC, ce qui bloquait ensuite
  `git checkout main` dans deployerAlfamous1.bat.

### Ajouté — onglet Membres (admins)
- Onglet **Membres** (`#/membres`, visible des seuls admins) : inscrits (nom, courriel, vérifié, inscription, dernière
  connexion, commentaires et définitions, fils et réponses du forum), recherche et filtres, niveau changé avec
  confirmation (jamais le sien), journal des changements. Maquette : `docs/maquettes/membres.html`.
- Premières **Cloud Functions** (`functions/`, Node 22, Montréal) : `membres` et `changerNiveau`, réservées aux admins ;
  blocage = sessions fermées ; journal dans `journalNiveaux` (fermé aux clients). 5 tests des fonctions pures
  (`tests/membres.test.mjs`) ; 1 test de règles (journal fermé).
- Émulateur Cloud Functions en local (port 5001, relayé par `servir.mjs`) ; `deployerAlfamous1.bat` déploie aussi les
  fonctions ; index `reponses.auteurUid` (groupe de collections).
- Messages en français pour « connexion par courriel non activée » et pour les erreurs des Cloud Functions.

### Ajouté — outils
- `deployerAlfamous1.bat` : mise à jour du code (main), tests, tests des règles, construction, puis déploiement du site
  et des règles et index Firestore (essai par défaut ; `prod` avec confirmation).

### Ajouté — phase 3 : lexique, racines proches, historique, copie de versets
- Onglet **Lexique** (`#/lexique`) : toutes les entrées par ordre alphabétique arabe, nombre de définitions, occurrences
  dans le Coran, extrait ; filtre sur la clé et le texte des définitions ; Racines du Coran / Expressions et autres ;
  « + Nouvelle entrée » (niveau 1 : clé sans voyelles et première définition).
- Fiche d'une entrée (`#/lexique/<clé>`) : occurrences, versets et sourates (si la clé est une racine), lien vers les
  versets, les amis et les déclinaisons ; définitions (même code que les commentaires : publier, modifier avec
  historique, signaler, masquer, supprimer) ; fils du forum et « Ouvrir une discussion » ; racines proches.
- **Racines proches (lettres communes)**, reprise des « synonymes » de l'ancienne application, calculées sur les
  racines du Coran, avec l'option « Sens inverse » ; entrées du lexique marquées.
- Encadré « Lexique » en tête des résultats d'une racine ; ligne « Lexique » dans la fiche d'un mot.
- **Historique des recherches** sous le champ (flèches, Entrée, Échap ; « Effacer ») suivi des clés du lexique qui
  commencent par la saisie ; synchronisé entre les machines d'un compte connecté (`historiques/{uid}`), local pour
  un visiteur.
- **Copie de versets** : case « Choisir » sur chaque verset, barre Aperçu · Copier · Vider, options (translittération,
  commentaire traditionnel, lien), texte simple et texte mis en forme.
- Règles Firestore de `historiques/{uid}` et 4 tests (`tests/regles/historiques.test.mjs`) ; tests des fonctions pures
  (`tests/lexique.test.mjs`, `historique.test.mjs`, `selection.test.mjs`) ; définitions d'essai dans
  `npm run emulateurs:peupler`.
- Liens « lexique » des notes et du forum cliquables ; ligne du forum aussi sous une entrée du lexique.

### Ajouté — phase 3 : cadrage du lexique
- Maquette cliquable `docs/maquettes/lexique.html` : liste du lexique, fiche d'une entrée (occurrences, définitions,
  racines proches, forum), encadré « Lexique » dans les résultats, historique des recherches, sélection et copie de
  versets ; 8 questions en attente. Versets et chiffres copiés de `donnees/` ; définitions fictives.

### Ajouté — phase 2 : limite de fréquence et niveaux
- Limite de 20 publications par heure et par membre (commentaires, notes, réponses, signalements), vérifiée par les
  règles (`limites/{uid}`, écrit dans le même lot) ; message clair avec l'heure de reprise ; modérateurs et admin exemptés.
- `npm run niveau` : nommer modérateur (2) ou admin (3), bloquer (0), lister ; émulateurs ou `--projet essai|prod`
  (confirmation pour la production) ; le niveau est relu au chargement de la page.
- Tests : 6 tests de la limite (`tests/regles/limite.test.mjs`) ; tous les tests de création passent par le compteur.

### Ajouté — phase 2 : Mes Notes et forum
- `ESSAI_LOCAL.bat` : émulateurs, données d'essai, application et navigateur en un double-clic.
- Onglets **Lecture · Mes Notes · Forum** sous le titre.
- Mes Notes (`#/notes`, `#/note/…`) : notes privées (titre facultatif, lien vers un verset, une racine ou une entrée du
  lexique), publication au forum, dépublication tant qu'aucun autre membre n'a répondu, suppression des notes privées.
- Forum (`#/forum`, `#/fil/…`) : fils par dernière activité, filtres, verset cité, réponses de la plus ancienne à la plus
  récente ; modifier (historique), signaler, masquer, supprimer selon le niveau.
- Sous les commentaires d'un verset : fils du forum sur ce verset, « Ouvrir une discussion », « Mes notes sur ce verset ».
- Règles Firestore de la collection `notes` (et `reponses`) ; 12 tests (`tests/regles/notes.test.mjs`) ; index ;
  notes et fils d'essai dans `npm run emulateurs:peupler`.

### Ajouté — phase 2 : écran des commentaires et comptes
- Bouton sous chaque verset (à droite de ⌃ / ⌄) : nombre de commentaires, ouvre et ferme ceux de ce verset seulement ;
  les plus récents en premier (contributeur, date, texte), liste qui défile ; liens automatiques 2:255 et r:….
- Écrire (niveau 1), modifier le sien avec historique, signaler, masquer / démasquer (niveau 2), supprimer (niveau 3).
- Comptes : connexion, création de compte (nom affiché = signature), vérification du courriel, mot de passe oublié,
  déconnexion ; niveau lu dans le jeton.
- `src/js/firebase.js` : émulateurs sur localhost, configuration de Hosting en ligne ; SDK Firebase 13.4.0 servi par
  l'application (`vendor/firebase/`, copié depuis node_modules par `construire` et `servir`).
- Serveur local : relais des appels vers les émulateurs (Auth, Firestore) par l'adresse de la page, pour les
  navigateurs qui refusent qu'une page joigne un autre port.
- `firestore.indexes.json` : index (type, cle, creeLe décroissant) pour la liste des commentaires.
- `npm run emulateurs:peupler` crée aussi des commentaires d'essai sur 112:1.

### Ajouté — phase 2 : commentaires (règles)
- Collection `commentaires` (versets et lexique) ouverte dans `firestore.rules` : lecture publique ; écriture dès le
  niveau 1 (courriel vérifié), signée du nom du compte, 4 000 caractères au plus ; modification par l'auteur avec
  historique (`versions/`) ; masquage réversible par les modérateurs (texte mis à part dans `prive/texte`) ;
  signalements (`signalements/{uid}`) ; suppression par l'admin.
- 12 tests de règles (`tests/regles/commentaires.test.mjs`) ; modèle de données dans `docs/MODELE-DONNEES.md`.
- Maquette v2 des commentaires avec les décisions de l'auteur ; « Signaler » ajouté à `docs/DROITS.md`.

### Ajouté — phase 2 : émulateurs Firebase
- `LANCER_EMULATEURS.bat` / `npm run emulateurs` : Auth, Firestore et Storage en local sur le projet fictif
  `demo-alfamous1` (aucun accès au nuage), console http://localhost:4000, données d'essai gardées dans `.emulateurs/`.
- `npm run emulateurs:peupler` : comptes d'essai des niveaux 0 à 3 (revendication `niveau`, docs/DROITS.md).
- `npm run test:regles` : tests des règles avec les émulateurs (`tests/regles/`) ; premier test : tout est fermé
  pour tous les niveaux.
- Outils de développement : firebase-tools, firebase, firebase-admin, @firebase/rules-unit-testing.

### Ajouté
- Lancement local rapide : double-clic sur `LANCER_ALFAMOUS1.bat` (http://localhost:5050), mode développement
  sans reconstruction (F5 suffit) ; `npm run servir:dist` pour essayer exactement ce qui sera déployé.
- Croix pour effacer le champ de recherche (aussi : touche Échap).
### Modifié
- Les « traductions » sont présentées comme des **commentaires traditionnels**, cités seulement pour la comparaison
  (« Comparer avec … », mention « (tradition) » sous chaque verset).

### Ajouté
- Bas de chaque verset : boutons ⌃ / ⌄ (centrés) pour afficher le verset précédent ou suivant juste
  au-dessus ou au-dessous, sans quitter les résultats (passage d'une sourate à l'autre géré).
- Aide quand « Mots contigus » ne donne aucun résultat (nombre de versets sans l'option, bouton pour la décocher).

### Ajouté — phase 1 : lecture et recherche
- Application web sans connexion (`src/`) : recherche par verset (2:255, 2:1-5), sourate, page Warsh,
  mot arabe ou translittéré (option mot entier), racine ; mot à mot au clic (lecture, racine, sens) ;
  vue racine avec amis, amis contigus et répartition par sourate ; thème clair/sombre ; mobile.
- Moteur de recherche testé (`src/js/recherche.js`, `npm test`).
- `npm run construire` (dossier `dist/` pour Firebase Hosting, sans `import/`), `npm run servir` (essai local),
  `npm run traductions` (téléchargement tanzil.net, à lancer sur le PC).
- Basmala séparée du verset 1 (112 sourates), affichée en tête de sourate.

### Ajouté — recherche avancée (parité avec l'ancienne application)
- Plusieurs mots ou racines (espace ou « + ») : versets contenant TOUS les termes ; option « mots contigus »
  (fenêtre de k mots, ordre libre) ; « mot entier » ; préfixes `r:` (racines) et `m:` (mots).
- Normalisation de l'ancienne application : lettres ا و ي non tapées ignorées (AWY), ة → ت, formes d'alif unifiées.
- Recherche dans la traduction tanzil choisie (« chercher le latin dans la traduction »), avec surlignage.
- Vue racine : onglets Versets, Amis (N paires, versets, distance moyenne et minimale, lien = N / distance
  moyenne, tri), Amis contigus (distance 1), Déclinaisons (formes et fréquences) ; répartition par sourate.
- Statistiques de toutes les racines (`#/stats`), filtre par première lettre.
- Index des racines construit sur la colonne Racines de Versets1 (alignée mot à mot), comme l'ancienne application.

- Socle du dépôt : licence GPL v3, README, règles de travail (CLAUDE.md), décisions.
- Configuration Firebase des projets `alfamous-essai` et `alfamous-atelier`.
- Règles Firestore et Storage fermées par défaut.
- Liste des traductions tanzil.net (`donnees/traductions/langues.json`).
- Script `scripts/convertir-classeur.mjs` : conversion des exports CSV du classeur Lexique-Coran
  (Versets1, Lexique1, Feuille22) en données découpées par sourate.
- Translittération savante calculée à partir de l'arabe (`scripts/lib/translitteration.mjs`),
  en remplacement des transcriptions de coran-seul.com.
- Données du texte : `donnees/texte/` (arabe, racines, page Warsh, translittération),
  `donnees/mots/` (mot à mot : translittération, racine, arabe, sens), `donnees/racines.json`
  (index des 1 797 racines → occurrences), `donnees/sourates.json`.
- Commentaires et lexique préparés pour Firestore dans `import/` (non versionné).
