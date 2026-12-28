import Link from "next/link";
import { Plaque } from "@/components/Silhouette";
import { TableHistorique } from "@/components/TableHistorique";
import { exigerPersonnel } from "@/lib/auth";
import { normaliserPlaque, PLAQUE } from "@/lib/contraventions";
import { sql } from "@/lib/db";
import { estDate } from "@/lib/format";
import { rechercherLocations } from "@/lib/historique";
import { journaliser } from "@/lib/journal";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await exigerPersonnel(), q = await searchParams;
  const plaque = normaliserPlaque(q.plaque ?? ""), date = estDate(q.date) ? q.date : "", heure = date && /^([01]\d|2[0-3]):[0-5]\d$/.test(q.heure ?? "") ? q.heure : "";
  const lance = !!(plaque || date);
  const [l, vs] = lance ? await Promise.all([rechercherLocations({ plaque, date, heure }), plaque ? sql(`select id,marque,modele,immatriculation from vehicules v where ${PLAQUE} like $1 order by 4 limit 20`, [plaque + "%"]) : []]) : [[], []];
  if (lance) await journaliser(u.id, "historique.recherche", plaque, { date, heure });
  return <><h1>Retrouver un locataire</h1><form className="filtres"><label>Immatriculation<input name="plaque" defaultValue={q.plaque} placeholder="AB-123-CD" autoComplete="off" /></label><label>Date<input type="date" name="date" defaultValue={date} /></label><label>Heure<input type="time" name="heure" defaultValue={heure} /></label><button className="btn">Rechercher</button></form>
    {!lance ? <p className="discret">Saisissez une plaque pour voir tout son historique. Ajoutez une date et une heure pour savoir qui avait le véhicule à cet instant.</p> : <>
      {vs.map((v) => <div key={v.id} className="rang"><Plaque n={v.immatriculation} /><Link href={`/admin/vehicules/${v.id}`}>Fiche complète : {v.marque} {v.modele}</Link></div>)}
      <TableHistorique l={l} vide={heure ? "Aucun véhicule correspondant n'était loué à cet instant." : "Aucune location ne correspond."} /></>}</>;
}
