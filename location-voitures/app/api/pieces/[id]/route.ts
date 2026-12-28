import { utilisateur } from "@/lib/auth";
import { dechiffrer } from "@/lib/crypto";
import { sql } from "@/lib/db";
import { estUuid } from "@/lib/format";
import { journaliser } from "@/lib/journal";
// Le locataire n'accède qu'aux documents contractuels de ses propres locations. Le reste est réservé à l'agence.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await utilisateur();
  const [d] = u && estUuid(id) ? await sql("select p.*, r.client_id from pieces p left join reservations r on r.id=p.reservation_id where p.id=$1", [id]) : [];
  const siennes = u && d && d.client_id === u.id && ["contrat_signe", "facture", "etat_depart", "etat_retour"].includes(d.type);
  if (!u || !d || (u.role === "client" && !siennes)) return new Response("Introuvable", { status: 404 });
  if (u.role !== "client") await journaliser(u.id, "document.consulte", id, { type: d.type });
  return new Response(new Uint8Array(dechiffrer(d.contenu_chiffre)), { headers: { "Content-Type": d.mime, "Cache-Control": "private, no-store", "Content-Disposition": "inline" } });
}
