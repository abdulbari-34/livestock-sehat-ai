"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPES, PUNJAB_CITIES } from "@/lib/constants";
import type { AnimalType, Gender } from "@/lib/types";
import VoiceInput from "@/components/voice/VoiceInput";
import { ensureProfile } from "@/lib/profile";
import {
  uploadListingPhoto,
  validateListingPhoto,
} from "@/lib/marketplace-photos";

export const dynamic = "force-dynamic";

export default function NewListingPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [animalType, setAnimalType] = useState<AnimalType>("goat");
  const [breed, setBreed] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [gender, setGender] = useState<Gender>("female");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState(PUNJAB_CITIES[0]);
  const [description, setDescription] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onPhotoPicked(file: File | undefined) {
    if (!file) return;
    const bad = validateListingPhoto(file);
    if (bad) {
      setError(bad);
      return;
    }
    setError(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoUrl("");
  }

  function removePhoto() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview(null);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user.id ?? null);
      setCheckingAuth(false);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    const priceNum = Number(price);
    if (!price || Number.isNaN(priceNum) || priceNum <= 0) {
      setError("Price Rs mein 0 se zyada honi chahiye.");
      return;
    }
    const hasPhoto = photoFile !== null || photoUrl.trim().startsWith("http");
    if (!hasPhoto) {
      setError("Janwar ki photo zaroori hai — photo upload karen ya link likhen.");
      return;
    }
    const ageNum = Number(ageYears);
    if (ageYears.trim() !== "" && (Number.isNaN(ageNum) || ageNum < 0)) {
      setError("Age saal mein 0 ya zyada honi chahiye.");
      return;
    }
    if (!city) {
      setError("City zaroori hai.");
      return;
    }

    setSubmitting(true);
    setError(null);

    // seller_id references profiles(id), not auth.users — a signed-in user
    // with no profile row hits a foreign-key error on insert. Make sure
    // the row exists first (creates it from sign-up metadata if missing).
    const profile = await ensureProfile();
    if ("error" in profile) {
      setError(profile.error);
      setSubmitting(false);
      return;
    }

    // Upload the picked photo first; the listing stores its public URL.
    let finalPhotoUrl = photoUrl.trim();
    let uploadedPath: string | null = null;
    if (photoFile) {
      setUploadingPhoto(true);
      const uploaded = await uploadListingPhoto(photoFile, profile.userId);
      setUploadingPhoto(false);
      if ("error" in uploaded) {
        setError(uploaded.error);
        setSubmitting(false);
        return;
      }
      finalPhotoUrl = uploaded.url;
      uploadedPath = uploaded.path;
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error: insError } = await supabase
      .from("marketplace_listings")
      .insert({
        seller_id: profile.userId,
        animal_type: animalType,
        breed: breed.trim() || null,
        age_years: ageYears.trim() === "" ? 0 : ageNum,
        gender,
        price_pkr: priceNum,
        city,
        description: description.trim() || null,
        photo_url: finalPhotoUrl,
        status: "available",
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (insError) {
      // Listing nahi bani to orphan photo storage mein na chhore.
      if (uploadedPath) {
        await supabase.storage
          .from("marketplace-photos")
          .remove([uploadedPath]);
      }
      setError(insError.message);
      setSubmitting(false);
      return;
    }
    router.push(`/marketplace/${(data as { id: string }).id}`);
  }

  if (checkingAuth) {
    return <p className="py-10 text-center text-[#57534E]">Loading...</p>;
  }

  if (!userId) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold text-[#111827]">Create Listing</h1>
        <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-[#111827]">
          Listing banane ke liye sign in karen.{" "}
          <Link href="/auth" className="font-semibold underline">
            Sign in karen
          </Link>
        </p>
        <Link href="/marketplace" className="font-semibold text-brand-700">
          &larr; Back to marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/marketplace" className="text-sm font-semibold text-brand-700">
          &larr; Back to marketplace
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-[#111827]">Create Listing</h1>
        <p className="mt-1 text-[#57534E]">
          Apna janwar bechen — photo, price aur city saaf likhen. Listing 30 din ke
          liye live rahegi.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
      >
        {error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        <label className="block text-sm font-semibold text-stone-700">
          Animal type
          <select
            value={animalType}
            onChange={(e) => setAnimalType(e.target.value as AnimalType)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
          >
            {ANIMAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label} ({t.label_urdu})
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-semibold text-stone-700">
          Breed
          <input
            type="text"
            value={breed}
            onChange={(e) => setBreed(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="e.g. Sahiwal, Beetal"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-stone-700">
            Age (saal)
            <input
              type="number"
              min={0}
              value={ageYears}
              onChange={(e) => setAgeYears(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
              placeholder="e.g. 2"
            />
          </label>
          <label className="block text-sm font-semibold text-stone-700">
            Gender
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender)}
              className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            >
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </label>
        </div>

        <label className="block text-sm font-semibold text-stone-700">
          Price (Rs) *
          <input
            type="number"
            min={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="e.g. 150000"
          />
        </label>

        <label className="block text-sm font-semibold text-stone-700">
          City
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
          >
            {PUNJAB_CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <div>
          <span className="block text-sm font-semibold text-stone-700">
            Janwar ki photo *
          </span>
          {photoPreview ? (
            <div className="mt-1 flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Listing photo preview"
                className="h-28 w-28 rounded-xl border border-[#D6D3D1] object-cover"
              />
              <button
                type="button"
                onClick={removePhoto}
                className="rounded-full border border-[#B91C1C] px-3 py-1 text-sm font-semibold text-[#B91C1C]"
              >
                Photo hatayen
              </button>
            </div>
          ) : (
            <label className="mt-1 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-[#16A34A] bg-[#F0FDF4] px-3 py-6 text-center text-sm font-semibold text-[#166534]">
              Photo upload karen (gallery ya camera se)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => onPhotoPicked(e.target.files?.[0])}
              />
            </label>
          )}
          <p className="mt-1 text-xs text-[#57534E]">
            JPG, PNG ya WebP — 5 MB tak. Ya neeche photo ka link likhen.
          </p>
          <input
            type="url"
            value={photoUrl}
            onChange={(e) => {
              setPhotoUrl(e.target.value);
              if (e.target.value.trim() && photoFile) removePhoto();
            }}
            className="mt-2 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="https://... (photo ka link — optional)"
          />
        </div>

        <label className="block text-sm font-semibold text-stone-700">
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="Janwar ki sehat, doodh, ya khaas baat likhen..."
          />
        </label>
        <div>
          <VoiceInput
            onResult={(spoken) =>
              setDescription((prev) => (prev ? `${prev} ${spoken}` : spoken))
            }
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {submitting
            ? uploadingPhoto
              ? "Photo upload ho rahi hai..."
              : "Publishing..."
            : "Publish listing"}
        </button>
      </form>
    </div>
  );
}
