"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { SehatTip } from "@/lib/tips";
import TipCard from "@/components/tips/TipCard";

export default function SavedTipsPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [tips, setTips] = useState<SehatTip[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const { data: bookmarkRows, error: bmError } = await supabase
        .from("tip_bookmarks")
        .select("tip_id")
        .eq("user_id", me)
        .order("created_at", { ascending: false });
      if (bmError) {
        if (mounted) {
          setError("Saved tips load nahi ho sakin, dobara koshish karen.");
          setLoading(false);
        }
        return;
      }
      const ids = (bookmarkRows ?? []).map((b: { tip_id: string }) => b.tip_id);
      if (ids.length === 0) {
        if (mounted) setLoading(false);
        return;
      }
      // Approved only: a rejected or removed tip no longer opens.
      const { data: tipRows, error: tipError } = await supabase
        .from("sehat_tips")
        .select(
          "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url)"
        )
        .in("id", ids)
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      if (tipError) {
        if (mounted) {
          setError("Saved tips load nahi ho sakin, dobara koshish karen.");
          setLoading(false);
        }
        return;
      }
      const rows = (tipRows ?? []) as unknown as SehatTip[];
      const { data: vetRows } = await supabase
        .from("vets")
        .select("user_id")
        .eq("is_verified", true);
      const vetIds = new Set(
        (vetRows ?? []).map((v: { user_id: string | null }) => v.user_id).filter(Boolean) as string[]
      );
      const { data: likeRows } = await supabase
        .from("tip_likes")
        .select("tip_id, user_id")
        .in("tip_id", ids);
      const likeCounts = new Map<string, number>();
      const likedByMe = new Set<string>();
      for (const row of (likeRows ?? []) as { tip_id: string; user_id: string }[]) {
        likeCounts.set(row.tip_id, (likeCounts.get(row.tip_id) ?? 0) + 1);
        if (row.user_id === me) likedByMe.add(row.tip_id);
      }
      const { data: commentRows } = await supabase
        .from("tip_comments")
        .select("tip_id")
        .in("tip_id", ids);
      const commentCounts = new Map<string, number>();
      for (const row of (commentRows ?? []) as { tip_id: string }[]) {
        commentCounts.set(row.tip_id, (commentCounts.get(row.tip_id) ?? 0) + 1);
      }
      const { data: followRows } = await supabase
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", me);
      if (mounted) {
        setFollowingIds(
          new Set((followRows ?? []).map((f: { following_id: string }) => f.following_id))
        );
        setTips(
          rows.map((t) => ({
            ...t,
            like_count: likeCounts.get(t.id) ?? 0,
            comment_count: commentCounts.get(t.id) ?? 0,
            liked_by_me: likedByMe.has(t.id),
            saved_by_me: true,
            is_vet_verified: vetIds.has(t.creator_id),
          }))
        );
        setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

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
          <h1 className="text-xl font-bold text-[#1B4332]">Saved Tips</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Saved tips dekhne ke liye sign in karen.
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
        <h1 className="text-2xl font-bold text-[#1B4332]">Saved Tips</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Apki save ki hui tips, baad mein dekhne ke liye.
        </p>
        {error ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#B91C1C]">
            {error}
          </p>
        ) : tips.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#57534E]">
            Abhi koi tip nahi hai.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tips.map((tip) => (
              <TipCard
                key={tip.id}
                tip={tip}
                currentUserId={userId}
                initialFollowing={followingIds.has(tip.creator_id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
