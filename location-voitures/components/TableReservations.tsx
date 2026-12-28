import Link from "next/link";
import { Etiquette } from "./Etiquette";
import { Plaque } from "./Silhouette";
import { dateCourte, euros, heure } from "@/lib/format";
import type { LigneReservation } from "@/lib/admin";
export function TableReservations({ l, vide }: { l: LigneReservation[]; vide: string }) {
  if (!l.length) return <p className="discret">{vide}</p>;
  return <div className="defile"><table><thead><tr><th>Réservation</th><th>Client</th><th>Véhicule</th><th>Départ</th><th>Retour</th><th className="n">Total</th><th>Statut</th></tr></thead>
    <tbody>{l.map((r) => <tr key={r.id}><td><Link href={`/admin/reservations/${r.id}`}>{r.numero}</Link></td><td>{r.client}</td><td>{r.marque} {r.modele}<br /><Plaque n={r.immatriculation} /></td>
      <td>{dateCourte(r.debut)}<br />{heure(r.heure_depart)}</td><td>{dateCourte(r.fin)}<br />{heure(r.heure_retour)}</td><td className="n">{euros(r.total_cents)}</td>
      <td><Etiquette s={r.statut} />{r.annulation_demandee_le && r.statut === "confirmee" && <><br /><span className="etiq rouge">Annulation demandée</span></>}</td></tr>)}</tbody></table></div>;
}
