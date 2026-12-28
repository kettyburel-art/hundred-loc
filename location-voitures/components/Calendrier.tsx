import Link from "next/link";
import { ecartJours, plusJours } from "@/lib/format";
import type { Occupation } from "@/lib/catalogue";
export const teinte = (o: Occupation) => !o.reservation_id ? "maint" : ["a_verifier", "en_attente_paiement"].includes(o.statut!) ? "att" : o.statut === "terminee" ? "fini" : "loc";
export const Legende = () => <div className="legende"><span><i className="loc" />Location confirmée ou en cours</span><span><i className="att" />En attente</span><span><i className="maint" />Bloqué par l&apos;agence</span><span><i className="fini" />Terminée</span></div>;

export function Planning({ debut, jours, auj, vehicules, occ }: { debut: string; jours: number; auj: string; vehicules: { id: string; marque: string; modele: string; immatriculation: string }[]; occ: Occupation[] }) {
  const J = Array.from({ length: jours }, (_, i) => plusJours(debut, i)), fin = J.at(-1)!;
  const jour = (j: string) => new Date(j + "T00:00:00Z").getUTCDay();
  return (
    <div className="defile"><div className="planning" style={{ gridTemplateColumns: `150px repeat(${jours},36px)` }}>
      <div className="nom" style={{ gridRow: 1, gridColumn: 1 }}>Véhicule</div>
      {J.map((j, i) => <div key={j} style={{ gridRow: 1, gridColumn: i + 2 }} className={"tete" + (j === auj ? " auj" : jour(j) % 6 === 0 ? " we" : "")}>{"dlmmjvs"[jour(j)]}<br />{+j.slice(8)}</div>)}
      {vehicules.map((v, l) => [
        <Link key={v.id} href={`/admin/vehicules/${v.id}`} className="nom" style={{ gridRow: l + 2, gridColumn: 1 }}>{v.marque} {v.modele}<span className="plaque"><b>{v.immatriculation}</b></span></Link>,
        ...J.map((j, i) => <div key={v.id + j} style={{ gridRow: l + 2, gridColumn: i + 2 }} className={jour(j) % 6 === 0 ? "j we" : "j"} />),
        ...occ.filter((o) => o.vehicule_id === v.id).map((o) => {
          const a = Math.max(0, ecartJours(debut, o.debut)), b = Math.min(jours - 1, ecartJours(debut, o.fin > fin ? fin : o.fin));
          return <Link key={o.id} className={"barre-r " + teinte(o)} title={`${o.numero ?? o.motif} ${o.client ?? ""}`} style={{ gridRow: l + 2, gridColumn: `${a + 2} / ${b + 3}` }}
            href={o.reservation_id ? `/admin/reservations/${o.reservation_id}` : `/admin/vehicules/${v.id}`}>{o.client ?? o.motif}</Link>;
        }),
      ])}
    </div></div>
  );
}
