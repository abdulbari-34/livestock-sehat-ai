-- Livestock Sehat AI — seed data (SAMPLE DATA ONLY, clearly marked).
-- Run after schema.sql in the Supabase SQL Editor. Safe to run twice
-- (ON CONFLICT DO NOTHING). Sample phone numbers are sequential 030012300xx
-- and sample names carry "(Sample)" — never present them as real people.

-- ------------------------------------------------------- sample profiles
insert into public.profiles (id, name, email, phone, city, role) values
  ('11111111-1111-1111-1111-111111111111', 'Ahmed Raza (Sample)', 'ahmed.sample@example.com', '03001230001', 'Multan', 'farmer'),
  ('22222222-2222-2222-2222-222222222222', 'Bilal Hussain (Sample)', 'bilal.sample@example.com', '03001230002', 'Lahore', 'farmer'),
  ('33333333-3333-3333-3333-333333333333', 'Chaudhry Aslam (Sample)', 'aslam.sample@example.com', '03001230003', 'Multan', 'farmer'),
  ('44444444-4444-4444-4444-444444444444', 'Dr. Sana Iqbal (Sample)', 'sana.sample@example.com', '03001230004', 'Multan', 'vet'),
  ('55555555-5555-5555-5555-555555555555', 'Dr. Usman Tariq (Sample)', 'usman.sample@example.com', '03001230005', 'Lahore', 'vet'),
  ('66666666-6666-6666-6666-666666666666', 'Dr. Faisal Mehmood (Sample)', 'faisal.sample@example.com', '03001230006', 'Multan', 'vet'),
  ('77777777-7777-7777-7777-777777777777', 'Dr. Ayesha Khan (Sample)', 'ayesha.sample@example.com', '03001230007', 'Faisalabad', 'vet')
on conflict (id) do nothing;

-- ------------------------------------------------------------ communities
insert into public.communities (id, name, type, city, description) values
  ('c0000000-0000-0000-0000-000000000001', 'General Community', 'general', null, 'Sab kisano ke liye — sehat, khuraak, aur janwaron se mutaliq har sawal.'),
  ('c0000000-0000-0000-0000-000000000002', 'Multan Farmers', 'city', 'Multan', 'Multan ke kisan — local vet, mandi, aur mashware.'),
  ('c0000000-0000-0000-0000-000000000003', 'Lahore Farmers', 'city', 'Lahore', 'Lahore ke kisan — local vet, mandi, aur mashware.'),
  ('c0000000-0000-0000-0000-000000000004', 'Faisalabad Farmers', 'city', 'Faisalabad', 'Faisalabad ke kisan — local vet, mandi, aur mashware.')
on conflict (id) do nothing;

