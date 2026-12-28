import Link from "next/link";
import { notFound } from "next/navigation";
import { annulerMaReservation } from "@/actions/client";
import { Actualiser } from "@/components/Actualiser";
import { Etiquette } from "@/components/Etiquette";
import { Formulaire } from "@/components/Formulaire";
import { exigerClient } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dateFr, estUuid, euros, heure, horodatage, nomPiece } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await exigerClient(`/compte/reservations/${id}`), p = await lireParametres();
  if (!estUuid(id)) notFound();
  await sql("select expirer_reservations()");
  const [r] = await sql("select r.*,v.marque,v.modele,v.immatriculation from reservations r join vehicules v on v.id=r.vehicule_id where r.id=$1 and r.client_id=$2", [id, u.id]);
  if (!r) notFound();
  const contrats = await sql("select id,type from pieces where reservation_id=$1 and type in ('contrat_signe','facture','etat_depart','etat_retour') order by ajoute_le", [id]);
  const paye = r.statut === "confirmee";
  const contact = [p.telephone, p.email].filter(Boolean).join(" ou ");
  return <div className="page pile-l" style={{ maxWidth: 720 }}><Actualiser />
    <div className="pile"><Link href="/compte">Mon compte</Link><div className="rang entre"><h1>{r.marque} {r.modele}</h1><Etiquette s={r.statut} /></div></div>
    {r.statut === "a_verifier" && <p className="message ambre">L&apos;agence vérifie votre permis. Vos dates sont gardées jusqu&apos;au {horodatage(r.expire_le)}.</p>}
    {r.statut === "en_attente_paiement" && <p className="message ambre">Vos dates sont gardées jusqu&apos;au {horodatage(r.expire_le)}. Pour régler, contactez l&apos;agence{contact && ` : ${contact}`}.</p>}
    {r.statut === "expiree" && <p className="message erreur">Le délai est dépassé et les dates ont été libérées. <Link href={`/vehicules/${r.vehicule_id}`}>Réserver à nouveau</Link></p>}
    {paye && <p className="message ok">{r.annulation_demandee_le ? "Votre demande d'annulation est transmise à l'agence." : "Paiement reçu, votre réservation est confirmée."}</p>}
    <dl className="bloc"><dt>Réservation</dt><dd>{r.numero}</dd>{["confirmee", "en_cours", "terminee"].includes(r.statut) && <><dt>Immatriculation</dt><dd>{r.immatriculation}</dd></>}<dt>Départ</dt><dd>{dateFr(r.debut)}, {heure(r.heure_depart)}</dd><dt>Retour</dt><dd>{dateFr(r.fin)}, {heure(r.heure_retour)}</dd>
      <dt>Tarif</dt><dd>{r.nb_jours} × {euros(r.tarif_jour_cents)}</dd><dt>Total</dt><dd>{euros(r.total_cents)}</dd><dt>Caution</dt><dd>{euros(r.caution_cents)}</dd></dl>
    {["a_verifier", "en_attente_paiement"].includes(r.statut) && <Formulaire action={annulerMaReservation.bind(null, id)} bouton="Annuler la réservation" classe="btn danger" confirmer="Annuler cette réservation et libérer les dates ?" />}
    {paye && !r.annulation_demandee_le && <Formulaire action={annulerMaReservation.bind(null, id)} bouton="Demander l'annulation" classe="btn danger" confirmer="Demander l'annulation à l'agence ? Les conditions d'annulation s'appliquent." />}
    {!!contrats.length && <section className="pile"><h2>Mes documents</h2><div className="rang">{contrats.map((x) => <a key={x.id} className="btn second menu" href={`/api/pieces/${x.id}`} target="_blank">{nomPiece(x.type)}</a>)}</div></section>}
    <details><summary>Conditions acceptées le {horodatage(r.conditions_acceptees_le)}</summary><p className="pre petit" style={{ marginTop: 12 }}>{r.conditions_acceptees}</p></details></div>;
}
