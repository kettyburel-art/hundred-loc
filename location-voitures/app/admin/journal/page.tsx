import { exigerAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { horodatage } from "@/lib/format";
export default async function Page() {
  await exigerAdmin();
  const l = await sql("select j.*, u.email::text from journal j left join utilisateurs u on u.id=j.utilisateur_id order by j.id desc limit 300");
  return <><h1>Journal</h1><p className="discret">Les 300 dernières opérations. Le journal ne peut être ni modifié ni effacé depuis l&apos;application.</p><div className="defile"><table><thead><tr><th>Date</th><th>Compte</th><th>Opération</th><th>Élément</th><th>Détails</th></tr></thead><tbody>{l.map((j) => <tr key={j.id}><td>{horodatage(j.le)}</td><td>{j.email}</td><td>{j.action}</td><td>{j.cible}</td><td className="petit">{Object.entries(j.details).map(([k, v]) => `${k} : ${v}`).join(", ")}</td></tr>)}</tbody></table></div></>;
}
