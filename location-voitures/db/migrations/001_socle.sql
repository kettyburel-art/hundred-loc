create extension if not exists btree_gist;
create extension if not exists citext;

create type role_utilisateur as enum ('client','agent','admin');
create type statut_permis as enum ('absent','a_verifier','valide','refuse');
create type statut_vehicule as enum ('disponible','maintenance','immobilise','retire');
create type statut_reservation as enum
  ('a_verifier','en_attente_paiement','confirmee','en_cours','terminee','annulee','expiree');

create table utilisateurs (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  mot_de_passe text not null,
  role role_utilisateur not null default 'client',
  actif boolean not null default true,
  cree_le timestamptz not null default now()
);

create table sessions (
  jeton_hache text primary key,
  utilisateur_id uuid not null references utilisateurs on delete cascade,
  expire_le timestamptz not null
);

create table tentatives_connexion (
  cle text not null,
  le timestamptz not null default now()
);
create index on tentatives_connexion (cle, le);

create table clients (
  id uuid primary key references utilisateurs on delete cascade,
  nom text not null,
  prenom text not null,
  telephone text not null default '',
  adresse text not null default '',
  code_postal text not null default '',
  ville text not null default '',
  naissance date,
  permis_numero_chiffre bytea,
  permis_obtenu_le date,
  permis_expire_le date,
  permis_statut statut_permis not null default 'absent',
  permis_motif text not null default '',
  permis_verifie_le timestamptz,
  permis_verifie_par uuid references utilisateurs on delete set null,
  notes text not null default ''
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients on delete cascade,
  type text not null check (type in ('permis_recto','permis_verso')),
  mime text not null,
  contenu_chiffre bytea not null,
  cree_le timestamptz not null default now(),
  unique (client_id, type)
);

create table vehicules (
  id uuid primary key default gen_random_uuid(),
  immatriculation text not null unique,
  marque text not null,
  modele text not null,
  version text not null default '',
  categorie text not null,
  annee int not null check (annee between 1950 and 2100),
  kilometrage int not null check (kilometrage >= 0),
  carburant text not null,
  boite text not null,
  places int not null check (places between 1 and 9),
  tarif_jour_cents int not null check (tarif_jour_cents > 0),
  caution_cents int not null check (caution_cents >= 0),
  ct_valide_jusquau date,
  description text not null default '',
  statut statut_vehicule not null default 'disponible',
  cree_le timestamptz not null default now()
);

create table photos (
  id uuid primary key default gen_random_uuid(),
  vehicule_id uuid not null references vehicules on delete cascade,
  mime text not null,
  contenu bytea not null,
  cree_le timestamptz not null default now()
);
create index on photos (vehicule_id);

create table assurances (
  id uuid primary key default gen_random_uuid(),
  vehicule_id uuid not null references vehicules on delete cascade,
  assureur text not null,
  numero_police text not null,
  debut date not null,
  fin date not null check (fin >= debut),
  franchise_cents int not null default 0 check (franchise_cents >= 0),
  couvre_location boolean not null default false,
  validee boolean not null default false
);
create index on assurances (vehicule_id);

create sequence numero_reservation;
create table reservations (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique
    default 'R' || to_char(now(),'YYYY') || '-' || lpad(nextval('numero_reservation')::text, 5, '0'),
  client_id uuid not null references clients on delete restrict,
  vehicule_id uuid not null references vehicules on delete restrict,
  debut date not null,
  fin date not null check (fin >= debut),
  heure_depart time not null,
  heure_retour time not null,
  nb_jours int not null check (nb_jours > 0),
  tarif_jour_cents int not null,
  total_cents int not null check (total_cents = nb_jours * tarif_jour_cents),
  caution_cents int not null,
  statut statut_reservation not null,
  expire_le timestamptz,
  conditions_acceptees text not null,
  conditions_acceptees_le timestamptz not null default now(),
  annulation_demandee_le timestamptz,
  depart_reel_le timestamptz,
  depart_km int,
  retour_reel_le timestamptz,
  retour_km int,
  cree_le timestamptz not null default now(),
  check (statut not in ('a_verifier','en_attente_paiement') or expire_le is not null)
);
create index on reservations (client_id);
create index on reservations (vehicule_id);
create index on reservations (statut);

