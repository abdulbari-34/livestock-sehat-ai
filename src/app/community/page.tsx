"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { Community } from "@/lib/types";

export const dynamic = "force-dynamic";

interface MemberRow {
  community_id: string;
  user_id: string;
}

interface PostRow {
  community_id: string;
  title: string;
  created_at: string;
}

export default function CommunityListPage() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>({});
  const [latestPost, setLatestPost] = useState<Record<string, string>>({});
  const [myMemberships, setMyMemberships] = useState<Set<string>>(new Set());
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id ?? null;
      setUserId(uid);

      const { data: comms, error: commsError } = await supabase
        .from("communities")
        .select("id, name, type, city, description, created_at")
        .order("type", { ascending: true })
        .order("name", { ascending: true });
      if (commsError) {
        setError(commsError.message);
        setLoading(false);
        return;
      }
      const list = (comms ?? []) as Community[];
      setCommunities(list);

      const [membersRes, postsRes] = await Promise.all([
        supabase.from("community_members").select("community_id, user_id"),
        supabase
          .from("community_posts")
          .select("community_id, title, created_at")
          .order("created_at", { ascending: false }),
      ]);
      if (membersRes.error) {
        setError(membersRes.error.message);
        setLoading(false);
        return;
      }
      if (postsRes.error) {
        setError(postsRes.error.message);
        setLoading(false);
        return;
      }

      const counts: Record<string, number> = {};
      const mine = new Set<string>();
      for (const m of (membersRes.data ?? []) as MemberRow[]) {
        counts[m.community_id] = (counts[m.community_id] ?? 0) + 1;
        if (uid && m.user_id === uid) mine.add(m.community_id);
      }
      setMemberCounts(counts);
      setMyMemberships(mine);

      const latest: Record<string, string> = {};
      for (const p of (postsRes.data ?? []) as PostRow[]) {
        if (!latest[p.community_id]) latest[p.community_id] = p.title;
      }
      setLatestPost(latest);
      setLoading(false);
    }
    load();
  }, []);

  async function toggleJoin(communityId: string, isMember: boolean) {
    if (!userId) return;
    setBusyId(communityId);
    setError(null);
    if (isMember) {
      const { error: delError } = await supabase
        .from("community_members")
        .delete()
        .eq("community_id", communityId)
        .eq("user_id", userId);
      if (delError) {
        setError(delError.message);
      } else {
        setMyMemberships((prev) => {
          const next = new Set(prev);
          next.delete(communityId);
          return next;
        });
        setMemberCounts((prev) => ({
          ...prev,
          [communityId]: Math.max(0, (prev[communityId] ?? 1) - 1),
        }));
      }
    } else {
      const { error: insError } = await supabase
        .from("community_members")
        .insert({ community_id: communityId, user_id: userId });
      if (insError) {
        setError(insError.message);
      } else {
        setMyMemberships((prev) => new Set(prev).add(communityId));
        setMemberCounts((prev) => ({
          ...prev,
          [communityId]: (prev[communityId] ?? 0) + 1,
        }));
      }
    }
    setBusyId(null);
  }

  if (loading) {
    return <p className="py-10 text-center text-[#57534E]">Loading communities...</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#111827]">Community</h1>
        <p className="mt-1 text-[#57534E]">
          Apne sheher ke kisano se baat karen — sawal poochhen, tajurba share karen.
        </p>
        {!userId && (
          <p className="mt-3 rounded-xl bg-brand-50 px-4 py-3 text-sm text-[#111827]">
            Sign in to join a community and post.{" "}
            <Link href="/auth" className="font-semibold underline">
              Sign in karen
            </Link>
          </p>
        )}
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {communities.length === 0 ? (
        <p className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-[#57534E]">
          Abhi koi community nahi hai.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {communities.map((c) => {
            const isMember = myMemberships.has(c.id);
            return (
              <article
                key={c.id}
                className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold text-[#111827]">
                    <Link href={`/community/${c.id}`} className="hover:underline">
                      {c.name}
                    </Link>
                  </h2>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${
                      c.type === "general"
                        ? "bg-brand-50 text-brand-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {c.type === "general" ? "General" : "City"}
                  </span>
                </div>
                {c.city && <p className="mt-1 text-sm text-[#57534E]">{c.city}</p>}
                {c.description && (
                  <p className="mt-2 text-sm text-[#57534E]">{c.description}</p>
                )}
                <p className="mt-3 text-sm text-[#57534E]">
                  {memberCounts[c.id] ?? 0} member
                  {(memberCounts[c.id] ?? 0) === 1 ? "" : "s"}
                </p>
                {latestPost[c.id] && (
                  <p className="mt-1 truncate text-sm text-[#57534E]">
                    Latest: {latestPost[c.id]}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/community/${c.id}`}
                    className="rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
                  >
                    View posts
                  </Link>
                  {userId &&
                    (isMember ? (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => toggleJoin(c.id, true)}
                        className="rounded-full border border-[#D6D3D1] bg-white px-4 py-2 font-semibold text-stone-700 disabled:opacity-50"
                      >
                        {busyId === c.id ? "Leaving..." : "Leave"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => toggleJoin(c.id, false)}
                        className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                      >
                        {busyId === c.id ? "Joining..." : "Join"}
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
