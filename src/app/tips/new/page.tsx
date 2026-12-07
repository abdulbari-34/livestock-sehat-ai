"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPES, PUNJAB_CITIES } from "@/lib/constants";
import type { AnimalType } from "@/lib/types";
import {
  ACCEPTED_VIDEO_EXTENSIONS,
  ACCEPTED_VIDEO_TYPES,
  MAX_TIP_VIDEO_BYTES,
  TIP_CATEGORIES,
  TIP_DESCRIPTION_MAX,
  TIP_TITLE_MAX,
  TIPS_VIDEO_BUCKET,
  type TipCategory,
} from "@/lib/tips";

const inputCls =
  "w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]";

function fileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? (parts[parts.length - 1] ?? "").toLowerCase() : "";
}

// Best-effort thumbnail: capture the first video frame to a canvas and
// upload it as <user_id>/<tip_id>-thumb.jpg. Returns the public URL or
// null on any failure; a failed thumbnail never blocks the tip.
async function makeThumbnail(
  userId: string,
  tipId: string,
  file: File
): Promise<string | null> {
  try {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("video load failed"));
      window.setTimeout(() => reject(new Error("thumbnail timeout")), 15000);
    });
    // First frame: seek slightly in so the frame is not blank.
    try {
      video.currentTime = Math.min(0.1, (video.duration || 1) / 2);
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        window.setTimeout(() => resolve(), 3000);
      });
    } catch {
      // Keep the loaded frame if seeking fails.
    }
    const canvas = document.createElement("canvas");
    const width = video.videoWidth || 360;
    const height = video.videoHeight || 640;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      URL.revokeObjectURL(objectUrl);
      return null;
    }
    ctx.drawImage(video, 0, 0, width, height);
    URL.revokeObjectURL(objectUrl);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.8)
    );
    if (!blob) return null;
    const thumbPath = `${userId}/${tipId}-thumb.jpg`;
    const { error } = await supabase.storage
      .from(TIPS_VIDEO_BUCKET)
      .upload(thumbPath, blob, { contentType: "image/jpeg", upsert: true });
    if (error) return null;
    return supabase.storage.from(TIPS_VIDEO_BUCKET).getPublicUrl(thumbPath).data
      .publicUrl;
  } catch {
    return null;
  }
}