-- Une seule table pour TOUT ce qui bloque un véhicule (locations et maintenances).
-- La contrainte EXCLUDE rend un chevauchement impossible, quel que soit le code appelant.
create table occupations (
  id uuid primary key default gen_random_uuid(),
  vehicule_id uuid not null references vehicules on delete restrict,
  periode daterange not null check (not isempty(periode) and not lower_inf(periode) and not upper_inf(periode)),
  reservation_id uuid unique references reservations on delete cascade,
  motif text not null default '',
  constraint pas_de_chevauchement exclude using gist (vehicule_id with =, periode with &&)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations on delete restrict,
  sens text not null check (sens in ('encaissement','remboursement')),
  moyen text not null,
  montant_cents int not null check (montant_cents > 0),
  reference text not null default '',
  saisi_par uuid references utilisateurs on delete set null,
  le timestamptz not null default now()
);
create index on transactions (reservation_id);

create table parametres (cle text primary key, valeur text not null);

create table journal (
  id bigint generated always as identity primary key,
  le timestamptz not null default now(),
  utilisateur_id uuid,
  action text not null,
  cible text not null default '',
  details jsonb not null default '{}'
);
create index on journal (le desc);

create function journal_inalterable() returns trigger language plpgsql as $$
begin raise exception 'Le journal ne peut pas être modifié'; end $$;
create trigger journal_inalterable before update or delete on journal
  for each row execute function journal_inalterable();

create function aujourdhui() returns date language sql stable as
$$ select (now() at time zone 'Europe/Paris')::date $$;

-- Renvoie NULL si le véhicule peut être loué sur la période, sinon le code du motif.
create function motif_non_louable(v uuid, p daterange) returns text language sql stable as $$
  select case
    when ve.id is null or ve.statut <> 'disponible' then 'VEHICULE_HORS_LOCATION'
    when ve.ct_valide_jusquau is not null and ve.ct_valide_jusquau < upper(p) - 1 then 'CT_EXPIRE'
    when not exists (select 1 from assurances a where a.vehicule_id = v and a.validee
        and a.couvre_location and daterange(a.debut, a.fin, '[]') @> p) then 'ASSURANCE_NON_VALIDEE'
    when exists (select 1 from reservations r where r.vehicule_id = v and r.statut = 'en_cours'
        and r.fin < aujourdhui() and lower(p) <= aujourdhui()) then 'NON_RESTITUE'
  end
  from (select v as cherche) q left join vehicules ve on ve.id = q.cherche
$$;

create function controler_occupation() returns trigger language plpgsql as $$
declare m text;
begin
  if new.reservation_id is not null then
    m := motif_non_louable(new.vehicule_id, new.periode);
    if m is not null then raise exception '%', m using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
create trigger controler_occupation before insert on occupations
  for each row execute function controler_occupation();

-- Annulation ou expiration : les dates sont rendues. Restitution anticipée : les jours restants aussi.
create function liberer_dates() returns trigger language plpgsql as $$
begin
  if new.statut in ('annulee','expiree') then
    delete from occupations where reservation_id = new.id;
  elsif new.statut = 'terminee' and old.statut <> 'terminee' and aujourdhui() < new.fin then
    update occupations set periode = daterange(new.debut, greatest(new.debut, aujourdhui()), '[]')
      where reservation_id = new.id;
  end if;
  return new;
end $$;
create trigger liberer_dates after update of statut on reservations
  for each row execute function liberer_dates();

create function expirer_reservations() returns void language sql as $$
  update reservations set statut = 'expiree' where id in (
    select id from reservations where statut in ('a_verifier','en_attente_paiement')
      and expire_le < now() for update skip locked)
$$;
