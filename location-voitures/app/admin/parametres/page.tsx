import { enregistrerParametres } from "@/actions/admin";
import { Formulaire } from "@/components/Formulaire";
import { exigerAdmin } from "@/lib/auth";
import { lireParametres, type CleParametre } from "@/lib/parametres";
export default async function Page() {
  await exigerAdmin();
  const p = await lireParametres();
  const C = (n: CleParametre, t: string, type = "text") => <label key={n}>{t}<input name={n} type={type} defaultValue={p[n]} /></label>;
  return <><h1>Paramètres</h1>{!p.conditions_location && <p className="message ambre">Les réservations restent fermées tant que les conditions de location sont vides.</p>}
    <Formulaire action={enregistrerParametres} bouton="Enregistrer les paramètres">
      <section className="bloc pile"><h2>Société</h2><div className="champs">{C("nom", "Nom commercial ou dénomination")}{C("slogan", "Slogan de la page d'accueil")}{C("forme_juridique", "Forme juridique")}{C("capital", "Capital")}{C("siren", "SIREN")}{C("rcs", "Immatriculation au RCS")}{C("adresse", "Adresse")}{C("code_postal", "Code postal")}{C("ville", "Ville")}{C("telephone", "Téléphone", "tel")}{C("email", "E-mail", "email")}</div></section>
      <section className="bloc pile"><h2>Fiscalité</h2><div className="champs"><label>TVA applicable<select name="assujetti_tva" defaultValue={p.assujetti_tva}><option value="oui">Oui</option><option value="non">Non</option></select></label>{C("taux_tva", "Taux de TVA en %")}{C("tva_intra", "Numéro de TVA intracommunautaire")}</div></section>
      <section className="bloc pile"><h2>Règles de réservation</h2><div className="champs">
        <label>Calcul du nombre de jours<select name="facturation" defaultValue={p.facturation}><option value="jours_calendaires">Chaque jour occupé (27 au 31 = 5 jours)</option><option value="tranches_24h">Par tranche de 24 h (27 à 9 h au 31 à 9 h = 4 jours)</option></select></label>
        {C("age_min", "Âge minimum du conducteur")}{C("permis_annees_min", "Ancienneté minimum du permis, en années")}{C("duree_max", "Durée maximale, en jours")}{C("delai_designation_j", "Délai de désignation après une contravention, en jours")}{C("heure_ouverture", "Premier départ", "time")}{C("heure_fermeture", "Dernier retour", "time")}
        {C("delai_verification_h", "Dates gardées pendant la vérification du permis, en heures")}{C("delai_paiement_apres_verification_h", "Dates gardées après vérification, en heures")}{C("delai_paiement_min", "Dates gardées pour payer, client déjà vérifié, en minutes")}</div></section>
      <section className="bloc pile"><h2>Conditions</h2><label>Conditions de location<textarea name="conditions_location" rows={10} defaultValue={p.conditions_location} /></label><label>Conditions d&apos;annulation<textarea name="conditions_annulation" rows={5} defaultValue={p.conditions_annulation} /><span className="aide">Chaque réservation garde le texte exact accepté par le client.</span></label></section>
    </Formulaire></>;
}
