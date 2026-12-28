import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { chiffrer, dechiffrer, hacherMotDePasse, verifierMotDePasse } from "../lib/crypto.ts";
import { chercher } from "../lib/catalogue.ts";
import * as K from "../lib/contraventions.ts";
import { rentabilite } from "../lib/statistiques.ts";
import { rechercherLocations } from "../lib/historique.ts";
import { pool, sql } from "../lib/db.ts";
import { ansRevolus, aujourdhui, joursFactures, localParis, plusJours, tarifPour } from "../lib/format.ts";
import * as R from "../lib/reservations.ts";

if (!/test/.test(new URL(process.env.DATABASE_URL!).pathname)) throw new Error("Les tests n'acceptent qu'une base dont le nom contient « test ».");
const D = (n: number) => plusJours(aujourdhui(), n);
let admin = "";
async function client(permis = "valide", naissance = "1990-01-01") {
  const [u] = await sql("insert into utilisateurs(email,mot_de_passe) values ($1,'x') returning id", [randomUUID() + "@test.fr"]);
  await sql("insert into clients(id,nom,prenom,telephone,adresse,code_postal,ville,naissance,permis_obtenu_le,permis_statut) values ($1,'N','P','0600000000','a','75000','Paris',$2,'2015-01-01',$3)", [u.id, naissance, permis]);
  return u.id as string;
}
async function voiture(assuree = true) {
  const [v] = await sql("insert into vehicules(immatriculation,marque,modele,categorie,annee,kilometrage,carburant,boite,places,tarif_jour_cents,caution_cents) values ($1,'M','X','SUV',2024,1000,'Essence','Manuelle',5,5000,80000) returning id", [randomUUID()]);
  if (assuree) await sql("insert into assurances(vehicule_id,assureur,numero_police,debut,fin,couvre_location,validee) values ($1,'A','1',$2,$3,true,true)", [v.id, D(-10), D(200)]);
  return v.id as string;
}
const demande = (clientId: string, vehiculeId: string, a: number, b: number) => R.creerReservation({ clientId, vehiculeId, debut: D(a), fin: D(b), heureDepart: a === 0 ? "23:58" : "09:00", heureRetour: b === 0 || a === 0 ? "23:59" : "18:00" });
const statut = async (id: string) => (await sql("select statut from reservations where id=$1", [id]))[0].statut;

before(async () => {
  await sql("truncate utilisateurs, vehicules, parametres, contraventions cascade");
  await sql("insert into parametres values ('conditions_location','Test'),('heure_fermeture','23:59')");
  admin = (await sql("insert into utilisateurs(email,mot_de_passe,role) values ('admin@test.fr','x','admin') returning id"))[0].id;
});
after(() => pool().end());