insert into public.community_members (community_id, user_id) values
  ('c0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  ('c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111'),
  ('c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'),
  ('c0000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222'),
  ('c0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333'),
  ('c0000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333')
on conflict (community_id, user_id) do nothing;

-- -------------------------------------------------------- disease library
-- Standard veterinary knowledge — symptoms, prevention, general guidance.
insert into public.diseases (id, name, name_urdu, animal_types, symptoms, symptoms_text, prevention, treatment_guidance, urgency, is_verified) values
  ('d0000000-0000-0000-0000-000000000001', 'Foot and Mouth Disease (FMD)', 'Munh Khur', array['cow','buffalo','goat','sheep'],
   array['fever','blisters','mouth sores','foot sores','drooling','lameness','eating'],
   'Bukhar, munh aur paon par chhale, munh se jhaag, langrahat, khana chhor dena.',
   'Har 6 mahine FMD vaccine lagwayen; beemar janwar ko alag rakhen.',
   'Is ka koi khaas ilaaj nahi — saaf suthra rakhen, naram khuraak den, aur vet se rabta karen.',
   'urgent', true),
  ('d0000000-0000-0000-0000-000000000002', 'Haemorrhagic Septicaemia (HS)', 'Gal Ghotu', array['cow','buffalo'],
   array['fever','swelling','discharge','cough'],
   'Tez bukhar, gale aur gardan par soojan, saans lene mein takleef, naak se pani.',
   'Barsaat se pehle saalana HS vaccine lagwayen.',
   'Bohat khatarnak bimari hai — foran vet ko bulayen, janwar ko alag rakhen.',
   'emergency', true),
  ('d0000000-0000-0000-0000-000000000003', 'Black Quarter (BQ)', 'Charma', array['cow','buffalo'],
   array['fever','swelling','limping'],
   'Tez bukhar, tang ya kandhe par soojan, langrahat, soojan dabane par awaz.',
   'Saalana BQ vaccine lagwayen.',
   'Bohat khatarnak hai — foran vet ko bulayen, dair na karen.',
   'emergency', true),
  ('d0000000-0000-0000-0000-000000000004', 'Mastitis', 'Than ki Sozish', array['cow','buffalo','goat'],
   array['swelling','milk','fever'],
   'Than par soojan aur garmi, doodh mein gutliyan, doodh kam hona, bukhar.',
   'Doodh nikaalte waqt safai rakhen, bistar khushk rakhen.',
   'Vet se rabta karen; doodh nikaal kar haldi wala neem garam pani se than saaf karen — dawaai ki khuraak vet batayega.',
   'urgent', true),
  ('d0000000-0000-0000-0000-000000000005', 'Peste des Petits Ruminants (PPR)', 'Bakri Taun', array['goat','sheep'],
   array['fever','discharge','diarrhea','cough','blisters'],
   'Tez bukhar, naak aur aankh se pani, munh mein chhale, dast, khansi.',
   'Saalana PPR vaccine lagwayen; naye janwar ko pehle alag rakhen.',
   'Is ka koi khaas ilaaj nahi — beemar janwar ko foran alag karen aur vet ko bulayen.',
   'emergency', true),
  ('d0000000-0000-0000-0000-000000000006', 'Enterotoxemia', 'Enterotoxemia', array['goat','sheep'],
   array['diarrhea','bloat','weakness'],
   'Achanak dast, pait phoolna, susti, kabhi achanak mout.',
   'Vaccine lagwayen aur khuraak achanak na badlen.',
   'Foran vet ko bulayen — dair khatarnak hai.',
   'emergency', true),
  ('d0000000-0000-0000-0000-000000000007', 'Bloat', 'Aphara', array['cow','buffalo','goat','sheep'],
   array['bloat','weakness','eating'],
   'Baayein taraf pait phoolna, bechaini, saans mein takleef, khana chhor dena.',
   'Hari legume chara ek dum zyada na khilayen; ahista ahista shuru karen.',
   'Foran vet ko bulayen; janwar ko chalte rehne den.',
   'emergency', true),
  ('d0000000-0000-0000-0000-000000000008', 'Foot Rot', 'Khur ki Bimari', array['cow','buffalo','goat','sheep'],
   array['limping','swelling'],
   'Langrahat, khur ke darmiyan soojan aur badbu, khur mein zakham.',
   'Janwar ko khushk jagah par rakhen; khur waqt par kaaten.',
   'Khur saaf karen aur vet se rabta karen — dawaai ki khuraak vet batayega.',
   'urgent', true)
on conflict (id) do nothing;

-- --------------------------------------------------------------------- vets
insert into public.vets (id, user_id, clinic_name, city, phone, fee_pkr, experience_years, is_verified) values
  ('e0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'Iqbal Veterinary Clinic', 'Multan', '03001230004', 500, 8, true),
  ('e0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555', 'Tariq Animal Hospital', 'Lahore', '03001230005', 800, 12, true),
  ('e0000000-0000-0000-0000-000000000003', '66666666-6666-6666-6666-666666666666', 'Faisal Vet Clinic', 'Multan', '03001230006', 400, 4, false),
  ('e0000000-0000-0000-0000-000000000004', '77777777-7777-7777-7777-777777777777', 'Khan Veterinary Care', 'Faisalabad', '03001230007', 600, 6, false)
on conflict (id) do nothing;

-- ------------------------------------------------------------------ animals
insert into public.animals (id, owner_id, type, breed, name_or_tag, age_years, age_months, gender, weight_kg, photo_url, purchase_date, purchase_price_pkr, status) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'cow', 'Sahiwal', 'Lali', 4, 2, 'female', 420, null, '2024-03-15', 180000, 'healthy'),
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'buffalo', 'Nili-Ravi', 'Kali', 5, 0, 'female', 520, null, '2023-06-10', 250000, 'healthy'),
  ('a0000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'goat', 'Beetal', 'Chanda', 2, 4, 'female', 45, null, '2025-01-20', 45000, 'healthy'),
  ('a0000000-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'goat', 'Teddy', 'Motu', 1, 6, 'male', 30, null, '2025-05-05', 28000, 'sick'),
  ('a0000000-0000-0000-0000-000000000005', '33333333-3333-3333-3333-333333333333', 'cow', 'Sahiwal', 'Rani', 3, 8, 'female', 380, null, '2024-09-01', 165000, 'healthy'),
  ('a0000000-0000-0000-0000-000000000006', '33333333-3333-3333-3333-333333333333', 'sheep', 'Kajli', 'Sheru', 2, 0, 'male', 55, null, '2025-02-14', 35000, 'healthy')
on conflict (id) do nothing;

-- ------------------------------------------------------------ health records
insert into public.health_records (id, animal_id, record_type, title, record_date, medicine, vet_name, notes, next_due_date) values
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'vaccination', 'FMD vaccine', '2026-06-01', 'FMD vaccine', null, 'Sample record', '2026-12-01'),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'deworming', 'Deworming', '2026-10-15', 'Albendazole', null, 'Sample record', '2027-01-15'),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'vaccination', 'HS vaccine', '2026-05-20', 'HS vaccine', null, 'Sample record', '2027-05-20'),
  ('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000003', 'vaccination', 'PPR vaccine', '2026-08-10', 'PPR vaccine', null, 'Sample record', '2027-08-10'),
  ('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004', 'vet_visit', 'Bukhar check-up', '2026-12-02', null, 'Dr. Sana Iqbal (Sample)', 'Bakri ko bukhar tha, vet ne check kiya. Sample record', null),
  ('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000005', 'deworming', 'Deworming', '2026-11-01', 'Albendazole', null, 'Sample record', '2027-02-01')
