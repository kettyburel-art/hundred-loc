import { ErreurMetier } from "./reservations.ts";
/** Contrôle le contenu réel du fichier, pas seulement son extension. */
export async function lireFichier(f: FormDataEntryValue | null, pdf = false) {
  if (!(f instanceof File) || !f.size) return null;
  if (f.size > 3.5 * 1024 * 1024) throw new ErreurMetier("Le fichier dépasse 3,5 Mo.");
  const b = Buffer.from(await f.arrayBuffer());
  let mime = "";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) mime = "image/jpeg";
  else if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) mime = "image/png";
  else if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") mime = "image/webp";
  else if (pdf && b.toString("latin1", 0, 5) === "%PDF-") mime = "application/pdf";
  if (!mime) throw new ErreurMetier(pdf ? "Format accepté : JPEG, PNG, WebP ou PDF." : "Format accepté : JPEG, PNG ou WebP.");
  return { mime, contenu: b };
}
