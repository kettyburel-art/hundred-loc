"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Etat } from "@/components/Formulaire";
import { exigerAdmin, exigerPersonnel } from "@/lib/auth";
import { sql, transaction } from "@/lib/db";
import { lireFichier } from "@/lib/fichiers";
import { BOITES, CARBURANTS, CATEGORIES, estDate, estInstant, estUuid, PIECES, STATUTS_CONTRAVENTION, STATUTS_VEHICULE, VUES } from "@/lib/format";
import { journaliser } from "@/lib/journal";
import { DEFAUTS, type CleParametre } from "@/lib/parametres";
import * as R from "@/lib/reservations";
import { chiffrer } from "@/lib/crypto";
import * as K from "@/lib/contraventions";
import { centimes, entier, facultatif, essayer, texte } from "./outils";

const { ErreurMetier } = R;
const rafraichir = () => revalidatePath("/", "layout");
const verifierId = (id: string) => { if (!estUuid(id)) throw new ErreurMetier("Élément introuvable."); };
const parmi = (v: string, l: string[], nom: string) => { if (!l.includes(v)) throw new ErreurMetier(`${nom} : choix invalide.`); return v; };

export async function enregistrerVehicule(id: string | null, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    const immat = texte(f, "immatriculation", 15).toUpperCase().replace(/[\s-]/g, "").replace(/^([A-Z]{2})(\d{3})([A-Z]{2})$/, "$1-$2-$3");
    const ct = texte(f, "ct");
    if (immat.length < 4) throw new ErreurMetier("Vérifiez l'immatriculation.");
    if (!texte(f, "marque") || !texte(f, "modele")) throw new ErreurMetier("Indiquez la marque et le modèle.");
    if (ct && !estDate(ct)) throw new ErreurMetier("Vérifiez la date du contrôle technique.");
    const vin = texte(f, "vin", 20).toUpperCase().replace(/\s/g, "");
    if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) throw new ErreurMetier("Le numéro VIN compte 17 caractères, sans I, O ni Q.");
    const tarif = centimes(f, "tarif", "Tarif journalier");
    if (!tarif) throw new ErreurMetier("Le tarif journalier doit être supérieur à zéro.");
    const val = [immat, texte(f, "marque", 60), texte(f, "modele", 60), texte(f, "version", 100), parmi(texte(f, "categorie"), CATEGORIES, "Catégorie"),
      entier(f, "annee", "Année", 1950, 2100), entier(f, "kilometrage", "Kilométrage", 0, 2_000_000), parmi(texte(f, "carburant"), CARBURANTS, "Carburant"),
      parmi(texte(f, "boite"), BOITES, "Boîte de vitesses"), entier(f, "places", "Places", 1, 9), tarif, centimes(f, "caution", "Caution"),
      ct || null, texte(f, "description", 2000), parmi(texte(f, "statut"), ["disponible", "maintenance", "immobilise", "retire"], "Statut"),
      vin || null, facultatif(f, "puissance_fiscale", "Puissance fiscale", 1, 200), facultatif(f, "puissance_din", "Puissance moteur", 1, 2000), texte(f, "motorisation", 100), facultatif(f, "portes", "Portes", 1, 7),
      texte(f, "climatisation", 60), texte(f, "equipements", 3000), facultatif(f, "km_inclus_jour", "Kilométrage inclus", 0, 5000), texte(f, "charges") ? centimes(f, "charges", "Charges mensuelles") : 0];
    const paliers = [1, 2, 3].filter((i) => texte(f, `p${i}_jours`) || texte(f, `p${i}_tarif`)).map((i) => [entier(f, `p${i}_jours`, "Palier de durée", 2, 365), centimes(f, `p${i}_tarif`, "Tarif du palier")]);
    if (new Set(paliers.map((x) => x[0])).size !== paliers.length || paliers.some((x) => !x[1])) throw new ErreurMetier("Chaque palier doit avoir une durée différente et un tarif supérieur à zéro.");
    let nouveau = id;
    try {
      if (id) {
        verifierId(id);
        await sql(`update vehicules set immatriculation=$1,marque=$2,modele=$3,version=$4,categorie=$5,annee=$6,kilometrage=$7,carburant=$8,boite=$9,places=$10,
          tarif_jour_cents=$11,caution_cents=$12,ct_valide_jusquau=$13,description=$14,statut=$15,vin=$16,puissance_fiscale=$17,puissance_din=$18,motorisation=$19,portes=$20,climatisation=$21,equipements=$22,km_inclus_jour=$23,charges_mensuelles_cents=$24 where id=$25`, [...val, id]);
      } else nouveau = (await sql(`insert into vehicules(immatriculation,marque,modele,version,categorie,annee,kilometrage,carburant,boite,places,tarif_jour_cents,caution_cents,ct_valide_jusquau,description,statut,vin,puissance_fiscale,puissance_din,motorisation,portes,climatisation,equipements,km_inclus_jour,charges_mensuelles_cents)
          values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) returning id`, val))[0].id;
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ErreurMetier("Un véhicule porte déjà cette immatriculation ou ce VIN.");
      throw e;
    }
    await transaction(async (q) => {
      await q.query("delete from paliers_tarif where vehicule_id=$1", [nouveau]);
      for (const [j, t] of paliers) await q.query("insert into paliers_tarif values ($1,$2,$3)", [nouveau, j, t]);
    });
    await journaliser(u.id, id ? "vehicule.modifie" : "vehicule.ajoute", immat, { statut: STATUTS_VEHICULE[val[14] as string], tarif_cents: tarif });
    rafraichir();
    if (!id) redirect(`/admin/vehicules/${nouveau}`);
    return { ok: "Fiche enregistrée." };
  });
}
export async function supprimerVehicule(id: string, _: Etat) {
  const u = await exigerAdmin();
  return essayer(async () => {
    verifierId(id);
    const [r] = await sql("select 1 from reservations where vehicule_id=$1 union all select 1 from contraventions where vehicule_id=$1 union all select 1 from evenements where vehicule_id=$1 union all select 1 from pieces where vehicule_id=$1 limit 1", [id]);
    if (r) throw new ErreurMetier("Ce véhicule a un historique ou des documents à conserver. Passez-le en « Retiré de la location ».");
    const immat = await transaction(async (q) => {
      await q.query("delete from occupations where vehicule_id=$1", [id]);
      return (await q.query("delete from vehicules where id=$1 returning immatriculation", [id])).rows[0]?.immatriculation;
    });
    await journaliser(u.id, "vehicule.supprime", immat ?? id);
    rafraichir();
    redirect("/admin/vehicules");
  });
}
export async function ajouterPhoto(id: string, _: Etat, f: FormData) {
  await exigerPersonnel();
  return essayer(async () => {
    verifierId(id);
    const p = await lireFichier(f.get("photo"));
    if (!p) throw new ErreurMetier("Choisissez une photo.");
    await sql("insert into photos(vehicule_id,mime,contenu,vue) values ($1,$2,$3,$4)", [id, p.mime, p.contenu, parmi(texte(f, "vue"), Object.keys(VUES), "Vue")]);
    rafraichir(); return { ok: "Photo ajoutée." };
  });
}
export async function supprimerPhoto(id: string, _: Etat) {
  await exigerPersonnel();
  return essayer(async () => { verifierId(id); await sql("delete from photos where id=$1", [id]); rafraichir(); return null; });
}
export async function ajouterAssurance(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    verifierId(id);
    const [assureur, police, debut, fin] = ["assureur", "police", "debut", "fin"].map((k) => texte(f, k));
    if (!assureur || !police) throw new ErreurMetier("Indiquez l'assureur et le numéro de police.");
    if (!estDate(debut) || !estDate(fin) || fin < debut) throw new ErreurMetier("Vérifiez les dates de couverture.");
    await sql("insert into assurances(vehicule_id,assureur,numero_police,debut,fin,franchise_cents,couvre_location) values ($1,$2,$3,$4,$5,$6,$7)",
      [id, assureur, police, debut, fin, centimes(f, "franchise", "Franchise"), f.get("couvre") === "on"]);
    await journaliser(u.id, "assurance.ajoutee", id, { assureur, debut, fin });
    rafraichir(); return { ok: "Assurance ajoutée. Un administrateur doit la valider." };
  });
}
export async function validerAssurance(id: string, valide: boolean, _: Etat) {
  const u = await exigerAdmin();
  return essayer(async () => {
    verifierId(id);
    const [a] = await sql("update assurances set validee=$2 where id=$1 and (couvre_location or not $2) returning vehicule_id", [id, valide]);
    if (!a) throw new ErreurMetier("Cette police ne couvre pas la location : elle ne peut pas être validée.");
    await journaliser(u.id, valide ? "assurance.validee" : "assurance.invalidee", a.vehicule_id);
    rafraichir(); return null;
  });
}
export async function bloquerPeriode(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await R.bloquer(id, texte(f, "debut"), texte(f, "fin"), texte(f, "motif"), u.id); rafraichir(); return { ok: "Période bloquée." }; });
}
export async function debloquerPeriode(id: string, _: Etat) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    verifierId(id);
    const [o] = await sql("delete from occupations where id=$1 and reservation_id is null returning vehicule_id", [id]);
    if (o) await journaliser(u.id, "periode.debloquee", o.vehicule_id);
    rafraichir(); return null;
  });
}
export async function deciderPermis(id: string, valide: boolean, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await R.deciderPermis(id, valide, texte(f, "motif"), u.id); rafraichir(); return { ok: "Décision enregistrée." }; });
}
export async function enregistrerNotes(id: string, _: Etat, f: FormData) {
  await exigerPersonnel();
  return essayer(async () => { verifierId(id); await sql("update clients set notes=$2 where id=$1", [id, texte(f, "notes", 4000)]); rafraichir(); return { ok: "Notes enregistrées." }; });
}
const MOYENS = ["Virement", "Carte au terminal", "Espèces", "Chèque"];
export async function encaisser(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await R.enregistrerPaiement(id, parmi(texte(f, "moyen"), MOYENS, "Moyen"), texte(f, "reference"), u.id); rafraichir(); return { ok: "Paiement enregistré, réservation confirmée." }; });
}
export async function rembourser(id: string, _: Etat, f: FormData) {
  const u = await exigerAdmin();
  return essayer(async () => { verifierId(id); await R.enregistrerRemboursement(id, centimes(f, "montant", "Montant"), parmi(texte(f, "moyen"), MOYENS, "Moyen"), texte(f, "reference"), u.id); rafraichir(); return { ok: "Remboursement enregistré." }; });
}
export async function annulerReservation(id: string, _: Etat) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await R.annuler(id, u.id); rafraichir(); return { ok: "Réservation annulée, dates libérées." }; });
}
export async function depart(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await R.enregistrerDepart(id, entier(f, "km", "Kilométrage"), u.id, texte(f, "le")); rafraichir(); return { ok: "Départ enregistré." }; });
}
export async function retour(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await R.enregistrerRetour(id, entier(f, "km", "Kilométrage"), u.id, texte(f, "le")); rafraichir(); return { ok: "Restitution enregistrée." }; });
}
const BORNES: Partial<Record<CleParametre, [number, number, string]>> = {
  age_min: [18, 99, "Âge minimum"], permis_annees_min: [0, 30, "Ancienneté du permis"], duree_max: [1, 365, "Durée maximale"], delai_designation_j: [1, 365, "Délai de désignation"], taux_tva: [0, 30, "Taux de TVA"],
  delai_verification_h: [1, 168, "Délai de vérification"], delai_paiement_min: [5, 10080, "Délai de paiement"], delai_paiement_apres_verification_h: [1, 168, "Délai après vérification"],
};
export async function enregistrerParametres(_: Etat, f: FormData) {
  const u = await exigerAdmin();
  return essayer(async () => {
    for (const [k, [a, b, nom]] of Object.entries(BORNES)) {
      const n = Number(texte(f, k).replace(",", "."));
      if (!texte(f, k) || !(n >= a && n <= b) || (k !== "taux_tva" && !Number.isInteger(n))) throw new ErreurMetier(`${nom} : valeur entre ${a} et ${b}.`);
    }
    const h = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!h.test(texte(f, "heure_ouverture")) || !h.test(texte(f, "heure_fermeture")) || texte(f, "heure_ouverture") >= texte(f, "heure_fermeture")) throw new ErreurMetier("Vérifiez les horaires d'ouverture.");
    parmi(texte(f, "facturation"), ["jours_calendaires", "tranches_24h"], "Mode de facturation");
    await transaction(async (q) => {
      for (const k of Object.keys(DEFAUTS)) if (f.has(k))
        await q.query("insert into parametres values ($1,$2) on conflict (cle) do update set valeur=excluded.valeur", [k, texte(f, k, 100_000).replace(k === "taux_tva" ? "," : "\0", ".")]);
      await journaliser(u.id, "parametres.modifies", "", {}, q);
    });
    rafraichir(); return { ok: "Paramètres enregistrés." };
  });
}

