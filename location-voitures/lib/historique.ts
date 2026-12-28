import { normaliserPlaque, PLAQUE } from "./contraventions.ts";
import { sql } from "./db.ts";
export type Critere = { plaque?: string; date?: string; heure?: string; vehiculeId?: string };
/** Locations réelles (véhicule parti). Avec une heure : instant précis. Avec une date seule : toute la journée. */
export function rechercherLocations(c: Critere) {
  const w = ["r.depart_reel_le is not null"], val: unknown[] = [], p = (x: unknown) => `$${val.push(x)}`;
  if (c.vehiculeId) w.push(`v.id=${p(c.vehiculeId)}`);
  if (c.plaque) w.push(`${PLAQUE} like ${p(normaliserPlaque(c.plaque) + "%")}`);
  if (c.date && c.heure) { const t = `(${p(`${c.date} ${c.heure}`)}::timestamp at time zone 'Europe/Paris')`; w.push(`r.depart_reel_le<=${t} and (r.retour_reel_le is null or ${t}<r.retour_reel_le)`); }
  else if (c.date) { const d = p(c.date); w.push(`r.depart_reel_le < ((${d}::date+1)::timestamp at time zone 'Europe/Paris') and (r.retour_reel_le is null or r.retour_reel_le >= (${d}::date::timestamp at time zone 'Europe/Paris'))`); }
  return sql(`select r.id,r.numero,r.statut,r.client_id,r.loc_nom,r.loc_prenom,r.loc_telephone,r.loc_email,r.loc_adresse,r.loc_code_postal,r.loc_ville,r.depart_reel_le,r.retour_reel_le,r.depart_km,r.retour_km,r.total_cents,r.caution_cents,
      v.id as vehicule_id,v.immatriculation,v.marque,v.modele,
      (select coalesce(sum(case sens when 'encaissement' then montant_cents else -montant_cents end),0) from transactions t where t.reservation_id=r.id) as encaisse,
      (select coalesce(json_agg(json_build_object('nom',d.nom,'prenom',d.prenom)),'[]') from conducteurs d where d.reservation_id=r.id) as conducteurs,
      (select coalesce(json_agg(json_build_object('id',x.id,'type',x.type) order by x.ajoute_le),'[]') from pieces x where x.reservation_id=r.id) as pieces,
      (select count(*) from evenements e where e.reservation_id=r.id and e.type='incident') as incidents
    from reservations r join vehicules v on v.id=r.vehicule_id where ${w.join(" and ")} order by r.depart_reel_le desc limit 200`, val);
}
