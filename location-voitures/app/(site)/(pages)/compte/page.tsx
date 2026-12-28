import type { Metadata } from "next";
import Link from "next/link";
import { Etiquette } from "@/components/Etiquette";
import { exigerClient } from "@/lib/auth";
import { Carte } from "@/components/Carte";
import { chercher, mesFavoris } from "@/lib/catalogue";
import { sql } from "@/lib/db";
import { dateCourte, dateFr, euros, horodatage, nomPiece } from "@/lib/format";
export const metadata: Metadata = { title: "Mon compte" };
const ONGLETS = [["", "Mes réservations"], ["contrats", "Mes contrats"], ["factures", "Mes factures"], ["paiements", "Mes paiements"], ["favoris", "Mes favoris"], ["infos", "Mes informations"]];
export default async function Compte({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const u = await exigerClient(), q = (await searchParams).vue ?? "", vue = ONGLETS.some((o) => o[0] === q) ? q : "";
  await sql("select expirer_reservations()");
  const [c] = await sql("select * from clients where id=$1", [u.id]);
  const rs = await sql("select r.*, v.marque, v.modele from reservations r join vehicules v on v.id=r.vehicule_id where client_id=$1 order by debut desc, r.cree_le desc", [u.id]);
  const actives = rs.filter((r) => !["terminee", "annulee", "expiree"].includes(r.statut)), passees = rs.filter((r) => !actives.includes(r));
  const liste = (l: typeof rs) => l.map((r) => <Link key={r.id} href={`/compte/reservations/${r.id}`} className="bloc auto rang entre"><span><strong>{r.marque} {r.modele}</strong><br /><span className="discret">{dateFr(r.debut)} au {dateFr(r.fin)}</span></span><span className="rang"><strong>{euros(r.total_cents)}</strong><Etiquette s={r.statut} /></span></Link>);
  const pieces = ["contrats", "factures"].includes(vue) ? await sql("select p.id,p.type,p.ajoute_le,r.numero from pieces p join reservations r on r.id=p.reservation_id where r.client_id=$1 and p.type=any($2) order by p.ajoute_le desc", [u.id, vue === "contrats" ? ["contrat_signe", "etat_depart", "etat_retour"] : ["facture"]]) : [];
  const tr = vue === "paiements" ? await sql("select t.*,r.numero from transactions t join reservations r on r.id=t.reservation_id where r.client_id=$1 order by t.le desc", [u.id]) : [];
  const fav = vue === "favoris" ? await mesFavoris(u.id) : new Set<string>(), voitures = fav.size ? await chercher({ ids: [...fav] }) : [];
  return <div className="page pile-l"><h1>Bonjour {c.prenom}</h1><nav className="onglets" aria-label="Mon espace">{ONGLETS.map(([k, t]) => <Link key={k} href={k ? `/compte?vue=${k}` : "/compte"} aria-current={k === vue ? "page" : undefined}>{t}</Link>)}</nav><section className="pile">
    {vue === "" && <><h2>Mes prochaines locations</h2>{actives.length ? liste(actives) : <p className="discret">Aucune location prévue. <Link href="/catalogue">Choisir un véhicule</Link></p>}{!!passees.length && <><h2>Locations passées</h2>{liste(passees)}</>}</>}
    {["contrats", "factures"].includes(vue) && (pieces.length ? pieces.map((x) => <a key={x.id} className="bloc auto rang entre" href={`/api/pieces/${x.id}`} target="_blank"><span><strong>{nomPiece(x.type)}</strong><br /><span className="discret">{x.numero}</span></span><span className="discret">{horodatage(x.ajoute_le)}</span></a>) : <p className="discret">Vos {vue} apparaîtront ici dès que l&apos;agence les aura ajoutés.</p>)}
    {vue === "paiements" && (tr.length ? <div className="defile"><table><thead><tr><th>Date</th><th>Réservation</th><th>Opération</th><th className="n">Montant</th></tr></thead><tbody>{tr.map((t) => <tr key={t.id}><td>{horodatage(t.le)}</td><td>{t.numero}</td><td>{t.sens === "encaissement" ? "Paiement" : "Remboursement"}, {t.moyen}</td><td className="n">{euros(t.montant_cents)}</td></tr>)}</tbody></table></div> : <p className="discret">Aucun paiement enregistré.</p>)}
    {vue === "favoris" && (voitures.length ? <div className="grille">{voitures.map((v) => <Carte key={v.id} v={v} favori />)}</div> : <p className="discret">Touchez le cœur d&apos;un véhicule pour le retrouver ici.</p>)}
    {vue === "infos" && <><dl className="bloc"><dt>Nom</dt><dd>{c.prenom} {c.nom}</dd><dt>E-mail</dt><dd>{u.email}</dd><dt>Téléphone</dt><dd>{c.telephone}</dd><dt>Adresse</dt><dd>{c.adresse} {c.code_postal} {c.ville}</dd><dt>Naissance</dt><dd>{c.naissance && dateCourte(c.naissance)}</dd><dt>Permis</dt><dd><Etiquette s={c.permis_statut} permis /></dd></dl><div><Link className="btn" href="/compte/profil">Modifier mes coordonnées ou mon permis</Link></div></>}
  </section></div>;
}
