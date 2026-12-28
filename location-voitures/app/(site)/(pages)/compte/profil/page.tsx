import type { Metadata } from "next";
import Link from "next/link";
import { enregistrerCoordonnees, transmettrePermis } from "@/actions/client";
import { ChampPhoto } from "@/components/ChampPhoto";
import { Etiquette } from "@/components/Etiquette";
import { Formulaire } from "@/components/Formulaire";
import { exigerClient, suiteSure } from "@/lib/auth";
import { sql } from "@/lib/db";
import { aujourdhui } from "@/lib/format";
export const metadata: Metadata = { title: "Mon dossier" };
export default async function Profil({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const u = await exigerClient("/compte/profil"), suite = suiteSure((await searchParams).suite);
  const [c] = await sql("select * from clients where id=$1", [u.id]);
  const pret = c.adresse && c.naissance && ["a_verifier", "valide"].includes(c.permis_statut);
  return <div className="page pile-l" style={{ maxWidth: 720 }}><h1>Mon dossier</h1>
    {suite && pret && <div className="message ok rang entre"><span>Votre dossier est complet.</span><Link className="btn" href={suite}>Reprendre ma réservation</Link></div>}
    <section className="bloc pile"><h2>Coordonnées</h2><Formulaire action={enregistrerCoordonnees} bouton="Enregistrer"><div className="champs">
      <label>Prénom<input name="prenom" defaultValue={c.prenom} autoComplete="given-name" required /></label><label>Nom<input name="nom" defaultValue={c.nom} autoComplete="family-name" required /></label>
      <label>Date de naissance<input type="date" name="naissance" defaultValue={c.naissance ?? ""} max={aujourdhui()} autoComplete="bday" required /></label><label>Téléphone<input type="tel" name="telephone" defaultValue={c.telephone} autoComplete="tel" required /></label>
      <label className="plein">Lieu de naissance<input name="lieu_naissance" defaultValue={c.lieu_naissance} required /><span className="aide">Commune et pays. Utile si l&apos;agence doit désigner le conducteur après une infraction.</span></label>
      <label className="plein">Adresse<input name="adresse" defaultValue={c.adresse} autoComplete="street-address" required /></label>
      <label>Code postal<input name="code_postal" defaultValue={c.code_postal} autoComplete="postal-code" required /></label><label>Ville<input name="ville" defaultValue={c.ville} autoComplete="address-level2" required /></label></div></Formulaire></section>
    <section className="bloc pile"><div className="rang entre"><h2>Permis de conduire</h2><Etiquette s={c.permis_statut} permis /></div>
      {c.permis_statut === "refuse" && <p className="message erreur">{c.permis_motif}</p>}
      {c.permis_statut === "valide" ? <p>Votre permis est vérifié. Vous n&apos;avez rien à faire.</p> : <>
        {c.permis_statut === "a_verifier" && <p>Votre permis est en cours de vérification. Vous pouvez le transmettre à nouveau si la photo est floue.</p>}
        <p className="petit discret">Il sert uniquement à vérifier que vous pouvez conduire le véhicule. Il est chiffré et seul le personnel de l&apos;agence peut le consulter.</p>
        <Formulaire action={transmettrePermis} bouton="Transmettre mon permis"><div className="champs">
          <label className="plein">Numéro du permis<input name="numero" autoComplete="off" required /></label>
          <label>Obtenu le<input type="date" name="obtenu" defaultValue={c.permis_obtenu_le ?? ""} max={aujourdhui()} required /></label>
          <label>Expire le<input type="date" name="expire" defaultValue={c.permis_expire_le ?? ""} min={aujourdhui()} /><span className="aide">Laissez vide pour un ancien permis rose.</span></label>
          <ChampPhoto name="recto" label="Recto" requis pdf /><ChampPhoto name="verso" label="Verso" requis pdf /></div></Formulaire></>}
    </section></div>;
}
