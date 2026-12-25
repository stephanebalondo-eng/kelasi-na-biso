# Déploiement Vercel + Render

L'application utilise un frontend React/Vite et une API PHP. Vercel sert le frontend et transmet `/api/*` au service Render. Render conserve SQLite sur le disque monté dans `/var/data`.

## Prérequis

- Un dépôt GitHub privé avec le code source, connecté à Vercel et Render.
- Un compte Vercel.
- Un compte Render. La configuration utilise un service Docker payant et un disque persistant de 1 Go. Le tarif Render consulté est d'environ 7 USD/mois pour le service et 0,25 USD/Go/mois pour le disque, hors taxes et changements de tarifs. Vérifiez le montant dans Render avant de confirmer.
- Le domaine Vercel de production et l'URL Render du backend.

Le dépôt GitHub actuel ne contient pas encore le code source. Après authentification GitHub sur cet ordinateur, ajoutez et vérifiez les fichiers avant le premier push :

```powershell
git add -A
git status --short
git diff --cached --name-only
```

Les règles Git/Docker excluent les bases SQLite, les dépendances, les builds, les fichiers d'environnement et la photo locale. Vérifiez que la liste préparée ne contient aucune donnée ou secret avant de commit/push ; ne forcez pas l'ajout de fichiers ignorés.

## 1. Déployer le frontend Vercel

Importez le dépôt GitHub dans Vercel avec :

- **Root Directory** : `apps/web`
- **Framework** : Vite
- **Build Command** : `npm run build`
- **Output Directory** : `dist`

Ces valeurs sont également définies dans `apps/web/vercel.json`. La règle `/api/*` transmet les requêtes à `https://kelasi-na-biso-api.onrender.com`. Si Render attribue une autre URL, remplacez cette destination par l'URL réelle avant le déploiement de production.

## 2. Déployer l'API Render

Dans Render, créez un Blueprint à partir du dépôt privé. Render lira `render.yaml` et utilisera `server/Dockerfile`. La configuration prévoit :

- la région Frankfurt ;
- le plan `starter` ;
- un disque persistant de 1 Go monté dans `/var/data` ;
- `/api/health` comme contrôle de santé.

Au moment de créer le service, réglez ces variables d'environnement :

| Variable | Valeur |
| --- | --- |
| `APP_ENV` | `production` |
| `KELASI_DATA_DIR` | `/var/data` |
| `KELASI_ALLOWED_HOST` | Le nom d'hôte du service Render, sans `https://` ni chemin |
| `KELASI_ALLOWED_ORIGIN` | L'origine Vercel de production, par exemple `https://kelasi-na-biso.vercel.app`, sans chemin |

`APP_ENV` et `KELASI_DATA_DIR` sont déjà déclarés dans `render.yaml`. Les deux autres valeurs sont volontairement demandées au déploiement. Elles protègent l'API contre les hôtes et origines inattendus. N'autorisez que l'origine Vercel de production.

## 3. Vérifier avant usage

1. Vérifiez `https://<hôte-render>/api/health` : la réponse doit contenir `"status":"ok"`.
2. Vérifiez `https://<domaine-vercel>/api/health` : la réécriture Vercel doit transmettre la requête au même backend.
3. Sur Vercel, vérifiez que `/login` et `/register` se rechargent directement.
4. La base Render est neuve. Créez le compte administrateur initial via l'inscription, puis testez la connexion, les opérations et le téléchargement d'un document.
5. Définissez et testez une procédure de sauvegarde/restauration du disque avant d'y mettre des données scolaires réelles.

## Données locales

La base locale `server/data/kelasi.sqlite` n'est pas copiée vers Render : elle est exclue de Git et de l'image Docker. Le déploiement initialise une base vide. Le transfert de données scolaires doit faire l'objet d'une migration distincte, avec sauvegarde vérifiée et autorisation explicite.

## Limite du déploiement

Les fichiers de configuration sont préparés localement, mais aucun service Vercel/Render n'a été créé et aucun code ni donnée n'a été téléversé. Le dépôt GitHub doit d'abord recevoir les sources, puis les comptes Vercel et Render doivent être connectés. L'URL Render inscrite dans `apps/web/vercel.json` doit correspondre au domaine réellement attribué au service.
