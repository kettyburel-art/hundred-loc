-- Fiche commerciale
alter table vehicules
  add column vin text unique check (vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
  add column puissance_fiscale int check (puissance_fiscale between 1 and 200),
  add column puissance_din int check (puissance_din between 1 and 2000),
  add column motorisation text not null default '',
  add column portes int check (portes between 1 and 7),
  add column climatisation text not null default '',
  add column equipements text not null default '',
  add column km_inclus_jour int check (km_inclus_jour >= 0);

create table paliers_tarif (
  vehicule_id uuid not null references vehicules on delete cascade,
  jours_min int not null check (jours_min between 2 and 365),
  tarif_jour_cents int not null check (tarif_jour_cents > 0),
  primary key (vehicule_id, jours_min)
);

alter table photos add column vue text not null default 'autre'
  check (vue in ('avant','arriere','interieur','tableau_de_bord','coffre','equipement','autre'));

-- Identité du locataire figée dans la réservation : l'historique reste exact si le client déménage ou change de permis.
alter table clients add column lieu_naissance text not null default '';
alter table reservations
  add column loc_nom text, add column loc_prenom text, add column loc_email text, add column loc_telephone text,
  add column loc_adresse text, add column loc_code_postal text, add column loc_ville text,
  add column loc_naissance date, add column loc_lieu_naissance text, add column loc_permis_numero_chiffre bytea;

create function figer_locataire() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or (new.statut = 'en_cours' and old.statut <> 'en_cours') then
    select c.nom, c.prenom, u.email::text, c.telephone, c.adresse, c.code_postal, c.ville, c.naissance, c.lieu_naissance, c.permis_numero_chiffre
      into new.loc_nom, new.loc_prenom, new.loc_email, new.loc_telephone, new.loc_adresse, new.loc_code_postal, new.loc_ville,
           new.loc_naissance, new.loc_lieu_naissance, new.loc_permis_numero_chiffre
      from clients c join utilisateurs u on u.id = c.id where c.id = new.client_id;
  end if;
  return new;
end $$;
create trigger figer_locataire before insert or update of statut on reservations
  for each row execute function figer_locataire();
update reservations r set loc_nom=c.nom, loc_prenom=c.prenom, loc_email=u.email::text, loc_telephone=c.telephone, loc_adresse=c.adresse,
  loc_code_postal=c.code_postal, loc_ville=c.ville, loc_naissance=c.naissance, loc_lieu_naissance=c.lieu_naissance, loc_permis_numero_chiffre=c.permis_numero_chiffre
  from clients c join utilisateurs u on u.id=c.id where c.id=r.client_id;

-- Une seule personne peut détenir un véhicule à un instant donné : c'est ce qui rend l'identification fiable.
alter table reservations
  add constraint retour_apres_depart check (retour_reel_le is null or retour_reel_le > depart_reel_le),
  add constraint un_seul_locataire_a_la_fois exclude using gist
    (vehicule_id with =, tstzrange(depart_reel_le, coalesce(retour_reel_le, 'infinity'::timestamptz)) with &&)
    where (depart_reel_le is not null);

create table conducteurs (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations on delete restrict,
  nom text not null, prenom text not null,
  naissance date not null, lieu_naissance text not null default '',
  adresse text not null,
  permis_numero_chiffre bytea not null
);
create index on conducteurs (reservation_id);

create type statut_contravention as enum
  ('nouvelle','locataire_identifie','designation_a_effectuer','designation_effectuee','contestation','cloture');
create table contraventions (
  id uuid primary key default gen_random_uuid(),
  vehicule_id uuid not null references vehicules on delete restrict,
  reservation_id uuid references reservations on delete restrict,
  infraction_le timestamptz not null,
  avis_envoye_le date not null,
  recu_le date not null check (recu_le >= avis_envoye_le),
  reference text not null unique,
  nature text not null,
  montant_cents int not null check (montant_cents >= 0),
  observations text not null default '',
  statut statut_contravention not null default 'nouvelle',
  designation_le date,
  designation_preuve text not null default '',
  cree_le timestamptz not null default now(),
  check (statut <> 'designation_effectuee' or (designation_le is not null and reservation_id is not null))
);
create index on contraventions (vehicule_id);

create table evenements (
  id uuid primary key default gen_random_uuid(),
  vehicule_id uuid not null references vehicules on delete restrict,
  reservation_id uuid references reservations on delete restrict,
  type text not null check (type in ('incident','entretien','reparation')),
  le date not null, description text not null,
  cout_cents int not null default 0 check (cout_cents >= 0),
  cree_le timestamptz not null default now()
);
create index on evenements (vehicule_id);

-- Documents administratifs, tous chiffrés : carte grise, contrat signé, états des lieux, avis de contravention…
create table pieces (
  id uuid primary key default gen_random_uuid(),
  vehicule_id uuid references vehicules on delete restrict,
  reservation_id uuid references reservations on delete restrict,
  contravention_id uuid references contraventions on delete restrict,
  type text not null, mime text not null, contenu_chiffre bytea not null,
  ajoute_le timestamptz not null default now(),
  check (num_nonnulls(vehicule_id, reservation_id, contravention_id) = 1)
);
create index on pieces (vehicule_id); create index on pieces (reservation_id); create index on pieces (contravention_id);

-- Historique protégé dans la base elle-même. Seule une future purge RGPD, explicite, pourra l'alléger à l'échéance légale.
create function proteger_historique() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.purge_rgpd', true), '') = 'oui' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then raise exception 'Une réservation ne peut pas être supprimée de l''historique'; end if;
  if old.statut = 'terminee' then raise exception 'Une location clôturée ne peut plus être modifiée'; end if;
  if old.depart_reel_le is not null and (new.depart_reel_le, new.depart_km, new.vehicule_id, new.client_id) is distinct from (old.depart_reel_le, old.depart_km, old.vehicule_id, old.client_id)
    then raise exception 'Le départ enregistré ne peut plus être modifié'; end if;
  return new;
end $$;
create trigger a_proteger_historique before update or delete on reservations for each row execute function proteger_historique();

create function proteger_conducteurs() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('app.purge_rgpd', true), '') <> 'oui' and exists
    (select 1 from reservations r where r.id = coalesce(new.reservation_id, old.reservation_id) and r.statut not in ('a_verifier','en_attente_paiement','confirmee'))
    then raise exception 'Les conducteurs ne peuvent plus être modifiés après le départ'; end if;
  return coalesce(new, old);
end $$;
create trigger proteger_conducteurs before insert or update or delete on conducteurs for each row execute function proteger_conducteurs();

-- Qui détenait ce véhicule à cet instant ? Fondé sur les heures réelles de départ et de retour, pas sur les heures prévues.
create function location_a(v uuid, t timestamptz) returns uuid language sql stable as $$
  select id from reservations where vehicule_id = v and depart_reel_le <= t and (retour_reel_le is null or t < retour_reel_le)
$$;
