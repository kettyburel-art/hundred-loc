import type { Metadata } from "next";
import Link from "next/link";
import { Carte } from "@/components/Carte";
import { Recherche } from "@/components/Recherche";
import { chercher, mesFavoris } from "@/lib/catalogue";
import { utilisateur } from "@/lib/auth";
import { sql } from "@/lib/db";
import { arrondirHeure, aujourdhui, dateFr, estInstant, heure, joursFactures } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
export const metadata: Metadata = { title: "Nos véhicules" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = Object.fromEntries(Object.entries(await searchParams).filter((x): x is [string, string] => typeof x[1] === "string").map(([k, v]) => [k, v.trim()]));
  const auj = aujourdhui(), saisi = estInstant(q.d) && estInstant(q.r), debut = saisi ? q.d.slice(0, 10) : "", fin = saisi ? q.r.slice(0, 10) : "", dates = saisi && debut >= auj && q.r > q.d;
  const max = Number((q.max ?? "").replace(",", ".")), u = await utilisateur(), p = await lireParametres();
  const hd = dates ? arrondirHeure(q.d.slice(11), p.heure_ouverture, p.heure_fermeture) : "", hr = dates ? arrondirHeure(q.r.slice(11), p.heure_ouverture, p.heure_fermeture) : "";
  const n = dates ? joursFactures(debut, fin, hd, hr, p.facturation) : 0;
  const [l, marques, fav] = await Promise.all([chercher({ ...(dates && { debut, fin }), categorie: q.categorie, marque: q.marque, modele: q.modele, max: max > 0 ? max : undefined, jours: n || undefined }),
    sql<{ marque: string }>("select distinct marque from vehicules where statut='disponible' order by 1"), mesFavoris(u?.id)]);
  return <div className="page pile-l"><div className="pile"><h1>Nos véhicules</h1>{dates && <p className="discret">Libres du {dateFr(debut)} à {heure(hd)} au {dateFr(fin)} à {heure(hr)}. <Link href="/catalogue">Effacer les dates</Link></p>}</div>
    {q.d && !dates && <p className="message erreur">Vérifiez vos dates : le retour doit suivre le départ, à partir d&apos;aujourd&apos;hui.</p>}
    <Recherche q={q} bloc />
    <form className="filtres">{["d", "r", "categorie", "max"].map((k) => q[k] && <input key={k} type="hidden" name={k} value={q[k]} />)}<label>Marque<select name="marque" defaultValue={q.marque}><option value="">Toutes</option>{marques.map((m) => <option key={m.marque}>{m.marque}</option>)}</select></label><label>Modèle<input name="modele" defaultValue={q.modele} /></label><button className="btn second">Affiner</button></form>
    <p className="discret">{l.length} véhicule{l.length > 1 ? "s" : ""}</p>
    {l.length ? <div className="grille">{l.map((v) => <Carte key={v.id} v={v} n={n} suite={dates ? `?debut=${debut}&fin=${fin}&hd=${hd}&hr=${hr}` : ""} favori={fav.has(v.id)} />)}</div>
      : <div className="bloc pile"><h2>Aucun véhicule ne correspond</h2><p>Augmentez le budget ou décalez vos dates.</p><Link href="/catalogue">Voir tous les véhicules</Link></div>}</div>;
}
