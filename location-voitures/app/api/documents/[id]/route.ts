import { utilisateur } from "@/lib/auth";
import { dechiffrer } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { estUuid } from "@/lib/format";
import { journaliser } from "@/lib/journal";
// Un permis n'est lisible que par son propriétaire et par le personnel ; chaque consultation par le personnel est tracée.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await utilisateur();
  const [d] = u && estUuid(id) ? await sql("select * from documents where id=$1", [id]) : [];
  if (!u || !d || (u.role === "client" && d.client_id !== u.id)) return new Response("Introuvable", { status: 404 });
  if (u.role !== "client") await journaliser(u.id, "permis.consulte", d.client_id, { document: d.type });
  return new Response(new Uint8Array(dechiffrer(d.contenu_chiffre)), { headers: { "Content-Type": d.mime, "Cache-Control": "private, no-store", "Content-Disposition": "inline" } });
}
