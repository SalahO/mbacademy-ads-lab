# MBAcademy Ads Lab

Simulateur de rentabilité publicitaire pour l'e-commerce : économie du produit, budget optimal, A/B test de landing pages et de créas, gestion multi-projets.

Site 100 % statique (HTML + CSS + JavaScript, sans build ni serveur applicatif).

## Structure

```
mbacademy-ads-lab/
├── index.html          # structure de la page (header, onglets, conteneur)
├── css/styles.css      # charte graphique MBAcademy et mise en page
├── js/app.js           # logique : calculs, curseurs, projets, graphiques
└── assets/favicon.svg  # logo MB
```

## Tester en local

Ouvrir `index.html` dans un navigateur suffit. Pour un rendu identique à la production :

```bash
python3 -m http.server 8080
```

puis ouvrir http://localhost:8080

## Déployer

N'importe quel hébergeur de fichiers statiques convient. Il suffit d'envoyer le dossier tel quel.

- **Netlify** : app.netlify.com → « Add new site » → « Deploy manually » → glisser le dossier.
- **Vercel** : `npx vercel` dans le dossier (Framework : « Other », pas de commande de build).
- **GitHub Pages** : pousser le dossier dans un dépôt, puis Settings → Pages → branche `main`, dossier `/root`.
- **Hébergement classique (OVH, o2switch, Hostinger…)** : envoyer le contenu du dossier par FTP dans `public_html/` ou `www/`.

## Données

- Les projets sont enregistrés dans le `localStorage` du navigateur de chaque utilisateur (clé `mba-adslab-v3`).
- Aucune donnée n'est envoyée à un serveur. Chaque élève a ses propres projets.
- Sauvegarde et partage : bouton « Exporter » sur la carte d'un projet, puis « Importer comme nouveau projet » dans l'onglet Projets.

## Dépendances externes

Uniquement les polices Google Fonts (Inter, Plus Jakarta Sans). Sans connexion, le site utilise les polices système.
