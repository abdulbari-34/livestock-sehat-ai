-- Livestock Sehat AI — v3.4 migration: marketplace listing photos bucket
-- Run in the Supabase SQL Editor (Dashboard > SQL Editor > New query).
-- Mirrors the sehat-tips-videos bucket pattern from migration-v2:
-- public read so anyone can see a listing photo; uploads only by
-- signed-in users into their own folder (<uid>/...); delete own only.
-- File type (JPG/PNG/WebP) and the 5 MB cap are enforced in the app
-- (src/lib/marketplace-photos.ts) — storage policies cannot reliably
-- enforce mime/size on their own.

insert into storage.buckets (id, name, public)
values ('marketplace-photos', 'marketplace-photos', true)
on conflict (id) do nothing;

drop policy if exists "marketplace_photos_public_read" on storage.objects;
create policy "marketplace_photos_public_read" on storage.objects
  for select using (bucket_id = 'marketplace-photos');

drop policy if exists "marketplace_photos_upload_own_folder" on storage.objects;
create policy "marketplace_photos_upload_own_folder" on storage.objects
  for insert with check (
    bucket_id = 'marketplace-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "marketplace_photos_delete_own" on storage.objects;
create policy "marketplace_photos_delete_own" on storage.objects
  for delete using (
    bucket_id = 'marketplace-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
