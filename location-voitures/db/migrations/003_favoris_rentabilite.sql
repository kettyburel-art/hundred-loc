alter table vehicules add column charges_mensuelles_cents int not null default 0 check (charges_mensuelles_cents >= 0);
create table favoris (
  client_id uuid not null references clients on delete cascade,
  vehicule_id uuid not null references vehicules on delete cascade,
  primary key (client_id, vehicule_id)
);
