"use client";
import { useState } from "react";
/** Réduit les photos dans le navigateur avant l'envoi : un cliché de téléphone pèse souvent plus de 5 Mo. */
export function ChampPhoto({ name, label, requis, pdf }: { name: string; label: string; requis?: boolean; pdf?: boolean }) {
  const [info, setInfo] = useState("");
  return (
    <label>{label}
      <input type="file" name={name} required={requis} accept={"image/jpeg,image/png,image/webp" + (pdf ? ",application/pdf" : "")} onChange={async (e) => {
        const champ = e.currentTarget, f = champ.files?.[0];
        if (!f?.type.startsWith("image/")) return setInfo("");
        try {
          setInfo("Préparation de l'image…");
          const b = await createImageBitmap(f, { imageOrientation: "from-image" });
          const k = Math.min(1, 1800 / Math.max(b.width, b.height));
          const c = document.createElement("canvas");
          c.width = b.width * k; c.height = b.height * k;
          c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
          const j = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
          if (!j) throw 0;
          const dt = new DataTransfer();
          dt.items.add(new File([j], "photo.jpg", { type: "image/jpeg" }));
          champ.files = dt.files;
          setInfo("Image prête.");
        } catch { setInfo("Cette image ne peut pas être lue. Essayez en JPEG."); champ.value = ""; }
      }} />
      <span className="aide" aria-live="polite">{info}</span>
    </label>
  );
}
