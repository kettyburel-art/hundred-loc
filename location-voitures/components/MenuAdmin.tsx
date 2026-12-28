"use client";
import Link from "next/link";
import { ThemeTexte } from "./Theme";
import { usePathname } from "next/navigation";
export function MenuAdmin({ admin, nom, quitter }: { admin: boolean; nom: string; quitter: () => Promise<void> }) {
  const ici = usePathname();
  const l = [["/admin", "Tableau de bord"], ["/admin/reservations", "Réservations"], ["/admin/calendrier", "Calendrier"], ["/admin/vehicules", "Parc automobile"], ["/admin/clients", "Clients"], ["/admin/historique", "Historique"], ["/admin/contrats", "Contrats"], ["/admin/paiements", "Paiements"], ["/admin/contraventions", "Contraventions"],
    ...(admin ? [["/admin/statistiques", "Statistiques"], ["/admin/journal", "Journal"], ["/admin/parametres", "Paramètres"]] : [])];
  return <nav aria-label="Administration"><Link className="marque" href="/admin">{nom || "Administration"}</Link>{l.map(([h, t]) => <Link key={h} href={h} aria-current={(h === "/admin" ? ici === h : ici.startsWith(h)) ? "page" : undefined}>{t}</Link>)}
    <Link href="/">Voir le site</Link><ThemeTexte /><form action={quitter}><button>Quitter</button></form></nav>;
}
