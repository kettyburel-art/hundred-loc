export const euros = (c: number) =>
  (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 });
const utc = (d: string) => new Date(d + "T00:00:00Z");
export const dateFr = (d: string) =>
  utc(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const dateCourte = (d: string) => utc(d).toLocaleDateString("fr-FR", { timeZone: "UTC" });
export const horodatage = (d: Date) =>
  new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
export const heure = (h: string) => h.slice(0, 5).replace(":", " h ");
export const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
export const heureActuelle = () => new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
export const plusJours = (d: string, n: number) => new Date(utc(d).getTime() + n * 864e5).toISOString().slice(0, 10);
export const ecartJours = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 864e5);
export const estDate = (d: unknown): d is string =>
  typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(utc(d).getTime()) && utc(d).toISOString().slice(0, 10) === d;
export const estUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);

export const CATEGORIES = ["Citadine", "Berline", "Familiale", "SUV", "Coupé", "Cabriolet", "Sportive", "Premium", "Utilitaire"];
export const CARBURANTS = ["Essence", "Diesel", "Hybride", "Électrique", "GPL"];
export const BOITES = ["Manuelle", "Automatique"];

export const STATUTS_RESERVATION: Record<string, string> = {
  a_verifier: "Permis à vérifier", en_attente_paiement: "En attente de paiement", confirmee: "Confirmée",
  en_cours: "En cours", terminee: "Terminée", annulee: "Annulée", expiree: "Expirée",
};
export const STATUTS_VEHICULE: Record<string, string> = {
  disponible: "Disponible", reserve: "Réservé", en_location: "En cours de location",
  maintenance: "En maintenance", immobilise: "Immobilisé", retire: "Retiré de la location",
};
export const STATUTS_PERMIS: Record<string, string> = {
  absent: "Non transmis", a_verifier: "À vérifier", valide: "Vérifié", refuse: "Refusé",
};

/** Nombre de jours facturés selon le mode choisi dans les paramètres. */
export function joursFactures(debut: string, fin: string, hd: string, hr: string, mode: string) {
  const ecart = ecartJours(debut, fin);
  if (mode === "tranches_24h") return Math.max(1, hr.slice(0, 5) > hd.slice(0, 5) ? ecart + 1 : ecart);
  return ecart + 1;
}
export type Palier = { jours_min: number; tarif_jour_cents: number };
/** Le tarif du palier atteint s'applique à tous les jours de la location. */
export const tarifPour = (jours: number, base: number, paliers: Palier[]) =>
  [...paliers].sort((a, b) => b.jours_min - a.jours_min).find((p) => jours >= p.jours_min)?.tarif_jour_cents ?? base;
export const VUES: Record<string, string> = { avant: "Extérieur avant", arriere: "Extérieur arrière", interieur: "Intérieur", tableau_de_bord: "Tableau de bord", coffre: "Coffre", equipement: "Équipement", autre: "Autre vue" };
export const STATUTS_CONTRAVENTION: Record<string, string> = { nouvelle: "Nouvelle contravention", locataire_identifie: "Locataire identifié", designation_a_effectuer: "Désignation à effectuer", designation_effectuee: "Désignation effectuée", contestation: "Contestation en cours", cloture: "Dossier clôturé" };
export const PIECES: Record<string, Record<string, string>> = {
  vehicule: { carte_grise: "Carte grise", assurance: "Attestation d'assurance", controle_technique: "Contrôle technique", autre: "Autre document" },
  reservation: { contrat_signe: "Contrat signé", facture: "Facture", etat_depart: "État des lieux de départ", photo_depart: "Photo au départ", etat_retour: "État des lieux de retour", photo_retour: "Photo au retour", autre: "Autre document" },
  contravention: { avis: "Avis de contravention", preuve: "Preuve de désignation", autre: "Autre document" },
};
export const nomPiece = (t: string) => Object.values(PIECES).map((x) => x[t]).find(Boolean) ?? t;
/** Date et heure locales de Paris, au format attendu par un champ datetime-local. */
export const localParis = (d: Date) => new Date(d).toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 16).replace(" ", "T");
export const estInstant = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(s) && estDate(s.slice(0, 10));
/** Heure ramenée à la demi-heure la plus proche, dans les horaires de l'agence. */
export function arrondirHeure(h: string, ouverture: string, fermeture: string) {
  const m = Math.round((+h.slice(0, 2) * 60 + +h.slice(3, 5)) / 30) * 30, x = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return x < ouverture ? ouverture : x > fermeture ? fermeture : x;
}
export function ansRevolus(depuis: string, a: string) {
  const n = +a.slice(0, 4) - +depuis.slice(0, 4);
  return a.slice(5) >= depuis.slice(5) ? n : n - 1;
}
