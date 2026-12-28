import Link from "next/link";
import { Actualiser } from "@/components/Actualiser";
import { Legende, Planning } from "@/components/Calendrier";
import { exigerPersonnel } from "@/lib/auth";
import { occupations } from "@/lib/catalogue";
import { sql } from "@/lib/db";
import { aujourdhui, dateFr, estDate, plusJours } from "@/lib/format";
export default async function Page({ searchParams }: { searchParams: Promise<{ debut?: string }> }) {
  await exigerPersonnel();
  const q = await searchParams, auj = aujourdhui(), debut = estDate(q.debut) ? q.debut : plusJours(auj, -2), fin = plusJours(debut, 34);
  const [occ, v] = await Promise.all([occupations(debut, fin), sql("select id,marque,modele,immatriculation from vehicules where statut<>'retire' order by marque,modele")]);
  return <><Actualiser /><h1>Calendrier du parc</h1><div className="rang entre"><strong>{dateFr(debut)} au {dateFr(fin)}</strong><span className="rang"><Link className="btn second menu" href={`?debut=${plusJours(debut, -28)}`}>Avant</Link><Link className="btn second menu" href="/admin/calendrier">Aujourd&apos;hui</Link><Link className="btn second menu" href={`?debut=${plusJours(debut, 28)}`}>Après</Link></span></div>
    {v.length ? <Planning debut={debut} jours={35} auj={auj} vehicules={v as never} occ={occ} /> : <p>Ajoutez un premier véhicule pour voir son calendrier. <Link href="/admin/vehicules/nouveau">Ajouter un véhicule</Link></p>}<Legende /></>;
}