on conflict (id) do nothing;

-- ------------------------------------------------------- vaccination schedule
insert into public.vaccination_schedule (id, animal_id, vaccine_name, due_date, status, record_id) values
  ('f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'FMD vaccine', '2026-12-01', 'overdue', null),
  ('f0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'HS vaccine', '2026-12-20', 'due', null),
  ('f0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 'FMD vaccine', '2026-12-10', 'due', null),
  ('f0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'Deworming', '2026-12-15', 'due', null),
  ('f0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000003', 'PPR vaccine', '2027-08-10', 'done', 'b0000000-0000-0000-0000-000000000004'),
  ('f0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000005', 'BQ vaccine', '2026-12-08', 'due', null),
  ('f0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000004', 'Enterotoxemia vaccine', '2026-12-05', 'overdue', null),
  ('f0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000006', 'Deworming', '2026-12-25', 'due', null)
on conflict (id) do nothing;

-- ------------------------------------------------------------- milk records
insert into public.milk_records (animal_id, record_date, morning_litres, evening_litres) values
  ('a0000000-0000-0000-0000-000000000001', '2026-12-03', 8, 7),
  ('a0000000-0000-0000-0000-000000000001', '2026-12-04', 8, 7),
  ('a0000000-0000-0000-0000-000000000001', '2026-12-05', 9, 7),
  ('a0000000-0000-0000-0000-000000000001', '2026-12-06', 8, 8),
  ('a0000000-0000-0000-0000-000000000001', '2026-12-07', 8, 7),
  ('a0000000-0000-0000-0000-000000000002', '2026-12-03', 10, 9),
  ('a0000000-0000-0000-0000-000000000002', '2026-12-04', 10, 9),
  ('a0000000-0000-0000-0000-000000000002', '2026-12-05', 9, 9),
  ('a0000000-0000-0000-0000-000000000002', '2026-12-06', 10, 8),
  ('a0000000-0000-0000-0000-000000000002', '2026-12-07', 6, 5)
on conflict (animal_id, record_date) do nothing;

-- ---------------------------------------------------------- breeding records
insert into public.breeding_records (id, animal_id, event_type, event_date, expected_calving_date, notes) values
  ('10000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'insemination', '2026-03-01', '2026-12-09', 'Sample record — calving due soon'),
  ('10000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 'heat', '2026-11-28', null, 'Sample record')
on conflict (id) do nothing;

-- -------------------------------------------------------------- transactions
insert into public.transactions (user_id, animal_id, type, category, amount_pkr, record_date, notes) values
  ('11111111-1111-1111-1111-111111111111', null, 'expense', 'feed', 15000, '2026-12-01', 'Sample — monthly feed'),
  ('11111111-1111-1111-1111-111111111111', null, 'expense', 'medicine', 2500, '2026-12-02', 'Sample — deworming medicine'),
  ('11111111-1111-1111-1111-111111111111', null, 'income', 'milk_sale', 42000, '2026-11-30', 'Sample — November milk sale'),
  ('11111111-1111-1111-1111-111111111111', null, 'expense', 'vet', 1500, '2026-12-02', 'Sample — vet visit fee'),
  ('11111111-1111-1111-1111-111111111111', null, 'income', 'milk_sale', 8000, '2026-12-05', 'Sample — weekly milk sale'),
  ('11111111-1111-1111-1111-111111111111', null, 'expense', 'feed', 12000, '2026-12-06', 'Sample — feed');

-- ----------------------------------------------------------------- ai checks
insert into public.ai_checks (id, user_id, animal_id, symptoms_text, ai_result, urgency) values
  ('20000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000004',
   'bakri khana nahi kha rahi, bukhar hai',
   '{"matches": [{"disease_id": "d0000000-0000-0000-0000-000000000005", "name": "Peste des Petits Ruminants (PPR)", "name_urdu": "Bakri Taun", "confidence": "medium", "matched_keywords": ["fever", "eating"], "why": "Tez bukhar, khana chhor dena."}], "urgency": "urgent", "home_care": ["Beemar bakri ko foran alag karen.", "Saaf pani aur naram khuraak den."], "vet_advice": "Foran vet se rabta karen — aaj hi vet ko dikhayen.", "ai_explanation": null, "source": "kb", "disclaimer": "Ye mashwara hai, ilaaj nahi — vet se confirm karen."}',
   'urgent'),
  ('20000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-000000000001',
   'gaaye ka doodh kam ho gaya hai',
   '{"matches": [{"disease_id": "d0000000-0000-0000-0000-000000000004", "name": "Mastitis", "name_urdu": "Than ki Sozish", "confidence": "medium", "matched_keywords": ["milk"], "why": "Doodh kam hona, than par soojan."}], "urgency": "urgent", "home_care": ["Than par soojan ya garmi check karen.", "Doodh nikaal kar dekhen ke gutliyan to nahi."], "vet_advice": "Vet se confirm karwayen, khaas tor par agar halat bigre.", "ai_explanation": null, "source": "kb", "disclaimer": "Ye mashwara hai, ilaaj nahi — vet se confirm karen."}',
   'urgent')
on conflict (id) do nothing;

-- ----------------------------------------------------------- community posts
insert into public.community_posts (id, community_id, user_id, title, body) values
  ('30000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Meri gaaye ka doodh achanak kam ho gaya — kya wajah ho sakti hai?', 'Lali ka doodh 15 litre se 11 litre ho gaya hai. Khana theek kha rahi hai. Kya karun?'),
  ('30000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Sardiyon mein bakriyon ki dekh-bhaal kaise karen?', 'Sardi mein bakriyon ko kya khilana chahiye aur kya ehtiyat karni chahiye?'),
  ('30000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Multan mein acha vet kahan milega?', 'Meri gaaye ko check karwana hai, Multan mein koi acha vet bata den.'),
  ('30000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'FMD vaccine Multan mein kahan se lagwayen?', 'FMD vaccine ki date aa gayi hai, Multan mein kahan se lagwayen?'),
  ('30000000-0000-0000-0000-000000000005', 'c0000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'Lahore mein Beetal bakri ki qeemat kya chal rahi hai?', 'Beetal bakri leni hai, Lahore mandi mein aaj kal kya rate hai?'),
  ('30000000-0000-0000-0000-000000000006', 'c0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Deworming kitne arse baad karwani chahiye?', 'Gaaye aur bakri ki deworming kab aur kitne arse baad karni chahiye?')
on conflict (id) do nothing;

insert into public.community_replies (id, post_id, user_id, body) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'Pehle than check karen — soojan ya garmi ho to mastitis ho sakti hai. Vet se confirm karwayen, dawaai ki khuraak vet batayega.'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Meri gaaye ke sath bhi aisa hua tha, khuraak mein wanda barhane se farq para.'),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Raat ko bakriyon ko band jagah par rakhen aur subah dhoop mein nikaalen.'),
  ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000003', '44444444-4444-4444-4444-444444444444', 'Main Multan mein clinic chalati hoon — ap visit book kar sakte hain.'),
  ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000006', '55555555-5555-5555-5555-555555555555', 'Aam tor par har 3 mahine deworming karwate hain — vet se apne janwar ke hisaab se confirm kar len.'),
  ('40000000-0000-0000-0000-000000000006', '30000000-0000-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'Livestock department se bhi vaccine lagti hai, wahan pata kar len.')
on conflict (id) do nothing;

insert into public.community_likes (post_id, user_id) values
  ('30000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222'),
  ('30000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333'),
  ('30000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111'),
  ('30000000-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222222222')
on conflict (post_id, user_id) do nothing;

-- -------------------------------------------------------- marketplace listings
insert into public.marketplace_listings (id, seller_id, animal_type, breed, age_years, gender, price_pkr, city, description, photo_url, status, expires_at) values
  ('50000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'goat', 'Beetal', 2, 'female', 55000, 'Multan', 'Sehatmand Beetal bakri, doodh dene wali. Sample listing.', null, 'available', now() + interval '30 days'),
  ('50000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'cow', 'Sahiwal', 3, 'female', 195000, 'Multan', 'Sahiwal gaaye, achi doodh dene wali. Sample listing.', null, 'available', now() + interval '30 days'),
  ('50000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'goat', 'Teddy', 1, 'male', 32000, 'Lahore', 'Teddy bakra, qurbani ke liye behtareen. Sample listing.', null, 'available', now() + interval '30 days'),
  ('50000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'buffalo', 'Nili-Ravi', 4, 'female', 280000, 'Multan', 'Nili-Ravi bhains, zyada doodh. Sample listing.', null, 'available', now() + interval '30 days'),
  ('50000000-0000-0000-0000-000000000005', '33333333-3333-3333-3333-333333333333', 'sheep', 'Kajli', 2, 'male', 42000, 'Multan', 'Kajli bher, sehatmand. Sample listing — SOLD.', null, 'sold', now() + interval '30 days')
on conflict (id) do nothing;

-- -------------------------------------------------------------- vet bookings
insert into public.vet_bookings (id, vet_id, farmer_id, animal_id, visit_date, status, notes) values
  ('60000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-000000000001', '2026-12-08', 'requested', 'Sample booking — Lali ka check-up'),
  ('60000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'a0000000-0000-0000-0000-000000000003', '2026-12-05', 'confirmed', 'Sample booking — Chanda ka check-up')
on conflict (id) do nothing;
