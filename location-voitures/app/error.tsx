"use client";
export default function Erreur({ reset }: { reset: () => void }) { return <main id="contenu" className="large page pile"><h1>La page n&apos;a pas pu s&apos;afficher</h1><p>Vérifiez votre connexion puis réessayez.</p><div><button className="btn" onClick={reset}>Réessayer</button></div></main>; }
