# Terrain BO

Application web (PWA, hors ligne) pour préparer le dossier d'un terrain au Maroc à partir d'un n° de titre foncier, d'un n° de réquisition ou d'un nom :

1. **Chercher** : numéro ou nom, avec filtre par région, dans le moteur [bo.ai.mmsp.gov.ma](https://bo.ai.mmsp.gov.ma/) ;
2. **Choisir l'avis** : l'avis du Bulletin Officiel est importé et lu (propriété, requérant, superficie, limites…), avec correction des erreurs de scan ;
3. **Bornes** : une case E et une case N par borne (Lambert Nord / Sud Maroc), GPS, dessin ou import QField (.gpkg) ;
4. **PDF** : dossier en français et en arabe, avec plan, et fiche terrain rédigée par Claude.

Interface en français ou en arabe (bouton « ع / FR »), tutoriel au premier lancement, glossaire des mots du métier, sauvegarde et restauration des dossiers (bouton « ? »).

Réalisé grâce aux efforts personnels de M. Mohamed BAHAJJI. Les documents produits sont **indicatifs** et sans valeur officielle (voir l'avertissement dans l'application et les PDF).

Hébergement : GitHub Pages (branche `main`, dossier racine).

## Relais Cloudflare (`worker.js`)

Le relais sert à trois choses :

- transmettre la recherche au BO (le site du BO refuse les appels directs d'une autre application) ;
- appeler Claude avec **votre** clé API, gardée secrète dans Cloudflare, pour que les utilisateurs n'aient rien à coller ; seules la fiche terrain et la correction d'avis sont permises, avec une limite par jour ;
- compter des statistiques anonymes (nombre d'actions par jour, sans nom, numéro ni adresse).

### Mise à jour du code
Workers & Pages → `terrain-bo` → **Edit code** → remplacer tout par le contenu de `worker.js` → **Deploy**.

### Activer Claude pour tout le monde
1. Workers & Pages → `terrain-bo` → **Settings → Variables and Secrets → Add**.
2. Type **Secret**, nom `ANTHROPIC_API_KEY`, valeur : votre clé `sk-ant-…` → **Deploy**.
3. Facultatif, type **Text** : `LIMITE_IP` (demandes par adresse et par jour, 15 par défaut) et `LIMITE_JOUR` (total par jour, 200 par défaut).

### Limites et statistiques (recommandé)
1. **Storage & Databases → KV → Create**, nom `terrain-bo`.
2. Dans le worker : **Settings → Bindings → Add → KV namespace**, nom de variable `TBO`, espace `terrain-bo` → **Deploy**.
3. Ajouter une variable **Secret** `STATS_CODE` (un mot de passe), puis lire les chiffres sur `https://terrain-bo.<compte>.workers.dev/stats?code=<mot de passe>`.

Sans espace KV, les limites ne valent que par instance du relais : liez-le avant d'ouvrir Claude au public.

## Sécurité

- **Aucun secret dans le dépôt** : la clé Anthropic (`ANTHROPIC_API_KEY`), le code des statistiques (`STATS_CODE`) et la clé de signature Android (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASS`) vivent seulement dans Cloudflare et dans les secrets GitHub. Ne jamais copier le fichier `.keystore` ni son mot de passe dans le dépôt (il est public).
- **Politique de sécurité du contenu (CSP)** dans `index.html` : seuls les scripts de l'application s'exécutent (aucun script chargé d'un autre site). Si vous modifiez le petit script en tête de `index.html`, recalculez son empreinte `sha256-…` dans la balise CSP.
- **Clé API personnelle** (option avancée) : appel direct à l'API d'Anthropic, sans module chargé d'un CDN.
- **Verrou** : mot de passe dérivé par PBKDF2 (310 000 tours), essais manqués gardés même après un rechargement, attente doublée à chaque erreur.
- **Synchronisation** : chiffrement AES-GCM sur le téléphone, code d'espace tiré sans biais (≈ 99 bits).
- **APK** : sauvegarde Android (`allowBackup`) désactivée pour que les dossiers ne sortent pas du téléphone par adb ou le cloud.
- **Relais** : `/stats` lit le code dans l'en-tête `X-Stats-Code` (ou `?code=`), comparé à durée constante ; le chemin du PDF du BO est contrôlé. Après chaque modification de `worker.js`, recopiez-le dans Cloudflare (**Edit code → Deploy**) : il n'est pas déployé automatiquement.

## Tests

`tests/avis-reels.json` contient 22 avis réels du BO (1931-1949), et `tests/attendu.json` ce que l'application doit y lire.

```
npm i playwright
node tests/lecture-avis.mjs
```

## Application Android (APK)

L'APK est construit automatiquement par GitHub Actions (`.github/workflows/android.yml`) à chaque modification de `main`, avec Capacitor 9, puis publié dans la release **apk-latest** :
https://github.com/Abdelhamid2007/terrain-bo/releases/download/apk-latest/Terrain-BO.apk

Pour que chaque nouvelle version s'installe par-dessus l'ancienne (sans perdre les dossiers), ajoutez une fois deux secrets dans *Settings → Secrets and variables → Actions* : `ANDROID_KEYSTORE_B64` et `ANDROID_KEYSTORE_PASS` (clé de signature gardée hors du dépôt). Sans ces secrets, l'APK est signé avec une clé de test, à usage d'essai.

Construire à la main : Node 24, JDK 21, SDK Android, puis `npm install`, `npm run www`, `npx cap add android`, `npx cap sync android`, `cd android && ./gradlew assembleRelease`.
