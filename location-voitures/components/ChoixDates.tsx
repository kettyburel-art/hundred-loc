"use client";
import { useMemo, useState } from "react";
import { dateFr, euros, joursFactures, plusJours, tarifPour, type Palier } from "@/lib/format";

const MOIS = (m: string) => new Date(m + "-01T00:00:00Z").toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const decaler = (m: string, n: number) => { const d = new Date(m + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };

export function ChoixDates(p: {
  vehiculeId: string; pris: { debut: string; fin: string }[]; auj: string; maintenant: string; horizon: string; tarif: number; paliers: Palier[]; mode: string; dureeMax: number;
  heures: string[]; debut?: string; fin?: string; hd?: string; hr?: string;
}) {
  const [debut, setD] = useState(p.debut ?? ""), [fin, setF] = useState(p.fin ?? "");
  const [mois, setMois] = useState((p.debut ?? p.auj).slice(0, 7));
  const [hd, setHd] = useState(p.hd && p.heures.includes(p.hd) ? p.hd : p.heures.includes("09:00") ? "09:00" : p.heures[0]), [hr, setHr] = useState(p.hr && p.heures.includes(p.hr) ? p.hr : p.heures.includes("18:00") ? "18:00" : p.heures.at(-1)!);
  const estPris = (j: string) => p.pris.some((o) => o.debut <= j && j <= o.fin);
  const conflit = !!debut && !!fin && p.pris.some((o) => o.debut <= fin && debut <= o.fin);
  // Une période ne peut pas enjamber une réservation existante ni dépasser la durée maximale.
  const limite = useMemo(() => {
    if (!debut || fin) return "";
    const suivant = p.pris.filter((o) => o.debut > debut).map((o) => plusJours(o.debut, -1)).sort()[0];
    const max = plusJours(debut, p.dureeMax - 1);
    return suivant && suivant < max ? suivant : max;
  }, [debut, fin, p.pris, p.dureeMax]);
  const choisir = (j: string) => {
    if (!debut || fin || j < debut) { setD(j); setF(""); } else setF(j);
  };
  const nb = +new Date(Date.UTC(+mois.slice(0, 4), +mois.slice(5), 0)).getUTCDate();
  const vide = (new Date(mois + "-01T00:00:00Z").getUTCDay() + 6) % 7;
  const memeJour = debut === fin && hr <= hd;
  const tropTard = debut === p.auj && hd < p.maintenant;
  const jours = debut && fin && !conflit ? joursFactures(debut, fin, hd, hr, p.mode) : 0;
  return (
    <form action="/reserver" className="pile">
      <div className="rang entre">
        <button type="button" className="btn second menu" onClick={() => setMois(decaler(mois, -1))} disabled={mois <= p.auj.slice(0, 7)} aria-label="Mois précédent">‹</button>
        <strong aria-live="polite">{MOIS(mois)}</strong>
        <button type="button" className="btn second menu" onClick={() => setMois(decaler(mois, 1))} disabled={mois >= p.horizon.slice(0, 7)} aria-label="Mois suivant">›</button>
      </div>
      <div className="mois">
        {["lu", "ma", "me", "je", "ve", "sa", "di"].map((x) => <span key={x}>{x}</span>)}
        {Array.from({ length: vide }, (_, i) => <i key={"v" + i} />)}
        {Array.from({ length: nb }, (_, i) => {
          const j = `${mois}-${String(i + 1).padStart(2, "0")}`, pris = estPris(j);
          const dedans = debut && (j === debut || (fin && j >= debut && j <= fin));
          return <button type="button" key={j} className={"jour" + (pris ? " pris" : "") + (dedans ? " choisi" : "")} aria-pressed={!!dedans}
            disabled={pris || j < p.auj || j > p.horizon || (!!limite && j > limite)} aria-label={dateFr(j) + (pris ? ", indisponible" : "")} onClick={() => choisir(j)}>{i + 1}</button>;
        })}
      </div>
      <p className="petit" aria-live="polite">{!debut ? "Touchez votre jour de départ." : !fin ? `Départ ${dateFr(debut)}. Touchez maintenant le jour de retour.` : `Du ${dateFr(debut)} au ${dateFr(fin)}.`}
        {(debut || fin) && <> <button type="button" className="lien petit" onClick={() => { setD(""); setF(""); }}>Effacer</button></>}</p>
      <div className="champs">
        <label>Heure de départ<select name="hd" value={hd} onChange={(e) => setHd(e.target.value)}>{p.heures.map((h) => <option key={h}>{h}</option>)}</select></label>
        <label>Heure de retour<select name="hr" value={hr} onChange={(e) => setHr(e.target.value)}>{p.heures.map((h) => <option key={h}>{h}</option>)}</select></label>
      </div>
      <input type="hidden" name="vehicule" value={p.vehiculeId} /><input type="hidden" name="debut" value={debut} /><input type="hidden" name="fin" value={fin} />
      {conflit && <p className="message erreur">Ces dates ne sont plus disponibles. Choisissez-en d&apos;autres.</p>}
      {memeJour && !!fin && <p className="message erreur">L&apos;heure de retour doit être après l&apos;heure de départ.</p>}
      {tropTard && !!fin && <p className="message erreur">Cette heure de départ est déjà passée. Choisissez une heure plus tardive ou un autre jour.</p>}
      {jours > 0 && !memeJour && !tropTard && <p className="prix xl">{euros(jours * tarifPour(jours, p.tarif, p.paliers))} <small>pour {jours} jour{jours > 1 ? "s" : ""}, soit {euros(tarifPour(jours, p.tarif, p.paliers))} par jour</small></p>}
      <button className="btn" disabled={!jours || memeJour || tropTard}>Continuer</button>
    </form>
  );
}
