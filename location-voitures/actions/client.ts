"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Etat } from "@/components/Formulaire";
import { adresseIp, exigerClient, fermerSession, ouvrirSession, suiteSure } from "@/lib/auth";
import { chiffrer, hacherMotDePasse, verifierMotDePasse } from "@/lib/crypto";
import { sql, transaction } from "@/lib/db";
import { lireFichier } from "@/lib/fichiers";
import { aujourdhui, estDate, estUuid } from "@/lib/format";
import { journaliser } from "@/lib/journal";
import { creerReservation, demanderAnnulation, ErreurMetier } from "@/lib/reservations";
import { essayer, texte } from "./outils";

async function limiter(cle: string, max: number) {
  await sql("delete from tentatives_connexion where le < now()-interval '1 day'");
  const [t] = await sql("select count(*) as n from tentatives_connexion where cle=$1 and le>now()-interval '15 minutes'", [cle]);
  if (t.n >= max) throw new ErreurMetier("Trop de tentatives. Réessayez dans 15 minutes.");
  await sql("insert into tentatives_connexion(cle) values ($1)", [cle]);
}

export async function connexion(_: Etat, f: FormData) {
  return essayer(async () => {
    const email = texte(f, "email").toLowerCase(), mdp = String(f.get("mdp") ?? "").slice(0, 200);
    await limiter("ip:" + (await adresseIp()), 30);
    await limiter("email:" + email, 8);
    const [u] = await sql("select * from utilisateurs where email=$1", [email]);
    // Même durée de calcul que le compte existe ou non.
    const bon = await verifierMotDePasse(mdp, u?.mot_de_passe ?? "AAAAAAAAAAAAAAAAAAAAAA==:" + Buffer.alloc(64).toString("base64"));
    if (!u || !bon || !u.actif) throw new ErreurMetier("Adresse e-mail ou mot de passe incorrect.");
    await sql("delete from tentatives_connexion where cle=$1", ["email:" + email]);
    await ouvrirSession(u.id);
    if (u.role !== "client") await journaliser(u.id, "connexion.personnel");
    redirect(u.role === "client" ? suiteSure(texte(f, "suite", 500)) || "/compte" : "/admin");
  });
}
export async function inscription(_: Etat, f: FormData) {
  return essayer(async () => {
    const email = texte(f, "email").toLowerCase(), mdp = String(f.get("mdp") ?? "");
    const nom = texte(f, "nom", 80), prenom = texte(f, "prenom", 80);
    if (!nom || !prenom) throw new ErreurMetier("Indiquez votre nom et votre prénom.");
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new ErreurMetier("Vérifiez votre adresse e-mail.");
    if (mdp.length < 12 || mdp.length > 200) throw new ErreurMetier("Le mot de passe doit contenir au moins 12 caractères.");
    await limiter("inscription:" + (await adresseIp()), 10);
    const hache = await hacherMotDePasse(mdp);
    const id = await transaction(async (q) => {
      const { rows: [u] } = await q.query("insert into utilisateurs(email,mot_de_passe) values ($1,$2) on conflict do nothing returning id", [email, hache]);
      if (!u) throw new ErreurMetier("Un compte existe déjà avec cette adresse. Connectez-vous.");
      await q.query("insert into clients(id,nom,prenom) values ($1,$2,$3)", [u.id, nom, prenom]);
      return u.id as string;
    });
    await ouvrirSession(id);
    redirect(suiteSure(texte(f, "suite", 500)) || "/compte/profil");
  });
}
export async function basculerFavori(id: string) {
  const u = await exigerClient("/catalogue");
  if (!estUuid(id)) return;
  const d = await sql("delete from favoris where client_id=$1 and vehicule_id=$2 returning 1", [u.id, id]);
  if (!d.length) await sql("insert into favoris select $1, id from vehicules where id=$2 on conflict do nothing", [u.id, id]);
  revalidatePath("/", "layout");
}
export async function deconnexion() { await fermerSession(); redirect("/"); }

