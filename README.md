# Terrain BO

Application web (PWA, hors ligne) pour monter un dossier foncier marocain à partir d'un n° de titre foncier ou de réquisition :

- lecture de l'avis publié au Bulletin Officiel (français, arabe, anciens avis) — recherche sur [bo.ai.mmsp.gov.ma](https://bo.ai.mmsp.gov.ma/) ;
- relevé des bornes : GPS, coordonnées E/N Lambert Nord / Sud Maroc, dessin sur la carte ou import QField (.gpkg) ;
- plan cadastral (bornes, côtés, superficie en ha a ca, échelle) ;
- fiche terrain rédigée par Claude (clé API de l'utilisateur, gardée dans son navigateur) ;
- dossier PDF en français et en arabe.

Les documents produits sont **indicatifs** : ils ne remplacent pas les pièces officielles de l'ANCFCC ni la note de renseignements de l'agence urbaine.

Hébergement : GitHub Pages (branche `main`, dossier racine).

## Import automatique de l'avis (relais)

Le site du BO n'accepte pas les appels JSON venant d'une autre application (CORS).
Le fichier `worker.js` est un petit relais à déployer gratuitement sur Cloudflare Workers :

1. Créer un compte gratuit sur Cloudflare, puis **Workers & Pages → Create → Worker**, nom `terrain-bo`, **Deploy**.
2. **Edit code**, remplacer tout le code par le contenu de `worker.js`, **Deploy**.
3. Copier l'adresse `https://terrain-bo.<compte>.workers.dev` et la coller dans l'app : **Menu → Bulletin Officiel → Adresse du relais**.

Le relais ne transmet que la recherche (`/api/search`) et le lien PDF, et seulement pour `abdelhamid2007.github.io`.
