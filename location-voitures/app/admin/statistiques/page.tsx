import Link from "next/link";
import { exigerAdmin } from "@/lib/auth";
import { aujourdhui, ecartJours, estDate, euros, plusJours } from "@/lib/format";
import { rentabilite } from "@/lib/statistiques";
export default async function Page({ searchParams }: { searchParams: Promise<{ du?: string; au?: string }> }) {
  await exigerAdmin();
  const q = await searchParams, au = estDate(q.au) && q.au <= aujourdhui() ? q.au : aujourdhui(), du = estDate(q.du) && q.du <= au && ecartJours(q.du, au) < 1100 ? q.du : plusJours(au, -29);
  const n = ecartJours(du, au) + 1, l = (await rentabilite(du, au)).map((x) => ({ ...x, net: x.encaisse - x.frais })).sort((a, b) => b.net - a.net), t = (k: "jours" | "encaisse" | "net") => l.reduce((s, x) => s + x[k], 0);
  return <><h1>Statistiques</h1><form className="filtres"><label>Du<input type="date" name="du" defaultValue={du} max={aujourdhui()} /></label><label>Au<input type="date" name="au" defaultValue={au} max={aujourdhui()} /></label><button className="btn second">Calculer</button></form>
    <div className="chiffres"><div><b>{euros(t("encaisse"))}</b>Encaissé net</div><div><b>{euros(t("net"))}</b>Résultat après frais</div><div><b>{l.length ? Math.round((100 * t("jours")) / l.length / n) : 0} %</b>Taux d&apos;occupation</div><div><b>{t("jours")}</b>Jours loués</div></div>
    <section className="pile"><h2>Rentabilité par véhicule</h2>{l.length ? <div className="defile"><table><thead><tr><th>Véhicule</th><th>Occupation</th><th className="n">Encaissé net</th><th className="n">Frais</th><th className="n">Résultat</th></tr></thead><tbody>{l.map((x) => <tr key={x.id}><td><Link href={`/admin/vehicules/${x.id}`}>{x.marque} {x.modele}</Link></td><td>{x.jours} jour{x.jours > 1 ? "s" : ""} sur {n}<span className="jauge"><i style={{ width: `${(100 * x.jours) / n}%` }} /></span></td><td className="n">{euros(x.encaisse)}</td><td className="n">{euros(x.frais)}</td><td className="n"><strong>{euros(x.net)}</strong></td></tr>)}</tbody></table></div> : <p className="discret">Ajoutez un véhicule pour voir sa rentabilité.</p>}
      <p className="petit discret">Encaissé net : paiements moins remboursements sur la période. Frais : charges mensuelles au prorata, entretiens, réparations et incidents. Hors impôts et frais généraux.</p></section></>;
}