export async function ajouterConducteur(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    verifierId(id);
    const [nom, prenom, adresse, numero, naissance] = ["nom", "prenom", "adresse", "numero", "naissance"].map((k) => texte(f, k));
    if (!nom || !prenom || !adresse || numero.length < 5 || !estDate(naissance)) throw new ErreurMetier("Complétez l'identité, l'adresse et le permis du conducteur.");
    const [r] = await sql("select statut,numero from reservations where id=$1", [id]);
    if (!r || !["a_verifier", "en_attente_paiement", "confirmee"].includes(r.statut)) throw new ErreurMetier("Les conducteurs ne peuvent plus être modifiés après le départ.");
    await sql("insert into conducteurs(reservation_id,nom,prenom,naissance,lieu_naissance,adresse,permis_numero_chiffre) values ($1,$2,$3,$4,$5,$6,$7)", [id, nom, prenom, naissance, texte(f, "lieu"), adresse, chiffrer(numero)]);
    await journaliser(u.id, "conducteur.ajoute", r.numero);
    rafraichir(); return { ok: "Conducteur ajouté." };
  });
}
export async function ajouterPiece(cible: "vehicule" | "reservation" | "contravention", id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    verifierId(id);
    if (!Object.hasOwn(PIECES, cible)) throw new ErreurMetier("Élément introuvable.");
    const type = parmi(texte(f, "type"), Object.keys(PIECES[cible]), "Type de document"), d = await lireFichier(f.get("fichier"), true);
    if (!d) throw new ErreurMetier("Choisissez un fichier.");
    await sql(`insert into pieces(${cible}_id,type,mime,contenu_chiffre) values ($1,$2,$3,$4)`, [id, type, d.mime, chiffrer(d.contenu)]);
    await journaliser(u.id, "document.ajoute", id, { type });
    rafraichir(); return { ok: "Document ajouté." };
  });
}
export async function ajouterEvenement(vehiculeId: string, reservationId: string | null, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    verifierId(vehiculeId); if (reservationId) verifierId(reservationId);
    const le = texte(f, "le"), description = texte(f, "description", 2000);
    if (!estDate(le) || !description) throw new ErreurMetier("Indiquez la date et la description.");
    const type = parmi(texte(f, "type"), ["incident", "entretien", "reparation"], "Type");
    await sql("insert into evenements(vehicule_id,reservation_id,type,le,description,cout_cents) values ($1,$2,$3,$4,$5,$6)", [vehiculeId, reservationId, type, le, description, texte(f, "cout") ? centimes(f, "cout", "Coût") : 0]);
    await journaliser(u.id, `${type}.ajoute`, vehiculeId);
    rafraichir(); return { ok: "Enregistré." };
  });
}
export async function declarerContravention(_: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => {
    const infraction = texte(f, "infraction"), envoye = texte(f, "envoye"), recu = texte(f, "recu");
    if (!estInstant(infraction)) throw new ErreurMetier("Indiquez la date et l'heure de l'infraction.");
    if (!estDate(envoye) || !estDate(recu) || recu < envoye || envoye < infraction.slice(0, 10)) throw new ErreurMetier("Vérifiez l'ordre des dates : infraction, envoi de l'avis, puis réception.");
    if (!texte(f, "reference") || !texte(f, "nature")) throw new ErreurMetier("Indiquez la référence et la nature de l'infraction.");
    const avis = await lireFichier(f.get("fichier"), true);
    const id = await K.declarer({ immatriculation: texte(f, "immatriculation"), infraction, envoye, recu, reference: texte(f, "reference", 60), nature: texte(f, "nature", 300), montant: centimes(f, "montant", "Montant"), observations: texte(f, "observations", 2000) }, u.id);
    if (avis) await sql("insert into pieces(contravention_id,type,mime,contenu_chiffre) values ($1,'avis',$2,$3)", [id, avis.mime, chiffrer(avis.contenu)]);
    rafraichir(); redirect("/admin/contraventions/" + id);
  });
}
export async function identifierLocataire(id: string, _: Etat) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); const ok = await K.identifier(id, u.id); rafraichir(); return ok ? { ok: "Locataire identifié." } : { erreur: "Aucune location n'était en cours à cette date et à cette heure." }; });
}
export async function suivreContravention(id: string, _: Etat, f: FormData) {
  const u = await exigerPersonnel();
  return essayer(async () => { verifierId(id); await K.changerStatut(id, parmi(texte(f, "statut"), Object.keys(STATUTS_CONTRAVENTION).filter((s) => s !== "designation_effectuee"), "Statut"), texte(f, "observations", 2000), u.id); rafraichir(); return { ok: "Suivi enregistré." }; });
}
/** L'application ne transmet rien : l'administrateur constate ici la désignation qu'il a faite lui-même. */
export async function constaterDesignation(id: string, _: Etat, f: FormData) {
  const u = await exigerAdmin();
  return essayer(async () => { verifierId(id); await K.constaterDesignation(id, texte(f, "le"), texte(f, "preuve"), u.id); rafraichir(); return { ok: "Désignation enregistrée." }; });
}
