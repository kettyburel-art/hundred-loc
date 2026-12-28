import Link from "next/link";
import { Carte } from "@/components/Carte";
import { Entete } from "@/components/Entete";
import { Recherche } from "@/components/Recherche";
import { chercher, mesFavoris } from "@/lib/catalogue";
import { utilisateur } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
export default async function Accueil() {
  const u = await utilisateur(), [l, p, fav] = await Promise.all([chercher({}), lireParametres(), mesFavoris(u?.id)]);
  // Les véhicules photographiés passent en premier.
  const choix = [...l].sort((a, b) => +!!b.photo - +!!a.photo).slice(0, 3);
  return <><div className="accueil"><picture><source media="(max-width:759px)" srcSet="/img/hero-m.webp" /><img src="/img/hero.webp" alt="" fetchPriority="high" /></picture><Entete />
    <div className="large scene"><div className="mots"><h1>{p.slogan}</h1><div className="rang"><Link className="btn" href="/catalogue">Réserver maintenant</Link><Link className="btn second" href="/catalogue">Découvrir nos véhicules</Link></div></div><Recherche /></div></div>
    <main id="contenu" className="large"><div className="page pile-l" style={{ gap: 72, paddingTop: 72 }}>
      {!!choix.length && <section className="pile-l"><div className="section-titre"><h2>La collection</h2><Link href="/catalogue">Voir tous les véhicules</Link></div><div className="grille">{choix.map((v) => <Carte key={v.id} v={v} favori={fav.has(v.id)} />)}</div></section>}
      <section className="pile-l"><h2>Votre location en trois temps</h2><ol className="etapes"><li><h3>Choisissez</h3><p className="discret">Vos dates, puis un véhicule réellement libre sur toute la période.</p></li><li><h3>Confirmez</h3><p className="discret">Votre permis est vérifié et vos dates vous sont gardées.</p></li><li><h3>Prenez la route</h3><p className="discret">Un état des lieux au départ, un autre au retour, et vos documents dans votre espace.</p></li></ol></section>
    </div></main></>;
}
