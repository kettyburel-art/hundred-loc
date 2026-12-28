# Architecture

| Besoin | Choix |
|---|---|
| Site, administration, serveur | Next.js 16, React 19, TypeScript |
| Base centralisée | PostgreSQL |
| Comptes | Mots de passe hachés (scrypt), sessions révocables, cookie HttpOnly |
| Rôles | client, agent, admin, contrôlés côté serveur dans chaque page et action |
| Documents | Permis chiffrés en AES-256-GCM, consultations journalisées |

## Double réservation

Locations et maintenances sont dans une seule table, `occupations`. Une contrainte PostgreSQL (`EXCLUDE`) interdit deux périodes qui se touchent pour un même véhicule. La règle tient donc même si deux clients valident à la même seconde, ou si un autre programme écrit dans la base.

Un déclencheur refuse aussi toute réservation sans assurance validée couvrant toute la période, avec un contrôle technique expiré, ou sur un véhicule non restitué.

## Vie d'une réservation

permis à vérifier → en attente de paiement → confirmée → en cours → terminée

Une réservation non payée expire et libère ses dates. Le tarif, la caution et le texte des conditions acceptées sont figés dans la réservation.

« Réservé » et « En cours de location » sont calculés à partir des réservations, pour qu'ils ne puissent pas contredire le calendrier.

## Historique et contraventions

- Le locataire est retrouvé d'après les heures **réelles** de départ et de retour, pas les heures prévues. Une contrainte interdit deux locataires au même instant pour un même véhicule.
- Le nom, l'adresse et le permis du locataire sont copiés dans la réservation : l'historique reste exact si le client déménage.
- La base refuse la suppression d'une réservation et toute modification d'une location clôturée. Une purge RGPD, à écrire à l'étape 8, sera la seule exception.
- L'échéance de désignation est comptée depuis l'envoi de l'avis : 45 jours par défaut, modifiable dans les paramètres.
- Les pages publiques ne lisent ni l'immatriculation, ni le VIN, ni le contrôle technique.

## Étapes suivantes

- **Paiement** : page hébergée par le prestataire, confirmation par webhook signé. Aucun numéro de carte ne passe par l'application. Une préautorisation de caution a une durée limitée : à vérifier avec le prestataire pour les locations longues.
- **Signature** : prestataire externe, preuves conservées avec le contrat.
- **Photos** : aujourd'hui dans PostgreSQL, à déplacer vers un stockage de fichiers si le parc grandit.
- **API** : la logique est isolée dans `lib/`, prête à être exposée.
