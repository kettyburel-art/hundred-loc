"use client";
import { useState } from "react";
export function Galerie({ photos, nom }: { photos: { id: string; vue: string }[]; nom: string }) {
  const [i, setI] = useState(0), p = photos[i] ?? photos[0];
  return <div><div className="vue"><img src={`/api/photos/${p.id}`} alt={`${nom}, ${p.vue.toLowerCase()}`} /></div>
    {photos.length > 1 && <div className="vignettes">{photos.map((x, k) => <button key={x.id} type="button" aria-pressed={x.id === p.id} onClick={() => setI(k)}><img src={`/api/photos/${x.id}`} alt="" />{x.vue}</button>)}</div>}</div>;
}
