"use client";
import { useOptimistic, useTransition } from "react";
import { basculerFavori } from "@/actions/client";
import { Icone } from "./Icone";
export function Favori({ id, nom, actif, fiche }: { id: string; nom: string; actif: boolean; fiche?: boolean }) {
  const [a, setA] = useOptimistic(actif), [, go] = useTransition();
  return <button type="button" className="favori" style={fiche ? { position: "static" } : undefined} aria-pressed={a} aria-label={`${a ? "Retirer des favoris" : "Ajouter aux favoris"} : ${nom}`}
    onClick={() => go(async () => { setA(!a); await basculerFavori(id); })}><Icone n="coeur" /></button>;
}
