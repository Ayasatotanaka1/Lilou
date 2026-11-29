-- =====================================================================
-- Lilou : textes modifiables du site (mode édition)
-- À copier-coller dans Supabase > SQL Editor > New query > Run
-- (une seule fois, après schema.sql)
-- =====================================================================
create table if not exists public.site_content (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

drop policy if exists "contenu lire" on public.site_content;
drop policy if exists "contenu admin" on public.site_content;
create policy "contenu lire" on public.site_content for select using (true);
create policy "contenu admin" on public.site_content for all using (public.is_admin()) with check (public.is_admin());
