# MBAcademy Ads Lab

Simulateur de rentabilité publicitaire pour l'e-commerce : économie du produit, budget optimal, A/B test de landing pages et de créas, gestion multi-projets.

Les projets sont protégés par un compte unique (identifiant + mot de passe) et enregistrés sur le serveur.

## Structure

```
mbacademy-ads-lab/
├── index.php           # l'application (accessible uniquement connecté)
├── login.php           # page de connexion
├── logout.php          # déconnexion
├── setup.php           # création du compte, une seule fois
├── api.php             # lecture / enregistrement des projets
├── auth/
│   ├── bootstrap.php   # sessions, sécurité, limitation des tentatives
│   ├── .htaccess       # dossier interdit au navigateur
│   └── config.php      # créé par setup.php (jamais dans Git)
├── data/               # projets + sauvegardes (jamais dans Git, interdit au navigateur)
├── css/styles.css
├── js/app.js
├── assets/favicon.svg
└── .htaccess           # HTTPS forcé, index.php par défaut, fichiers internes bloqués
```

## Prérequis

Un hébergement avec **PHP 7.4 ou plus** (Hostinger Premium, Business ou Cloud) et le **SSL activé**. Pas de base de données nécessaire.

## Installation sur Hostinger

1. **SSL** : hPanel → Sécurité → SSL → activer sur le domaine.
2. **Envoi des fichiers**, au choix :
   - hPanel → Avancé → **Git** : dépôt `https://github.com/SalahO/mbacademy-ads-lab.git`, branche `main`, dossier `public_html` (vide). Puis « Déployer ».
   - ou Gestionnaire de fichiers / FTP : copier tout le contenu dans `public_html/`.
3. **Créer le compte tout de suite** : ouvrir `https://votre-domaine/` → la page « Créer votre compte » s'affiche. Choisir identifiant et mot de passe (10 caractères minimum). La page se désactive ensuite.
4. Les projets déjà présents dans le navigateur sont envoyés sur le serveur à la première connexion.

> Tant que le compte n'est pas créé, n'importe qui ouvrant le site pourrait le créer à votre place : faites l'étape 3 juste après le déploiement.

## Changer le mot de passe

Gestionnaire de fichiers → supprimer `auth/config.php` → rouvrir le site → recréer le compte. Les projets (`data/`) sont conservés.

## Données et sauvegardes

- Projets : `data/store.json`.
- Copies de secours automatiques : `data/backups/` (une toutes les 10 minutes au plus, 30 conservées). Pour restaurer, remplacer `store.json` par une copie.
- Après 5 mots de passe erronés, l'adresse IP est bloquée 15 minutes.
- Session fermée après 8 heures d'inactivité.

## Tester en local

```bash
php -S 127.0.0.1:8080
```

puis ouvrir http://127.0.0.1:8080
