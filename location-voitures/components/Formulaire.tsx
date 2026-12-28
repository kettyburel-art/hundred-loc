"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
export type Etat = { erreur?: string; ok?: string } | null;
export type ActionForm = (e: Etat, f: FormData) => Promise<Etat>;
/** Envoie le formulaire sans effacer la saisie en cas d'erreur. */
export function Formulaire({ action, children, bouton, classe = "btn", confirmer, vider }: {
  action: ActionForm; children?: React.ReactNode; bouton: string; classe?: string; confirmer?: string; vider?: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(action, null);
  const msg = useRef<HTMLParagraphElement>(null), form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (etat) { msg.current?.scrollIntoView({ block: "nearest" }); if (etat.ok && vider) form.current?.reset(); } }, [etat, vider]);
  return (
    <form ref={form} className="pile" onSubmit={(e) => {
      e.preventDefault();
      if (confirmer && !window.confirm(confirmer)) return;
      const f = new FormData(e.currentTarget);
      startTransition(() => envoyer(f));
    }}>
      {children}
      <div aria-live="polite">{etat && (etat.erreur || etat.ok) && <p ref={msg} className={"message " + (etat.erreur ? "erreur" : "ok")}>{etat.erreur ?? etat.ok}</p>}</div>
      <div><button className={classe} disabled={enCours}>{enCours ? "Un instant…" : bouton}</button></div>
    </form>
  );
}