test("20 clients réservent la même voiture au même instant : un seul réussit", async () => {
  const v = await voiture(), cs = await Promise.all(Array.from({ length: 20 }, () => client()));
  const r = await Promise.allSettled(cs.map((c, i) => demande(c, v, 10 + (i % 3), 14)));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  for (const x of r) if (x.status === "rejected") assert.match(x.reason.message, /viennent d'être prises/);
  assert.equal((await sql("select count(*) as n from occupations where vehicule_id=$1", [v]))[0].n, 1);
});
test("la base refuse un chevauchement même en contournant l'application", async () => {
  const v = await voiture();
  await sql("insert into occupations(vehicule_id,periode) values ($1,daterange($2,$3,'[]'))", [v, D(1), D(5)]);
  await assert.rejects(sql("insert into occupations(vehicule_id,periode) values ($1,daterange($2,$3,'[]'))", [v, D(5), D(8)]), { code: "23P01" });
});
test("les dates voisines et les autres véhicules restent libres", async () => {
  const [c, v, w] = [await client(), await voiture(), await voiture()];
  await demande(c, v, 10, 14); await demande(c, v, 15, 16); await demande(c, w, 10, 14);
  const ids = (await chercher({ debut: D(12), fin: D(13) })).map((x) => x.id);
  assert.ok(!ids.includes(v)); assert.ok(!ids.includes(w));
  assert.ok((await chercher({ debut: D(17), fin: D(18) })).some((x) => x.id === v));
});
test("sans assurance location validée couvrant toute la période, pas de réservation", async () => {
  const c = await client(), v = await voiture(false);
  await assert.rejects(demande(c, v, 1, 2), /assurance/);
  await sql("insert into assurances(vehicule_id,assureur,numero_police,debut,fin,couvre_location,validee) values ($1,'A','1',$2,$3,true,false)", [v, D(0), D(3)]);
  await assert.rejects(demande(c, v, 1, 2), /assurance/);
  await sql("update assurances set validee=true where vehicule_id=$1", [v]);
  await assert.rejects(demande(c, v, 2, 5), /assurance/);
  await demande(c, v, 1, 2);
});
test("contrôle technique expiré, âge et permis bloquent la réservation", async () => {
  const v = await voiture();
  await sql("update vehicules set ct_valide_jusquau=$2 where id=$1", [v, D(3)]);
  await assert.rejects(demande(await client(), v, 2, 4), /contrôle technique/);
  await assert.rejects(demande(await client("valide", D(-365 * 19)), v, 1, 2), /21 ans/);
  await assert.rejects(demande(await client("absent"), v, 1, 2), /permis/);
  await assert.rejects(demande(await client("refuse"), v, 1, 2), /permis/);
});
test("parcours complet : vérification, paiement, départ, retour, remboursement", async () => {
  const c = await client("a_verifier"), v = await voiture(), r = await demande(c, v, 0, 3);
  assert.equal(r.statut, "a_verifier");
  await assert.rejects(R.enregistrerPaiement(r.id, "Virement", "", admin), /n'attend pas/);
  await R.deciderPermis(c, true, "", admin);
  assert.equal(await statut(r.id), "en_attente_paiement");
  await R.enregistrerPaiement(r.id, "Virement", "V1", admin);
  await assert.rejects(R.enregistrerPaiement(r.id, "Virement", "V1", admin));
  assert.equal(await statut(r.id), "confirmee");
  await assert.rejects(R.enregistrerDepart(r.id, 999, admin), /inférieur/);
  await R.enregistrerDepart(r.id, 1000, admin);
  await assert.rejects(R.annuler(r.id, admin), /ne peut plus/);
  await R.enregistrerRetour(r.id, 1450, admin);
  assert.equal(await statut(r.id), "terminee");
  assert.equal((await sql("select kilometrage from vehicules where id=$1", [v]))[0].kilometrage, 1450);
  await demande(await client(), v, 1, 3); // restitution anticipée : les jours restants sont rendus
  await assert.rejects(R.enregistrerRemboursement(r.id, 20001, "Virement", "", admin), /dépasser/);
  await R.enregistrerRemboursement(r.id, 20000, "Virement", "", admin);
  await assert.rejects(R.enregistrerRemboursement(r.id, 1, "Virement", "", admin), /dépasser/);
});
test("une réservation non payée expire et libère les dates", async () => {
  const c = await client(), v = await voiture(), r = await demande(c, v, 5, 6);
  await sql("update reservations set expire_le=now()-interval '1 minute' where id=$1", [r.id]);
  await assert.rejects(R.enregistrerPaiement(r.id, "Virement", "", admin));
  await demande(await client(), v, 5, 6);
  assert.equal(await statut(r.id), "expiree");
});
test("annulation : immédiate avant paiement, sur demande après, et interdite aux autres clients", async () => {
  const c = await client(), v = await voiture(), r = await demande(c, v, 5, 6);
  await assert.rejects(R.demanderAnnulation(r.id, await client()), /introuvable/);
  await R.enregistrerPaiement(r.id, "Virement", "", admin);
  await R.demanderAnnulation(r.id, c);
  assert.equal(await statut(r.id), "confirmee");
  await R.annuler(r.id, admin);
  await demande(c, v, 5, 6);
});
test("une maintenance ne peut pas recouvrir une réservation, et inversement", async () => {
  const c = await client(), v = await voiture();
  await demande(c, v, 5, 6);
  await assert.rejects(R.bloquer(v, D(6), D(9), "Révision", admin), /existe déjà/);
  await R.bloquer(v, D(7), D(9), "Révision", admin);
  await assert.rejects(demande(c, v, 9, 10), /viennent d'être prises/);
});
test("un véhicule non rendu à temps n'est plus proposé aujourd'hui", async () => {
  const v = await voiture(), c = await client(), r = await demande(c, v, 0, 0);
  await R.enregistrerPaiement(r.id, "Virement", "", admin); await R.enregistrerDepart(r.id, 1000, admin);
  await sql("update occupations set periode=daterange($2,$3,'[]') where reservation_id=$1", [r.id, D(-3), D(-1)]);
  await sql("update reservations set debut=$2, fin=$3 where id=$1", [r.id, D(-3), D(-1)]);
  await assert.rejects(demande(await client(), v, 0, 1), /restitué/);
});
test("journal inaltérable, chiffrement et mots de passe", async () => {
  await assert.rejects(sql("delete from journal"), /journal/);
  const x = chiffrer("12AB34567"); assert.ok(!x.includes("12AB34567")); assert.equal(dechiffrer(x).toString(), "12AB34567");
  x[x.length - 1] ^= 1; assert.throws(() => dechiffrer(x));
  const h = await hacherMotDePasse("un mot de passe"); assert.ok(await verifierMotDePasse("un mot de passe", h)); assert.ok(!(await verifierMotDePasse("autre", h)));
});
test("calcul des jours facturés", () => {
  assert.equal(joursFactures("2026-12-27", "2026-12-31", "09:00", "09:00", "jours_calendaires"), 5);
  assert.equal(joursFactures("2026-12-27", "2026-12-31", "09:00", "09:00", "tranches_24h"), 4);
  assert.equal(joursFactures("2026-12-27", "2026-12-31", "09:00", "10:00", "tranches_24h"), 5);
  assert.equal(joursFactures("2026-12-27", "2026-12-27", "09:00", "18:00", "tranches_24h"), 1);
  assert.equal(ansRevolus("2005-12-28", "2026-12-27"), 20);
});

/** Deux locations successives du même véhicule : A parti à 9 h et rentré à 12 h 30, B parti à 13 h, il y a 2 jours. */
async function deuxLocataires() {
  const v = await voiture(), [a, b] = [await client(), await client()], j = D(-2);
  await sql("update clients set nom='Avant' where id=$1", [a]); await sql("update clients set nom='Apres' where id=$1", [b]);
  for (const [c, d, r] of [[a, "09:00", "12:30"], [b, "13:00", null]] as const)
    await sql(`insert into reservations(client_id,vehicule_id,debut,fin,heure_depart,heure_retour,nb_jours,tarif_jour_cents,total_cents,caution_cents,statut,conditions_acceptees,depart_reel_le,depart_km,retour_reel_le,retour_km)
      values ($1,$2,$3::date,$3::date,'09:00','18:00',1,5000,5000,0,$4,'x',($3||' '||$5)::timestamp at time zone 'Europe/Paris',1000,($3||' '||$6)::timestamp at time zone 'Europe/Paris',1100)`, [c, v, j, r ? "terminee" : "en_cours", d, r]);
  const [{ immatriculation: plaque }] = await sql("select immatriculation from vehicules where id=$1", [v]);
  return { v, a, b, j, plaque };
}
const pv = (plaque: string, infraction: string, envoye = D(-1)) => ({ immatriculation: plaque, infraction, envoye, recu: D(0), reference: randomUUID(), nature: "Vitesse", montant: 9000, observations: "" });
const lirePv = async (id: string) => (await sql("select k.*, r.loc_nom from contraventions k left join reservations r on r.id=k.reservation_id where k.id=$1", [id]))[0];

test("une contravention désigne le locataire présent à la minute près", async () => {
  const { j, plaque } = await deuxLocataires();
  for (const [h, nom] of [["08:59", null], ["09:00", "Avant"], ["12:29", "Avant"], ["12:30", null], ["12:59", null], ["13:00", "Apres"]] as const) {
    const c = await lirePv(await K.declarer(pv(plaque.toLowerCase().replaceAll("-", " "), `${j}T${h}`), admin));
    assert.equal(c.loc_nom, nom, h); assert.equal(c.statut, nom ? "locataire_identifie" : "nouvelle");
  }
});
test("recherche par plaque, date et heure", async () => {
  const { v, j, plaque } = await deuxLocataires();
  assert.equal((await rechercherLocations({ plaque })).length, 2);
  assert.deepEqual((await rechercherLocations({ plaque, date: j, heure: "10:00" })).map((r) => r.loc_nom), ["Avant"]);
  assert.equal((await rechercherLocations({ vehiculeId: v, date: j })).length, 2);
  assert.equal((await rechercherLocations({ plaque, date: D(-3) })).length, 0);
});
test("deux locataires ne peuvent pas détenir le même véhicule au même moment", async () => {
  const { v, a } = await deuxLocataires();
  await assert.rejects(sql("insert into reservations(client_id,vehicule_id,debut,fin,heure_depart,heure_retour,nb_jours,tarif_jour_cents,total_cents,caution_cents,statut,conditions_acceptees,depart_reel_le,depart_km) values ($1,$2,$3,$3,'09:00','18:00',1,1,1,0,'en_cours','x',now(),1)", [a, v, D(0)]), { code: "23P01" });
});
test("l'historique clôturé est protégé et garde l'identité d'origine", async () => {
  const { a, v } = await deuxLocataires();
  await assert.rejects(sql("delete from reservations where client_id=$1", [a]), /supprimée/);
  await assert.rejects(sql("update reservations set retour_reel_le=now() where client_id=$1", [a]), /clôturée/);
  await assert.rejects(sql("update reservations set depart_reel_le=now() where vehicule_id=$1 and statut='en_cours'", [v]), /départ/);
  await assert.rejects(sql("delete from vehicules where id=$1", [v]), { code: "23503" });
  await sql("update clients set nom='Nouveau', adresse='ailleurs' where id=$1", [a]);
  await sql("update vehicules set statut='retire' where id=$1", [v]);
  assert.ok((await rechercherLocations({ vehiculeId: v })).some((r) => r.loc_nom === "Avant" && r.loc_adresse === "a"));
});
test("désignation : jamais sans locataire, échéance comptée depuis l'envoi", async () => {
  const { j, plaque } = await deuxLocataires();
  const sans = await K.declarer(pv(plaque, `${j}T08:00`), admin), avec = await K.declarer(pv(plaque, `${j}T10:00`), admin);
  await assert.rejects(K.changerStatut(sans, "designation_a_effectuer", "", admin), /Aucun locataire/);
  await assert.rejects(K.constaterDesignation(sans, D(0), "R1", admin), /exige/);
  await assert.rejects(K.constaterDesignation(avec, D(0), "", admin), /numéro/);
  await K.constaterDesignation(avec, D(0), "R1", admin);
  assert.equal((await lirePv(avec)).statut, "designation_effectuee");
  assert.equal((await K.listerContraventions(45, "k.id=$1", [sans]))[0].reste, 44);
});
test("heures réelles : ni dans le futur, ni avant le départ", async () => {
  const c = await client(), v = await voiture(), r = await demande(c, v, 0, 1);
  await R.enregistrerPaiement(r.id, "Virement", "", admin);
  await assert.rejects(R.enregistrerDepart(r.id, 1000, admin, localParis(new Date(Date.now() + 36e5))), /futur/);
  await R.enregistrerDepart(r.id, 1000, admin);
  await assert.rejects(R.enregistrerRetour(r.id, 1100, admin, D(-1) + "T10:00"), /après le départ/);
});
test("tarif selon la durée, appliqué par le serveur", async () => {
  const pal = [{ jours_min: 3, tarif_jour_cents: 4500 }, { jours_min: 7, tarif_jour_cents: 4000 }];
  assert.deepEqual([1, 2, 3, 6, 7, 30].map((n) => tarifPour(n, 5000, pal)), [5000, 5000, 4500, 4500, 4000, 4000]);
  const c = await client(), v = await voiture();
  await sql("insert into paliers_tarif values ($1,3,4500),($1,7,4000)", [v]);
  const r = await demande(c, v, 5, 11);
  assert.equal((await sql("select total_cents from reservations where id=$1", [r.id]))[0].total_cents, 28000);
});
test("les données publiques ne contiennent ni plaque ni VIN", async () => {
  await voiture();
  for (const x of await chercher({})) for (const k of ["immatriculation", "vin", "ct_valide_jusquau"]) assert.ok(!(k in x), k);
});

test("rentabilité : encaissé net, frais au prorata et jours réellement loués", async () => {
  const { v } = await deuxLocataires(), [r] = await sql("select id from reservations where vehicule_id=$1 and statut='en_cours'", [v]);
  await sql("insert into transactions(reservation_id,sens,moyen,montant_cents) values ($1,'encaissement','x',50000),($1,'remboursement','x',8000)", [r.id]);
  await sql("insert into evenements(vehicule_id,type,le,description,cout_cents) values ($1,'entretien',$2,'x',7000),($1,'entretien',$3,'ancien',99999)", [v, D(-1), D(-90)]);
  await sql("update vehicules set charges_mensuelles_cents=30440 where id=$1", [v]);
  const x = (await rentabilite(D(-29), D(0))).find((y) => y.id === v)!;
  assert.deepEqual([x.encaisse, x.frais, x.jours], [42000, 37000, 3]);
});
test("le budget tient compte du tarif selon la durée", async () => {
  const v = await voiture(); await sql("insert into paliers_tarif values ($1,3,4000)", [v]);
  const ok = async (a: number, b: number, jours: number) => (await chercher({ debut: D(a), fin: D(b), max: 45, jours })).some((x) => x.id === v);
  assert.equal(await ok(1, 2, 2), false); assert.equal(await ok(1, 4, 4), true);
});
