import Link from "next/link";
import { exigerPersonnel } from "@/lib/auth";
import { sql } from "@/lib/db";
import { euros, horodatage } from "@/lib/format";
export default async function Page() {
  await exigerPersonnel();
  await sql("select expirer_reservations()");
  const [l, [s], [a]] = await Promise.all([sql(`select t.*,r.id as rid,r.numero,r.loc_prenom||' '||r.loc_nom as client,v.modele from transactions t join reservations r on r.id=t.reservation_id join vehicules v on v.id=r.vehicule_id order by t.le desc limit 300`),
    sql("select coalesce(sum(montant_cents) filter (where sens='encaissement'),0) as e, coalesce(sum(montant_cents) filter (where sens='remboursement'),0) as r from transactions"), sql("select coalesce(sum(total_cents),0) as t from reservations where statut='en_attente_paiement'")]);
  return <><h1>Paiements</h1><div className="chiffres"><div><b>{euros(s.e)}</b>Encaissé</div><div><b>{euros(s.r)}</b>Remboursé</div><div><b>{euros(a.t)}</b>À encaisser</div></div>
    {l.length ? <div className="defile"><table><thead><tr><th>Date</th><th>Réservation</th><th>Client</th><th>Véhicule</th><th>Opération</th><th className="n">Montant</th></tr></thead><tbody>{l.map((t) => <tr key={t.id}><td>{horodatage(t.le)}</td><td><Link href={`/admin/reservations/${t.rid}`}>{t.numero}</Link></td><td>{t.client}</td><td>{t.modele}</td><td>{t.sens === "encaissement" ? "Encaissement" : "Remboursement"}, {t.moyen}</td><td className="n">{t.sens === "remboursement" && "− "}{euros(t.montant_cents)}</td></tr>)}</tbody></table></div> : <p className="discret">Aucun paiement enregistré.</p>}</>;
}
