-- Livestock Sehat AI — Supabase schema (PostgreSQL)
-- Run in the Supabase SQL Editor, then run seed.sql.
-- NOTE: profiles.id is a plain uuid PK on purpose (no FK to auth.users),
-- so clearly-marked SAMPLE profiles can be seeded. The app still creates a
-- profile row with id = auth user id on sign-up, and RLS enforces ownership
-- by comparing auth.uid() to profiles.id. Never store real secrets here.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key,
  name text not null,
  email text not null,
  phone text,
  city text,
  role text not null default 'farmer' check (role in ('farmer', 'vet', 'admin')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- animals
create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('cow', 'buffalo', 'goat', 'sheep', 'camel')),
  breed text,
  name_or_tag text,
  age_years int not null default 0 check (age_years >= 0),
  age_months int not null default 0 check (age_months >= 0 and age_months < 12),
  gender text not null check (gender in ('male', 'female')),
  weight_kg numeric,
  photo_url text,
  purchase_date date,
  purchase_price_pkr int,
  status text not null default 'healthy' check (status in ('healthy', 'sick', 'sold', 'dead')),
  created_at timestamptz not null default now()
);

-- --------------------------------------------------------- health_records
create table if not exists public.health_records (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id) on delete cascade,
  record_type text not null check (record_type in ('vaccination', 'deworming', 'treatment', 'vet_visit')),
  title text not null,
  record_date date not null,
  medicine text,
  vet_name text,
  notes text,
  next_due_date date,
  created_at timestamptz not null default now()
);

-- --------------------------------------------------- vaccination_schedule
create table if not exists public.vaccination_schedule (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id) on delete cascade,
  vaccine_name text not null,
  due_date date not null,
  status text not null default 'due' check (status in ('due', 'done', 'overdue')),
  record_id uuid references public.health_records(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (animal_id, vaccine_name)
);

-- ------------------------------------------------------------ milk_records
create table if not exists public.milk_records (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id) on delete cascade,
  record_date date not null,
  morning_litres numeric not null default 0 check (morning_litres >= 0),
  evening_litres numeric not null default 0 check (evening_litres >= 0),
  total_litres numeric generated always as (morning_litres + evening_litres) stored,
  created_at timestamptz not null default now(),
  unique (animal_id, record_date)
);

-- --------------------------------------------------------- breeding_records
create table if not exists public.breeding_records (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id) on delete cascade,
  event_type text not null check (event_type in ('heat', 'insemination', 'pregnancy_check', 'calving')),
  event_date date not null,
  expected_calving_date date,
  notes text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------ transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  animal_id uuid references public.animals(id) on delete set null,
  type text not null check (type in ('income', 'expense')),
  category text not null check (category in ('feed', 'medicine', 'vet', 'milk_sale', 'animal_sale', 'other')),
  amount_pkr numeric not null check (amount_pkr > 0),
  record_date date not null,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- ai_checks
