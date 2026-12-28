import { STATUTS_PERMIS, STATUTS_RESERVATION, STATUTS_VEHICULE } from "@/lib/format";
const T: Record<string, string> = { disponible: "vert", confirmee: "vert", valide: "vert", en_cours: "bleu", en_location: "bleu", reserve: "bleu", a_verifier: "ambre", en_attente_paiement: "ambre", maintenance: "ambre", immobilise: "rouge", refuse: "rouge" };
export function Etiquette({ s, permis }: { s: string; permis?: boolean }) {
  return <span className={"etiq " + (T[s] ?? "")}>{permis ? STATUTS_PERMIS[s] : STATUTS_RESERVATION[s] ?? STATUTS_VEHICULE[s] ?? s}</span>;
}
