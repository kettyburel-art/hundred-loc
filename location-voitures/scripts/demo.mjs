// Données FICTIVES pour essayer l'application. Ne jamais lancer sur la base de production.
import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
if ((await c.query("select 1 from vehicules limit 1")).rowCount) {
  console.error("La base contient déjà des véhicules : rien n'a été ajouté."); process.exit(1);
}
const v = [
  ["AA-101-ZZ","Renault","Clio","Evolution TCe 90","Citadine",2024,18400,"Essence","Manuelle",5,4200,80000],
  ["AA-102-ZZ","Peugeot","208","Allure PureTech 100","Citadine",2023,26150,"Essence","Automatique",5,4600,80000],
  ["AA-103-ZZ","Renault","Mégane E-Tech","Techno EV60","Berline",2024,12900,"Électrique","Automatique",5,6900,120000],
  ["AA-104-ZZ","Peugeot","3008","GT Hybrid 136","SUV",2024,15300,"Hybride","Automatique",5,8400,150000],
  ["AA-105-ZZ","Dacia","Jogger","Extreme 7 places","Familiale",2023,31800,"Essence","Manuelle",7,6200,100000],
  ["AA-106-ZZ","Renault","Trafic","L1H1 Blue dCi 130","Utilitaire",2022,48700,"Diesel","Manuelle",3,7500,150000],
];
for (const x of v) {
  const { rows } = await c.query(`insert into vehicules(immatriculation,marque,modele,version,categorie,annee,kilometrage,carburant,boite,places,tarif_jour_cents,caution_cents,ct_valide_jusquau)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, current_date + 500) returning id`, x);
  await c.query("update vehicules set km_inclus_jour=200, portes=5, climatisation='Automatique', equipements=E'Bluetooth\\nRégulateur de vitesse\\nAide au stationnement' where id=$1", [rows[0].id]);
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
console.log("6 véhicules fictifs ajoutés.");
