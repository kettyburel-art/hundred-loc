import Link from "next/link";
import { declarerContravention } from "@/actions/admin";
import { ChampPhoto } from "@/components/ChampPhoto";
import { Formulaire } from "@/components/Formulaire";
import { Plaque } from "@/components/Silhouette";
import { exigerPersonnel } from "@/lib/auth";
import { listerContraventions } from "@/lib/contraventions";
import { aujourdhui, dateCourte, euros, horodatage, STATUTS_CONTRAVENTION } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
export default async function Page() {
  await exigerPersonnel();
  const l = await listerContraventions(+(await lireParametres()).delai_designation_j);
  return <><h1>Contraventions</h1><details className="bloc" open={!l.length}><summary className="fort">Enregistrer une contravention</summary><div style={{ marginTop: 16 }}><Formulaire action={declarerContravention} bouton="Enregistrer et chercher le locataire"><div className="champs">
    <label>Immatriculation<input name="immatriculation" placeholder="AB-123-CD" required /></label><label>Date et heure de l&apos;infraction<input type="datetime-local" name="infraction" required /></label>
    <label>Avis envoyé le<input type="date" name="envoye" max={aujourdhui()} required /><span className="aide">Date imprimée sur l&apos;avis : elle fait courir le délai.</span></label><label>Avis reçu le<input type="date" name="recu" max={aujourdhui()} required /></label>
    <label>Référence<input name="reference" required /></label><label>Nature de l&apos;infraction<input name="nature" required /></label><label>Montant en euros<input name="montant" inputMode="decimal" required /></label><ChampPhoto name="fichier" label="Copie de l'avis" pdf />
    <label className="plein">Observations<textarea name="observations" rows={2} /></label></div></Formulaire></div></details>
    {l.length ? <div className="defile"><table><thead><tr><th>Référence</th><th>Véhicule</th><th>Infraction</th><th>Locataire</th><th className="n">Montant</th><th>Échéance</th><th>Statut</th></tr></thead><tbody>{l.map((c) => <tr key={c.id}><td><Link href={`/admin/contraventions/${c.id}`}>{c.reference}</Link></td><td><Plaque n={c.immatriculation} /></td><td>{horodatage(c.infraction_le)}<br /><span className="petit">{c.nature}</span></td><td>{c.locataire ?? "Non identifié"}</td><td className="n">{euros(c.montant_cents)}</td>
      <td>{c.ouverte ? <span className={"etiq " + (c.reste < 0 ? "rouge" : c.reste <= 15 ? "ambre" : "")}>{c.reste < 0 ? "Dépassée" : `${c.reste} j`}, {dateCourte(c.echeance)}</span> : ""}</td><td>{STATUTS_CONTRAVENTION[c.statut]}</td></tr>)}</tbody></table></div> : <p className="discret">Aucune contravention enregistrée.</p>}</>;
}
