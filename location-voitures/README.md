# Location de voitures

Application web : site client et espace administrateur, reliés à une base PostgreSQL.

## Ce qui fonctionne 

- Catalogue, recherche par dates, filtres, fiche véhicule, calendrier de réservation
- Compte client, coordonnées, envoi du permis (chiffré), historique, annulation
- Parc : fiches, photos, assurances, contrôle technique, statuts, blocage de périodes
- Calendrier par véhicule et calendrier général, actualisés toutes les 10 secondes
- Contrôle d'éligibilité et vérification du permis avant toute confirmation
- Paiements hors ligne et remboursements saisis par l'agence, départs et retours avec kilométrage
- Tableau de bord, rôles admin et agent, journal inaltérable, paramètres de la société

- Historique par immatriculation : locataire, conducteurs, heures réelles, kilométrages, documents, incidents
- Recherche d'un locataire par plaque, date et heure
- Contraventions : locataire identifié automatiquement, suivi, alerte de délai, éléments de désignation
- Fiches commerciales : galerie par vue, équipements, puissance, kilométrage inclus, tarifs selon la durée
- Entretiens, réparations et incidents par véhicule

L'application n'envoie jamais de désignation : l'administrateur la fait lui-même, puis la note.

- Identité noire et champagne, modes sombre et clair, slogan modifiable dans les paramètres
- Espace client : réservations, contrats, factures, paiements, favoris, informations
- Contrats, paiements, statistiques et rentabilité par véhicule

Le visuel d'accueil (`public/img`) vient du modèle 3D « Car Concept » (Eric Chadwick, Darmstadt Graphics Group, CC BY 4.0), modifié. Gardez cette mention dans le pied de page tant que l'image est utilisée.

## Ce qui n'existe pas encore

Ne pas ouvrir au public avant que ces points soient traités :

- Paiement en ligne, caution (préautorisation) et factures (étape 5)
- Contrat PDF et signature électronique (étape 6). En attendant, un contrat signé peut être ajouté en photo ou PDF
- États des lieux guidés avec comparaison (étape 7). En attendant, ils peuvent être ajoutés en photo ou PDF
- Purge automatique des permis, export et effacement RGPD, registre, mentions légales, cookies (étape 8)
- E-mails et SMS, y compris « mot de passe oublié » et vérification de l'adresse e-mail
- Rappels d'échéance pour les entretiens
- Sauvegardes : à activer chez l'hébergeur de la base

## Installer

Il faut Node.js 22.18 ou plus et une base PostgreSQL 14 ou plus.

1. `npm install`
2. Copier `.env.example` en `.env`, puis remplir `DATABASE_URL` et `CLE_CHIFFREMENT`
3. `npm run migrer` crée les tables
4. `npm run creer-admin` crée votre compte administrateur
5. Facultatif, pour un essai : `npm run demo` ajoute 6 véhicules fictifs
6. `npm run dev`, puis ouvrir http://localhost:3000

En production : `npm run build` puis `npm start`, derrière HTTPS. Les commandes `migrer` et `creer-admin` se lancent depuis un ordinateur, avec l'adresse de la base de production.

## Base Supabase

Les migrations `000` et `004` rangent les extensions et ferment l'accès public (Data API) à toutes les tables. Après chaque nouvelle table, activer aussi `row level security` dans sa migration. `DATABASE_URL` se trouve dans Supabase, bouton « Connect ». Elle contient le mot de passe de la base : elle va dans `.env`, jamais sur GitHub.

## Mettre en ligne

GitHub Pages ne convient pas : il n'héberge que des pages sans serveur ni base de données. Il faut un hébergeur Node.js et une base PostgreSQL, de préférence tous deux dans l'Union européenne.

## Tests

`DATABASE_URL=…/location_test npm run migrer`, puis la même variable avec `npm test`. Les tests effacent la base : son nom doit contenir « test ».
