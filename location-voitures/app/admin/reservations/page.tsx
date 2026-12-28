import { TableReservations } from "@/components/TableReservations";
import { listerReservations } from "@/lib/admin";
import { exigerPersonnel } from "@/lib/auth";
import { sql } from "@/lib/db";
import { estDate, STATUTS_RESERVATION } from "@/lib/format";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await exigerPersonnel();
  const q = await searchParams, w = ["true"], val: unknown[] = [], p = (x: unknown) => `$${val.push(x)}`;
  await sql("select expirer_reservations()");
  if (q.q?.trim()) { const x = p(q.q.trim()); w.push(`(position(lower(${x}) in lower(r.numero||' '||c.prenom||' '||c.nom||' '||v.marque||' '||v.modele||' '||v.immatriculation))>0)`); }
  if (q.statut in STATUTS_RESERVATION) w.push(`r.statut=${p(q.statut)}::statut_reservation`);
  if (estDate(q.du)) w.push(`r.fin>=${p(q.du)}::date`);
  if (estDate(q.au)) w.push(`r.debut<=${p(q.au)}::date`);
  const l = await listerReservations(w.join(" and "), val, "r.cree_le desc");
  return <><h1>Réservations</h1><form className="filtres"><label>Client, plaque ou numéro<input type="search" name="q" defaultValue={q.q} /></label>
    <label>Statut<select name="statut" defaultValue={q.statut}><option value="">Tous</option>{Object.entries(STATUTS_RESERVATION).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
    <label>Du<input type="date" name="du" defaultValue={q.du} /></label><label>Au<input type="date" name="au" defaultValue={q.au} /></label><button className="btn second">Rechercher</button></form>
    <TableReservations l={l} vide="Aucune réservation ne correspond." />{l.length === 200 && <p className="discret">Les 200 plus récentes sont affichées.</p>}</>;
}
