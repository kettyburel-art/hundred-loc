import type { Metadata } from "next";
import Link from "next/link";
import { inscription } from "@/actions/client";
import { Formulaire } from "@/components/Formulaire";
import { suiteSure } from "@/lib/auth";
export const metadata: Metadata = { title: "Créer un compte" };
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const suite = suiteSure((await searchParams).suite);
  return <div className="page pile" style={{ maxWidth: 440 }}><h1>Créer un compte</h1>
    <Formulaire action={inscription} bouton="Créer mon compte"><input type="hidden" name="suite" value={suite} />
      <label>Prénom<input name="prenom" autoComplete="given-name" required /></label><label>Nom<input name="nom" autoComplete="family-name" required /></label>
      <label>Adresse e-mail<input type="email" name="email" autoComplete="email" required /></label>
      <label>Mot de passe<input type="password" name="mdp" autoComplete="new-password" minLength={12} required /><span className="aide">12 caractères minimum.</span></label></Formulaire>
    <p>Déjà un compte ? <Link href={"/connexion" + (suite ? "?suite=" + encodeURIComponent(suite) : "")}>Se connecter</Link></p></div>;
}
