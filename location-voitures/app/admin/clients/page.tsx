import Link from "next/link";
import { Etiquette } from "@/components/Etiquette";
import { exigerPersonnel } from "@/lib/auth";
import { sql } from "@/lib/db";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await exigerPersonnel();
  const q = (await searchParams).q?.trim() ?? "";
  const l = await sql(`select c.id,c.nom,c.prenom,c.telephone,c.permis_statut,u.email::text,(select count(*) from reservations r where r.client_id=c.id) as n from clients c join utilisateurs u on u.id=c.id
    where $1='' or position(lower($1) in lower(c.prenom||' '||c.nom||' '||u.email::text||' '||c.telephone))>0 order by c.permis_statut='a_verifier' desc, c.nom limit 200`, [q]);
  return <><h1>Clients</h1><form className="filtres"><label>Nom, e-mail ou téléphone<input type="search" name="q" defaultValue={q} /></label><button className="btn second">Rechercher</button></form>
    {l.length ? <div className="defile"><table><thead><tr><th>Client</th><th>Contact</th><th>Permis</th><th className="n">Réservations</th></tr></thead><tbody>{l.map((c) => <tr key={c.id}><td><Link href={`/admin/clients/${c.id}`}>{c.nom} {c.prenom}</Link></td><td>{c.email}<br />{c.telephone}</td><td><Etiquette s={c.permis_statut} permis /></td><td className="n">{c.n}</td></tr>)}</tbody></table></div> : <p className="discret">Aucun client ne correspond.</p>}</>;
}
