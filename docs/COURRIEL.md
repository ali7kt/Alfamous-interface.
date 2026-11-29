# Courriels : Contact et infolettre

Envoi par Gmail (SMTP), expéditeur **contact@alfamous.ca** (décision de l'auteur, 28 nov. 2026). Code :
`functions/contact.js` (fonctions), `functions/contact-outils.js` (gabarits, tests `tests/contact.test.mjs`),
`src/js/contact.js` (onglet). Maquette : `docs/maquettes/contact.html`.

## État actuel : solution provisoire (28 nov. 2026)
`ENVOI_COURRIEL = false` (`src/js/courriel-config.js`) : aucun courriel ne part de l'application. Les messages de
Contact sont lus dans « Messages reçus » ; la réponse s'écrit dans Gmail (bouton « Répondre dans Gmail ») ; l'infolettre
est cachée ; pour écrire, il faut un compte au courriel vérifié (nom et adresse du compte) ; la boîte qui répond se
choisit dans « Répondre depuis ». Le secret `CONFIG_COURRIEL` existe avec la valeur `{}` (il faut qu'il existe pour déployer les fonctions).

Infolettre (`INFOLETTRE = true`) : les membres au courriel vérifié cochent « Recevoir l'infolettre » (« Mon compte »,
création de compte, Contact) ; l'admin l'envoie **à la main** depuis Gmail (page Infolettre : adresses à coller en
**Cci**, texte prêt, puis « Marquer comme envoyée »). Désabonnement : `/infolettre/desabonner` (on tape son adresse)
ou décocher la case.
Pour activer l'envoi : faire les étapes ci-dessous (mot de passe d'application de contact@alfamous.ca, adresse postale),
remplacer la valeur du secret, passer `ENVOI_COURRIEL` à `true`, redéployer.

## À faire une fois, avant le premier déploiement des fonctions
1. **Mot de passe d'application Gmail** (compte Gmail qui enverra) : Compte Google → Sécurité → Validation en deux
   étapes (activée) → Mots de passe des applications → créer « Alfamous ». Garder les 16 lettres.
2. **Envoyer en tant que contact@alfamous.ca** : Gmail → Paramètres → Comptes → « Envoyer des e-mails en tant que » →
   ajouter contact@alfamous.ca (code de vérification reçu à cette adresse). Sans cela, Gmail remplace l'expéditeur
   par l'adresse du compte.
3. **Secret `CONFIG_COURRIEL`** (Secret Manager, jamais dans Git), pour chaque projet :
   ```
   npx firebase functions:secrets:set CONFIG_COURRIEL --project essai
   npx firebase functions:secrets:set CONFIG_COURRIEL --project prod
   ```
   Valeur demandée (une ligne JSON) :
   `{"utilisateur":"compte@gmail.com","motDePasse":"xxxx xxxx xxxx xxxx","adressePostale":"C.P. …, ville (Québec) code postal"}`
   Facultatif : `"hote"` et `"port"` pour un autre serveur d'envoi que Gmail (par défaut `smtp.gmail.com`, port 465),
   par exemple celui qui héberge la boîte contact@alfamous.ca (« utilisateur » et « motDePasse » sont alors ceux de
   cette boîte).
   Changer la valeur plus tard : même commande, puis redéployer les fonctions.

Sans `adressePostale` (exigée par la LCAP), l'infolettre automatique ne part pas ; Contact et les réponses marchent.
Sans le secret, le déploiement des fonctions échoue (Firebase demande sa valeur).

## Fonctionnement
- **Contact** : `envoyerMessage` enregistre le message (`contact/{id}`), prévient contact@alfamous.ca (« Répondre »
  y répond au visiteur) ; 3 messages par heure au plus par adresse IP et par courriel ; champ piège contre les robots.
- **Réponses** : `repondreMessage` (niveau ≥ 2) envoie la réponse et la garde dans `contact/{id}/reponses`.
- **Abonnement** (LCAP) : case jamais précochée ; confirmation par courriel (formulaire Contact) ou par la vérification
  du compte (inscription, « Mon compte ») ; trace dans `abonnes/{empreinte}.consentement` (date, source, texte de la case).
- **Infolettre** : `infolettreAuto` chaque jour à 9 h (Montréal). Le lundi, s'il y a des articles publiés depuis le
  dernier envoi, un envoi commence ; 450 courriels par jour au plus (limite de Gmail ~500), la suite le lendemain.
  Le premier lundi fixe seulement le point de départ (les anciens articles ne sont pas renvoyés).
- **Désabonnement** : lien de chaque envoi (`/infolettre/desabonner?j=…`, réécriture Hosting vers la fonction
  `infolettre`) et en-têtes `List-Unsubscribe` / `List-Unsubscribe-Post` (bouton des messageries, un clic).
  Les liens ouverts (GET) montrent un bouton ; seul le clic (POST) agit, pour que les robots des messageries ne
  confirment ni ne désabonnent rien.
- **Essai local** : aucun courriel ne part ; chacun est écrit dans `courrielsEssai` (console http://localhost:4000).
  La page Infolettre (admin) a un bouton « lancer la tâche du lundi ».

## Plus tard
Au-delà de quelques centaines d'abonnés, passer à un service d'infolettre (Brevo, Mailjet) : seule la fonction
`envoyer()` de `functions/contact.js` change.
