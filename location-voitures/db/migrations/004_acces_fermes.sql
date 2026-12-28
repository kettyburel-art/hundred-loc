-- Supabase publie le schéma « public » sur internet (rôles anon et authenticated).
-- L'application n'utilise pas cet accès : elle passe par son serveur, qui contrôle les droits.
-- On le ferme donc entièrement. Aucune règle (policy) n'est créée : sans règle, tout est refusé.
do $$
declare t record; f record; r text;
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') loop
    execute format('alter table public.%I enable row level security', t.relname);
  end loop;
  -- Fonctions de l'application seulement, pas celles des extensions
  for f in select p.oid::regprocedure as nom from pg_proc p where p.pronamespace = 'public'::regnamespace
      and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter function %s set search_path = public, extensions, pg_temp', f.nom);
    execute format('revoke execute on function %s from public', f.nom);
  end loop;
  alter default privileges in schema public revoke execute on functions from public;
  foreach r in array array['anon','authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;
