import type pg from "pg";
import { sql, transaction } from "./db.ts";
import { ansRevolus, aujourdhui, ecartJours, estDate, estInstant, heureActuelle, joursFactures, localParis, tarifPour } from "./format.ts";
import { journaliser } from "./journal.ts";
import { lireParametres, type Parametres } from "./parametres.ts";

/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class ErreurMetier extends Error {}

const MOTIFS: Record<string, string> = {
  VEHICULE_HORS_LOCATION: "Ce véhicule n'est pas proposé à la location actuellement.",
  CT_EXPIRE: "Le contrôle technique de ce véhicule ne couvre pas toute la période.",
  ASSURANCE_NON_VALIDEE: "L'assurance de ce véhicule ne couvre pas toute la période. Choisissez un autre véhicule ou d'autres dates.",
  NON_RESTITUE: "Ce véhicule n'a pas encore été restitué. Choisissez un autre véhicule ou une date ultérieure.",
};
export function traduireErreur(e: unknown): never {
  const x = e as { code?: string; message?: string };
  if (x.code === "23P01") throw new ErreurMetier("Ces dates viennent d'être prises pour ce véhicule. Choisissez d'autres dates ou un autre véhicule.");
  if (x.code === "P0001" && x.message && MOTIFS[x.message]) throw new ErreurMetier(MOTIFS[x.message]);
  throw e;
}

export type ProfilConducteur = {
  naissance: string | null; permis_obtenu_le: string | null; permis_expire_le: string | null; permis_statut: string;
  telephone: string; adresse: string; code_postal: string; ville: string;
};

/** Liste ce qui empêche ce client de louer. Tableau vide : éligible. */
export function verifierEligibilite(c: ProfilConducteur, debut: string, fin: string, p: Parametres): string[] {
  const m: string[] = [];
  if (!c.telephone || !c.adresse || !c.code_postal || !c.ville || !c.naissance) m.push("Complétez vos coordonnées et votre date de naissance.");
  else if (ansRevolus(c.naissance, debut) < +p.age_min) m.push(`Le conducteur doit avoir au moins ${p.age_min} ans au départ.`);
  if (c.permis_statut === "absent" || !c.permis_obtenu_le) m.push("Transmettez votre permis de conduire.");
  else {
    if (c.permis_statut === "refuse") m.push("Votre permis n'a pas pu être validé. Transmettez-le à nouveau.");
    if (ansRevolus(c.permis_obtenu_le, debut) < +p.permis_annees_min) m.push(`Le permis doit avoir été obtenu depuis au moins ${p.permis_annees_min} ans.`);
    if (c.permis_expire_le && c.permis_expire_le < fin) m.push("Votre permis expire avant la fin de la location.");
  }
  return m;
}

export type Demande = { clientId: string; vehiculeId: string; debut: string; fin: string; heureDepart: string; heureRetour: string };

export function verifierPeriode(d: Omit<Demande, "clientId" | "vehiculeId">, p: Parametres) {
  const h = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!estDate(d.debut) || !estDate(d.fin)) throw new ErreurMetier("Choisissez une date de départ et une date de retour.");
  if (d.debut < aujourdhui()) throw new ErreurMetier("La date de départ est déjà passée.");
  if (d.fin < d.debut) throw new ErreurMetier("Le retour doit être après le départ.");
  if (!h.test(d.heureDepart) || !h.test(d.heureRetour)) throw new ErreurMetier("Choisissez les heures de départ et de retour.");
  if (d.debut === aujourdhui() && d.heureDepart < heureActuelle()) throw new ErreurMetier("L'heure de départ est déjà passée.");
  for (const x of [d.heureDepart, d.heureRetour])
    if (x < p.heure_ouverture || x > p.heure_fermeture) throw new ErreurMetier(`Les départs et retours se font entre ${p.heure_ouverture} et ${p.heure_fermeture}.`);
  if (d.debut === d.fin && d.heureRetour <= d.heureDepart) throw new ErreurMetier("L'heure de retour doit être après l'heure de départ.");
  if (ecartJours(d.debut, d.fin) + 1 > +p.duree_max) throw new ErreurMetier(`La durée maximale est de ${p.duree_max} jours.`);
}

