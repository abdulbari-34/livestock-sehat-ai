"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { SehatTip } from "@/lib/tips";
import { TIP_DISCLAIMER, animalLabels, categoryLabel, formatCount } from "@/lib/tips";
import TipDetailClient from "./TipDetailClient";
import TipReportButton from "./TipReportButton";

// Shown when the public (approved-only) fetch found nothing. Re-checks with
// the signed-in browser session: the tip's creator or an admin may still
// view a pending/rejected tip. Anyone else only ever sees the not-found
// message below, never the tip content.
export default function TipDetailGate({ tipId }: { tipId: string }) {
  const [state, setState] = useState<"checking" | "denied" | "allowed">("checking");
  const [tip, setTip] = useState<SehatTip | null>(null);
  const [comments, setComments] = useState<
    import("@/lib/tips").TipComment[]
  >([]);
  const [likeCount, setLikeCount] = useState(0);
  const [commentCount, setCommentCount] = useState(0);
  const [isVetVerified, setIsVetVerified] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function check() {
      const { data: sessionData } = await supabase.auth.getSession();
      const me = sessionData.session?.user.id;
      if (!me) {
        if (mounted) setState("denied");
        return;
      }
      const { data: tipRow } = await supabase
        .from("sehat_tips")
        .select(
          "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url, bio)"
        )
        .eq("id", tipId)
        .single();
      // RLS returns nothing unless this user is the creator or an admin.
      if (!mounted) return;
      if (!tipRow) {
        setState("denied");
        return;
      }
      const loaded = tipRow as unknown as SehatTip;
      setTip(loaded);
      const [{ count: likes }, { count: commentsTotal }] = await Promise.all([
        supabase.from("tip_likes").select("id", { count: "exact", head: true }).eq("tip_id", tipId),
        supabase.from("tip_comments").select("id", { count: "exact", head: true }).eq("tip_id", tipId),
      ]);
      if (!mounted) return;
      setLikeCount(likes ?? 0);
      setCommentCount(commentsTotal ?? 0);
      const { data: vetRows } = await supabase
        .from("vets")
        .select("id")
        .eq("user_id", loaded.creator_id)
        .eq("is_verified", true)
        .limit(1);
      if (!mounted) return;
      setIsVetVerified((vetRows ?? []).length > 0);
      const { data: commentRows } = await supabase
        .from("tip_comments")
        .select(
          "id, tip_id, user_id, parent_id, body, created_at, profiles:profiles(id, name, city, role, avatar_url)"
        )
        .eq("tip_id", tipId)
        .is("parent_id", null)
        .order("created_at", { ascending: false });
      if (!mounted) return;
      const top = (commentRows ?? []) as unknown as import("@/lib/tips").TipComment[];
      const { data: replyRows } = await supabase
        .from("tip_comments")
        .select(
          "id, tip_id, user_id, parent_id, body, created_at, profiles:profiles(id, name, city, role, avatar_url)"
        )
        .eq("tip_id", tipId)
        .not("parent_id", "is", null)
        .order("created_at", { ascending: true });
      if (!mounted) return;
      const replies = (replyRows ?? []) as unknown as import("@/lib/tips").TipComment[];
      setComments(
        top.map((c) => ({
          ...c,
          replies: replies.filter((r) => r.parent_id === c.id),
        }))
      );
      setState("allowed");
    }
    void check();
    return () => {
      mounted = false;
    };
  }, [tipId]);

  if (state === "checking") {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <p className="text-sm text-[#57534E]">Tip load ho rahi hai...</p>
      </div>
    );
  }

  if (state === "denied" || !tip) {
    return (
      <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#E7E5E4] bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-bold text-[#1B4332]">
            Ye tip hata di gayi hai
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Ye tip ab available nahi hai, ya abhi admin review mein hai.
          </p>
          <Link
            href="/tips"
            className="mt-4 inline-block rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-white"
          >
            Sehat Tips feed par wapas
          </Link>
        </div>
      </div>
    );
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${tip.title} https://livestock.abdulbari.online/tips/${tip.id}`
  )}`;

  return (
    <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/tips" className="text-sm font-semibold text-[#2D6A4F]">
          Wapas Sehat Tips par
        </Link>
        {tip.status === "pending" ? (
          <p className="rounded-xl border border-[#B45309] bg-white px-3 py-2 text-sm font-semibold text-[#B45309]">
            Ye tip abhi pending review hai, sirf ap dekh sakte hain.
          </p>
        ) : null}
        {tip.status === "rejected" ? (
          <p className="rounded-xl border border-[#B91C1C] bg-white px-3 py-2 text-sm text-[#B91C1C]">
            Ye tip reject ho gayi hai
            {tip.rejection_reason ? `: ${tip.rejection_reason}` : ""}. Sirf ap
            dekh sakte hain.
          </p>
        ) : null}

        <div className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm">
          {tip.video_url ? (
            <div className="mx-auto w-full max-w-[480px] bg-black">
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
          ) : null}
          <div className="space-y-3 p-4 sm:p-5">
            <h1 className="text-xl font-bold text-[#1B4332]">{tip.title}</h1>
            <p className="text-sm text-[#57534E]">{tip.description}</p>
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
              <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs text-[#57534E]">
                {formatCount(tip.views_count)} views
              </span>
            </div>
            <p className="rounded-xl bg-[#EAF4EC] px-3 py-2 text-sm font-semibold text-[#1B4332]">
              {TIP_DISCLAIMER}
            </p>
            <div className="flex flex-wrap items-center gap-3 border-t border-[#E7E5E4] pt-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F]"
              >
                WhatsApp par share karen
              </a>
              <TipReportButton tipId={tip.id} />
            </div>
          </div>
        </div>

        <TipDetailClient
          tip={tip}
          comments={comments}
          likeCount={likeCount}
          commentCount={commentCount}
          isVetVerified={isVetVerified}
        />
      </div>
    </div>
  );
}
