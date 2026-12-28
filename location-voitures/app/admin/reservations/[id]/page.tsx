import Link from "next/link";
import { notFound } from "next/navigation";
import { Pieces } from "@/components/Pieces";
import { ajouterConducteur, ajouterEvenement, annulerReservation, depart, encaisser, rembourser, retour } from "@/actions/admin";
import { Etiquette } from "@/components/Etiquette";
import { Formulaire } from "@/components/Formulaire";
import { Plaque } from "@/components/Silhouette";
import { exigerPersonnel } from "@/lib/auth";
import { sql } from "@/lib/db";
import { aujourdhui, dateCourte, dateFr, estUuid, euros, heure, horodatage, localParis } from "@/lib/format";
const Moyen = () => <label>Moyen<select name="moyen">{["Virement", "Carte au terminal", "Espèces", "Chèque"].map((m) => <option key={m}>{m}</option>)}</select></label>;
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigerPersonnel(), { id } = await params;
  if (!estUuid(id)) notFound();
  await sql("select expirer_reservations()");
  const [r] = await sql("select r.*,c.prenom||' '||c.nom as client,c.telephone,c.permis_statut,v.marque,v.modele,v.immatriculation,v.kilometrage from reservations r join clients c on c.id=r.client_id join vehicules v on v.id=r.vehicule_id where r.id=$1", [id]);
  if (!r) notFound();
  const tr = await sql("select * from transactions where reservation_id=$1 order by le", [id]);
  const [cond, inc] = await Promise.all([sql("select id,nom,prenom,naissance from conducteurs where reservation_id=$1", [id]), sql("select * from evenements where reservation_id=$1 order by le", [id])]);
  const Heure = () => <label>Date et heure réelles<input type="datetime-local" name="le" defaultValue={localParis(new Date())} required /><span className="aide">L&apos;heure exacte sert à identifier le locataire en cas d&apos;infraction.</span></label>;
  const solde = tr.reduce((a, t) => a + (t.sens === "encaissement" ? 1 : -1) * t.montant_cents, 0);
  return <><div className="rang entre"><h1>Réservation {r.numero}</h1><Etiquette s={r.statut} /></div>
    {r.annulation_demandee_le && r.statut === "confirmee" && <p className="message ambre">Le client a demandé l&apos;annulation le {horodatage(r.annulation_demandee_le)}.</p>}
    <div className="deux"><div className="pile">
      <dl className="bloc"><dt>Client</dt><dd><Link href={`/admin/clients/${r.client_id}`}>{r.client}</Link></dd><dt>Téléphone</dt><dd>{r.telephone}</dd><dt>Permis</dt><dd><Etiquette s={r.permis_statut} permis /></dd>
        <dt>Véhicule</dt><dd><Link href={`/admin/vehicules/${r.vehicule_id}`}>{r.marque} {r.modele}</Link> <Plaque n={r.immatriculation} /></dd>
        <dt>Départ</dt><dd>{dateFr(r.debut)}, {heure(r.heure_depart)}</dd><dt>Retour</dt><dd>{dateFr(r.fin)}, {heure(r.heure_retour)}</dd>
        <dt>Tarif</dt><dd>{r.nb_jours} × {euros(r.tarif_jour_cents)}</dd><dt>Total</dt><dd>{euros(r.total_cents)}</dd><dt>Caution</dt><dd>{euros(r.caution_cents)}</dd>
        {r.expire_le && ["a_verifier", "en_attente_paiement"].includes(r.statut) && <><dt>Dates gardées jusqu&apos;au</dt><dd>{horodatage(r.expire_le)}</dd></>}
        {r.depart_reel_le && <><dt>Parti le</dt><dd>{horodatage(r.depart_reel_le)}, {r.depart_km.toLocaleString("fr-FR")} km</dd></>}
        {r.retour_reel_le && <><dt>Restitué le</dt><dd>{horodatage(r.retour_reel_le)}, {r.retour_km.toLocaleString("fr-FR")} km</dd></>}</dl>
      <section className="bloc pile"><h2>Conducteurs autorisés</h2><p>{r.loc_prenom} {r.loc_nom} (locataire){cond.map((c) => <span key={c.id}><br />{c.prenom} {c.nom}, né(e) le {dateCourte(c.naissance)}</span>)}</p>
        {["a_verifier", "en_attente_paiement", "confirmee"].includes(r.statut) && <details><summary className="fort">Ajouter un conducteur</summary><div style={{ marginTop: 14 }}><Formulaire vider action={ajouterConducteur.bind(null, id)} bouton="Ajouter le conducteur" classe="btn second"><div className="champs"><label>Prénom<input name="prenom" required /></label><label>Nom<input name="nom" required /></label><label>Date de naissance<input type="date" name="naissance" required /></label><label>Lieu de naissance<input name="lieu" /></label><label className="plein">Adresse complète<input name="adresse" required /></label><label className="plein">Numéro de permis<input name="numero" autoComplete="off" required /></label></div></Formulaire></div></details>}</section>
      <Pieces cible="reservation" id={id} titre="Contrat, états des lieux et photos" />
      {r.depart_reel_le && <section className="bloc pile"><h2>Incidents et dommages</h2>{inc.map((e) => <p key={e.id}>{dateCourte(e.le)} : {e.description}</p>)}<details><summary className="fort">Déclarer un incident</summary><div style={{ marginTop: 14 }}><Formulaire vider action={ajouterEvenement.bind(null, r.vehicule_id, id)} bouton="Déclarer l'incident" classe="btn second"><input type="hidden" name="type" value="incident" /><label>Date<input type="date" name="le" defaultValue={aujourdhui()} required /></label><label>Description<textarea name="description" rows={3} required /></label></Formulaire></div></details></section>}
      <section className="pile"><h2>Paiements</h2>{tr.length ? <div className="defile"><table><tbody>{tr.map((t) => <tr key={t.id}><td>{horodatage(t.le)}</td><td>{t.sens === "encaissement" ? "Encaissement" : "Remboursement"}, {t.moyen}{t.reference && `, ${t.reference}`}</td><td className="n">{t.sens === "encaissement" ? "" : "− "}{euros(t.montant_cents)}</td></tr>)}</tbody></table></div> : <p className="discret">Aucun paiement enregistré.</p>}</section>
    </div><div className="pile">
      {r.statut === "a_verifier" && <div className="bloc pile"><h2>Permis à vérifier</h2><p>Le paiement sera possible après la vérification.</p><Link className="btn" href={`/admin/clients/${r.client_id}`}>Vérifier le permis</Link></div>}
      {r.statut === "en_attente_paiement" && <div className="bloc pile"><h2>Paiement reçu</h2><p>À utiliser seulement quand {euros(r.total_cents)} sont réellement encaissés.</p><Formulaire action={encaisser.bind(null, id)} bouton="Confirmer la réservation"><Moyen /><label>Référence<input name="reference" /></label></Formulaire></div>}
      {r.statut === "confirmee" && r.debut <= aujourdhui() && <div className="bloc pile"><h2>Départ du véhicule</h2><Formulaire action={depart.bind(null, id)} bouton="Enregistrer le départ"><label>Kilométrage au départ<input name="km" inputMode="numeric" defaultValue={r.kilometrage} required /></label><Heure /></Formulaire></div>}
      {r.statut === "en_cours" && <div className="bloc pile"><h2>Restitution</h2><Formulaire action={retour.bind(null, id)} bouton="Enregistrer la restitution"><label>Kilométrage au retour<input name="km" inputMode="numeric" required /></label><Heure /></Formulaire></div>}
      {u.role === "admin" && solde > 0 && ["confirmee", "annulee", "terminee", "en_cours"].includes(r.statut) && <details className="bloc"><summary className="fort">Enregistrer un remboursement</summary><div style={{ marginTop: 14 }}><Formulaire vider action={rembourser.bind(null, id)} bouton="Enregistrer le remboursement" classe="btn second"><label>Montant en euros<input name="montant" inputMode="decimal" required /><span className="aide">{euros(solde)} maximum. L&apos;argent est à verser par vos soins.</span></label><Moyen /><label>Référence<input name="reference" /></label></Formulaire></div></details>}
      {["a_verifier", "en_attente_paiement", "confirmee"].includes(r.statut) && <Formulaire action={annulerReservation.bind(null, id)} bouton="Annuler la réservation" classe="btn danger" confirmer="Annuler cette réservation et libérer les dates ?" />}
    </div></div></>;
}
