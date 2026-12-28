import Link from "next/link";
import { Actualiser } from "@/components/Actualiser";
import { TableReservations } from "@/components/TableReservations";
import { listerReservations, STATUT_CALCULE } from "@/lib/admin";
import { listerContraventions } from "@/lib/contraventions";
import { lireParametres } from "@/lib/parametres";
import { sql } from "@/lib/db";
import { dateCourte, euros } from "@/lib/format";
import { exigerPersonnel } from "@/lib/auth";
export default async function Tableau() {
  await exigerPersonnel();
  await sql("select expirer_reservations()");
  const [st, [m], [ca], alertes, permis, departs, retours, avenir] = await Promise.all([
    sql(`select s, count(*) as n from (select ${STATUT_CALCULE} as s from vehicules v) x group by s`),
    sql(`select coalesce(sum(case sens when 'encaissement' then montant_cents else -montant_cents end) filter (where le >= date_trunc('month', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'),0) as mois,
      coalesce(sum(case sens when 'encaissement' then montant_cents else -montant_cents end),0) as total from transactions`),
    sql("select count(*) as n from reservations where statut='en_attente_paiement'"),
    sql(`select v.id, v.marque||' '||v.modele||' ('||v.immatriculation||')' as v, a.t, a.d from vehicules v cross join lateral (
        select 'Contrôle technique : ' as t, ct_valide_jusquau as d where ct_valide_jusquau < aujourdhui()+45
        union all select case when max(fin) is null then 'Aucune assurance location validée' else 'Fin d''assurance : ' end, max(fin) from assurances where vehicule_id=v.id and validee and couvre_location having max(fin) is null or max(fin) < aujourdhui()+45) a
      where v.statut<>'retire' order by a.d nulls first`),
    sql("select id, prenom||' '||nom as n from clients where permis_statut='a_verifier' order by nom"),
    listerReservations("r.statut='confirmee' and r.debut<=aujourdhui()"), listerReservations("r.statut='en_cours'", [], "r.fin, r.heure_retour", 10),
    listerReservations("r.statut in ('a_verifier','en_attente_paiement','confirmee') and r.debut>aujourdhui()", [], "r.debut", 10)]);
  const n = (s: string) => st.find((x) => x.s === s)?.n ?? 0, total = st.reduce((a, x) => a + x.n, 0);
  const contra = (await listerContraventions(+(await lireParametres()).delai_designation_j)).filter((c) => c.ouverte);
  const annulations = await listerReservations("r.annulation_demandee_le is not null and r.statut='confirmee'");
  return <><Actualiser /><h1>Tableau de bord</h1>
    <div className="chiffres"><Link href="/admin/vehicules"><b>{total}</b>Véhicules</Link><Link href="/admin/vehicules?statut=disponible"><b>{n("disponible")}</b>Disponibles</Link><Link href="/admin/vehicules?statut=reserve"><b>{n("reserve")}</b>Réservés</Link><Link href="/admin/vehicules?statut=en_location"><b>{n("en_location")}</b>En location</Link>
      <Link href="/admin/vehicules?statut=immobilise"><b>{n("immobilise")}</b>Immobilisés</Link><Link href="/admin/vehicules?statut=maintenance"><b>{n("maintenance")}</b>En maintenance</Link><Link href="/admin/reservations?statut=en_attente_paiement"><b>{ca.n}</b>À encaisser</Link>
      <div><b>{euros(m.mois)}</b>Encaissé ce mois</div><div><b>{euros(m.total)}</b>Encaissé au total</div></div>
    {(!!contra.length || !!permis.length || !!alertes.length || !!annulations.length) && <section className="pile"><h2>À traiter</h2><div className="bloc pile">
      {contra.map((c) => <Link key={c.id} href={`/admin/contraventions/${c.id}`}>Contravention {c.reference} : {c.reste < 0 ? "délai dépassé" : `${c.reste} jour${c.reste > 1 ? "s" : ""} pour désigner`}</Link>)}
      {permis.map((c) => <Link key={c.id} href={`/admin/clients/${c.id}`}>Vérifier le permis de {c.n}</Link>)}
      {annulations.map((r) => <Link key={r.id} href={`/admin/reservations/${r.id}`}>Demande d&apos;annulation : {r.numero}, {r.client}</Link>)}
      {alertes.map((a, i) => <Link key={i} href={`/admin/vehicules/${a.id}`}>{a.v}, {a.t.toLowerCase()}{a.d && dateCourte(a.d)}</Link>)}</div></section>}
    <section className="pile"><h2>Départs du jour</h2><TableReservations l={departs} vide="Aucun départ à préparer." /></section>
    <section className="pile"><h2>Prochaines restitutions</h2><TableReservations l={retours} vide="Aucun véhicule en location." /></section>
    <section className="pile"><h2>Réservations à venir</h2><TableReservations l={avenir} vide="Aucune réservation à venir." /></section></>;
}
