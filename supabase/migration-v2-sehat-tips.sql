-- ============================================================================
-- Livestock Sehat AI — v2 migration: Sehat Tips + Inbox + AI Keys (Vault)
-- ============================================================================
-- RUN ORDER (Supabase SQL Editor, in this exact order):
--   1. supabase/schema.sql        (v1 schema)
--   2. supabase/seed.sql          (v1 seed — sample profiles etc.)
--   3. THIS FILE                  (supabase/migration-v2-sehat-tips.sql)
--   4. supabase/seed-v2.sql       (v2 seed — 6 sample tips + ai_settings)
--
-- STORAGE BUCKET SETUP (included as runnable SQL at the end of this file):
--   insert into storage.buckets (id, name, public)
--   values ('sehat-tips-videos', 'sehat-tips-videos', true)
--   on conflict (id) do nothing;
--   (The bucket is public-read; uploads are authenticated-only, one folder
--   per user: <user_id>/<tip_id>.<ext>. Free-tier storage is 1 GB total —
--   long videos are demo-scale until storage is upgraded. See master doc §6.)
--
-- VAULT FALLBACK NOTE:
--   AI keys are stored ENCRYPTED in Supabase Vault via the helper functions
--   save_ai_key() / get_ai_key() below (secret name 'ai_key_<provider>').
--   If Vault cannot be enabled on the free plan, the DO block below only
--   raises a NOTICE and the migration still succeeds; in that case store the
--   key in ai_provider_keys.api_key instead (admin-only RLS — see §6 v2.2/v2.3
--   of the master document). The admin UI and Sehat Check behaviour stay
--   identical either way. NEVER store a real key in this file.
--
-- SECURITY NOTE (helpers):
--   save_ai_key() / get_ai_key() are SECURITY DEFINER on purpose and do NOT
--   contain an is_admin() check inside them — a service-role call has no
--   auth.uid(), so such a check would always fail. Access is controlled by
--   GRANTs instead: EXECUTE is REVOKED from public/anon/authenticated and
--   GRANTED only to service_role. The app's /api/sehat-check route calls
--   them with the service-role key only; the anon key can never call them.
--   Admins manage only the metadata rows in ai_provider_keys (admin-only
--   RLS); they see key_hint (first 4 + last 4 chars) only, never the key.
-- ============================================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------ profiles
-- Creator pages need a photo + a one-line bio. Existing rows get NULL
-- (shown as initials avatar + no bio — never invented).
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists bio text;

-- --------------------------------------------------------------- sehat_tips
create table if not exists public.sehat_tips (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) >= 1 and char_length(title) <= 100),
  description text not null check (char_length(description) >= 1 and char_length(description) <= 300),
  category text not null check (category in ('sehat', 'khuraak', 'doodh', 'nasl', 'safai', 'mausam', 'mandi')),
  animal_types text[] not null default '{}',
  city text,
  video_url text,
  thumbnail_url text,
  video_duration_seconds int check (video_duration_seconds is null or video_duration_seconds >= 0),
  video_size_bytes bigint check (video_size_bytes is null or video_size_bytes >= 0),
  language text not null default 'roman_urdu' check (language in ('roman_urdu', 'urdu')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  is_official boolean not null default false,
  is_tip_of_day boolean not null default false,
  tip_date date,
  views_count int not null default 0 check (views_count >= 0),
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

-- -------------------------------------------------------------- tip_comments
create table if not exists public.tip_comments (
  id uuid primary key default gen_random_uuid(),
  tip_id uuid not null references public.sehat_tips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.tip_comments(id) on delete cascade,
  body text not null check (char_length(body) >= 1 and char_length(body) <= 500),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------- tip_comment_likes
-- Added in merge (FT8: users can like a comment; one like per user per comment).
create table if not exists public.tip_comment_likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.tip_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

-- ----------------------------------------------------------------- tip_likes
create table if not exists public.tip_likes (
  id uuid primary key default gen_random_uuid(),
  tip_id uuid not null references public.sehat_tips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (tip_id, user_id)
);

-- ------------------------------------------------------------- tip_bookmarks
create table if not exists public.tip_bookmarks (
  id uuid primary key default gen_random_uuid(),
  tip_id uuid not null references public.sehat_tips(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (tip_id, user_id)
);

-- --------------------------------------------------------------- tip_reports
create table if not exists public.tip_reports (
  id uuid primary key default gen_random_uuid(),
  tip_id uuid references public.sehat_tips(id) on delete cascade,
  comment_id uuid references public.tip_comments(id) on delete cascade,
  conversation_id uuid,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('off_topic', 'wrong_advice', 'dosage', 'spam', 'abuse', 'scam', 'other')),
  status text not null default 'open' check (status in ('open', 'reviewed', 'actioned')),
  created_at timestamptz not null default now(),
  check (tip_id is not null or comment_id is not null or conversation_id is not null)
);

-- -------------------------------------------------------------- user_follows
create table if not exists public.user_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

-- -------------------------------------------------------------- conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz
);

-- tip_reports.conversation_id references conversations, which is created
-- above, so the foreign key is added here (not inline in tip_reports).
-- Conversation reports (reportConversation in src/lib/social.ts) insert
-- with tip_id and comment_id both null, so this column must exist.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tip_reports_conversation_id_fkey'
  ) then
    alter table public.tip_reports
      add constraint tip_reports_conversation_id_fkey
      foreign key (conversation_id) references public.conversations(id) on delete cascade;
  end if;