create table if not exists public.ai_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  animal_id uuid references public.animals(id) on delete set null,
  symptoms_text text not null,
  ai_result jsonb not null default '{}'::jsonb,
  urgency text not null default 'normal' check (urgency in ('normal', 'urgent', 'emergency')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------- diseases
create table if not exists public.diseases (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_urdu text,
  animal_types text[] not null default '{}',
  symptoms text[] not null default '{}',
  symptoms_text text,
  prevention text,
  treatment_guidance text,
  urgency text not null default 'normal' check (urgency in ('normal', 'urgent', 'emergency')),
  is_verified boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------- vets
create table if not exists public.vets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  clinic_name text not null,
  city text not null,
  phone text not null,
  fee_pkr int,
  experience_years int,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------------- vet_bookings
create table if not exists public.vet_bookings (
  id uuid primary key default gen_random_uuid(),
  vet_id uuid not null references public.vets(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  animal_id uuid references public.animals(id) on delete set null,
  visit_date date not null,
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- --------------------------------------------------------------- communities
create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('general', 'city')),
  city text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (community_id, user_id)
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

-- -------------------------------------------------------- marketplace_listings
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  animal_type text not null check (animal_type in ('cow', 'buffalo', 'goat', 'sheep', 'camel')),
  breed text,
  age_years int not null default 0 check (age_years >= 0),
  gender text not null check (gender in ('male', 'female')),
  price_pkr int not null check (price_pkr > 0),
  city text not null,
  description text,
  photo_url text,
  status text not null default 'available' check (status in ('available', 'sold', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);

-- ------------------------------------------------------------------ indexes
create index if not exists idx_animals_owner on public.animals(owner_id);
create index if not exists idx_health_records_animal on public.health_records(animal_id);
create index if not exists idx_vacc_schedule_animal on public.vaccination_schedule(animal_id);
create index if not exists idx_vacc_schedule_due on public.vaccination_schedule(due_date);
create index if not exists idx_milk_animal_date on public.milk_records(animal_id, record_date desc);
create index if not exists idx_breeding_animal on public.breeding_records(animal_id);
create index if not exists idx_txn_user_date on public.transactions(user_id, record_date desc);
create index if not exists idx_ai_checks_user on public.ai_checks(user_id, created_at desc);
create index if not exists idx_vets_city on public.vets(city);
create index if not exists idx_bookings_vet on public.vet_bookings(vet_id, visit_date);
create index if not exists idx_bookings_farmer on public.vet_bookings(farmer_id, visit_date);
create index if not exists idx_posts_community on public.community_posts(community_id, created_at desc);
create index if not exists idx_replies_post on public.community_replies(post_id, created_at);
create index if not exists idx_listings_status on public.marketplace_listings(status, created_at desc);
create index if not exists idx_listings_city on public.marketplace_listings(city);

-- ------------------------------------------------------- admin helper + RLS
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.animals enable row level security;
alter table public.health_records enable row level security;
alter table public.vaccination_schedule enable row level security;
alter table public.milk_records enable row level security;
alter table public.breeding_records enable row level security;
alter table public.transactions enable row level security;
alter table public.ai_checks enable row level security;
alter table public.diseases enable row level security;
alter table public.vets enable row level security;
alter table public.vet_bookings enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_replies enable row level security;
alter table public.community_likes enable row level security;
alter table public.marketplace_listings enable row level security;

-- profiles: public read (names shown on posts/listings), own-row write
drop policy if exists profiles_read_all on public.profiles;
create policy profiles_read_all on public.profiles for select using (true);
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert with check (auth.uid() = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (auth.uid() = id);
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all using (public.is_admin());

-- animals: owner (or admin) only
drop policy if exists animals_owner_all on public.animals;
create policy animals_owner_all on public.animals for all
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

-- animal-owned child tables: access follows the animal's owner
drop policy if exists health_records_owner on public.health_records;
create policy health_records_owner on public.health_records for all
  using (exists (select 1 from public.animals a where a.id = health_records.animal_id and (a.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.animals a where a.id = health_records.animal_id and (a.owner_id = auth.uid() or public.is_admin())));

drop policy if exists vacc_schedule_owner on public.vaccination_schedule;
create policy vacc_schedule_owner on public.vaccination_schedule for all
  using (exists (select 1 from public.animals a where a.id = vaccination_schedule.animal_id and (a.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.animals a where a.id = vaccination_schedule.animal_id and (a.owner_id = auth.uid() or public.is_admin())));

drop policy if exists milk_records_owner on public.milk_records;
create policy milk_records_owner on public.milk_records for all
  using (exists (select 1 from public.animals a where a.id = milk_records.animal_id and (a.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.animals a where a.id = milk_records.animal_id and (a.owner_id = auth.uid() or public.is_admin())));

drop policy if exists breeding_records_owner on public.breeding_records;
create policy breeding_records_owner on public.breeding_records for all
  using (exists (select 1 from public.animals a where a.id = breeding_records.animal_id and (a.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.animals a where a.id = breeding_records.animal_id and (a.owner_id = auth.uid() or public.is_admin())));

-- transactions + ai_checks: own rows (or admin)
drop policy if exists transactions_owner on public.transactions;
create policy transactions_owner on public.transactions for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists ai_checks_owner on public.ai_checks;
create policy ai_checks_owner on public.ai_checks for all
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- diseases: public read, admin write
drop policy if exists diseases_read_all on public.diseases;
create policy diseases_read_all on public.diseases for select using (true);
drop policy if exists diseases_admin_write on public.diseases;
create policy diseases_admin_write on public.diseases for insert with check (public.is_admin());
drop policy if exists diseases_admin_update on public.diseases;
create policy diseases_admin_update on public.diseases for update using (public.is_admin());
drop policy if exists diseases_admin_delete on public.diseases;
create policy diseases_admin_delete on public.diseases for delete using (public.is_admin());

-- vets: public read, own-row insert/update, admin all
drop policy if exists vets_read_all on public.vets;
create policy vets_read_all on public.vets for select using (true);
drop policy if exists vets_insert_own on public.vets;
create policy vets_insert_own on public.vets for insert with check (auth.uid() = user_id or public.is_admin());
drop policy if exists vets_update_own on public.vets;
create policy vets_update_own on public.vets for update using (auth.uid() = user_id or public.is_admin());
drop policy if exists vets_admin_delete on public.vets;
create policy vets_admin_delete on public.vets for delete using (public.is_admin());

-- vet_bookings: farmer, the vet (owner), or admin
drop policy if exists bookings_read on public.vet_bookings;
create policy bookings_read on public.vet_bookings for select using (
  farmer_id = auth.uid()
  or public.is_admin()
  or exists (select 1 from public.vets v where v.id = vet_bookings.vet_id and v.user_id = auth.uid())
);
drop policy if exists bookings_insert_farmer on public.vet_bookings;
create policy bookings_insert_farmer on public.vet_bookings for insert with check (farmer_id = auth.uid());
drop policy if exists bookings_update_parties on public.vet_bookings;
create policy bookings_update_parties on public.vet_bookings for update using (
  farmer_id = auth.uid()
  or public.is_admin()
  or exists (select 1 from public.vets v where v.id = vet_bookings.vet_id and v.user_id = auth.uid())
);
drop policy if exists bookings_delete_admin on public.vet_bookings;
create policy bookings_delete_admin on public.vet_bookings for delete using (public.is_admin());

-- communities: public read, admin write
drop policy if exists communities_read_all on public.communities;
create policy communities_read_all on public.communities for select using (true);
drop policy if exists communities_admin_write on public.communities;
create policy communities_admin_write on public.communities for all using (public.is_admin()) with check (public.is_admin());

-- community members: public read, own join/leave
drop policy if exists members_read_all on public.community_members;
create policy members_read_all on public.community_members for select using (true);
drop policy if exists members_insert_own on public.community_members;
create policy members_insert_own on public.community_members for insert with check (user_id = auth.uid());
drop policy if exists members_delete_own on public.community_members;
create policy members_delete_own on public.community_members for delete using (user_id = auth.uid() or public.is_admin());

-- posts / replies: public read, own write, admin moderate
drop policy if exists posts_read_all on public.community_posts;
create policy posts_read_all on public.community_posts for select using (true);
drop policy if exists posts_insert_own on public.community_posts;
create policy posts_insert_own on public.community_posts for insert with check (auth.uid() = user_id);
drop policy if exists posts_update_own on public.community_posts;
create policy posts_update_own on public.community_posts for update using (auth.uid() = user_id or public.is_admin());
drop policy if exists posts_delete_own on public.community_posts;
create policy posts_delete_own on public.community_posts for delete using (auth.uid() = user_id or public.is_admin());

drop policy if exists replies_read_all on public.community_replies;
create policy replies_read_all on public.community_replies for select using (true);
drop policy if exists replies_insert_own on public.community_replies;
create policy replies_insert_own on public.community_replies for insert with check (auth.uid() = user_id);
drop policy if exists replies_delete_own on public.community_replies;
create policy replies_delete_own on public.community_replies for delete using (auth.uid() = user_id or public.is_admin());

-- likes: public read, own like/unlike
drop policy if exists likes_read_all on public.community_likes;
create policy likes_read_all on public.community_likes for select using (true);
drop policy if exists likes_insert_own on public.community_likes;
create policy likes_insert_own on public.community_likes for insert with check (auth.uid() = user_id);
drop policy if exists likes_delete_own on public.community_likes;
create policy likes_delete_own on public.community_likes for delete using (auth.uid() = user_id or public.is_admin());

-- marketplace: public read, own write, admin moderate
drop policy if exists listings_read_all on public.marketplace_listings;
create policy listings_read_all on public.marketplace_listings for select using (true);
drop policy if exists listings_insert_own on public.marketplace_listings;
create policy listings_insert_own on public.marketplace_listings for insert with check (auth.uid() = seller_id);
drop policy if exists listings_update_own on public.marketplace_listings;
create policy listings_update_own on public.marketplace_listings for update using (auth.uid() = seller_id or public.is_admin());
drop policy if exists listings_delete_own on public.marketplace_listings;
create policy listings_delete_own on public.marketplace_listings for delete using (auth.uid() = seller_id or public.is_admin());

-- grants (without these, REST calls fail with 42501 even with policies)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
