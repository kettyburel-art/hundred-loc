import Link from "next/link";
import { deconnexion } from "@/actions/client";
import { Theme } from "./Theme";
import { utilisateur } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
export async function Entete() {
  const [u, p] = await Promise.all([utilisateur(), lireParametres()]);
  return <header className="barre"><div className="large"><Link href="/" className="marque">{p.nom || "Location de voitures"}</Link><nav aria-label="Navigation principale"><Link href="/catalogue">Véhicules</Link>
    {!u && <Link href="/connexion">Connexion</Link>}{u?.role === "client" && <Link href="/compte">Mon espace</Link>}{u && u.role !== "client" && <Link href="/admin">Agence</Link>}
    {u && <form action={deconnexion} className="grand"><button className="lien">Quitter</button></form>}<Theme /></nav></div></header>;
}
