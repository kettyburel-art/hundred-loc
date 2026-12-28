import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { Actualiser } from "@/components/Actualiser";
import { Dispo } from "@/components/Carte";
import { Favori } from "@/components/Favori";
import { Icone, type NomIcone } from "@/components/Icone";
import { utilisateur } from "@/lib/auth";
import { Galerie } from "@/components/Galerie";
import { ChoixDates } from "@/components/ChoixDates";
import { Vue } from "@/components/Silhouette";
import { mesFavoris, occupations, vehiculePublic } from "@/lib/catalogue";
import { sql } from "@/lib/db";
import { aujourdhui, estDate, estUuid, euros, heureActuelle, plusJours, VUES } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";

export default async function Fiche({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params, q = await searchParams;
  const v = estUuid(id) ? await vehiculePublic(id) : undefined;
  if (!v || v.statut === "retire") notFound();
  const auj = aujourdhui(), horizon = plusJours(auj, 365);
  const [occ, photos, p] = await Promise.all([occupations(auj, horizon, id), sql<{ id: string; vue: string }>("select id,vue from photos where vehicule_id=$1 order by array_position(array['avant','arriere','interieur','tableau_de_bord','coffre','equipement','autre'],vue), cree_le", [id]), lireParametres()]);
  const fav = await mesFavoris((await utilisateur())?.id);
  const heures: string[] = [];
  for (let m = +p.heure_ouverture.slice(0, 2) * 60 + +p.heure_ouverture.slice(3); m <= +p.heure_fermeture.slice(0, 2) * 60 + +p.heure_fermeture.slice(3); m += 30)
    heures.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  const ok = estDate(q.debut) && estDate(q.fin) && q.debut >= auj && q.fin >= q.debut;
  const nom = `${v.marque} ${v.modele}`;
  const traits: [NomIcone, string, string | null | false][] = [["puissance", "Puissance moteur", v.puissance_din && `${v.puissance_din} ch DIN`], ["moteur", "Motorisation", v.motorisation], ["fiscal", "Puissance fiscale", v.puissance_fiscale && `${v.puissance_fiscale} CV`], ["boite", "Boîte de vitesses", v.boite], ["carburant", "Carburant", v.carburant],
    ["places", "Places", `${v.places} places`], ["portes", "Portes", v.portes && `${v.portes} portes`], ["clim", "Climatisation", v.climatisation], ["annee", "Mise en circulation", String(v.annee)], ["km", "Kilométrage inclus", v.km_inclus_jour !== null && `${v.km_inclus_jour} km par jour`]] as [NomIcone, string, string | null | false][];
  return <div className="page pile-l" style={{ paddingTop: 24 }}><Actualiser />
    {photos.length ? <Galerie photos={photos.map((x) => ({ id: x.id, vue: VUES[x.vue] }))} nom={nom} /> : <Vue v={v} />}
    <div className="deux">
      <div className="pile-l"><div className="pile"><div className="rang entre"><p className="discret">{[v.marque, v.version].filter(Boolean).join(", ")}</p><Favori id={v.id} nom={v.modele} actif={fav.has(v.id)} fiche /></div><h1>{v.modele}</h1>
        {v.description && <p className="pre" style={{ fontSize: "1.1rem", maxWidth: "60ch" }}>{v.description}</p>}<div className="rang entre"><p className="prix xl">{euros(v.tarif_jour_cents)} <small>par jour</small></p><Dispo d={v.libre_des} /></div>
        <div><a className="btn" href="#dates">Réserver ce véhicule</a></div></div>
        <section className="pile"><h2>Fiche technique</h2><ul className="fiche-technique">{traits.map(([n, l, x]) => x && <li key={l}><Icone n={n} />{x}<span>{l}</span></li>)}</ul></section>
        {v.equipements.trim() && <section className="pile"><h2>Équipements</h2><ul className="equip">{v.equipements.split("\n").filter((x) => x.trim()).map((x) => <li key={x}>{x.trim()}</li>)}</ul></section>}
        {!!v.paliers.length && <section className="pile"><h2>Tarifs selon la durée</h2><dl className="bloc"><dt>1 à {v.paliers[0].jours_min - 1} jour{v.paliers[0].jours_min > 2 ? "s" : ""}</dt><dd>{euros(v.tarif_jour_cents)} par jour</dd>
          {v.paliers.map((x, i) => <Fragment key={x.jours_min}><dt>{v.paliers[i + 1] ? `${x.jours_min} à ${v.paliers[i + 1].jours_min - 1} jours` : `${x.jours_min} jours et plus`}</dt><dd>{euros(x.tarif_jour_cents)} par jour</dd></Fragment>)}</dl></section>}
        <dl className="bloc"><dt>Caution</dt><dd>{euros(v.caution_cents)}</dd></dl>
        <p className="petit">Conducteur de {p.age_min} ans ou plus, permis obtenu depuis au moins {p.permis_annees_min} ans. <Link href="/conditions">Lire les conditions de location</Link></p>
      </div>
      <section className="bloc pile" id="dates" style={{ scrollMarginTop: 16 }}><h2>Vos dates</h2>
        {v.statut === "disponible" ? <ChoixDates vehiculeId={v.id} pris={occ.map((o) => ({ debut: o.debut, fin: o.fin }))} auj={auj} maintenant={heureActuelle()} horizon={horizon} tarif={v.tarif_jour_cents} paliers={v.paliers}
          mode={p.facturation} dureeMax={+p.duree_max} heures={heures} debut={ok ? q.debut : undefined} fin={ok ? q.fin : undefined} hd={q.hd} hr={q.hr} />
          : <p>Cette voiture n&apos;est pas louable en ce moment. <Link href="/catalogue">Voir les autres voitures</Link></p>}
      </section>
    </div></div>;
}
