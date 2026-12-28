import type { Metadata } from "next";
import { deconnexion } from "@/actions/client";
import { MenuAdmin } from "@/components/MenuAdmin";
import { lireParametres } from "@/lib/parametres";
import { exigerPersonnel } from "@/lib/auth";
export const metadata: Metadata = { title: "Administration", robots: { index: false } };
export default async function Admin({ children }: { children: React.ReactNode }) {
  const u = await exigerPersonnel(), { nom } = await lireParametres();
  return <div className="admin"><MenuAdmin admin={u.role === "admin"} nom={nom} quitter={deconnexion} /><main id="contenu" className="pile-l" style={{ alignContent: "start" }}>{children}</main></div>;
}