export async function creerReservation(d: Demande): Promise<{ id: string; numero: string; statut: string }> {
  const p = await lireParametres();
  verifierPeriode(d, p);
  if (!p.conditions_location.trim()) throw new ErreurMetier("Les réservations ne sont pas encore ouvertes.");
  try {
    return await transaction(async (q) => {
      // Les demandes sur un même véhicule passent l'une après l'autre ; la contrainte SQL reste le garde-fou final.
      const { rows: [v] } = await q.query("select * from vehicules where id=$1 for update", [d.vehiculeId]);
      if (!v) throw new ErreurMetier("Ce véhicule n'existe plus.");
      await q.query("select expirer_reservations()");
      const { rows: [c] } = await q.query("select * from clients where id=$1 for update", [d.clientId]);
      if (!c) throw new ErreurMetier("Seul un compte client peut réserver.");
      const refus = verifierEligibilite(c, d.debut, d.fin, p);
      if (refus.length) throw new ErreurMetier(refus.join(" "));
      const { rows: [n] } = await q.query(
        "select count(*) as n from reservations where client_id=$1 and statut in ('a_verifier','en_attente_paiement')", [d.clientId]);
      if (n.n >= 3) throw new ErreurMetier("Vous avez déjà 3 réservations en attente. Finalisez-les ou annulez-en une.");

      const nb = joursFactures(d.debut, d.fin, d.heureDepart, d.heureRetour, p.facturation);
      const { rows: paliers } = await q.query("select jours_min,tarif_jour_cents from paliers_tarif where vehicule_id=$1", [d.vehiculeId]);
      const tarif = tarifPour(nb, v.tarif_jour_cents, paliers);
      const valide = c.permis_statut === "valide";
      const minutes = valide ? +p.delai_paiement_min : +p.delai_verification_h * 60;
      const { rows: [r] } = await q.query(
        `insert into reservations(client_id,vehicule_id,debut,fin,heure_depart,heure_retour,nb_jours,tarif_jour_cents,total_cents,caution_cents,statut,expire_le,conditions_acceptees)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()+make_interval(mins=>$12),$13) returning id,numero,statut`,
        [d.clientId, d.vehiculeId, d.debut, d.fin, d.heureDepart, d.heureRetour, nb, tarif, nb * tarif,
          v.caution_cents, valide ? "en_attente_paiement" : "a_verifier", minutes, p.conditions_location + "\n\n" + p.conditions_annulation]);
      await q.query("insert into occupations(vehicule_id,periode,reservation_id) values ($1,daterange($2,$3,'[]'),$4)",
        [d.vehiculeId, d.debut, d.fin, r.id]);
      await journaliser(d.clientId, "reservation.creee", r.numero, { debut: d.debut, fin: d.fin }, q);
      return r;
    });
  } catch (e) { traduireErreur(e); }
}

async function verrouiller(q: pg.PoolClient, id: string) {
  await q.query("select expirer_reservations()");
  const { rows: [r] } = await q.query("select * from reservations where id=$1 for update", [id]);
  if (!r) throw new ErreurMetier("Réservation introuvable.");
  return r;
}

/** Paiement intégral hors ligne constaté par l'agence. Confirme la réservation. */
export async function enregistrerPaiement(id: string, moyen: string, reference: string, par: string) {
  await transaction(async (q) => {
    const r = await verrouiller(q, id);
    if (r.statut !== "en_attente_paiement") throw new ErreurMetier("Cette réservation n'attend pas de paiement (elle a pu expirer).");
    const { rows: [c] } = await q.query("select * from clients where id=$1", [r.client_id]);
    const refus = verifierEligibilite(c, r.debut, r.fin, await lireParametres());
    if (c.permis_statut !== "valide" || refus.length) throw new ErreurMetier("Le permis du client doit être vérifié avant la confirmation. " + refus.join(" "));
    const { rows: [m] } = await q.query("select motif_non_louable($1,daterange($2,$3,'[]')) as m", [r.vehicule_id, r.debut, r.fin]);
    if (m.m) throw new ErreurMetier(MOTIFS[m.m] ?? m.m);
    await q.query("insert into transactions(reservation_id,sens,moyen,montant_cents,reference,saisi_par) values ($1,'encaissement',$2,$3,$4,$5)",
      [id, moyen, r.total_cents, reference, par]);
    await q.query("update reservations set statut='confirmee', expire_le=null where id=$1", [id]);
    await journaliser(par, "paiement.enregistre", r.numero, { moyen, montant_cents: r.total_cents }, q);
  });
}