export default function UploadTipPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [defaultCity, setDefaultCity] = useState(PUNJAB_CITIES[0]);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TipCategory | "">("");
  const [animalTypes, setAnimalTypes] = useState<AnimalType[]>([]);
  const [city, setCity] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadMe() {
      const { data } = await supabase.auth.getSession();
      const me = data.session?.user.id ?? null;
      if (!mounted) return;
      setUserId(me);
      setCheckedSession(true);
      if (me) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("city")
          .eq("id", me)
          .single();
        const profileCity = (profile as { city: string | null } | null)?.city;
        if (profileCity) {
          setDefaultCity(profileCity);
          setCity(profileCity);
        } else {
          setCity(PUNJAB_CITIES[0]);
        }
      }
    }
    void loadMe();
    return () => {
      mounted = false;
    };
  }, []);

  function onFileChange(selected: File | null) {
    setError(null);
    setFile(null);
    if (!selected) return;
    const ext = fileExtension(selected.name);
    const typeOk =
      ACCEPTED_VIDEO_TYPES.includes(selected.type) ||
      ACCEPTED_VIDEO_EXTENSIONS.includes(ext);
    if (!typeOk) {
      setError(
        "Sirf video file upload karen (mp4, webm ya mov). Ye file video nahi lagti."
      );
      return;
    }
    if (selected.size > MAX_TIP_VIDEO_BYTES) {
      setError("Video 500 MB se zyada hai, chhoti video upload karen.");
      return;
    }
    setFile(selected);
  }

  function toggleAnimal(type: AnimalType) {
    setAnimalTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  }

  async function submit() {
    setError(null);
    setUploadNote(null);
    if (!userId) {
      setError("Tip upload karne ke liye sign in karen.");
      return;
    }
    if (!file) {
      setError("Pehle video file chunen.");
      return;
    }
    if (!title.trim()) {
      setError("Title likhen.");
      return;
    }
    if (title.trim().length > TIP_TITLE_MAX) {
      setError(`Title ${TIP_TITLE_MAX} characters se zyada nahi ho sakta.`);
      return;
    }
    if (!description.trim()) {
      setError("Description likhen.");
      return;
    }
    if (description.trim().length > TIP_DESCRIPTION_MAX) {
      setError(
        `Description ${TIP_DESCRIPTION_MAX} characters se zyada nahi ho sakti.`
      );
      return;
    }
    if (!category) {
      setError("Category chunen.");
      return;
    }
    if (animalTypes.length === 0) {
      setError("Kam se kam ek janwar chunen.");
      return;
    }
    if (!city) {
      setError("Sheher chunen.");
      return;
    }

    setUploading(true);
    const tipId = crypto.randomUUID();
    const ext = fileExtension(file.name) || "mp4";
    const videoPath = `${userId}/${tipId}.${ext}`;

    // 1. Upload the video first. No duration limit, only the 500 MB cap.
    setUploadNote("Video upload ho rahi hai, rukiye...");
    const { error: uploadError } = await supabase.storage
      .from(TIPS_VIDEO_BUCKET)
      .upload(videoPath, file, {
        contentType: file.type || "video/mp4",
        upsert: false,
      });
    if (uploadError) {
      setUploading(false);
      if (
        uploadError.message.toLowerCase().includes("bucket") ||
        uploadError.message.toLowerCase().includes("not found")
      ) {
        setError(
          "Video bucket abhi set nahi hua (sehat-tips-videos). Admin bucket banaye to upload kaam karega."
        );
      } else {
        setError(`Video upload nahi ho saki: ${uploadError.message}`);
      }
      return;
    }
    const videoUrl = supabase.storage
      .from(TIPS_VIDEO_BUCKET)
      .getPublicUrl(videoPath).data.publicUrl;

    // 2. Best-effort thumbnail from the first frame.
    setUploadNote("Thumbnail ban rahi hai...");
    const thumbnailUrl = await makeThumbnail(userId, tipId, file);

    // 3. Create the tip row as pending. If this fails, remove the file so
    // no orphan video stays in storage.
    setUploadNote("Tip save ho rahi hai...");
    const { error: insertError } = await supabase.from("sehat_tips").insert({
      id: tipId,
      creator_id: userId,
      title: title.trim(),
      description: description.trim(),
      category,
      animal_types: animalTypes,
      city,
      video_url: videoUrl,
      thumbnail_url: thumbnailUrl,
      video_duration_seconds: null,
      video_size_bytes: file.size,
      language: "roman_urdu",
      status: "pending",
      rejection_reason: null,
      is_official: false,
      is_tip_of_day: false,
      tip_date: null,
      views_count: 0,
      approved_at: null,
    });
    if (insertError) {
      await supabase.storage.from(TIPS_VIDEO_BUCKET).remove([videoPath]);
      if (thumbnailUrl) {
        await supabase.storage
          .from(TIPS_VIDEO_BUCKET)
          .remove([`${userId}/${tipId}-thumb.jpg`]);
      }
      setUploading(false);
      setError(`Tip save nahi ho saki: ${insertError.message}`);
      return;
    }

    setUploading(false);
    setDone(true);
  }

  if (!checkedSession) {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <p className="text-sm text-[#57534E]">Load ho raha hai...</p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <div className="mx-auto max-w-xl rounded-2xl border border-[#E7E5E4] bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#1B4332]">Tip Upload Karen</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Tip upload karne ke liye pehle sign in karen.
          </p>
          <Link
            href="/auth"
            className="mt-4 inline-block rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-white"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <div className="mx-auto max-w-xl rounded-2xl border border-[#E7E5E4] bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#1B4332]">
            Tip mil gayi, shukriya
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Apki tip pending review hai, admin approve karega to ye feed mein
            nazar aayegi. Ap apni tip ka status Meri Tips page par dekh sakte
            hain.
          </p>
          <Link
            href="/tips/my"
            className="mt-4 inline-block rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-white"
          >
            Meri Tips dekhen
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
      <div className="mx-auto max-w-xl rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-xl font-bold text-[#1B4332]">Tip Upload Karen</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Apni video tip share karen. Video ki koi time limit nahi hai, chhoti
          ya lambi dono chalengi. Sirf livestock ke bare mein tip honi chahiye.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold text-[#1C1917]">
              Video (mp4, webm ya mov, max 500 MB)
            </label>
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
              className={inputCls}
            />
            {file ? (
              <p className="mt-1 text-xs text-[#57534E]">
                {file.name} ({(file.size / (1024 * 1024)).toFixed(1)} MB)
              </p>
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-[#1C1917]">
              Title (max {TIP_TITLE_MAX} characters)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={TIP_TITLE_MAX}
              placeholder="Misal: Saaf shed, sehatmand bakri"
              className={inputCls}
            />
            <p className="mt-1 text-xs text-[#57534E]">
              {title.length}/{TIP_TITLE_MAX}
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-[#1C1917]">
              Description (max {TIP_DESCRIPTION_MAX} characters)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={TIP_DESCRIPTION_MAX}
              placeholder="Tip ke bare mein mukhtasar likhen..."
              className={inputCls}
            />
            <p className="mt-1 text-xs text-[#57534E]">
              {description.length}/{TIP_DESCRIPTION_MAX}
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-[#1C1917]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TipCategory | "")}
              className={inputCls}
            >
              <option value="">Category chunen</option>
              {TIP_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="mb-1 text-sm font-semibold text-[#1C1917]">
              Janwar (kam se kam ek)
            </legend>
            <div className="flex flex-wrap gap-2">
              {ANIMAL_TYPES.map((a) => {
                const active = animalTypes.includes(a.value);
                return (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => toggleAnimal(a.value)}
                    aria-pressed={active}
                    className={
                      active
                        ? "rounded-full bg-[#1B4332] px-3 py-1.5 text-sm font-semibold text-white"
                        : "rounded-full border border-[#E7E5E4] bg-white px-3 py-1.5 text-sm font-semibold text-[#57534E]"
                    }
                  >
                    {a.label_urdu} ({a.label})
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label className="mb-1 block text-sm font-semibold text-[#1C1917]">
              Sheher (apke profile se: {defaultCity})
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputCls}
            >
              {PUNJAB_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {uploadNote && uploading ? (
            <p className="text-sm text-[#2D6A4F]">{uploadNote}</p>
          ) : null}
          {error ? <p className="text-sm text-[#B91C1C]">{error}</p> : null}

          <button
            type="button"
            onClick={submit}
            disabled={uploading}
            className="w-full rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {uploading ? "Upload ho rahi hai..." : "Tip Submit Karen"}
          </button>
          <p className="text-xs text-[#57534E]">
            Submit karne ke baad tip admin review mein jayegi. Dawaai ki dose
            ya ghalat mashwara wali tips approve nahi hongi.
          </p>
        </div>
      </div>
    </div>
  );
}
