import Link from "next/link";
import { Etiquette } from "@/components/Etiquette";
import { Plaque } from "@/components/Silhouette";
import { STATUT_CALCULE } from "@/lib/admin";
import { exigerPersonnel } from "@/lib/auth";
import { sql } from "@/lib/db";
import { euros, STATUTS_VEHICULE } from "@/lib/format";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await exigerPersonnel();
  const q = await searchParams;
  await sql("select expirer_reservations()");
  const l = await sql(`select * from (select v.*, ${STATUT_CALCULE} as affiche, (select coalesce(sum(case t.sens when 'encaissement' then t.montant_cents else -t.montant_cents end),0) from transactions t join reservations r on r.id=t.reservation_id where r.vehicule_id=v.id) as encaisse from vehicules v) x
    where ($1='' or position(lower($1) in lower(marque||' '||modele||' '||immatriculation))>0) and ($2='' or affiche=$2) order by marque, modele`, [q.q?.trim() ?? "", q.statut ?? ""]);
  return <><div className="rang entre"><h1>Parc automobile</h1><Link className="btn" href="/admin/vehicules/nouveau">Ajouter un véhicule</Link></div>
    <form className="filtres"><label>Marque, modèle ou plaque<input type="search" name="q" defaultValue={q.q} /></label><label>Statut<select name="statut" defaultValue={q.statut}><option value="">Tous</option>{Object.entries(STATUTS_VEHICULE).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label><button className="btn second">Rechercher</button></form>
    {l.length ? <div className="defile"><table><thead><tr><th>Véhicule</th><th>Statut</th><th className="n">Tarif par jour</th><th className="n">Kilométrage</th><th className="n">Encaissé</th></tr></thead><tbody>{l.map((v) => <tr key={v.id}><td><Link href={`/admin/vehicules/${v.id}`}>{v.marque} {v.modele}</Link><br /><Plaque n={v.immatriculation} /></td><td><Etiquette s={v.affiche} /></td><td className="n">{euros(v.tarif_jour_cents)}</td><td className="n">{v.kilometrage.toLocaleString("fr-FR")} km</td><td className="n">{euros(v.encaisse)}</td></tr>)}</tbody></table></div> : <p className="discret">Aucun véhicule ne correspond.</p>}</>;
}
