import { ajouterPiece } from "@/actions/admin";
import { ChampPhoto } from "./ChampPhoto";
import { Formulaire } from "./Formulaire";
import { sql } from "@/lib/db";
import { horodatage, nomPiece, PIECES } from "@/lib/format";
export async function Pieces({ cible, id, titre = "Documents" }: { cible: "vehicule" | "reservation" | "contravention"; id: string; titre?: string }) {
  const l = await sql(`select id,type,ajoute_le from pieces where ${cible}_id=$1 order by ajoute_le`, [id]);
  return <section className="bloc pile"><h2>{titre}</h2>{l.length ? l.map((d) => <div key={d.id} className="rang entre"><a href={`/api/pieces/${d.id}`} target="_blank">{nomPiece(d.type)}</a><span className="discret petit">{horodatage(d.ajoute_le)}</span></div>) : <p className="discret">Aucun document.</p>}
    <details><summary className="fort">Ajouter un document</summary><div style={{ marginTop: 14 }}><Formulaire vider action={ajouterPiece.bind(null, cible, id)} bouton="Ajouter le document" classe="btn second"><label>Type<select name="type">{Object.entries(PIECES[cible]).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label><ChampPhoto name="fichier" label="Photo ou PDF" requis pdf /></Formulaire></div></details></section>;
}
