-- =====================================================================
-- Lilou : base de données
-- À copier-coller en entier dans Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- Rôles et profils ----------
create type role_t as enum ('client', 'veto', 'asv', 'admin');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role role_t not null default 'client',
  full_name text,
  email text,
  phone text,
  postal_code text,
  marketing_ok boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);

-- Un profil est créé automatiquement à chaque nouveau compte
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, phone, full_name, postal_code, marketing_ok)
  values (
    new.id, new.email, new.phone,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'postal_code',
    coalesce((new.raw_user_meta_data->>'marketing_ok')::boolean, false)
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- Un utilisateur ne peut pas changer son propre rôle
create function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Changement de rôle non autorisé';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- ---------- Cliniques ----------
create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  postal_code text,
  city text default 'Paris',
  siret text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.clinic_members (
  clinic_id uuid references public.clinics on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  role role_t not null default 'veto',
  primary key (clinic_id, user_id)
);

create function public.my_clinics() returns setof uuid
language sql stable security definer set search_path = public as $$
  select clinic_id from public.clinic_members where user_id = auth.uid()
$$;
create function public.my_vet_clinics() returns setof uuid
language sql stable security definer set search_path = public as $$
  select clinic_id from public.clinic_members where user_id = auth.uid() and role = 'veto'
$$;

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics on delete cascade,
  signed_by uuid not null references public.profiles,
  signer_name text not null,
  iban text not null,
  version text not null default 'v1',
  signed_at timestamptz not null default now(),
  sent_to_ordre boolean not null default false
);

-- ---------- Animaux ----------
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  name text not null,
  species text not null check (species in ('chien', 'chat')),
  breed text,
  birth_year int,
  weight_kg numeric,
  identification text,
  deceased boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Créneaux et réservations ----------
create table public.slots (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics on delete cascade,
  starts_at timestamptz not null,
  status text not null default 'open' check (status in ('open', 'held', 'booked', 'closed'))
);
create index on public.slots (clinic_id, starts_at);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles on delete cascade,
  pet_id uuid not null references public.pets on delete cascade,
  clinic_id uuid not null references public.clinics,
  slot_id uuid not null references public.slots,
  plan text not null check (plan in ('essentiel', 'complet', 'duo')),
  pay_mode text not null check (pay_mode in ('once', 'two')),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'sampled', 'validated', 'cancelled', 'expired')),
  tube_code text,
  stripe_session_id text,
  stripe_subscription_id text,
  stripe_payment_intent text,
  validated_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings on delete set null,
  client_id uuid references public.profiles on delete set null,
  amount_cents int not null,
  kind text not null,             -- 'initial', 'mensualite', 'remboursement'
  stripe_id text unique,
  created_at timestamptz not null default now()
);

create table public.forfaits (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles on delete cascade,
  pet_id uuid references public.pets on delete cascade,
  booking_id uuid references public.bookings on delete cascade,
  plan text not null,
  pay_mode text not null,
  status text not null default 'active' check (status in ('active', 'late', 'ended', 'stopped')),
  valid_until date,
  created_at timestamptz not null default now()
);

-- ---------- Résultats ----------
create table public.results (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings on delete cascade,
  vals jsonb not null default '[]',          -- [{name, organ, value, status}]
  client_recos jsonb not null default '{}',  -- {habits:[], food_plus:[], food_minus:[]}
  vet_notes text,
  published boolean not null default false,
  published_at timestamptz
);

-- ---------- Catalogue des analyses et recommandations ----------
create table public.catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organ text not null default 'Autre',
  species text not null default 'Chien et chat',
  plans text[] not null default '{essentiel,complet,duo}',
  high text[] not null default '{}',
  low text[] not null default '{}',
  food_plus text[] not null default '{}',
  food_minus text[] not null default '{}',
  vet_hints text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- ---------- Journal d'utilisation ----------
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Sécurité : qui peut voir et modifier quoi (Row Level Security)
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.clinics enable row level security;
alter table public.clinic_members enable row level security;
alter table public.contracts enable row level security;
alter table public.pets enable row level security;
alter table public.slots enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.forfaits enable row level security;
alter table public.results enable row level security;
alter table public.catalog enable row level security;
alter table public.events enable row level security;

create policy "profils lire" on public.profiles for select using (
  id = auth.uid() or public.is_admin()
  or exists (select 1 from public.bookings b where b.client_id = profiles.id and b.clinic_id in (select public.my_clinics()))
);
create policy "profils modifier" on public.profiles for update using (id = auth.uid() or public.is_admin());

create policy "cliniques lire" on public.clinics for select using (true);
create policy "cliniques admin" on public.clinics for all using (public.is_admin()) with check (public.is_admin());

create policy "membres lire" on public.clinic_members for select using (user_id = auth.uid() or public.is_admin());
create policy "membres admin" on public.clinic_members for all using (public.is_admin()) with check (public.is_admin());

create policy "contrats lire" on public.contracts for select using (clinic_id in (select public.my_clinics()) or public.is_admin());
create policy "contrats signer" on public.contracts for insert with check (clinic_id in (select public.my_vet_clinics()) and signed_by = auth.uid());
create policy "contrats modifier" on public.contracts for update using (clinic_id in (select public.my_vet_clinics()) or public.is_admin());

