import type { Metadata } from "next";
import Link from "next/link";
import { reserver } from "@/actions/client";
import { Formulaire } from "@/components/Formulaire";
import { Vue } from "@/components/Silhouette";
import { exigerClient } from "@/lib/auth";
import { vehiculePublic } from "@/lib/catalogue";
import { sql } from "@/lib/db";
import { dateFr, estUuid, euros, heure, joursFactures, tarifPour } from "@/lib/format";
import { lireParametres } from "@/lib/parametres";
import { ErreurMetier, verifierEligibilite, verifierPeriode } from "@/lib/reservations";
export const metadata: Metadata = { title: "Réserver" };

export default async function Reserver({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams, ici = "/reserver?" + new URLSearchParams(q);
  const u = await exigerClient(ici);
  const p = await lireParametres(), v = estUuid(q.vehicule) ? await vehiculePublic(q.vehicule) : undefined;
  let probleme = v ? "" : "Véhicule introuvable.";
  try { verifierPeriode({ debut: q.debut, fin: q.fin, heureDepart: q.hd, heureRetour: q.hr }, p); } catch (e) { if (!(e instanceof ErreurMetier)) throw e; probleme ||= e.message; }
  if (!v || probleme) return <div className="page pile"><h1>Réserver</h1><p className="message erreur">{probleme}</p><Link href={v ? `/vehicules/${v.id}` : "/"}>Choisir d&apos;autres dates</Link></div>;
  const [c] = await sql("select * from clients where id=$1", [u.id]);
  const refus = verifierEligibilite(c, q.debut, q.fin, p);
  const n = joursFactures(q.debut, q.fin, q.hd, q.hr, p.facturation);
  const tarif = tarifPour(n, v.tarif_jour_cents, v.paliers);
  return <div className="page pile-l"><h1>Votre réservation</h1>
    <div className="deux">
      <div className="bloc pile"><div style={{ maxWidth: 320 }}><Vue v={v} /></div><h2>{v.marque} {v.modele}</h2>
        <dl><dt>Départ</dt><dd>{dateFr(q.debut)}, {heure(q.hd)}</dd><dt>Retour</dt><dd>{dateFr(q.fin)}, {heure(q.hr)}</dd><dt>Conducteur</dt><dd>{c.prenom} {c.nom}</dd>
          <dt>Tarif</dt><dd>{n} × {euros(tarif)}</dd>{v.km_inclus_jour !== null && <><dt>Kilométrage inclus</dt><dd>{(n * v.km_inclus_jour).toLocaleString("fr-FR")} km</dd></>}<dt>Caution</dt><dd>{euros(v.caution_cents)}</dd></dl>
        <div className="rang entre"><strong>Total à payer</strong><span className="prix">{euros(n * tarif)}</span></div>
      </div>
      <div className="bloc pile">
        {refus.length ? <><h2>Avant de réserver</h2><ul style={{ margin: 0, paddingLeft: 20 }}>{refus.map((r) => <li key={r}>{r}</li>)}</ul>
          <Link className="btn" href={"/compte/profil?suite=" + encodeURIComponent(ici)}>Compléter mon dossier</Link></>
          : <><h2>Bloquer ces dates</h2>
            <p>{c.permis_statut === "valide" ? "Les dates vous sont gardées le temps du paiement." : `Les dates vous sont gardées ${p.delai_verification_h} heures, le temps que l'agence vérifie votre permis. Vous pourrez ensuite payer.`}</p>
            <Formulaire action={reserver} bouton="Réserver ce véhicule">
              {Object.entries({ vehicule: v.id, debut: q.debut, fin: q.fin, hd: q.hd, hr: q.hr }).map(([k, x]) => <input key={k} type="hidden" name={k} value={x} />)}
              <label className="case"><input type="checkbox" name="conditions" required /><span>J&apos;ai lu et j&apos;accepte les <a href="/conditions" target="_blank">conditions de location et d&apos;annulation</a>.</span></label>
            </Formulaire></>}
      </div>
    </div></div>;
}
