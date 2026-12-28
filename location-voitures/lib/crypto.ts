import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const deriver = (mdp: string, sel: Buffer) =>
  new Promise<Buffer>((ok, ko) =>
    scrypt(mdp.normalize("NFKC"), sel, 64, { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (e, k) => (e ? ko(e) : ok(k))));

export async function hacherMotDePasse(mdp: string) {
  const sel = randomBytes(16);
  return `${sel.toString("base64")}:${(await deriver(mdp, sel)).toString("base64")}`;
}
export async function verifierMotDePasse(mdp: string, stocke: string) {
  const [sel, h] = stocke.split(":").map((x) => Buffer.from(x, "base64"));
  return timingSafeEqual(await deriver(mdp, sel), h);
}
export const nouveauJeton = () => randomBytes(32).toString("base64url");
export const hacherJeton = (j: string) => createHash("sha256").update(j).digest("hex");

function cle() {
  const k = Buffer.from(process.env.CLE_CHIFFREMENT ?? "", "base64");
  if (k.length !== 32) throw new Error("CLE_CHIFFREMENT doit contenir 32 octets en base64");
  return k;
}
// AES-256-GCM : [iv 12][étiquette 16][données]
export function chiffrer(donnees: Buffer | string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", cle(), iv);
  const corps = Buffer.concat([c.update(donnees), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corps]);
}
export function dechiffrer(b: Buffer) {
  const d = createDecipheriv("aes-256-gcm", cle(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}