export async function enregistrerCoordonnees(_: Etat, f: FormData) {
  const u = await exigerClient();
  return essayer(async () => {
    const [nom, prenom, tel, adresse, cp, ville] = ["nom", "prenom", "telephone", "adresse", "code_postal", "ville"].map((k) => texte(f, k));
    const naissance = texte(f, "naissance"), lieu = texte(f, "lieu_naissance", 120);
    if (!nom || !prenom || !tel || !adresse || !cp || !ville) throw new ErreurMetier("Tous les champs sont nécessaires pour établir le contrat.");
    if (!/^\+?[\d .()-]{9,20}$/.test(tel)) throw new ErreurMetier("Vérifiez le numéro de téléphone.");
    if (!estDate(naissance) || naissance >= aujourdhui() || naissance < "1900-01-01") throw new ErreurMetier("Vérifiez la date de naissance.");
    await transaction(async (q) => {
      const { rows: [a] } = await q.query("select nom,prenom,naissance,permis_statut from clients where id=$1 for update", [u.id]);
      const change = a.nom !== nom || a.prenom !== prenom || (a.naissance && a.naissance !== naissance);
      // Une identité modifiée ne correspond plus au permis contrôlé.
      if (change && a.permis_statut === "valide") {
        const { rows } = await q.query("select 1 from reservations where client_id=$1 and statut in ('en_attente_paiement','confirmee','en_cours') limit 1", [u.id]);
        if (rows.length) throw new ErreurMetier("Votre identité ne peut pas être modifiée pendant une réservation. Contactez l'agence.");
      }
      await q.query(`update clients set nom=$2,prenom=$3,telephone=$4,adresse=$5,code_postal=$6,ville=$7,naissance=$8,lieu_naissance=$10,
        permis_statut=case when $9 and permis_statut='valide' then 'a_verifier' else permis_statut end where id=$1`,
        [u.id, nom, prenom, tel, adresse, cp, ville, naissance, !!change, lieu]);
    });
    revalidatePath("/", "layout");
    return { ok: "Coordonnées enregistrées." };
  });
}
export async function transmettrePermis(_: Etat, f: FormData) {
  const u = await exigerClient();
  return essayer(async () => {
    const numero = texte(f, "numero", 40), obtenu = texte(f, "obtenu"), expire = texte(f, "expire");
    if (numero.length < 5) throw new ErreurMetier("Vérifiez le numéro du permis.");
    if (!estDate(obtenu) || obtenu > aujourdhui() || obtenu < "1930-01-01") throw new ErreurMetier("Vérifiez la date d'obtention.");
    if (expire && (!estDate(expire) || expire < aujourdhui())) throw new ErreurMetier("Ce permis est expiré.");
    const recto = await lireFichier(f.get("recto"), true), verso = await lireFichier(f.get("verso"), true);
    if (!recto || !verso) throw new ErreurMetier("Ajoutez le recto et le verso du permis.");
    await transaction(async (q) => {
      const { rows: [c] } = await q.query("select permis_statut from clients where id=$1 for update", [u.id]);
      const { rows } = await q.query("select 1 from reservations where client_id=$1 and statut in ('en_attente_paiement','confirmee','en_cours') limit 1", [u.id]);
      if (c.permis_statut === "valide" && rows.length) throw new ErreurMetier("Votre permis est déjà vérifié pour une réservation en cours. Contactez l'agence pour le changer.");
      for (const [type, d] of [["permis_recto", recto], ["permis_verso", verso]] as const)
        await q.query(`insert into documents(client_id,type,mime,contenu_chiffre) values ($1,$2,$3,$4)
          on conflict (client_id,type) do update set id=gen_random_uuid(), mime=excluded.mime, contenu_chiffre=excluded.contenu_chiffre, cree_le=now()`, [u.id, type, d.mime, chiffrer(d.contenu)]);
      await q.query("update clients set permis_numero_chiffre=$2,permis_obtenu_le=$3,permis_expire_le=$4,permis_statut='a_verifier',permis_motif='' where id=$1",
        [u.id, chiffrer(numero), obtenu, expire || null]);
      await journaliser(u.id, "permis.transmis", u.id, {}, q);
    });
    revalidatePath("/", "layout");
    return { ok: "Permis transmis. L'agence va le vérifier." };
  });
}
export async function reserver(_: Etat, f: FormData) {
  const u = await exigerClient();
  return essayer(async () => {
    if (f.get("conditions") !== "on") throw new ErreurMetier("Acceptez les conditions de location pour réserver.");
    const vehiculeId = texte(f, "vehicule");
    if (!estUuid(vehiculeId)) throw new ErreurMetier("Véhicule introuvable.");
    const r = await creerReservation({ clientId: u.id, vehiculeId, debut: texte(f, "debut"), fin: texte(f, "fin"), heureDepart: texte(f, "hd"), heureRetour: texte(f, "hr") });
    revalidatePath("/", "layout");
    redirect("/compte/reservations/" + r.id);
  });
}
export async function annulerMaReservation(id: string, _: Etat): Promise<Etat> {
  const u = await exigerClient();
  return essayer(async () => {
    if (!estUuid(id)) throw new ErreurMetier("Réservation introuvable.");
    await demanderAnnulation(id, u.id); revalidatePath("/", "layout"); return { ok: "C'est enregistré." };
  });
}
