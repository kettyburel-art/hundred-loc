// Données FICTIVES pour essayer l'application. Ne jamais lancer sur la base de production.
import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
if ((await c.query("select 1 from vehicules limit 1")).rowCount) {
  console.error("La base contient déjà des véhicules : rien n'a été ajouté."); process.exit(1);
}
const v = [
  ["AA-101-ZZ","Mercedes-AMG","GLE 53","4MATIC+","SUV",2023,18400,"Essence","Automatique",5,29000,500000],
  ["AA-102-ZZ","Audi","RS3","Sportback","Sportive",2024,11200,"Essence","Automatique",5,25000,400000],
  ["AA-103-ZZ","Audi","RS6","Avant performance","Sportive",2024,14600,"Essence","Automatique",5,45000,800000],
  ["AA-104-ZZ","Mercedes-AMG","A 45 S","4MATIC+","Sportive",2024,9800,"Essence","Automatique",5,24000,400000],
];
for (const x of v) {
  const { rows } = await c.query(`insert into vehicules(immatriculation,marque,modele,version,categorie,annee,kilometrage,carburant,boite,places,tarif_jour_cents,caution_cents,ct_valide_jusquau)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, current_date + 500) returning id`, x);
  await c.query("update vehicules set km_inclus_jour=200, portes=$2, climatisation='Automatique', equipements=E'Bluetooth\\nRégulateur de vitesse\\nAide au stationnement' where id=$1", [rows[0].id, x[3] === "Berline" ? 4 : 5]);
  await c.query("insert into paliers_tarif values ($1,3,$2),($1,7,$3)", [rows[0].id, Math.round(x[10] * 0.009) * 100, Math.round(x[10] * 0.008) * 100]);
  await c.query(`insert into assurances(vehicule_id,assureur,numero_police,debut,fin,franchise_cents,couvre_location,validee)
    values ($1,'Assureur de démonstration','DEMO-000',current_date - 30,current_date + 335,90000,true,true)`, [rows[0].id]);
}
for (const [k, val] of Object.entries({
  nom: "Société de démonstration", telephone: "01 00 00 00 00", email: "contact@exemple.fr", ville: "Paris",
  conditions_location: "TEXTE DE DÉMONSTRATION SANS VALEUR JURIDIQUE.\n\nCe texte sera remplacé par vos conditions générales de location, rédigées ou validées par un professionnel du droit.",
  conditions_annulation: "TEXTE DE DÉMONSTRATION SANS VALEUR JURIDIQUE.",
})) await c.query("insert into parametres values ($1,$2) on conflict (cle) do update set valeur=excluded.valeur", [k, val]);
await c.end();
console.log("4 véhicules fictifs ajoutés.");
