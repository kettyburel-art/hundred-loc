import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { hacherJeton, nouveauJeton } from "./crypto.ts";
import { sql } from "./db.ts";

export type Utilisateur = { id: string; email: string; role: "client" | "agent" | "admin" };
const COOKIE = "session";
const JOURS = 14;

export const utilisateur = cache(async (): Promise<Utilisateur | null> => {
  const j = (await cookies()).get(COOKIE)?.value;
  if (!j) return null;
  return (await sql<Utilisateur>(
    "select u.id,u.email,u.role from sessions s join utilisateurs u on u.id=s.utilisateur_id where s.jeton_hache=$1 and s.expire_le>now() and u.actif",
    [hacherJeton(j)]))[0] ?? null;
});
export async function ouvrirSession(id: string) {
  const j = nouveauJeton();
  await sql("delete from sessions where expire_le<now()");
  await sql("insert into sessions values ($1,$2,now()+make_interval(days=>$3))", [hacherJeton(j), id, JOURS]);
  (await cookies()).set(COOKIE, j, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: JOURS * 86400 });
}
export async function fermerSession() {
  const c = await cookies();
  const j = c.get(COOKIE)?.value;
  if (j) await sql("delete from sessions where jeton_hache=$1", [hacherJeton(j)]);
  c.delete(COOKIE);
}
export async function exigerClient(suite = "/compte") {
  const u = await utilisateur();
  if (!u) redirect("/connexion?suite=" + encodeURIComponent(suite));
  if (u.role !== "client") redirect("/admin");
  return u;
}
/** Personnel de l'agence. Les pages d'administration n'existent pas pour un client. */
export async function exigerPersonnel() {
  const u = await utilisateur();
  if (!u) redirect("/connexion?suite=/admin");
  if (u.role === "client") notFound();
  return u;
}
export async function exigerAdmin() {
  const u = await exigerPersonnel();
  if (u.role !== "admin") notFound();
  return u;
}
export const adresseIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "locale";
export const suiteSure = (s: unknown) => (typeof s === "string" && /^\/(?![\/\\])/.test(s) ? s : "");
