-- Chez Supabase, les extensions se rangent dans leur propre schéma. Ailleurs, ce fichier ne fait rien.
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'extensions') then
    create extension if not exists btree_gist with schema extensions;
    create extension if not exists citext with schema extensions;
  end if;
end $$;
