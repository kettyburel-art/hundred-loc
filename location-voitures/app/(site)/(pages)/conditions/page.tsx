import type { Metadata } from "next";
import { lireParametres } from "@/lib/parametres";
export const metadata: Metadata = { title: "Conditions de location" };
export default async function Page() {
  const p = await lireParametres();
  return <div className="page pile-l" style={{ maxWidth: 720 }}><h1>Conditions de location</h1><p className="pre">{p.conditions_location || "Les conditions seront publiées avant l'ouverture des réservations."}</p>
    {p.conditions_annulation && <><h2>Annulation</h2><p className="pre">{p.conditions_annulation}</p></>}</div>;
}
