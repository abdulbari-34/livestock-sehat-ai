"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPES, PUNJAB_CITIES } from "@/lib/constants";
import type { AnimalType } from "@/lib/types";
import type { SehatTip, TipCategory } from "@/lib/tips";
import { TIP_CATEGORIES } from "@/lib/tips";
import TipCard from "@/components/tips/TipCard";
import VoiceInput from "@/components/voice/VoiceInput";

const chipCls = (active: boolean) =>
  active
    ? "rounded-full bg-[#16A34A] px-3 py-1.5 text-sm font-semibold text-white"
    : "rounded-full border border-[#E7E5E4] bg-white px-3 py-1.5 text-sm font-semibold text-[#57534E]";

export default function TipsFeedPage() {
  const [tips, setTips] = useState<SehatTip[]>([]);
  const [tipOfDay, setTipOfDay] = useState<SehatTip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());

  const [tab, setTab] = useState<"foryou" | "following">("foryou");
  const [animalFilter, setAnimalFilter] = useState<AnimalType | "all">("all");
  const [categoryFilter, setCategoryFilter] = useState<TipCategory | "all">("all");
  const [cityFilter, setCityFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      const { data: sessionData } = await supabase.auth.getSession();
      const me = sessionData.session?.user.id ?? null;
      if (mounted) setUserId(me);

      const { data: tipRows, error: tipError } = await supabase
        .from("sehat_tips")
        .select(
          "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url)"
        )
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(50);
      if (tipError) {
        if (mounted) {
          setError("Tips load nahi ho sakin, dobara koshish karen.");
          setLoading(false);
        }
        return;
      }
      const rows = (tipRows ?? []) as unknown as SehatTip[];

      // Tip of the Day: latest picked tip (approved, is_tip_of_day).
      const { data: todRows } = await supabase
        .from("sehat_tips")
        .select(
          "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url)"
        )
        .eq("status", "approved")
        .eq("is_tip_of_day", true)
        .order("tip_date", { ascending: false })
        .limit(1);
      const tod = ((todRows ?? []) as unknown as SehatTip[])[0] ?? null;

      // Verified vets for the Vet badge.
      const { data: vetRows } = await supabase
        .from("vets")
        .select("user_id")
        .eq("is_verified", true);
      const vetIds = new Set(
        (vetRows ?? []).map((v: { user_id: string | null }) => v.user_id).filter(Boolean) as string[]
      );

      const ids = rows.map((t) => t.id);
      let likeCounts = new Map<string, number>();
      let commentCounts = new Map<string, number>();
      let likedByMe = new Set<string>();
      let savedByMe = new Set<string>();
      let myFollowing = new Set<string>();
      if (ids.length > 0) {
        const { data: likeRows } = await supabase
          .from("tip_likes")
          .select("tip_id, user_id")
          .in("tip_id", ids);
        for (const row of (likeRows ?? []) as { tip_id: string; user_id: string }[]) {
          likeCounts.set(row.tip_id, (likeCounts.get(row.tip_id) ?? 0) + 1);
          if (me && row.user_id === me) likedByMe.add(row.tip_id);
        }
        const { data: commentRows } = await supabase
          .from("tip_comments")
          .select("tip_id")
          .in("tip_id", ids);
        for (const row of (commentRows ?? []) as { tip_id: string }[]) {
          commentCounts.set(row.tip_id, (commentCounts.get(row.tip_id) ?? 0) + 1);
        }
      }
      if (me) {
        const { data: bookmarkRows } = await supabase
          .from("tip_bookmarks")
          .select("tip_id")
          .eq("user_id", me);
        savedByMe = new Set(
          (bookmarkRows ?? []).map((b: { tip_id: string }) => b.tip_id)
        );
        const { data: followRows } = await supabase
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", me);
        myFollowing = new Set(
          (followRows ?? []).map((f: { following_id: string }) => f.following_id)
        );
      }

      const enrich = (t: SehatTip): SehatTip => ({
        ...t,
        like_count: likeCounts.get(t.id) ?? 0,
        comment_count: commentCounts.get(t.id) ?? 0,
        liked_by_me: likedByMe.has(t.id),
        saved_by_me: savedByMe.has(t.id),
        is_vet_verified: vetIds.has(t.creator_id),
      });

      if (mounted) {
        setTips(rows.map(enrich));
        setTipOfDay(tod ? enrich(tod) : null);
        setFollowingIds(myFollowing);
        setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const visibleTips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tips.filter((t) => {
      if (tab === "following" && !followingIds.has(t.creator_id)) return false;
      if (animalFilter !== "all" && !t.animal_types?.includes(animalFilter)) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (cityFilter !== "all" && t.city !== cityFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q)
      )
        return false;
      return true;
    });
  }, [tips, tab, followingIds, animalFilter, categoryFilter, cityFilter, search]);

  return (
    <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1B4332]">Sehat Tips</h1>
            <p className="mt-1 text-sm text-[#57534E]">
              Kisano ki video tips, sirf livestock ke bare mein.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/tips/my"
              className="rounded-xl border border-[#2D6A4F] bg-white px-3 py-2 text-sm font-semibold text-[#2D6A4F]"
            >
              Meri Tips
            </Link>
            <Link
              href="/tips/saved"
              className="rounded-xl border border-[#2D6A4F] bg-white px-3 py-2 text-sm font-semibold text-[#2D6A4F]"
            >
              Saved
            </Link>
            <Link
              href="/tips/new"
              className="rounded-xl bg-[#16A34A] px-3 py-2 text-sm font-semibold text-white"
            >
              Tip Upload Karen
            </Link>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setTab("foryou")}
            className={chipCls(tab === "foryou")}
          >
            For You
          </button>
          <button
            type="button"
            onClick={() => setTab("following")}
            className={chipCls(tab === "following")}
          >
            Following
          </button>
        </div>

        <div className="mt-3 flex items-start gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Title ya keyword se dhoonden..."
            className="w-full flex-1 rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]"
          />
          <VoiceInput
            label="Bol kar dhoonden"
            onResult={(text) =>
              setSearch((prev) => (prev ? `${prev} ${text}` : text))
            }
          />
        </div>

        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold text-[#57534E]">Janwar</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setAnimalFilter("all")} className={chipCls(animalFilter === "all")}>
              Sab
            </button>
            {ANIMAL_TYPES.map((a) => (
              <button
                key={a.value}
                type="button"
                onClick={() => setAnimalFilter(a.value)}
                className={chipCls(animalFilter === a.value)}
              >
                {a.label_urdu} ({a.label})
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold text-[#57534E]">Category</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategoryFilter("all")} className={chipCls(categoryFilter === "all")}>
              Sab
            </button>
            {TIP_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategoryFilter(c.value)}
                className={chipCls(categoryFilter === c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-semibold text-[#57534E]">
            Sheher
          </label>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917] sm:w-64"
          >
            <option value="all">Sab sheher</option>
            {PUNJAB_CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-[#57534E]">Tips load ho rahi hain...</p>
        ) : error ? (
          <p className="mt-6 rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#B91C1C]">
            {error}
          </p>
        ) : (
          <div className="mt-6 space-y-6">
            {tipOfDay && tab === "foryou" && animalFilter === "all" && categoryFilter === "all" && cityFilter === "all" && !search.trim() ? (
              <div className="mx-auto w-full max-w-[420px]">
                <TipCard
                  tip={tipOfDay}
                  currentUserId={userId}
                  pinned
                  initialFollowing={followingIds.has(tipOfDay.creator_id)}
                />
              </div>
            ) : null}

            {tab === "following" && !userId ? (
              <p className="rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#57534E]">
                Following feed dekhne ke liye{" "}
                <Link href="/auth" className="font-semibold text-[#2D6A4F] underline">
                  sign in karen
                </Link>
                .
              </p>
            ) : visibleTips.length === 0 ? (
              <p className="rounded-2xl border border-[#E7E5E4] bg-white p-4 text-sm text-[#57534E]">
                Abhi koi tip nahi hai.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {visibleTips.map((tip) => (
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
        )}
      </div>
    </div>
  );
}
