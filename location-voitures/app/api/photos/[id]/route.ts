import { sql } from "@/lib/db";
import { estUuid } from "@/lib/format";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p] = estUuid(id) ? await sql("select mime,contenu from photos where id=$1", [id]) : [];
  if (!p) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(p.contenu), { headers: { "Content-Type": p.mime, "Cache-Control": "public, max-age=31536000, immutable" } });
}
