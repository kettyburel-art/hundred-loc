import { sql, transaction } from "./db.ts";
import { aujourdhui, estDate, localParis } from "./format.ts";
import { journaliser } from "./journal.ts";
import { ErreurMetier } from "./reservations.ts";

export const normaliserPlaque = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Plaque comparée sans tirets ni espaces. */
export const PLAQUE = "regexp_replace(upper(v.immatriculation),'[^A-Z0-9]','','g')";

export type Declaration = { immatriculation: string; infraction: string; envoye: string; recu: string; reference: string; nature: string; montant: number; observations: string };
export async function declarer(d: Declaration, par: string): Promise<string> {
  if (d.recu > aujourdhui()) throw new ErreurMetier("La date de réception est dans le futur.");
  if (d.infraction > localParis(new Date())) throw new ErreurMetier("La date de l'infraction est dans le futur.");
  try {
    return await transaction(async (q) => {
      const { rows: [v] } = await q.query(`select id,immatriculation from vehicules v where ${PLAQUE}=$1`, [normaliserPlaque(d.immatriculation)]);
      if (!v) throw new ErreurMetier("Aucun véhicule du parc ne porte cette immatriculation.");
      const { rows: [c] } = await q.query(
        `insert into contraventions(vehicule_id,infraction_le,avis_envoye_le,recu_le,reference,nature,montant_cents,observations,reservation_id,statut)
         select $1, t, $3,$4,$5,$6,$7,$8, location_a($1,t), case when location_a($1,t) is null then 'nouvelle' else 'locataire_identifie' end::statut_contravention
         from (select $2::timestamp at time zone 'Europe/Paris' as t) x returning id, reservation_id`,
        [v.id, d.infraction, d.envoye, d.recu, d.reference, d.nature, d.montant, d.observations]);
      await journaliser(par, "contravention.declaree", d.reference, { vehicule: v.immatriculation, locataire_identifie: !!c.reservation_id }, q);
      return c.id;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new ErreurMetier("Cette référence est déjà enregistrée.");
    throw e;
  }
}
export async function identifier(id: string, par: string) {
  const [c] = await sql("update contraventions set reservation_id=location_a(vehicule_id,infraction_le), statut='locataire_identifie' where id=$1 and statut='nouvelle' and location_a(vehicule_id,infraction_le) is not null returning reference", [id]);
  if (c) await journaliser(par, "contravention.locataire_identifie", c.reference);
  return !!c;
}
export async function changerStatut(id: string, statut: string, observations: string, par: string) {
  const [c] = await sql("select reference,reservation_id,statut from contraventions where id=$1", [id]);
  if (!c) throw new ErreurMetier("Contravention introuvable.");
  if (["locataire_identifie", "designation_a_effectuer"].includes(statut) && !c.reservation_id) throw new ErreurMetier("Aucun locataire n'est identifié pour cette infraction.");
  await sql("update contraventions set statut=$2, observations=$3 where id=$1", [id, statut, observations]);
  await journaliser(par, "contravention.suivie", c.reference, { de: c.statut, vers: statut });
}
export async function constaterDesignation(id: string, le: string, preuve: string, par: string) {
  if (!estDate(le) || le > aujourdhui()) throw new ErreurMetier("Vérifiez la date de désignation.");
  if (!preuve) throw new ErreurMetier("Indiquez le numéro d'accusé ou de recommandé.");
  const [c] = await sql("update contraventions set statut='designation_effectuee', designation_le=$2, designation_preuve=$3 where id=$1 and reservation_id is not null and $2::date>=avis_envoye_le returning reference", [id, le, preuve]);
  if (!c) throw new ErreurMetier("La désignation exige un locataire identifié et une date postérieure à l'avis.");
  await journaliser(par, "contravention.designation_constatee", c.reference, { le, preuve });
}
/** Dossiers encore ouverts, avec l'échéance de désignation comptée depuis l'envoi de l'avis. */
export const listerContraventions = (delai: number, ou = "true", val: unknown[] = []) => sql(
  `select k.*, v.immatriculation, v.marque, v.modele, r.loc_prenom||' '||r.loc_nom as locataire, k.avis_envoye_le + ${Math.trunc(delai)} as echeance,
    k.avis_envoye_le + ${Math.trunc(delai)} - aujourdhui() as reste, k.statut in ('nouvelle','locataire_identifie','designation_a_effectuer') as ouverte
   from contraventions k join vehicules v on v.id=k.vehicule_id left join reservations r on r.id=k.reservation_id where ${ou} order by ouverte desc, echeance`, val);
