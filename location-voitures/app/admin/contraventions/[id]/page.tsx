import Link from "next/link";
import { notFound } from "next/navigation";
import { constaterDesignation, identifierLocataire, suivreContravention } from "@/actions/admin";
import { Formulaire } from "@/components/Formulaire";
import { Pieces } from "@/components/Pieces";
import { Plaque } from "@/components/Silhouette";
import { exigerPersonnel } from "@/lib/auth";
import { listerContraventions } from "@/lib/contraventions";
import { dechiffrer } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { aujourdhui, dateCourte, estUuid, euros, horodatage, nomPiece, STATUTS_CONTRAVENTION } from "@/lib/format";
import { journaliser } from "@/lib/journal";
import { lireParametres } from "@/lib/parametres";
const permis = (b: Buffer | null) => (b ? dechiffrer(b).toString() : "Non renseigné");
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigerPersonnel(), { id } = await params, p = await lireParametres();
  const [c] = estUuid(id) ? await listerContraventions(+p.delai_designation_j, "k.id=$1", [id]) : [];
  if (!c) notFound();
  const [[r], cond, docs] = await Promise.all([sql("select * from reservations where id=$1", [c.reservation_id]), sql("select * from conducteurs where reservation_id=$1", [c.reservation_id]), sql("select id,type from pieces where reservation_id=$1 order by ajoute_le", [c.reservation_id])]);
  if (r) await journaliser(u.id, "designation.dossier_consulte", c.reference);
  const manque = r ? [!r.loc_lieu_naissance && "lieu de naissance du locataire", !r.loc_permis_numero_chiffre && "numéro de permis", !docs.some((d) => d.type === "contrat_signe") && "contrat signé"].filter(Boolean) : [];
  return <><div className="rang entre"><h1>Contravention {c.reference}</h1><span className="etiq bleu">{STATUTS_CONTRAVENTION[c.statut]}</span></div>
    {c.ouverte && <p className={"message " + (c.reste < 0 ? "erreur" : c.reste <= 15 ? "ambre" : "")}>{c.reste < 0 ? `Le délai de désignation est dépassé depuis le ${dateCourte(c.echeance)}.` : `Désignation à faire avant le ${dateCourte(c.echeance)}, soit ${c.reste} jour${c.reste > 1 ? "s" : ""}.`}</p>}
    <div className="deux"><div className="pile"><dl className="bloc"><dt>Véhicule</dt><dd>{c.marque} {c.modele} <Plaque n={c.immatriculation} /></dd><dt>Infraction</dt><dd>{horodatage(c.infraction_le)}</dd><dt>Nature</dt><dd>{c.nature}</dd><dt>Montant</dt><dd>{euros(c.montant_cents)}</dd><dt>Avis envoyé le</dt><dd>{dateCourte(c.avis_envoye_le)}</dd><dt>Avis reçu le</dt><dd>{dateCourte(c.recu_le)}</dd>{c.designation_le && <><dt>Désignation</dt><dd>{dateCourte(c.designation_le)}, {c.designation_preuve}</dd></>}</dl>
      <section className="bloc pile"><h2>Éléments pour la désignation</h2>{!r ? <><p>Aucune location n&apos;était en cours à cette heure. Vérifiez l&apos;avis et les heures de départ et de retour.</p><Formulaire action={identifierLocataire.bind(null, id)} bouton="Chercher à nouveau" classe="btn second" /></> : <>
        <dl><dt>Locataire</dt><dd>{r.loc_prenom} {r.loc_nom}</dd><dt>Né(e) le</dt><dd>{r.loc_naissance && dateCourte(r.loc_naissance)}{r.loc_lieu_naissance && `, ${r.loc_lieu_naissance}`}</dd><dt>Adresse</dt><dd>{r.loc_adresse}, {r.loc_code_postal} {r.loc_ville}</dd><dt>Téléphone</dt><dd>{r.loc_telephone}</dd><dt>E-mail</dt><dd>{r.loc_email}</dd><dt>Permis</dt><dd>{permis(r.loc_permis_numero_chiffre)}</dd>
          <dt>Location</dt><dd><Link href={`/admin/reservations/${r.id}`}>{r.numero}</Link></dd><dt>Départ réel</dt><dd>{horodatage(r.depart_reel_le)}</dd><dt>Retour réel</dt><dd>{r.retour_reel_le ? horodatage(r.retour_reel_le) : "En cours"}</dd></dl>
        {cond.map((x) => <dl key={x.id}><dt>Autre conducteur</dt><dd>{x.prenom} {x.nom}</dd><dt>Né(e) le</dt><dd>{dateCourte(x.naissance)}{x.lieu_naissance && `, ${x.lieu_naissance}`}</dd><dt>Adresse</dt><dd>{x.adresse}</dd><dt>Permis</dt><dd>{permis(x.permis_numero_chiffre)}</dd></dl>)}
        {!!cond.length && <p className="message ambre">Plusieurs conducteurs étaient autorisés. Confirmez auprès du locataire qui conduisait avant de désigner.</p>}
        {!!docs.length && <div className="rang">{docs.map((d) => <a key={d.id} className="btn second menu" href={`/api/pieces/${d.id}`} target="_blank">{nomPiece(d.type)}</a>)}</div>}
        {!!manque.length && <p className="message ambre">À compléter : {manque.join(", ")}.</p>}</>}</section></div>
    <div className="pile sans-impression">
      <section className="bloc pile"><h2>Suivi</h2><Formulaire action={suivreContravention.bind(null, id)} bouton="Enregistrer le suivi" classe="btn second"><label>Statut<select name="statut" defaultValue={c.statut === "designation_effectuee" ? "cloture" : c.statut}>{Object.entries(STATUTS_CONTRAVENTION).filter(([k]) => k !== "designation_effectuee").map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label><label>Observations<textarea name="observations" rows={3} defaultValue={c.observations} /></label></Formulaire></section>
      {u.role === "admin" && r && !c.designation_le && <section className="bloc pile"><h2>Désignation faite</h2><p>L&apos;application n&apos;envoie rien. Faites la désignation par la voie indiquée sur l&apos;avis, puis notez-la ici.</p><Formulaire action={constaterDesignation.bind(null, id)} bouton="Enregistrer la désignation" confirmer="Confirmez-vous avoir vérifié le conducteur et fait la désignation vous-même ?"><label>Faite le<input type="date" name="le" max={aujourdhui()} required /></label><label>Numéro d&apos;accusé ou de recommandé<input name="preuve" required /></label></Formulaire></section>}
      <Pieces cible="contravention" id={id} /></div></div></>;
}
