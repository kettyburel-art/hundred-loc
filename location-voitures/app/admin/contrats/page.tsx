import Link from "next/link";
import { Plaque } from "@/components/Silhouette";
import { exigerPersonnel } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dateCourte } from "@/lib/format";
export default async function Page() {
  await exigerPersonnel();
  const l = await sql(`select * from (select r.id,r.numero,r.debut,r.fin,r.loc_prenom||' '||r.loc_nom as client,v.immatriculation,v.modele,(select p.id from pieces p where p.reservation_id=r.id and p.type='contrat_signe' order by ajoute_le desc limit 1) as piece
    from reservations r join vehicules v on v.id=r.vehicule_id where r.statut in ('confirmee','en_cours','terminee')) x order by piece is not null, debut desc limit 200`);
  const m = l.filter((r) => !r.piece).length;
  return <><h1>Contrats</h1>{m > 0 && <p className="message ambre">{m} location{m > 1 ? "s" : ""} sans contrat signé. Ajoutez-le depuis la réservation.</p>}
    {l.length ? <div className="defile"><table><thead><tr><th>Réservation</th><th>Client</th><th>Véhicule</th><th>Période</th><th>Contrat</th></tr></thead><tbody>{l.map((r) => <tr key={r.id}><td><Link href={`/admin/reservations/${r.id}`}>{r.numero}</Link></td><td>{r.client}</td><td>{r.modele}<br /><Plaque n={r.immatriculation} /></td><td>{dateCourte(r.debut)} au {dateCourte(r.fin)}</td><td>{r.piece ? <a href={`/api/pieces/${r.piece}`} target="_blank">Ouvrir le contrat signé</a> : <span className="etiq ambre">Manquant</span>}</td></tr>)}</tbody></table></div> : <p className="discret">Aucune réservation confirmée.</p>}</>;
}
