import { notFound } from "next/navigation";
import { deciderPermis, enregistrerNotes } from "@/actions/admin";
import { Etiquette } from "@/components/Etiquette";
import { Formulaire } from "@/components/Formulaire";
import { TableReservations } from "@/components/TableReservations";
import { listerReservations } from "@/lib/admin";
import { exigerPersonnel } from "@/lib/auth";
import { dechiffrer } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { ansRevolus, aujourdhui, dateCourte, estUuid, horodatage } from "@/lib/format";
import { journaliser } from "@/lib/journal";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigerPersonnel(), { id } = await params;
  if (!estUuid(id)) notFound();
  await sql("select expirer_reservations()");
  const [c] = await sql("select c.*, u.email::text from clients c join utilisateurs u on u.id=c.id where c.id=$1", [id]);
  if (!c) notFound();
  const [docs, l] = await Promise.all([sql("select id,type from documents where client_id=$1 order by type", [id]), listerReservations("r.client_id=$1", [id], "r.debut desc")]);
  const verif = c.permis_statut === "a_verifier";
  if (verif) await journaliser(u.id, "permis.numero_consulte", id);
  return <><h1>{c.prenom} {c.nom}</h1><div className="deux"><dl className="bloc"><dt>E-mail</dt><dd>{c.email}</dd><dt>Téléphone</dt><dd>{c.telephone}</dd><dt>Adresse</dt><dd>{c.adresse}<br />{c.code_postal} {c.ville}</dd><dt>Naissance</dt><dd>{c.naissance && `${dateCourte(c.naissance)} (${ansRevolus(c.naissance, aujourdhui())} ans)`}</dd></dl>
    <section className="bloc pile"><div className="rang entre"><h2>Permis</h2><Etiquette s={c.permis_statut} permis /></div>
      {c.permis_obtenu_le && <dl>{verif && <><dt>Numéro</dt><dd>{dechiffrer(c.permis_numero_chiffre).toString()}</dd></>}<dt>Obtenu le</dt><dd>{dateCourte(c.permis_obtenu_le)}</dd><dt>Expire le</dt><dd>{c.permis_expire_le ? dateCourte(c.permis_expire_le) : "Non indiqué"}</dd>{c.permis_verifie_le && !verif && <><dt>Contrôlé le</dt><dd>{horodatage(c.permis_verifie_le)}</dd></>}</dl>}
      {!!docs.length && <div className="rang">{docs.map((d) => <a key={d.id} className="btn second menu" href={`/api/documents/${d.id}`} target="_blank">{d.type === "permis_recto" ? "Voir le recto" : "Voir le verso"}</a>)}</div>}
      {c.permis_motif && <p>Motif du refus : {c.permis_motif}</p>}
      {verif && <><p className="petit discret">Comparez le nom, la date de naissance, les dates et la catégorie B avec le document.</p><Formulaire action={deciderPermis.bind(null, id, true)} bouton="Valider le permis" /><details><summary className="fort">Refuser le permis</summary><div style={{ marginTop: 12 }}><Formulaire action={deciderPermis.bind(null, id, false)} bouton="Refuser" classe="btn danger" confirmer="Refuser ce permis ? Les réservations non payées seront annulées."><label>Motif, visible par le client<input name="motif" required /></label></Formulaire></div></details></>}</section></div>
    <section className="pile"><h2>Locations</h2><TableReservations l={l} vide="Aucune location." /></section>
    <section className="bloc pile"><h2>Incidents et notes internes</h2><Formulaire action={enregistrerNotes.bind(null, id)} bouton="Enregistrer les notes" classe="btn second"><label>Notes<textarea name="notes" rows={4} defaultValue={c.notes} /><span className="aide">Restez factuel : le client peut demander à lire ces notes.</span></label></Formulaire></section></>;
}