export async function annuler(id: string, par: string) {
  await transaction(async (q) => {
    const r = await verrouiller(q, id);
    if (!["a_verifier", "en_attente_paiement", "confirmee"].includes(r.statut)) throw new ErreurMetier("Cette réservation ne peut plus être annulée.");
    await q.query("update reservations set statut='annulee', expire_le=null where id=$1", [id]);
    await journaliser(par, "reservation.annulee", r.numero, {}, q);
  });
}

/** Côté client : immédiat si rien n'est payé, sinon demande transmise à l'agence. */
export async function demanderAnnulation(id: string, clientId: string) {
  const [r] = await sql("select statut, numero from reservations where id=$1 and client_id=$2", [id, clientId]);
  if (!r) throw new ErreurMetier("Réservation introuvable.");
  if (r.statut !== "confirmee") return annuler(id, clientId);
  const maj = await sql("update reservations set annulation_demandee_le=now() where id=$1 and statut='confirmee' and annulation_demandee_le is null returning id", [id]);
  if (maj.length) await journaliser(clientId, "annulation.demandee", r.numero);
}

export async function enregistrerRemboursement(id: string, montant: number, moyen: string, reference: string, par: string) {
  await transaction(async (q) => {
    const r = await verrouiller(q, id);
    const { rows: [s] } = await q.query(
      "select coalesce(sum(case sens when 'encaissement' then montant_cents else -montant_cents end),0) as solde from transactions where reservation_id=$1", [id]);
    if (!(montant > 0) || montant > s.solde) throw new ErreurMetier("Le remboursement ne peut pas dépasser la somme encaissée.");
    await q.query("insert into transactions(reservation_id,sens,moyen,montant_cents,reference,saisi_par) values ($1,'remboursement',$2,$3,$4,$5)",
      [id, moyen, montant, reference, par]);
    await journaliser(par, "remboursement.enregistre", r.numero, { montant_cents: montant }, q);
  });
}

/** Heure réelle saisie par l'agence (heure de Paris). Vide : maintenant. */
async function instant(q: pg.PoolClient, saisie: string | undefined): Promise<Date> {
  if (!saisie || saisie === localParis(new Date())) return (await q.query("select clock_timestamp() as t")).rows[0].t;
  if (!estInstant(saisie)) throw new ErreurMetier("Vérifiez la date et l'heure.");
  const { rows: [x] } = await q.query("select $1::timestamp at time zone 'Europe/Paris' as t", [saisie]);
  if (x.t > new Date()) throw new ErreurMetier("Cette date et cette heure sont dans le futur.");
  return x.t;
}
const chevauchement = (e: unknown): never => {
  if ((e as { constraint?: string }).constraint === "un_seul_locataire_a_la_fois") throw new ErreurMetier("Cette heure chevauche une autre location de ce véhicule. Vérifiez l'heure de restitution précédente.");
  throw e;
};

