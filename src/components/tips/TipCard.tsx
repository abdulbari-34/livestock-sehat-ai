"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { SehatTip } from "@/lib/tips";
import {
  TIP_REPORT_REASONS,
  animalLabels,
  categoryLabel,
  formatCount,
  initialsOf,
  type TipReportReason,
} from "@/lib/tips";
import FollowButton from "./FollowButton";
import LikeSaveButtons from "./LikeSaveButtons";

export function CreatorAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md";
}) {
  const sizeCls = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${sizeCls} rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      className={`${sizeCls} flex items-center justify-center rounded-full bg-[#1B4332] font-bold text-white`}
      aria-label={name}
    >
      {initialsOf(name)}
    </span>
  );
}

export function VetBadge() {
  return (
    <span className="rounded-full bg-[#EAF4EC] px-2 py-0.5 text-xs font-bold text-[#2D6A4F]">
      Vet
    </span>
  );
}

interface TipCardProps {
  tip: SehatTip;
  currentUserId: string | null;
  pinned?: boolean;
  initialFollowing?: boolean;
}

export default function TipCard({
  tip,
  currentUserId,
  pinned = false,
  initialFollowing = false,
}: TipCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<TipReportReason>("off_topic");
  const [reportDone, setReportDone] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);

  // Bonus: muted autoplay when the card scrolls into view, pause when it leaves.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            video.muted = true;
            void video.play().catch(() => undefined);
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  const tipUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/tips/${tip.id}`
      : `/tips/${tip.id}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(tipUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function submitReport() {
    if (!currentUserId) return;
    setReporting(true);
    setReportError(null);
    const { error } = await supabase.from("tip_reports").insert({
      tip_id: tip.id,
      comment_id: null,
      reporter_id: currentUserId,
      reason: reportReason,
      status: "open",
    });
    if (error) {
      setReportError("Report nahi ho saka, dobara koshish karen.");
    } else {
      setReportDone(true);
    }
    setReporting(false);
  }

  const creator = tip.profiles;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${tip.title} ${tipUrl}`
  )}`;

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm">
      {pinned ? (
        <p className="bg-[#1B4332] px-4 py-2 text-sm font-bold text-white">
          Aaj ki Tip (Tip of the Day)
        </p>
      ) : null}
      {tip.video_url ? (
        <div className="relative mx-auto w-full max-w-[420px] bg-black">
          <video
            ref={videoRef}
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
        <div className="flex aspect-[9/16] w-full max-w-[420px] items-center justify-center bg-[#EAF4EC] px-6 text-center text-sm text-[#57534E]">
          Is tip ki video abhi available nahi hai.
        </div>
      )}

      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {creator ? (
              <>
                <CreatorAvatar name={creator.name} avatarUrl={creator.avatar_url} />
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-[#1C1917]">
                    {creator.name}
                    {tip.is_vet_verified ? <VetBadge /> : null}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    {creator.city ?? tip.city}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-sm font-bold text-[#1C1917]">Farmer</p>
            )}
          </div>
          {creator ? (
            <FollowButton
              creatorId={creator.id}
              currentUserId={currentUserId}
              initialFollowing={initialFollowing}
            />
          ) : null}
        </div>

        <div>
          <Link href={`/tips/${tip.id}`}>
            <h3 className="text-base font-bold text-[#1B4332] hover:underline">
              {tip.title}
            </h3>
          </Link>
          <p className="mt-1 text-sm text-[#57534E]">{tip.description}</p>
        </div>

        <div className="flex flex-wrap gap-2">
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
          <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E]">
            {tip.city}
          </span>
          {tip.is_official ? (
            <span className="rounded-full bg-[#1B4332] px-2.5 py-1 text-xs font-semibold text-white">
              Official
            </span>
          ) : null}
          <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs text-[#57534E]">
            {formatCount(tip.views_count)} views
          </span>
        </div>

        <LikeSaveButtons
          tipId={tip.id}
          currentUserId={currentUserId}
          initialLiked={tip.liked_by_me ?? false}
          initialSaved={tip.saved_by_me ?? false}
          likeCount={tip.like_count ?? 0}
          commentCount={tip.comment_count ?? 0}
        />

        <div className="flex flex-wrap items-center gap-2 border-t border-[#E7E5E4] pt-3">
          <button
            type="button"
            onClick={copyLink}
            className="rounded-full border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F]"
          >
            {copied ? "Link copy ho gaya" : "Share (copy link)"}
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F]"
          >
            WhatsApp par share karen
          </a>
          {currentUserId ? (
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              className="rounded-full border border-[#B91C1C] bg-white px-3 py-1.5 text-sm font-semibold text-[#B91C1C]"
            >
              Report
            </button>
          ) : null}
        </div>

        {reportOpen && !reportDone ? (
          <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3">
            <label className="mb-1 block text-sm font-semibold text-[#1C1917]">
              Report ki wajah
            </label>
            <select
              value={reportReason}
              onChange={(e) =>
                setReportReason(e.target.value as TipReportReason)
              }
              className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]"
            >
              {TIP_REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={submitReport}
              disabled={reporting}
              className="mt-2 rounded-xl border border-[#B91C1C] bg-white px-4 py-2 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
            >
              {reporting ? "Rukiye..." : "Report bhejen"}
            </button>
            {reportError ? (
              <p className="mt-2 text-xs text-[#B91C1C]">{reportError}</p>
            ) : null}
          </div>
        ) : null}
        {reportDone ? (
          <p className="text-sm text-[#2D6A4F]">
            Shukriya, apki report admin ko mil gayi hai.
          </p>
        ) : null}
      </div>
    </article>
  );
}
