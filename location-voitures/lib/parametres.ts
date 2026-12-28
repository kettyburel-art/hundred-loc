import { sql } from "./db.ts";

// Rien de propre à la société n'est écrit dans le code : tout se règle dans Administration > Paramètres.
export const DEFAUTS = {
  nom: "", slogan: "L’élégance de la route, la liberté de choisir.", forme_juridique: "", capital: "", siren: "", rcs: "", tva_intra: "",
  adresse: "", code_postal: "", ville: "", telephone: "", email: "",
  assujetti_tva: "oui", taux_tva: "20",
  facturation: "jours_calendaires", age_min: "21", permis_annees_min: "2", duree_max: "30", delai_designation_j: "45",
  heure_ouverture: "08:00", heure_fermeture: "19:00",
  delai_verification_h: "24", delai_paiement_min: "30", delai_paiement_apres_verification_h: "24",
  conditions_location: "", conditions_annulation: "",
};
export type Parametres = typeof DEFAUTS;
export type CleParametre = keyof Parametres;

export async function lireParametres(): Promise<Parametres> {
  const lignes = await sql<{ cle: string; valeur: string }>("select * from parametres");
  return { ...DEFAUTS, ...Object.fromEntries(lignes.map((l) => [l.cle, l.valeur])) };
}
