import Link from "next/link";
import { deconnexion } from "@/actions/client";
import { utilisateur } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
export default async function Site({ children }: { children: React.ReactNode }) {
  const [p, u] = await Promise.all([lireParametres(), utilisateur()]);
  return <>{children}<footer className="pied"><div className="large pile petit"><div className="rang entre">
    <span>{[p.nom, p.adresse, [p.code_postal, p.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</span>
    <span className="rang" style={{ gap: 20 }}>{p.telephone && <a href={"tel:" + p.telephone.replace(/\s/g, "")}>{p.telephone}</a>}{p.email && <a href={"mailto:" + p.email}>{p.email}</a>}<Link href="/conditions">Conditions de location</Link>{u && <form action={deconnexion}><button className="lien">Se déconnecter</button></form>}</span></div>
    <p>Visuel d&apos;accueil réalisé à partir du modèle 3D <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept">Car Concept</a>, Eric Chadwick, Darmstadt Graphics Group, <a href="https://creativecommons.org/licenses/by/4.0/deed.fr">CC BY 4.0</a>, modifié.</p></div></footer></>;
}