export async function enregistrerDepart(id: string, km: number, par: string, le?: string) {
  await transaction(async (q) => {
    const r = await verrouiller(q, id);
    if (r.statut !== "confirmee") throw new ErreurMetier("Seule une réservation confirmée peut partir.");
    if (r.debut > aujourdhui()) throw new ErreurMetier("Le départ est prévu à une date ultérieure.");
    const { rows: [v] } = await q.query("select kilometrage, statut from vehicules where id=$1 for update", [r.vehicule_id]);
    if (v.statut !== "disponible") throw new ErreurMetier("Ce véhicule est immobilisé, en maintenance ou retiré.");
    const { rows: [autre] } = await q.query("select numero from reservations where vehicule_id=$1 and statut='en_cours'", [r.vehicule_id]);
    if (autre) throw new ErreurMetier(`Ce véhicule n'a pas été restitué (réservation ${autre.numero}).`);
    const t = await instant(q, le);
    if (localParis(t).slice(0, 10) < r.debut) throw new ErreurMetier("Le départ ne peut pas précéder la date réservée.");
    if (!Number.isInteger(km) || km < v.kilometrage) throw new ErreurMetier(`Le kilométrage ne peut pas être inférieur à ${v.kilometrage} km.`);
    await q.query("update reservations set statut='en_cours', depart_reel_le=$3, depart_km=$2, annulation_demandee_le=null where id=$1", [id, km, t]);
    await q.query("update vehicules set kilometrage=$2 where id=$1", [r.vehicule_id, km]);
    await journaliser(par, "location.depart", r.numero, { km, heure: localParis(t) }, q);
  }).catch(chevauchement);
}

export async function enregistrerRetour(id: string, km: number, par: string, le?: string) {
  await transaction(async (q) => {
    const r = await verrouiller(q, id);
    if (r.statut !== "en_cours") throw new ErreurMetier("Cette location n'est pas en cours.");
    const t = await instant(q, le);
    if (t <= r.depart_reel_le) throw new ErreurMetier("Le retour doit être après le départ.");
    if (!Number.isInteger(km) || km < r.depart_km) throw new ErreurMetier(`Le kilométrage ne peut pas être inférieur à celui du départ (${r.depart_km} km).`);
    await q.query("update reservations set statut='terminee', retour_reel_le=$3, retour_km=$2 where id=$1", [id, km, t]);
    await q.query("update vehicules set kilometrage=greatest(kilometrage,$2) where id=$1", [r.vehicule_id, km]);
    await journaliser(par, "location.retour", r.numero, { km, heure: localParis(t) }, q);
  });
}

export async function deciderPermis(clientId: string, valide: boolean, motif: string, par: string) {
  const p = await lireParametres();
  await transaction(async (q) => {
    await q.query("select expirer_reservations()");
    const { rows: [c] } = await q.query("select permis_statut from clients where id=$1 for update", [clientId]);
    if (c?.permis_statut !== "a_verifier") throw new ErreurMetier("Ce permis n'est pas en attente de vérification.");
    if (!valide && !motif.trim()) throw new ErreurMetier("Indiquez le motif du refus : le client le verra.");
    await q.query("update clients set permis_statut=$2, permis_motif=$3, permis_verifie_le=now(), permis_verifie_par=$4 where id=$1",
      [clientId, valide ? "valide" : "refuse", valide ? "" : motif.trim(), par]);
    if (valide) await q.query(
      "update reservations set statut='en_attente_paiement', expire_le=now()+make_interval(hours=>$2) where client_id=$1 and statut='a_verifier'",
      [clientId, +p.delai_paiement_apres_verification_h]);
    else await q.query("update reservations set statut='annulee', expire_le=null where client_id=$1 and statut in ('a_verifier','en_attente_paiement')", [clientId]);
    await journaliser(par, valide ? "permis.valide" : "permis.refuse", clientId, {}, q);
  });
}

export async function bloquer(vehiculeId: string, debut: string, fin: string, motif: string, par: string) {
  if (!estDate(debut) || !estDate(fin) || fin < debut) throw new ErreurMetier("Vérifiez les dates de la période.");
  try {
    await transaction(async (q) => {
      await q.query("select expirer_reservations()");
      await q.query("insert into occupations(vehicule_id,periode,motif) values ($1,daterange($2,$3,'[]'),$4)", [vehiculeId, debut, fin, motif || "Maintenance"]);
      await journaliser(par, "periode.bloquee", vehiculeId, { debut, fin, motif }, q);
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23P01") throw new ErreurMetier("Une réservation ou un blocage existe déjà sur cette période.");
    throw e;
  }
}
