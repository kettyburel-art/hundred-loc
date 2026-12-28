import Link from "next/link";
import { Favori } from "./Favori";
import { Icone } from "./Icone";
import { Vue } from "./Silhouette";
import type { VehiculePublic } from "@/lib/catalogue";
import { aujourdhui, dateCourte, euros, tarifPour } from "@/lib/format";
export function Dispo({ d }: { d: string | null }) {
  return !d ? <span className="etiq">Sur demande</span> : d <= aujourdhui() ? <span className="etiq vert">Disponible aujourd&apos;hui</span> : <span className="etiq">Libre dès le {dateCourte(d).slice(0, 5)}</span>;
}
export function Carte({ v, n = 0, suite = "", favori }: { v: VehiculePublic; n?: number; suite?: string; favori: boolean }) {
  const t = tarifPour(n, v.tarif_jour_cents, v.paliers);
  return <article className="carte"><Favori id={v.id} nom={v.modele} actif={favori} /><Link className="auto" href={`/vehicules/${v.id}${suite}`}><Vue v={v} /><div className="corps">
    <div><span className="discret">{v.marque}</span><h3>{v.modele}</h3><span className="discret petit">{v.version}</span></div>
    <ul className="traits">{v.puissance_din && <li><Icone n="puissance" />{v.puissance_din} ch</li>}<li><Icone n="moteur" />{v.motorisation || v.carburant}</li><li><Icone n="boite" />{v.boite}</li><li><Icone n="places" />{v.places} places</li></ul>
    <div className="rang entre"><p className="prix">{euros(t)} <small>par jour{n > 0 && <><br />{euros(n * t)} pour {n} jour{n > 1 ? "s" : ""}</>}</small></p>{n > 0 ? <span className="etiq vert">Libre à vos dates</span> : <Dispo d={v.libre_des} />}</div></div></Link></article>;
}
