import { sql } from "./db.ts";
import type { Palier } from "./format.ts";
export type Vehicule = {
  vin: string | null; charges_mensuelles_cents: number; puissance_fiscale: number | null; puissance_din: number | null; motorisation: string; portes: number | null; climatisation: string; equipements: string; km_inclus_jour: number | null; paliers: Palier[];
  id: string; immatriculation: string; marque: string; modele: string; version: string; categorie: string; annee: number;
  kilometrage: number; carburant: string; boite: string; places: number; tarif_jour_cents: number; caution_cents: number;
  ct_valide_jusquau: string | null; description: string; statut: string; photo: string | null;
};
const PHOTO = `(select id from photos p where p.vehicule_id=v.id order by (vue='avant') desc, cree_le limit 1) as photo,
  (select coalesce(json_agg(json_build_object('jours_min',jours_min,'tarif_jour_cents',tarif_jour_cents) order by jours_min),'[]') from paliers_tarif t where t.vehicule_id=v.id) as paliers`;
// Seules colonnes lues pour les pages publiques : ni immatriculation, ni VIN, ni contrôle technique.
const PUBLIC = ["id","marque","modele","version","categorie","annee","kilometrage","carburant","boite","places","tarif_jour_cents","caution_cents","description","statut",
  "puissance_fiscale","puissance_din","motorisation","portes","climatisation","equipements","km_inclus_jour"].map((c) => "v." + c).join(",");
export type VehiculePublic = Omit<Vehicule, "immatriculation" | "vin" | "ct_valide_jusquau" | "charges_mensuelles_cents"> & { libre_des: string | null };
// Premier jour réellement louable dans les 60 prochains jours.
const LIBRE = `(select j::date from generate_series(aujourdhui(), aujourdhui()+60, interval '1 day') j where motif_non_louable(v.id, daterange(j::date,j::date,'[]')) is null
  and not exists(select 1 from occupations o where o.vehicule_id=v.id and o.periode @> j::date) order by j limit 1) as libre_des`;
export async function mesFavoris(client?: string): Promise<Set<string>> {
  return new Set(client ? (await sql<{ vehicule_id: string }>("select vehicule_id from favoris where client_id=$1", [client])).map((x) => x.vehicule_id) : []);
}
export async function vehiculePublic(id: string): Promise<VehiculePublic | undefined> {
  return (await sql(`select ${PUBLIC}, ${PHOTO}, ${LIBRE} from vehicules v where id=$1`, [id]))[0];
}

export type Filtres = { debut?: string; fin?: string; categorie?: string; marque?: string; modele?: string; max?: number; jours?: number; ids?: string[] };
export async function chercher(f: Filtres): Promise<VehiculePublic[]> {
  await sql("select expirer_reservations()");
  const w = ["v.statut='disponible'"], val: unknown[] = [];
  const p = (x: unknown) => `$${val.push(x)}`;
  if (f.debut && f.fin) {
    const per = `daterange(${p(f.debut)}::date,${p(f.fin)}::date,'[]')`;
    w.push(`motif_non_louable(v.id,${per}) is null`, `not exists(select 1 from occupations o where o.vehicule_id=v.id and o.periode && ${per})`);
  }
  if (f.categorie) w.push(`v.categorie=${p(f.categorie)}`);
  if (f.marque) w.push(`v.marque=${p(f.marque)}`);
  if (f.modele) w.push(`position(lower(${p(f.modele)}) in lower(v.modele))>0`);
  if (f.ids) w.push(`v.id=any(${p(f.ids)}::uuid[])`);
  // Le budget est comparé au tarif réellement appliqué pour la durée demandée.
  if (f.max) w.push(`coalesce((select t.tarif_jour_cents from paliers_tarif t where t.vehicule_id=v.id and t.jours_min<=${p(f.jours ?? 1)} order by t.jours_min desc limit 1), v.tarif_jour_cents)<=${p(Math.round(f.max * 100))}`);
  return sql(`select ${PUBLIC}, ${PHOTO}, ${LIBRE} from vehicules v where ${w.join(" and ")} order by v.tarif_jour_cents, v.marque`, val);
}
export async function vehicule(id: string): Promise<Vehicule | undefined> {
  return (await sql(`select v.*, ${PHOTO} from vehicules v where id=$1`, [id]))[0];
}
export type Occupation = { id: string; vehicule_id: string; debut: string; fin: string; motif: string; reservation_id: string | null; numero: string | null; statut: string | null; client: string | null };
export async function occupations(debut: string, fin: string, vehiculeId?: string): Promise<Occupation[]> {
  await sql("select expirer_reservations()");
  return sql(`select o.id,o.vehicule_id,lower(o.periode) as debut,upper(o.periode)-1 as fin,o.motif,o.reservation_id,r.numero,r.statut,
      c.prenom||' '||c.nom as client
    from occupations o left join reservations r on r.id=o.reservation_id left join clients c on c.id=r.client_id
    where o.periode && daterange($1::date,$2::date,'[]') and ($3::uuid is null or o.vehicule_id=$3) order by 3`, [debut, fin, vehiculeId ?? null]);
}
