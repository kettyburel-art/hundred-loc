import { createInterface } from "node:readline/promises";
import pg from "pg";
import { hacherMotDePasse } from "../lib/crypto.ts";
const rl = createInterface({ input: process.stdin, output: process.stdout });
const email = process.env.ADMIN_EMAIL ?? (await rl.question("Adresse e-mail : "));
const mdp = process.env.ADMIN_MOT_DE_PASSE ?? (await rl.question("Mot de passe (12 caractères minimum) : "));
const role = process.env.ADMIN_ROLE ?? ((await rl.question("Rôle, admin ou agent [admin] : ")) || "admin");
rl.close();
if (!email.includes("@") || mdp.length < 12 || !["admin", "agent"].includes(role)) {
  console.error("E-mail, mot de passe ou rôle invalide."); process.exit(1);
}
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
await c.query("insert into utilisateurs(email,mot_de_passe,role) values ($1,$2,$3)", [email.trim(), await hacherMotDePasse(mdp), role]);
await c.end();
console.log(`Compte ${role} créé pour ${email}.`);