end
$$;

-- -------------------------------------------------- conversation_participants
create table if not exists public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

-- ------------------------------------------------------------------- messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) >= 1 and char_length(body) <= 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

-- ---------------------------------------------------------------- user_blocks
create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- ----------------------------------------------------------- ai_provider_keys
create table if not exists public.ai_provider_keys (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('gemini', 'openai', 'grok', 'anthropic', 'custom')),
  display_name text not null,
  model text not null,
  vault_secret_name text,
  key_hint text,
  api_key text,
  base_url text,
  is_enabled boolean not null default true,
  priority int not null default 0,
  last_tested_at timestamptz,
  last_test_status text check (last_test_status is null or last_test_status in ('ok', 'failed')),
  last_test_ms int check (last_test_ms is null or last_test_ms >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider)
);

-- ----------------------------------------------------------------- ai_settings
create table if not exists public.ai_settings (
  id int primary key,
  mode text not null default 'fallback' check (mode in ('single', 'fallback', 'parallel')),
  active_provider_id uuid references public.ai_provider_keys(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- -------------------------------------------------------------------- indexes
create index if not exists idx_tips_creator on public.sehat_tips(creator_id);
create index if not exists idx_tips_status_created on public.sehat_tips(status, created_at desc);
create index if not exists idx_tips_tip_of_day on public.sehat_tips(is_tip_of_day, tip_date desc);
create index if not exists idx_tips_category on public.sehat_tips(category);
create index if not exists idx_tips_city on public.sehat_tips(city);
create index if not exists idx_tip_comments_tip on public.tip_comments(tip_id, created_at);
create index if not exists idx_tip_comments_parent on public.tip_comments(parent_id);
create index if not exists idx_tip_comment_likes_comment on public.tip_comment_likes(comment_id);
create index if not exists idx_tip_likes_tip on public.tip_likes(tip_id);
create index if not exists idx_tip_bookmarks_user on public.tip_bookmarks(user_id, created_at desc);
create index if not exists idx_tip_reports_status on public.tip_reports(status, created_at desc);
create index if not exists idx_tip_reports_tip on public.tip_reports(tip_id);
create index if not exists idx_tip_reports_conversation on public.tip_reports(conversation_id);
create index if not exists idx_follows_follower on public.user_follows(follower_id);
create index if not exists idx_follows_following on public.user_follows(following_id);
create index if not exists idx_conv_participants_user on public.conversation_participants(user_id);
create index if not exists idx_conv_participants_conv on public.conversation_participants(conversation_id);
create index if not exists idx_messages_conv on public.messages(conversation_id, created_at);
create index if not exists idx_blocks_blocker on public.user_blocks(blocker_id);
create index if not exists idx_provider_keys_priority on public.ai_provider_keys(priority);

-- ============================================================ Vault + helpers
-- Enable Supabase Vault if available. If it is not available on this plan,
-- only a NOTICE is raised and the migration continues — the api_key column
-- fallback (admin-only RLS) is used instead. Never fail the migration here.
do $$
begin
  create extension if not exists supabase_vault with schema vault;
exception when others then
  raise notice 'Supabase Vault could not be enabled (%). The ai_provider_keys.api_key column fallback will be used instead — see the header notes.', sqlerrm;
end
$$;

-- save_ai_key(p_provider, p_key): create or update the Vault secret named
-- 'ai_key_<provider>' and return that name. Returns NULL (with a NOTICE) if
-- Vault is unavailable or the operation fails — the caller then falls back
-- to storing the key in ai_provider_keys.api_key (admin-only RLS).
-- SECURITY DEFINER, service_role only (see REVOKE/GRANT below). No
-- is_admin() check inside: service-role calls have no auth.uid().
create or replace function public.save_ai_key(p_provider text, p_key text)
returns text
language plpgsql
security definer
as $$
declare
  v_name text := 'ai_key_' || p_provider;
  v_secret_id uuid;
begin
  if p_provider is null or btrim(p_provider) = '' then
    raise exception 'provider is required';
  end if;
  if p_key is null or btrim(p_key) = '' then
    raise exception 'key is required';
  end if;

  begin
    execute 'select id from vault.secrets where name = $1' into v_secret_id using v_name;
  exception when others then
    raise notice 'Supabase Vault unavailable — ai_key column fallback will be used.';
    return null;
  end;

  if v_secret_id is not null then
    -- vault.update_secret(secret_id uuid, secret text, ...)
    execute 'select vault.update_secret($1, $2)' using v_secret_id, p_key;
  else
    -- vault.create_secret(secret text, name text, ...)
    execute 'select vault.create_secret($1, $2)' using p_key, v_name;
  end if;

  return v_name;
exception when others then
  raise notice 'save_ai_key failed for provider %: %', p_provider, sqlerrm;
  return null;
end;
$$;

-- get_ai_key(p_provider): read the decrypted Vault secret 'ai_key_<provider>'.
-- Returns NULL on any error / missing secret / Vault unavailable.
-- SECURITY DEFINER, service_role only (see REVOKE/GRANT below).
create or replace function public.get_ai_key(p_provider text)
returns text
language plpgsql
security definer
stable
as $$
declare
  v_key text;
begin
  if p_provider is null or btrim(p_provider) = '' then
    return null;
  end if;

  begin
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
      into v_key using 'ai_key_' || p_provider;
  exception when others then
    raise notice 'Supabase Vault unavailable while reading key for provider %.', p_provider;
    return null;
  end;

  return v_key;
exception when others then
  raise notice 'get_ai_key failed for provider %: %', p_provider, sqlerrm;
  return null;
end;
$$;

-- Helpers are service_role ONLY. The anon/authenticated roles must never be
-- able to call them (the keys would leak to any signed-in user).
revoke execute on function public.save_ai_key(text, text) from public, anon, authenticated;
revoke execute on function public.get_ai_key(text) from public, anon, authenticated;
grant execute on function public.save_ai_key(text, text) to service_role;
grant execute on function public.get_ai_key(text) to service_role;

-- ==================================================================== RLS
alter table public.sehat_tips enable row level security;
alter table public.tip_comments enable row level security;
alter table public.tip_comment_likes enable row level security;
alter table public.tip_likes enable row level security;
alter table public.tip_bookmarks enable row level security;
alter table public.tip_reports enable row level security;
alter table public.user_follows enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.user_blocks enable row level security;
alter table public.ai_provider_keys enable row level security;
alter table public.ai_settings enable row level security;

-- ------------------------------------------------ sehat_tips
drop policy if exists tips_read_approved on public.sehat_tips;
create policy tips_read_approved on public.sehat_tips for select using (status = 'approved');
drop policy if exists tips_read_own on public.sehat_tips;
create policy tips_read_own on public.sehat_tips for select using (creator_id = auth.uid());
drop policy if exists tips_insert_own on public.sehat_tips;
create policy tips_insert_own on public.sehat_tips for insert with check (creator_id = auth.uid());
drop policy if exists tips_update_own_pending on public.sehat_tips;
create policy tips_update_own_pending on public.sehat_tips for update
  using (creator_id = auth.uid() and status = 'pending')
  with check (creator_id = auth.uid() and status = 'pending');
drop policy if exists tips_delete_own_pending on public.sehat_tips;
create policy tips_delete_own_pending on public.sehat_tips for delete using (creator_id = auth.uid() and status = 'pending');
drop policy if exists tips_admin_all on public.sehat_tips;
create policy tips_admin_all on public.sehat_tips for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------ tip_comments
drop policy if exists tip_comments_read_all on public.tip_comments;
create policy tip_comments_read_all on public.tip_comments for select using (true);
drop policy if exists tip_comments_insert_own on public.tip_comments;
create policy tip_comments_insert_own on public.tip_comments for insert with check (user_id = auth.uid());
drop policy if exists tip_comments_delete_own on public.tip_comments;
create policy tip_comments_delete_own on public.tip_comments for delete using (user_id = auth.uid() or public.is_admin());

-- ------------------------------------------------ tip_comment_likes
drop policy if exists tip_comment_likes_read_all on public.tip_comment_likes;
create policy tip_comment_likes_read_all on public.tip_comment_likes for select using (true);
drop policy if exists tip_comment_likes_insert_own on public.tip_comment_likes;
create policy tip_comment_likes_insert_own on public.tip_comment_likes for insert with check (user_id = auth.uid());
drop policy if exists tip_comment_likes_delete_own on public.tip_comment_likes;
create policy tip_comment_likes_delete_own on public.tip_comment_likes for delete using (user_id = auth.uid());

-- ------------------------------------------------ tip_likes / tip_bookmarks
drop policy if exists tip_likes_read_all on public.tip_likes;
create policy tip_likes_read_all on public.tip_likes for select using (true);
drop policy if exists tip_likes_insert_own on public.tip_likes;
create policy tip_likes_insert_own on public.tip_likes for insert with check (user_id = auth.uid());
drop policy if exists tip_likes_delete_own on public.tip_likes;
create policy tip_likes_delete_own on public.tip_likes for delete using (user_id = auth.uid());

drop policy if exists tip_bookmarks_read_all on public.tip_bookmarks;
create policy tip_bookmarks_read_all on public.tip_bookmarks for select using (true);
drop policy if exists tip_bookmarks_insert_own on public.tip_bookmarks;
create policy tip_bookmarks_insert_own on public.tip_bookmarks for insert with check (user_id = auth.uid());
drop policy if exists tip_bookmarks_delete_own on public.tip_bookmarks;
create policy tip_bookmarks_delete_own on public.tip_bookmarks for delete using (user_id = auth.uid());

-- ------------------------------------------------ tip_reports (admin only to read/update)
drop policy if exists tip_reports_insert_own on public.tip_reports;
create policy tip_reports_insert_own on public.tip_reports for insert with check (reporter_id = auth.uid());
drop policy if exists tip_reports_admin_read on public.tip_reports;
create policy tip_reports_admin_read on public.tip_reports for select using (public.is_admin());
drop policy if exists tip_reports_admin_update on public.tip_reports;
create policy tip_reports_admin_update on public.tip_reports for update using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------ user_follows
drop policy if exists follows_read_all on public.user_follows;
create policy follows_read_all on public.user_follows for select using (true);
drop policy if exists follows_insert_own on public.user_follows;
create policy follows_insert_own on public.user_follows for insert with check (follower_id = auth.uid());
drop policy if exists follows_delete_own on public.user_follows;
create policy follows_delete_own on public.user_follows for delete using (follower_id = auth.uid());

-- ------------------------------------------------ conversations
-- A user reads/updates only conversations he participates in.
drop policy if exists conversations_read_participant on public.conversations;
create policy conversations_read_participant on public.conversations for select using (
  exists (select 1 from public.conversation_participants cp
          where cp.conversation_id = conversations.id and cp.user_id = auth.uid())
);
drop policy if exists conversations_insert_auth on public.conversations;
create policy conversations_insert_auth on public.conversations for insert with check (auth.uid() is not null);
drop policy if exists conversations_update_participant on public.conversations;
create policy conversations_update_participant on public.conversations for update using (
  exists (select 1 from public.conversation_participants cp
          where cp.conversation_id = conversations.id and cp.user_id = auth.uid())
);
drop policy if exists conversations_delete_admin on public.conversations;
create policy conversations_delete_admin on public.conversations for delete using (public.is_admin());

-- ------------------------------------------------ conversation_participants
drop policy if exists participants_read_participant on public.conversation_participants;
create policy participants_read_participant on public.conversation_participants for select using (
  user_id = auth.uid()
  or exists (select 1 from public.conversation_participants cp
             where cp.conversation_id = conversation_participants.conversation_id
               and cp.user_id = auth.uid())
);
drop policy if exists participants_insert_self_or_member on public.conversation_participants;
create policy participants_insert_self_or_member on public.conversation_participants for insert with check (
  user_id = auth.uid()
  or exists (select 1 from public.conversation_participants cp
             where cp.conversation_id = conversation_participants.conversation_id
               and cp.user_id = auth.uid())
);
drop policy if exists participants_delete_own on public.conversation_participants;
create policy participants_delete_own on public.conversation_participants for delete using (user_id = auth.uid() or public.is_admin());

-- ------------------------------------------------ messages
-- Private: a user reads only messages in conversations he participates in.
-- There is deliberately NO admin read policy on messages — admin cannot read
-- message content; admin acts only on reports (see conversations delete).
drop policy if exists messages_read_participant on public.messages;
create policy messages_read_participant on public.messages for select using (
  exists (select 1 from public.conversation_participants cp
          where cp.conversation_id = messages.conversation_id and cp.user_id = auth.uid())
);
-- Insert only as a participant, AND only if the other participant has NOT
-- blocked the sender: no user_blocks row whose blocker is the OTHER
-- participant of this conversation and whose blocked user is the sender.
drop policy if exists messages_insert_participant_not_blocked on public.messages;
create policy messages_insert_participant_not_blocked on public.messages for insert with check (
  sender_id = auth.uid()
  and exists (select 1 from public.conversation_participants cp
              where cp.conversation_id = messages.conversation_id and cp.user_id = auth.uid())
  and not exists (
    select 1 from public.user_blocks b
    where b.blocked_id = auth.uid()
      and b.blocker_id in (
        select cp2.user_id from public.conversation_participants cp2
        where cp2.conversation_id = messages.conversation_id
          and cp2.user_id <> auth.uid()
      )
  )
);
drop policy if exists messages_update_participant on public.messages;
create policy messages_update_participant on public.messages for update using (
  exists (select 1 from public.conversation_participants cp
          where cp.conversation_id = messages.conversation_id and cp.user_id = auth.uid())
) with check (
  exists (select 1 from public.conversation_participants cp
          where cp.conversation_id = messages.conversation_id and cp.user_id = auth.uid())
);
drop policy if exists messages_delete_sender_or_admin on public.messages;
create policy messages_delete_sender_or_admin on public.messages for delete using (sender_id = auth.uid() or public.is_admin());

-- ------------------------------------------------ user_blocks
drop policy if exists blocks_read_own on public.user_blocks;
create policy blocks_read_own on public.user_blocks for select using (blocker_id = auth.uid());
drop policy if exists blocks_insert_own on public.user_blocks;
create policy blocks_insert_own on public.user_blocks for insert with check (blocker_id = auth.uid());
drop policy if exists blocks_delete_own on public.user_blocks;
create policy blocks_delete_own on public.user_blocks for delete using (blocker_id = auth.uid());

-- ------------------------------------------------ ai_provider_keys / ai_settings (admin only)
drop policy if exists provider_keys_admin_all on public.ai_provider_keys;
create policy provider_keys_admin_all on public.ai_provider_keys for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists ai_settings_admin_all on public.ai_settings;
create policy ai_settings_admin_all on public.ai_settings for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------------- grants
-- Same pattern as v1 schema.sql: without these, REST calls fail with 42501
-- even when a policy allows the row.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ============================================================ storage bucket
-- Bucket for tip videos. Public read so anyone can play an approved tip;
-- uploads only by signed-in users into their own folder (<uid>/...).
insert into storage.buckets (id, name, public)
values ('sehat-tips-videos', 'sehat-tips-videos', true)
on conflict (id) do nothing;

-- Storage policies on storage.objects for bucket sehat-tips-videos.
drop policy if exists "sehat_tips_videos_public_read" on storage.objects;
create policy "sehat_tips_videos_public_read" on storage.objects
  for select using (bucket_id = 'sehat-tips-videos');

drop policy if exists "sehat_tips_videos_upload_own_folder" on storage.objects;
create policy "sehat_tips_videos_upload_own_folder" on storage.objects
  for insert with check (
    bucket_id = 'sehat-tips-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "sehat_tips_videos_delete_own" on storage.objects;
create policy "sehat_tips_videos_delete_own" on storage.objects
  for delete using (
    bucket_id = 'sehat-tips-videos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- NOTE: file type (mp4/webm/mov) and the 500 MB size cap are enforced in the
-- app (client + server check at upload, master doc FT16/§11) — storage
-- policies cannot reliably enforce mime/size on their own. NO duration
-- limit is enforced anywhere (short form and long form both welcome).
