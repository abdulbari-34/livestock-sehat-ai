"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { SehatTip, TipStatus } from "@/lib/tips";
import {
  TIP_STATUS_LABELS,
  TIPS_VIDEO_BUCKET,
  animalLabels,
  categoryLabel,
  formatCount,
} from "@/lib/tips";

const STATUS_BADGE: Record<TipStatus, string> = {
  pending: "bg-[#B45309] text-white",
  approved: "bg-[#16A34A] text-white",
  rejected: "bg-[#B91C1C] text-white",
};

function storagePathFromUrl(url: string | null, bucket: string): string | null {
  if (!url) return null;
  const marker = `/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length).split("?")[0];
}

export default function MyTipsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [tips, setTips] = useState<SehatTip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data } = await supabase.auth.getSession();
      const me = data.session?.user.id ?? null;
      if (!mounted) return;
      setUserId(me);
      setCheckedSession(true);
      if (!me) {
        setLoading(false);
        return;
      }
      const { data: rows, error: fetchError } = await supabase
        .from("sehat_tips")
        .select(
          "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at"
        )
        .eq("creator_id", me)
        .order("created_at", { ascending: false });
      if (!mounted) return;
      if (fetchError) {
        setError("Apki tips load nahi ho sakin, dobara koshish karen.");
      } else {
        setTips((rows ?? []) as unknown as SehatTip[]);
      }
      setLoading(false);
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  async function deletePendingTip(tip: SehatTip) {
    if (tip.status !== "pending") return;
    if (
      !window.confirm(
        "Ye pending tip delete kar den? Video bhi delete ho jayegi."
      )
    ) {
      return;
    }
    setDeletingId(tip.id);
    setError(null);
    const { error: delError } = await supabase
      .from("sehat_tips")
      .delete()
      .eq("id", tip.id)
      .eq("creator_id", userId);
    if (delError) {
      setError("Tip delete nahi ho saki, dobara koshish karen.");
      setDeletingId(null);
      return;
    }
    // Remove the video file and thumbnail from storage too.
    const paths: string[] = [];
    const videoPath = storagePathFromUrl(tip.video_url, TIPS_VIDEO_BUCKET);
    if (videoPath) paths.push(videoPath);
    const thumbPath = storagePathFromUrl(tip.thumbnail_url, TIPS_VIDEO_BUCKET);
    if (thumbPath) paths.push(thumbPath);
    if (paths.length > 0) {
      await supabase.storage.from(TIPS_VIDEO_BUCKET).remove(paths);
    }
    setTips((prev) => prev.filter((t) => t.id !== tip.id));
    setDeletingId(null);
  }

  if (!checkedSession || loading) {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <p className="text-sm text-[#57534E]">Load ho raha hai...</p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#E7E5E4] bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#1B4332]">Meri Tips</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Apni tips dekhne ke liye sign in karen.
          </p>
          <Link
            href="/auth"
            className="mt-4 inline-block rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1B4332]">Meri Tips</h1>
            <p className="mt-1 text-sm text-[#57534E]">
              Apki upload ki hui tips, har status ke sath.
            </p>
          </div>
          <Link
            href="/tips/new"
            className="rounded-xl bg-[#16A34A] px-3 py-2 text-sm font-semibold text-white"
          >
            Tip Upload Karen
          </Link>
        </div>

        {error ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#B91C1C]">
            {error}
          </p>
        ) : null}

        {tips.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#57534E]">
            Abhi koi tip nahi hai. Apni pehli tip upload karen.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tips.map((tip) => (
              <article
                key={tip.id}
                className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm"
              >
                {tip.video_url ? (
                  <div className="w-full bg-black">
                    <video
                      src={tip.video_url}
                      poster={tip.thumbnail_url ?? undefined}
                      muted
                      playsInline
                      preload="metadata"
                      controls
                      className="aspect-[9/16] w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[9/16] w-full items-center justify-center bg-[#EAF4EC] px-6 text-center text-sm text-[#57534E]">
                    Is tip ki video abhi available nahi hai.
                  </div>
                )}
                <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#1B4332]">
                      {tip.title}
                    </h2>
                    <p className="mt-1 text-sm text-[#57534E]">
                      {tip.description}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_BADGE[tip.status]}`}
                  >
                    {TIP_STATUS_LABELS[tip.status]}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#EAF4EC] px-2.5 py-1 text-xs font-semibold text-[#2D6A4F]">
                    {categoryLabel(tip.category)}
                  </span>
                  {animalLabels(tip.animal_types).map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E]"
                    >
                      {label}
                    </span>
                  ))}
                  <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs text-[#57534E]">
                    {formatCount(tip.views_count)} views
                  </span>
                </div>
                {tip.status === "rejected" && tip.rejection_reason ? (
                  <p className="mt-2 rounded-xl bg-[#FAF9F6] px-3 py-2 text-sm text-[#B91C1C]">
                    Reject ki wajah: {tip.rejection_reason}
                  </p>
                ) : null}
                {tip.status === "pending" ? (
                  <p className="mt-2 text-xs text-[#57534E]">
                    Pending review hai, admin approve karega to feed mein
                    aayegi.
                  </p>
                ) : null}
                <div className="mt-3 flex gap-2">
                  <Link
                    href={`/tips/${tip.id}`}
                    className="rounded-xl border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F]"
                  >
                    Dekhen
                  </Link>
                  {tip.status === "pending" ? (
                    <button
                      type="button"
                      onClick={() => deletePendingTip(tip)}
                      disabled={deletingId === tip.id}
                      className="rounded-xl border border-[#B91C1C] bg-white px-3 py-1.5 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
                    >
                      {deletingId === tip.id ? "Delete ho rahi hai..." : "Delete karen"}
                    </button>
                  ) : null}
                </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
