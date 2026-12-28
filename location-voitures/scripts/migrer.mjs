import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
await c.query("create table if not exists migrations (nom text primary key, le timestamptz default now())");
const dossier = new URL("../db/migrations/", import.meta.url);
for (const nom of readdirSync(dossier).sort()) {
  if ((await c.query("select 1 from migrations where nom=$1", [nom])).rowCount) continue;
  await c.query("begin");
  try {
    await c.query(readFileSync(new URL(nom, dossier), "utf8"));
    await c.query("insert into migrations(nom) values ($1)", [nom]);
    await c.query("commit");
    console.log("Appliquée :", nom);
  } catch (e) { await c.query("rollback"); throw e; }
}
console.log("Base à jour.");
await c.end();
