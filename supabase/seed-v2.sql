-- Livestock Sehat AI — v2 seed data (SAMPLE DATA ONLY, clearly marked).
-- Run AFTER migration-v2-sehat-tips.sql in the Supabase SQL Editor.
-- Safe to run twice (ON CONFLICT DO NOTHING).
--
-- 6 sample APPROVED tips with video_url = NULL. Their descriptions say the
-- video is a sample placeholder — never present them as real uploaded videos.
-- Creators are the existing sample profiles from seed.sql:
--   Ahmed Raza (Sample)    11111111-1111-1111-1111-111111111111
--   Bilal Hussain (Sample) 22222222-2222-2222-2222-222222222222
--   Dr. Sana Iqbal (Sample) 44444444-4444-4444-4444-444444444444
--
-- AFTER the 2-3 sample videos are uploaded to the sehat-tips-videos bucket,
-- update the 2 OFFICIAL tips' video_url to the bucket public URLs, e.g.:
--   update public.sehat_tips set video_url =
--     'https://<project-ref>.supabase.co/storage/v1/object/public/sehat-tips-videos/<user_id>/<tip_id>.mp4'
--   where id = '70000000-0000-0000-0000-000000000001';
-- (same for tip 70000000-0000-0000-0000-000000000002). No other tip gets a
-- video_url from this seed — farmer-style tips stay placeholders until real
-- farmers upload their own videos.

insert into public.sehat_tips
  (id, creator_id, title, description, category, animal_types, city,
   video_url, thumbnail_url, video_duration_seconds, video_size_bytes,
   language, status, rejection_reason, is_official, is_tip_of_day, tip_date,
   views_count, approved_at)
values
  -- 1. OFFICIAL — Tip of the Day (FMD vaccine reminder)
  ('70000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444',
   'FMD vaccine ka waqt — har 6 mahine',
   'Sample placeholder — video abhi upload nahi hua. FMD (Munh Khur) se bachao ke liye vaccine har 6 mahine lagwayen; beemar janwar ko alag rakhen aur vet se confirm karen.',
   'sehat', array['cow', 'buffalo', 'goat', 'sheep'], 'Multan',
   null, null, null, null,
   'roman_urdu', 'approved', null, true, true, CURRENT_DATE,
   0, now()),
  -- 2. OFFICIAL — doodh barhane ke liye khuraak
  ('70000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444',
   'Doodh barhane ke liye achi khuraak',
   'Sample placeholder — video abhi upload nahi hua. Doodh barhane ke liye saaf pani, achi khuraak aur saaf suthra shed zaroori hai; khuraak mein tabdeeli se pehle vet se mashwara karen.',
   'khuraak', array['cow', 'buffalo'], 'Multan',
   null, null, null, null,
   'roman_urdu', 'approved', null, true, false, null,
   0, now()),
  -- 3. FARMER — bakri ki deworming
  ('70000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222',
   'Bakri ki deworming har 3 mahine',
   'Sample placeholder — video abhi upload nahi hua. Bakri ki deworming aam tor par har 3 mahine karwate hain; dawaai aur waqt apne janwar ke hisaab se vet se confirm karen.',
   'sehat', array['goat', 'sheep'], 'Lahore',
   null, null, null, null,
   'roman_urdu', 'approved', null, false, false, null,
   0, now()),
  -- 4. FARMER — saaf shed
  ('70000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111',
   'Saaf shed, sehatmand bakri',
   'Sample placeholder — video abhi upload nahi hua. Shed ko khushk aur saaf rakhen, bistar waqt par badlen — saaf shed se bimariyan kam hoti hain.',
   'safai', array['goat'], 'Multan',
   null, null, null, null,
   'roman_urdu', 'approved', null, false, false, null,
   0, now()),
  -- 5. FARMER — garmi mein pani
  ('70000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111',
   'Garmi mein janwaron ko pani',
   'Sample placeholder — video abhi upload nahi hua. Garmi mein janwaron ko saaf aur thanda pani din mein kai baar den aur dhoop se chhaon ka intezam karen.',
   'mausam', array['cow', 'buffalo', 'goat'], 'Multan',
   null, null, null, null,
   'roman_urdu', 'approved', null, false, false, null,
   0, now()),
  -- 6. FARMER — Beetal bakri ki dekh-bhaal
  ('70000000-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222',
   'Beetal bakri ki dekh-bhaal',
   'Sample placeholder — video abhi upload nahi hua. Beetal bakri ko achi khuraak, saaf pani aur waqt par vaccine den; koi masla ho to vet se confirm karen.',
   'sehat', array['goat'], 'Lahore',
   null, null, null, null,
   'roman_urdu', 'approved', null, false, false, null,
   0, now())
on conflict (id) do nothing;

-- AI settings singleton: fallback chain by default; no provider rows yet
-- (no keys exist — abdul adds keys in /admin -> AI Keys & Models).
insert into public.ai_settings (id, mode, active_provider_id, updated_at)
values (1, 'fallback', null, now())
on conflict (id) do nothing;
