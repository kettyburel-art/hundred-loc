import type { Etat } from "@/components/Formulaire";
import { ErreurMetier } from "@/lib/reservations";
/** Transforme les erreurs métier en message ; les redirections et les vraies pannes remontent. */
export async function essayer(f: () => Promise<Etat>): Promise<Etat> {
  try { return await f(); } catch (e) {
    if (e instanceof ErreurMetier) return { erreur: e.message };
    throw e;
  }
}
export const texte = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
export function entier(f: FormData, k: string, nom: string, min = 0, max = 10_000_000) {
  const n = Number(texte(f, k).replace(/\s/g, ""));
  if (texte(f, k) === "" || !Number.isInteger(n) || n < min || n > max) throw new ErreurMetier(`${nom} : saisissez un nombre entier entre ${min} et ${max}.`);
  return n;
}
export function centimes(f: FormData, k: string, nom: string) {
  const s = texte(f, k).replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) throw new ErreurMetier(`${nom} : saisissez un montant en euros, par exemple 49,90.`);
  return Math.round(parseFloat(s) * 100);
}
export const facultatif = (f: FormData, k: string, nom: string, min: number, max: number) => (texte(f, k) === "" ? null : entier(f, k, nom, min, max));
