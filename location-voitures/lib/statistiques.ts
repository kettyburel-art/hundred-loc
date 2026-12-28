import { sql } from "./db.ts";
export type Rentabilite = { id: string; modele: string; marque: string; jours: number; encaisse: number; frais: number };
/** Encaissements nets, frais et jours réellement loués entre deux dates incluses. Les charges mensuelles sont comptées au prorata (30,44 jours par mois). */
export const rentabilite = (debut: string, fin: string) => sql<Rentabilite>(`select v.id,v.marque,v.modele,
    (select count(distinct j) from reservations r, generate_series($1::date,least($2::date,aujourdhui()),interval '1 day') j where r.vehicule_id=v.id and r.depart_reel_le is not null
      and (r.depart_reel_le at time zone 'Europe/Paris')::date<=j::date and coalesce((r.retour_reel_le at time zone 'Europe/Paris')::date,aujourdhui())>=j::date) as jours,
    (select coalesce(sum(case t.sens when 'encaissement' then t.montant_cents else -t.montant_cents end),0) from transactions t join reservations r on r.id=t.reservation_id where r.vehicule_id=v.id and (t.le at time zone 'Europe/Paris')::date between $1 and $2) as encaisse,
    (select coalesce(sum(e.cout_cents),0) from evenements e where e.vehicule_id=v.id and e.le between $1 and $2) + round(v.charges_mensuelles_cents * ($2::date-$1::date+1) / 30.44)::int as frais
  from vehicules v order by v.marque, v.modele`, [debut, fin]);
