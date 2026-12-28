# API Pollution

## Préparer PostgreSQL avec pgAdmin

1. Installer PostgreSQL et pgAdmin, puis démarrer le serveur PostgreSQL local.
2. Dans pgAdmin, se connecter au serveur avec le mot de passe choisi pendant
   l'installation.
3. Clic droit sur **Databases** > **Create** > **Database...** et créer une base
   nommée `pollution_db`.
4. À partir de ce dossier (`api`), copier `.env.example` vers `.env`, puis
   renseigner `DB_PASSWORD` avec le mot de passe de l'utilisateur PostgreSQL.
5. Installer les dépendances et lancer l'API :

   ```sh
   npm install
   npm run dev
   ```

Au démarrage, l'API se connecte à `pollution_db`, crée la table `pollutions` si
elle n'existe pas encore et insère cinq signalements fictifs de démonstration
uniquement si la table est vide. Les exemples sont situés à Strasbourg et
couvrent plusieurs types de pollution. Si la table contient déjà des données,
le jeu de démonstration n'est pas ajouté. Dans pgAdmin, actualiser
**Schemas > public > Tables** pour voir la table.

## Tester les routes GET

- `http://localhost:3000/api/pollutions` : liste des mesures
- `http://localhost:3000/api/pollutions/1` : mesure d'identifiant 1
- `http://localhost:3000/health` : état de l'API

## Indice de dangerosité

L'indice est facultatif et permet à l'interface d'afficher le niveau associé.
Pour une base existante, ajouter la colonne avant de relancer l'API :

```sql
ALTER TABLE pollutions
ADD COLUMN IF NOT EXISTS "indiceDangerosite" DOUBLE PRECISION;
```

La connexion locale utilise `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
`DB_PASSWORD` et `DB_SSL`. Pour une base distante, `DATABASE_URL` peut remplacer
ces paramètres. Ne pas versionner le fichier `.env`.

## Administration des comptes

Configurer `ADMIN_LOGIN` et `ADMIN_PASSWORD` dans `api/.env` pour créer le
compte administrateur au démarrage. Le mot de passe doit comporter au moins
8 caractères ; il est stocké sous forme de hash. À chaque démarrage, les
identifiants configurés sont appliqués au compte administrateur. Si le login
existe déjà pour un compte ordinaire, l'API refuse de démarrer : choisissez un
login distinct. Définir aussi
`AUTH_TOKEN_SECRET` avec une valeur secrète longue et aléatoire : les jetons
d'administration expirent après 8 heures. Sans cette variable, l'API génère
une clé temporaire au démarrage et les jetons cessent alors d'être valides au
redémarrage.

Après connexion avec ce compte, l'application ouvre `/admin/users`. Cette page
permet de consulter les comptes et de supprimer les comptes ordinaires. Les
routes API de liste et de suppression sont protégées côté serveur ; le compte
administrateur ne peut pas être supprimé depuis cette interface.

## Tester les JWT avec Postman

L'API expose la connexion demandée à
`POST http://localhost:3000/api/auth/login`, avec l'adresse email et le mot de
passe. La réponse contient `accessToken` et l'objet public `user`. L'ancienne URL
`POST http://localhost:3000/api/auth` et
`POST http://localhost:3000/api/utilisateur/login` restent disponibles pour
l'ancien formulaire qui envoie le login :

```json
{
  "login": "votre-login",
  "password": "votre-mot-de-passe"
}
```

Le nouvel endpoint attend :

```json
{
  "email": "vous@example.com",
  "password": "votre-mot-de-passe"
}
```

Dans l'onglet **Tests** de la requête Postman, vérifier la réponse et enregistrer
le token reçu dans le corps dans une variable de collection :

```javascript
pm.test("Login réussi", () => pm.response.to.have.status(200));

const body = pm.response.json();
pm.test("La réponse contient le token et l'utilisateur", () => {
  pm.expect(body.accessToken).to.be.a("string");
  pm.expect(body.user).to.be.an("object");
});

pm.collectionVariables.set("accessToken", body.accessToken);

pm.test("Aucun mot de passe n'est renvoyé", () => {
  pm.expect(body.user).not.to.have.property("password");
  pm.expect(body.user).not.to.have.property("passwordHash");
});
```

Créer ensuite `GET http://localhost:3000/api/pollutions`. Dans **Authorization**,
choisir le type **Bearer Token** et saisir `{{accessToken}}`. Le test doit
retourner `200`. Les détails de pollution et toutes les créations, modifications
et suppressions sont également protégés. Pour vérifier les refus, relancer une requête sans authentification,
puis avec un header `Authorization: Token <token>` ou un token modifié : chaque
requête protégée doit retourner `401`.

Pour vérifier l'expiration, modifier temporairement `TOKEN_LIFETIME` de `"8h"`
à `"5s"` dans `src/controllers/token-auth.ts`, puis redémarrer l'API. Se
reconnecter pour obtenir un nouveau token, attendre au moins 6 secondes et
relancer le GET : le résultat attendu est `401`. Remettre ensuite `"8h"`,
redémarrer l'API et se reconnecter pour obtenir un token valide.

## Changement de mot de passe

Un utilisateur connecté peut envoyer `PATCH /api/users/me/password` avec son
mot de passe actuel et un nouveau mot de passe d'au moins 8 caractères. La route
vérifie le mot de passe actuel, puis stocke uniquement le nouveau hash.
