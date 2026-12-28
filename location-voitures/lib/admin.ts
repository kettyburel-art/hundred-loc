import { sql } from "./db.ts";
/** Statut affiché : « Réservé » et « En cours de location » découlent des réservations, jamais d'une saisie manuelle. */
export const STATUT_CALCULE = `case when exists(select 1 from reservations r where r.vehicule_id=v.id and r.statut='en_cours') then 'en_location'
  when v.statut<>'disponible' then v.statut::text
  when exists(select 1 from occupations o where o.vehicule_id=v.id and o.reservation_id is null and o.periode @> aujourdhui()) then 'maintenance'
  when exists(select 1 from occupations o join reservations r on r.id=o.reservation_id where o.vehicule_id=v.id and r.statut in ('a_verifier','en_attente_paiement','confirmee') and upper(o.periode)>aujourdhui()) then 'reserve'
  else 'disponible' end`;
export type LigneReservation = { id: string; numero: string; debut: string; fin: string; heure_depart: string; heure_retour: string; statut: string; total_cents: number; annulation_demandee_le: Date | null; client: string; client_id: string; marque: string; modele: string; immatriculation: string; vehicule_id: string };
export const listerReservations = (ou: string, val: unknown[] = [], ordre = "r.debut, r.heure_depart", limite = 200) => sql<LigneReservation>(
  `select r.*, c.prenom||' '||c.nom as client, v.marque, v.modele, v.immatriculation from reservations r join clients c on c.id=r.client_id join vehicules v on v.id=r.vehicule_id where ${ou} order by ${ordre} limit ${limite}`, val);