create policy "animaux proprietaire" on public.pets for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "animaux veto" on public.pets for select using (
  public.is_admin() or exists (select 1 from public.bookings b where b.pet_id = pets.id and b.clinic_id in (select public.my_clinics()))
);

create policy "creneaux lire" on public.slots for select using (
  status = 'open' or clinic_id in (select public.my_clinics()) or public.is_admin()
  or exists (select 1 from public.bookings b where b.slot_id = slots.id and b.client_id = auth.uid())
);
create policy "creneaux clinique" on public.slots for all using (clinic_id in (select public.my_clinics())) with check (clinic_id in (select public.my_clinics()));
create policy "creneaux admin" on public.slots for all using (public.is_admin()) with check (public.is_admin());

create policy "reservations lire" on public.bookings for select using (
  client_id = auth.uid() or clinic_id in (select public.my_clinics()) or public.is_admin()
);
create policy "reservations clinique" on public.bookings for update using (clinic_id in (select public.my_clinics()) or public.is_admin());

create policy "paiements lire" on public.payments for select using (client_id = auth.uid() or public.is_admin());
create policy "forfaits lire" on public.forfaits for select using (client_id = auth.uid() or public.is_admin());

create policy "resultats lire" on public.results for select using (
  public.is_admin() or exists (
    select 1 from public.bookings b where b.id = results.booking_id
    and (b.clinic_id in (select public.my_vet_clinics()) or (b.client_id = auth.uid() and results.published))
  )
);
create policy "resultats ecrire" on public.results for insert with check (
  exists (select 1 from public.bookings b where b.id = results.booking_id and b.clinic_id in (select public.my_vet_clinics()))
);
create policy "resultats modifier" on public.results for update using (
  exists (select 1 from public.bookings b where b.id = results.booking_id and b.clinic_id in (select public.my_vet_clinics()))
);

create policy "catalogue lire" on public.catalog for select using (auth.uid() is not null);
create policy "catalogue admin" on public.catalog for all using (public.is_admin()) with check (public.is_admin());

create policy "evenements ecrire" on public.events for insert with check (user_id = auth.uid());
create policy "evenements admin" on public.events for select using (public.is_admin());

-- =====================================================================
-- Catalogue de départ (à faire valider par le vétérinaire référent)
-- =====================================================================
insert into public.catalog (name, organ, species, plans, high, low, food_plus, food_minus, vet_hints) values
('SDMA', 'Reins', 'Chien et chat', '{essentiel,complet,duo}',
  '{"Eau fraîche toujours disponible, fontaine si possible","Pâtée à un repas sur deux","Pesée mensuelle"}', '{}',
  '{"Aliment humide","Protéines de bonne qualité, sans excès"}', '{"Fromage","Abats","Poisson en conserve"}',
  '{"Recontrôle SDMA et créatinine à 4–8 semaines","Densité urinaire et UPC","Pression artérielle"}'),
('Créatinine', 'Reins', 'Chien et chat', '{essentiel,complet,duo}',
  '{"Hydratation renforcée","Pesée mensuelle"}', '{"Garder une activité régulière"}',
  '{"Aliment humide"}', '{"Excès de friandises protéinées"}',
  '{"Interpréter avec la SDMA et la masse musculaire","Analyse d’urine"}'),
('ALT', 'Foie', 'Chien et chat', '{essentiel,complet,duo}',
  '{"Aucun médicament humain sans avis du véto","Limiter les friandises grasses"}', '{}',
  '{"Repas réguliers","Aliment complet de qualité"}', '{"Restes de table gras","Charcuterie"}',
  '{"Recontrôle à 4 semaines","PAL et GGT","Échographie abdominale si persistance"}'),
('Glucose', 'Sucre', 'Chien et chat', '{essentiel,complet,duo}',
  '{"Repas à heures fixes","Activité quotidienne","Suivi du poids"}', '{"Ne pas laisser l’animal longtemps à jeun"}',
  '{"Aliment riche en fibres","Ration pesée"}', '{"Friandises sucrées","Biscuits"}',
  '{"Fructosamine, surtout chez le chat stressé","Glucose urinaire"}'),
('Hématocrite', 'Sang', 'Chien et chat', '{essentiel,complet,duo}',
  '{"Eau à volonté","Éviter la chaleur"}', '{"Repos, pas d’effort intense","Antiparasitaire à jour"}',
  '{}', '{"Oignon","Ail"}',
  '{"Réticulocytes et frottis","Recherche de saignement ou de parasites"}'),
('T4 totale', 'Thyroïde', 'Chien et chat', '{complet}',
  '{"Pesée toutes les deux semaines","Repas fractionnés"}', '{"Promenades douces et régulières","Surveiller le poids"}',
  '{"Aliment complet riche en protéines de qualité"}', '{"Changement d’aliment brutal avant l’avis du véto"}',
  '{"T4 libre","TSH chez le chien","Palpation thyroïdienne et pression artérielle chez le chat"}'),
('NT-proBNP', 'Cœur', 'Chien et chat', '{complet}',
  '{"Éviter la chaleur et les gros efforts","Compter la respiration au repos"}', '{}',
  '{"Aliment pauvre en sel"}', '{"Friandises salées","Charcuterie","Fromage"}',
  '{"Échocardiographie","Radiographie thoracique","Pression artérielle"}');
