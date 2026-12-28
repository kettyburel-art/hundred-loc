import type { Metadata } from "next";
import Link from "next/link";
import { connexion } from "@/actions/client";
import { Formulaire } from "@/components/Formulaire";
import { suiteSure } from "@/lib/auth";
export const metadata: Metadata = { title: "Se connecter" };
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const suite = suiteSure((await searchParams).suite);
  return <div className="page pile" style={{ maxWidth: 440 }}><h1>Se connecter</h1>
    <Formulaire action={connexion} bouton="Se connecter"><input type="hidden" name="suite" value={suite} />
      <label>Adresse e-mail<input type="email" name="email" autoComplete="email" required /></label>
      <label>Mot de passe<input type="password" name="mdp" autoComplete="current-password" required /></label></Formulaire>
    <p>Première location ? <Link href={"/inscription" + (suite ? "?suite=" + encodeURIComponent(suite) : "")}>Créer un compte</Link></p></div>;
}
