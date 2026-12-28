import Link from "next/link";
import { notFound } from "next/navigation";
import { ajouterEvenement, ajouterAssurance, ajouterPhoto, bloquerPeriode, debloquerPeriode, supprimerPhoto, supprimerVehicule, validerAssurance } from "@/actions/admin";
import { Actualiser } from "@/components/Actualiser";
import { Legende, teinte } from "@/components/Calendrier";
import { ChampPhoto } from "@/components/ChampPhoto";
import { FicheVehicule } from "@/components/FicheVehicule";
import { Formulaire } from "@/components/Formulaire";
import { Plaque } from "@/components/Silhouette";
import { exigerPersonnel } from "@/lib/auth";
import { Pieces } from "@/components/Pieces";
import { TableHistorique } from "@/components/TableHistorique";
import { listerContraventions } from "@/lib/contraventions";
import { rechercherLocations } from "@/lib/historique";
import { lireParametres } from "@/lib/parametres";
import { occupations, vehicule } from "@/lib/catalogue";
import { sql } from "@/lib/db";
import { aujourdhui, dateCourte, estUuid, euros, plusJours, VUES } from "@/lib/format";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mois?: string }> }) {
  const u = await exigerPersonnel(), { id } = await params, auj = aujourdhui();
  const m = (await searchParams).mois ?? "", mois = /^20\d\d-(0[1-9]|1[0-2])$/.test(m) ? m : auj.slice(0, 7);
  const v = estUuid(id) ? await vehicule(id) : undefined;
  if (!v) notFound();
  const premier = mois + "-01", dernier = plusJours(plusJours(premier, 32).slice(0, 8) + "01", -1);
  const [occ, photos, ass, blocs] = await Promise.all([occupations(premier, dernier, id), sql("select id,vue from photos where vehicule_id=$1 order by cree_le", [id]), sql("select * from assurances where vehicule_id=$1 order by fin desc", [id]),
    sql("select id,motif,lower(periode) as debut,upper(periode)-1 as fin from occupations where vehicule_id=$1 and reservation_id is null and upper(periode)>aujourdhui() order by 3", [id])]);
  const [histo, contra, evts] = await Promise.all([rechercherLocations({ vehiculeId: id }), listerContraventions(+(await lireParametres()).delai_designation_j, "k.vehicule_id=$1", [id]),
    sql("select e.*, r.numero from evenements e left join reservations r on r.id=e.reservation_id where e.vehicule_id=$1 order by le desc", [id])]);
  const vide = (new Date(premier + "T00:00:00Z").getUTCDay() + 6) % 7, lien = (x: string) => `/admin/vehicules/${id}?mois=${x.slice(0, 7)}`;
  return <><Actualiser /><div className="rang"><h1>{v.marque} {v.modele}</h1><Plaque n={v.immatriculation} /></div>
    <div className="deux"><section className="bloc pile"><h2>Calendrier</h2>
      <div className="rang entre"><Link scroll={false} className="btn second menu" href={lien(plusJours(premier, -1))} aria-label="Mois précédent">‹</Link><strong>{new Date(premier + "T00:00:00Z").toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" })}</strong><Link scroll={false} className="btn second menu" href={lien(plusJours(dernier, 1))} aria-label="Mois suivant">›</Link></div>
      <div className="mois">{["lu", "ma", "me", "je", "ve", "sa", "di"].map((x) => <span key={x}>{x}</span>)}{Array.from({ length: vide }, (_, i) => <i key={i} />)}
        {Array.from({ length: +dernier.slice(8) }, (_, i) => { const j = plusJours(premier, i), o = occ.find((x) => x.debut <= j && j <= x.fin), c = "jour " + (o ? teinte(o) : "") + (j === auj ? " auj" : ""), t = o ? `${o.numero ?? o.motif} ${o.client ?? ""}` : "Libre";
          return o?.reservation_id ? <Link key={j} className={c} title={t} aria-label={`${i + 1}, ${t}`} href={`/admin/reservations/${o.reservation_id}`}>{i + 1}</Link> : <div key={j} className={c} title={t}>{i + 1}</div>; })}</div><Legende /></section>
      <section className="bloc pile"><h2>Bloquer une période</h2><Formulaire vider action={bloquerPeriode.bind(null, id)} bouton="Bloquer ces dates"><div className="champs"><label>Du<input type="date" name="debut" required /></label><label>Au<input type="date" name="fin" required /></label></div><label>Motif<input name="motif" placeholder="Révision, réparation, sinistre" /></label></Formulaire>
        {blocs.map((b) => <div key={b.id} className="rang entre"><span>{b.motif}, du {dateCourte(b.debut)} au {dateCourte(b.fin)}</span><Formulaire action={debloquerPeriode.bind(null, b.id)} bouton="Débloquer" classe="btn second menu" /></div>)}</section></div>
    <section className="pile"><h2>Historique des locations</h2><TableHistorique l={histo} vide="Ce véhicule n'a pas encore été loué." plaque={false} /></section>
    {!!contra.length && <section className="bloc pile"><h2>Contraventions</h2>{contra.map((c) => <div key={c.id} className="rang entre"><Link href={`/admin/contraventions/${c.id}`}>{c.reference}, {c.nature}</Link><span>{c.locataire ?? "Locataire non identifié"}</span></div>)}</section>}
    <section className="bloc pile"><h2>Incidents, entretiens et réparations</h2>{evts.map((e) => <div key={e.id} className="rang entre"><span><strong>{dateCourte(e.le)}</strong>, {{ incident: "incident", entretien: "entretien", reparation: "réparation" }[e.type as string]} : {e.description}</span><span>{e.reservation_id && <Link href={`/admin/reservations/${e.reservation_id}`}>{e.numero}</Link>} {!!e.cout_cents && euros(e.cout_cents)}</span></div>)}
      <details><summary className="fort">Ajouter un événement</summary><div style={{ marginTop: 14 }}><Formulaire vider action={ajouterEvenement.bind(null, id, null)} bouton="Ajouter" classe="btn second"><div className="champs"><label>Type<select name="type"><option value="entretien">Entretien</option><option value="reparation">Réparation</option><option value="incident">Incident</option></select></label><label>Date<input type="date" name="le" defaultValue={auj} required /></label><label>Coût en euros<input name="cout" inputMode="decimal" /></label></div><label>Description<textarea name="description" rows={2} required /></label></Formulaire></div></details></section>
    <Pieces cible="vehicule" id={id} titre="Documents administratifs" />
    <section className="bloc pile"><h2>Assurances</h2>{!ass.some((a) => a.validee && a.couvre_location && a.debut <= auj && a.fin >= auj) && <p className="message ambre">Aucune assurance location validée à ce jour : la réservation est bloquée pour les dates non couvertes.</p>}
      {ass.map((a) => <div key={a.id} className="rang entre"><span><strong>{a.assureur}</strong>, police {a.numero_police}<br /><span className="discret">Du {dateCourte(a.debut)} au {dateCourte(a.fin)}, franchise {euros(a.franchise_cents)}, {a.couvre_location ? "usage location couvert" : "usage location non couvert"}</span></span>
        <span className="rang"><span className={"etiq " + (a.validee ? "vert" : "ambre")}>{a.validee ? "Validée" : "À valider"}</span>{u.role === "admin" && (a.couvre_location || a.validee) && <Formulaire action={validerAssurance.bind(null, a.id, !a.validee)} bouton={a.validee ? "Retirer la validation" : "Valider"} classe="btn second menu" />}</span></div>)}
      <details><summary className="fort">Ajouter une assurance</summary><div style={{ marginTop: 14 }}><Formulaire vider action={ajouterAssurance.bind(null, id)} bouton="Ajouter l'assurance"><div className="champs"><label>Assureur<input name="assureur" required /></label><label>Numéro de police<input name="police" required /></label><label>Début<input type="date" name="debut" required /></label><label>Fin<input type="date" name="fin" required /></label><label>Franchise en euros<input name="franchise" inputMode="decimal" required /></label></div><label className="case"><input type="checkbox" name="couvre" /><span>Le contrat couvre la location du véhicule à des particuliers.</span></label></Formulaire></div></details></section>
    <section className="bloc pile"><h2>Photos</h2><div className="rang">{photos.map((p) => <div key={p.id} className="pile" style={{ width: 160 }}><img src={`/api/photos/${p.id}`} alt="" style={{ aspectRatio: "16/10", objectFit: "cover", borderRadius: 8 }} /><span className="petit">{VUES[p.vue]}</span><Formulaire action={supprimerPhoto.bind(null, p.id)} bouton="Supprimer" classe="btn danger menu" confirmer="Supprimer cette photo ?" /></div>)}</div>
      <Formulaire vider action={ajouterPhoto.bind(null, id)} bouton="Ajouter la photo" classe="btn second"><ChampPhoto name="photo" label="Nouvelle photo" requis /><label>Vue<select name="vue">{Object.entries(VUES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label></Formulaire></section>
    <section className="bloc pile"><h2>Fiche</h2><FicheVehicule v={v} /></section>
    {u.role === "admin" && <Formulaire action={supprimerVehicule.bind(null, id)} bouton="Supprimer le véhicule" classe="btn danger" confirmer="Supprimer définitivement ce véhicule ?" />}</>;
}
