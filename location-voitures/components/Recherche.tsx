import { aujourdhui, CATEGORIES } from "@/lib/format";
export function Recherche({ q = {}, bloc }: { q?: Record<string, string>; bloc?: boolean }) {
  const a = aujourdhui();
  return <form action="/catalogue" className={"recherche" + (bloc ? " bloc" : "")} style={bloc ? { margin: 0, background: "var(--surface)" } : undefined}>
    <label>Départ<input type="datetime-local" name="d" min={a + "T00:00"} defaultValue={q.d} required /></label><label>Retour<input type="datetime-local" name="r" min={a + "T00:00"} defaultValue={q.r} required /></label>
    <label>Catégorie<select name="categorie" defaultValue={q.categorie}><option value="">Toutes</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
    <label>Budget par jour en euros<input name="max" inputMode="decimal" defaultValue={q.max} placeholder="Sans limite" /></label><button className="btn">Voir les disponibilités</button></form>;
}
