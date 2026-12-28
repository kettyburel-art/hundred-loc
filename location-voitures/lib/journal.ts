import { pool, type Q } from "./db.ts";
export async function journaliser(utilisateur: string | null, action: string, cible = "", details: object = {}, q: Q = pool()) {
  await q.query("insert into journal(utilisateur_id,action,cible,details) values ($1,$2,$3,$4)",
    [utilisateur, action, cible, JSON.stringify(details)]);
}
