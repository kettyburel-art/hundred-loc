import { enregistrerVehicule } from "@/actions/admin";
import { Formulaire } from "./Formulaire";
import type { Vehicule } from "@/lib/catalogue";
import { BOITES, CARBURANTS, CATEGORIES, STATUTS_VEHICULE } from "@/lib/format";
const e = (c?: number) => (c === undefined ? "" : (c / 100).toString().replace(".", ","));
const Liste = ({ n, t, l, d }: { n: string; t: string; l: string[]; d?: string }) => <label>{t}<select name={n} defaultValue={d}>{l.map((x) => <option key={x}>{x}</option>)}</select></label>;
export function FicheVehicule({ v }: { v?: Vehicule }) {
  return <Formulaire action={enregistrerVehicule.bind(null, v?.id ?? null)} bouton={v ? "Enregistrer la fiche" : "Ajouter le véhicule"}><div className="champs">
    <label>Immatriculation<input name="immatriculation" defaultValue={v?.immatriculation} placeholder="AB-123-CD" required /><span className="aide">Jamais affichée au public.</span></label><label>Numéro VIN<input name="vin" defaultValue={v?.vin ?? ""} maxLength={17} /><span className="aide">Jamais affiché au public.</span></label>
    <label>Marque<input name="marque" defaultValue={v?.marque} required /></label><label>Modèle<input name="modele" defaultValue={v?.modele} required /></label><label>Version<input name="version" defaultValue={v?.version} /></label>
    <Liste n="categorie" t="Catégorie" l={CATEGORIES} d={v?.categorie} />
    <label>Année de mise en circulation<input name="annee" inputMode="numeric" defaultValue={v?.annee} required /></label><label>Kilométrage<input name="kilometrage" inputMode="numeric" defaultValue={v?.kilometrage} required /></label>
    <Liste n="carburant" t="Carburant" l={CARBURANTS} d={v?.carburant} /><Liste n="boite" t="Boîte de vitesses" l={BOITES} d={v?.boite} />
    <label>Places<input name="places" inputMode="numeric" defaultValue={v?.places ?? 5} required /></label>
    <label>Tarif journalier en euros<input name="tarif" inputMode="decimal" defaultValue={e(v?.tarif_jour_cents)} required /></label><label>Caution en euros<input name="caution" inputMode="decimal" defaultValue={e(v?.caution_cents)} required /></label>
    <label>Charges mensuelles en euros<input name="charges" inputMode="decimal" defaultValue={e(v?.charges_mensuelles_cents ?? 0)} /><span className="aide">Assurance, financement, stationnement. Sert à la rentabilité.</span></label>
    <label>Contrôle technique valide jusqu&apos;au<input type="date" name="ct" defaultValue={v?.ct_valide_jusquau ?? ""} /><span className="aide">Vide si le véhicule n&apos;y est pas encore soumis.</span></label>
    <label>Statut<select name="statut" defaultValue={v?.statut}>{["disponible", "maintenance", "immobilise", "retire"].map((s) => <option key={s} value={s}>{STATUTS_VEHICULE[s]}</option>)}</select><span className="aide">« Réservé » et « En cours de location » sont automatiques.</span></label>
    <label>Motorisation<input name="motorisation" defaultValue={v?.motorisation} placeholder="1.0 TCe essence" /></label><label>Puissance moteur en ch DIN<input name="puissance_din" inputMode="numeric" defaultValue={v?.puissance_din ?? ""} /></label><label>Puissance fiscale en CV<input name="puissance_fiscale" inputMode="numeric" defaultValue={v?.puissance_fiscale ?? ""} /></label>
    <label>Portes<input name="portes" inputMode="numeric" defaultValue={v?.portes ?? ""} /></label><label>Climatisation<input name="climatisation" defaultValue={v?.climatisation} placeholder="Automatique" /></label><label>Kilométrage inclus par jour<input name="km_inclus_jour" inputMode="numeric" defaultValue={v?.km_inclus_jour ?? ""} /></label>
    <label className="plein">Équipements et options<textarea name="equipements" rows={4} defaultValue={v?.equipements} /><span className="aide">Un équipement par ligne.</span></label>
    <fieldset className="plein"><legend className="fort">Tarifs selon la durée</legend><p className="aide">Facultatif. Le tarif du palier atteint s&apos;applique à tous les jours.</p>{[0, 1, 2].map((i) => <div key={i} className="champs" style={{ marginTop: 10 }}><label>À partir de (jours)<input name={`p${i + 1}_jours`} inputMode="numeric" defaultValue={v?.paliers[i]?.jours_min ?? ""} /></label><label>Tarif par jour en euros<input name={`p${i + 1}_tarif`} inputMode="decimal" defaultValue={e(v?.paliers[i]?.tarif_jour_cents)} /></label></div>)}</fieldset>
    <label className="plein">Description publique<textarea name="description" rows={3} defaultValue={v?.description} /></label></div></Formulaire>;
}
