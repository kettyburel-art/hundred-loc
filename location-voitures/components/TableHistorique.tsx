import Link from "next/link";
import { Plaque } from "./Silhouette";
import { euros, horodatage, nomPiece } from "@/lib/format";
import type { rechercherLocations } from "@/lib/historique";
export function TableHistorique({ l, vide, plaque = true }: { l: Awaited<ReturnType<typeof rechercherLocations>>; vide: string; plaque?: boolean }) {
  if (!l.length) return <p className="discret">{vide}</p>;
  return <div className="defile"><table><thead><tr>{plaque && <th>Véhicule</th>}<th>Locataire</th><th>Départ réel</th><th>Retour réel</th><th>Contrat et documents</th><th className="n">Montant</th></tr></thead><tbody>{l.map((r) => <tr key={r.id}>
    {plaque && <td><Link href={`/admin/vehicules/${r.vehicule_id}`}>{r.marque} {r.modele}</Link><br /><Plaque n={r.immatriculation} /></td>}
    <td><strong>{r.loc_prenom} {r.loc_nom}</strong><br />{r.loc_telephone}<br /><span className="petit">{r.loc_email}<br />{r.loc_adresse}, {r.loc_code_postal} {r.loc_ville}</span>{r.conducteurs.length > 0 && <><br /><span className="petit">Conducteurs : {r.conducteurs.map((c: { prenom: string; nom: string }) => `${c.prenom} ${c.nom}`).join(", ")}</span></>}</td>
    <td>{horodatage(r.depart_reel_le)}<br /><span className="petit">{r.depart_km.toLocaleString("fr-FR")} km</span></td><td>{r.retour_reel_le ? <>{horodatage(r.retour_reel_le)}<br /><span className="petit">{r.retour_km.toLocaleString("fr-FR")} km</span></> : "Pas encore rendu"}</td>
    <td><Link href={`/admin/reservations/${r.id}`}>{r.numero}</Link>{r.pieces.map((d: { id: string; type: string }) => <span key={d.id}><br /><a className="petit" href={`/api/pieces/${d.id}`} target="_blank">{nomPiece(d.type)}</a></span>)}{r.incidents > 0 && <><br /><span className="etiq rouge">{r.incidents} incident{r.incidents > 1 ? "s" : ""}</span></>}</td>
    <td className="n">{euros(r.total_cents)}<br /><span className="petit">Encaissé {euros(r.encaisse)}<br />Caution {euros(r.caution_cents)}</span></td></tr>)}</tbody></table></div>;
}
