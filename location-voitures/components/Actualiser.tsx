"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
/** Recharge les disponibilités toutes les 10 secondes et au retour sur l'onglet. */
export function Actualiser() {
  const r = useRouter();
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible") r.refresh(); };
    const t = setInterval(f, 10000);
    document.addEventListener("visibilitychange", f);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", f); };
  }, [r]);
  return null;
}
