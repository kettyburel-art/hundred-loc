import type { Metadata, Viewport } from "next";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/manrope";
import "./globals.css";
import { lireParametres } from "@/lib/parametres";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const p = await lireParametres();
  const nom = p.nom || "Location de voitures";
  return { title: { default: nom, template: `%s | ${nom}` }, description: "Location de voitures aux particuliers : disponibilités, tarifs et réservation en ligne." };
}
export const viewport: Viewport = { themeColor: "#101010" };
export default function Racine({ children }: { children: React.ReactNode }) {
  return <html lang="fr" data-theme="sombre" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.theme=localStorage.getItem("theme")||"sombre"}catch{}` }} /></head><body><a className="evitement" href="#contenu">Aller au contenu</a>{children}</body></html>;
}
