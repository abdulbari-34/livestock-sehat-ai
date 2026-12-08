"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import type { Community, CommunityPost, Profile } from "@/lib/types";
import VoiceInput from "@/components/voice/VoiceInput";

export const dynamic = "force-dynamic";

interface ReplyRow {
  post_id: string;
}

interface LikeRow {
  post_id: string;
}

export default function CommunityDetailPage() {
  const params = useParams();
  const communityId = String(params.id);

  const [community, setCommunity] = useState<Community | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [authorNames, setAuthorNames] = useState<Record<string, string>>({});
  const [replyCounts, setReplyCounts] = useState<Record<string, number>>({});
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [isMember, setIsMember] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user.id ?? null;
    setUserId(uid);

    const { data: comm, error: commError } = await supabase
      .from("communities")
      .select("id, name, type, city, description, created_at")
      .eq("id", communityId)
      .single();
    if (commError || !comm) {
      setError(commError?.message ?? "Community nahi mili.");
      setLoading(false);
      return;
    }
    setCommunity(comm as Community);

    const { data: postRows, error: postsError } = await supabase
      .from("community_posts")
      .select("id, community_id, user_id, title, body, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false });
    if (postsError) {
      setError(postsError.message);
      setLoading(false);
      return;
    }
    const postList = (postRows ?? []) as CommunityPost[];
    setPosts(postList);

    const postIds = postList.map((p) => p.id);
    const authorIds = [...new Set(postList.map((p) => p.user_id))];

    const [profilesRes, repliesRes, likesRes, memberRes] = await Promise.all([
      authorIds.length > 0
        ? supabase.from("profiles").select("id, name").in("id", authorIds)
        : Promise.resolve({ data: [] as Profile[], error: null }),
      postIds.length > 0
        ? supabase.from("community_replies").select("post_id").in("post_id", postIds)
        : Promise.resolve({ data: [] as ReplyRow[], error: null }),
      postIds.length > 0
        ? supabase.from("community_likes").select("post_id").in("post_id", postIds)
        : Promise.resolve({ data: [] as LikeRow[], error: null }),
      uid
        ? supabase
            .from("community_members")
            .select("id")
            .eq("community_id", communityId)
            .eq("user_id", uid)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (profilesRes.error) {
      setError(profilesRes.error.message);
    } else {
      const names: Record<string, string> = {};
      for (const p of (profilesRes.data ?? []) as Profile[]) {
        names[p.id] = p.name;
      }
      setAuthorNames(names);
    }

    if (!repliesRes.error) {
      const counts: Record<string, number> = {};
      for (const r of (repliesRes.data ?? []) as ReplyRow[]) {
        counts[r.post_id] = (counts[r.post_id] ?? 0) + 1;
      }
      setReplyCounts(counts);
    }
    if (!likesRes.error) {
      const counts: Record<string, number> = {};
      for (const l of (likesRes.data ?? []) as LikeRow[]) {
        counts[l.post_id] = (counts[l.post_id] ?? 0) + 1;
      }
      setLikeCounts(counts);
    }
    setIsMember(!!memberRes.data);
    setLoading(false);
  }, [communityId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    if (!title.trim() || !body.trim()) {
      setFormError("Title aur body dono zaroori hain.");
      return;
    }
    setSubmitting(true);
    setFormError(null);

    // Auto-join the community on first post if not a member yet.
    if (!isMember) {
      const { error: joinError } = await supabase
        .from("community_members")
        .insert({ community_id: communityId, user_id: userId });
      if (joinError && !joinError.message.includes("duplicate")) {
        setFormError(joinError.message);
        setSubmitting(false);
        return;
      }
      setIsMember(true);
    }

    const { error: postError } = await supabase.from("community_posts").insert({
      community_id: communityId,
      user_id: userId,
      title: title.trim(),
      body: body.trim(),
    });
    if (postError) {
      setFormError(postError.message);
      setSubmitting(false);
      return;
    }
    setTitle("");
    setBody("");
    setSubmitting(false);
    await load();
  }

  if (loading) {
    return <p className="py-10 text-center text-[#57534E]">Loading community...</p>;
  }

  if (error && !community) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        <Link href="/community" className="font-semibold text-brand-700">
          &larr; Back to communities
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/community" className="text-sm font-semibold text-brand-700">
          &larr; All communities
        </Link>
        <h1 className="mt-2 text-2xl font-extrabold text-[#111827]">{community?.name}</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          {community?.type === "general" ? "General community" : "City community"}
          {community?.city ? ` — ${community.city}` : ""}
          {isMember ? " · You are a member" : ""}
        </p>
        {community?.description && (
          <p className="mt-2 text-[#57534E]">{community.description}</p>
        )}
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {userId ? (
        <form
          onSubmit={handleCreatePost}
          className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
        >
          <h2 className="text-lg font-semibold text-[#111827]">New post likhen</h2>
          {formError && (
            <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </p>
          )}
          <label className="mt-4 block text-sm font-semibold text-stone-700">
            Title
            <span className="mt-1 flex items-start gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
                placeholder="Apna sawal ya update likhen"
              />
              <VoiceInput
                onResult={(spoken) =>
                  setTitle((prev) => (prev ? `${prev} ${spoken}` : spoken))
                }
              />
            </span>
          </label>
          <label className="mt-3 block text-sm font-semibold text-stone-700">
            Details
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              rows={4}
              className="mt-1 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
              placeholder="Tafseel se likhen..."
            />
          </label>
          <div className="mt-2">
            <VoiceInput
              onResult={(spoken) =>
                setBody((prev) => (prev ? `${prev} ${spoken}` : spoken))
              }
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-4 rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {submitting ? "Posting..." : "Post karen"}
          </button>
        </form>
      ) : (
        <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-[#111827]">
          Please sign in to post.{" "}
          <Link href="/auth" className="font-semibold underline">
            Sign in karen
          </Link>
        </p>
      )}

      {posts.length === 0 ? (
        <p className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-[#57534E]">
          Abhi is community mein koi post nahi hai — pehli post ap likhen!
        </p>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <article
              key={post.id}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
            >
              <h2 className="text-lg font-semibold text-[#111827]">
                <Link
                  href={`/community/post/${post.id}`}
                  className="hover:underline"
                >
                  {post.title}
                </Link>
              </h2>
              <p className="mt-1 line-clamp-3 text-sm text-[#57534E]">{post.body}</p>
              <p className="mt-3 text-xs text-[#57534E]">
                {authorNames[post.user_id] ?? "Kissan"} ·{" "}
                {new Date(post.created_at).toLocaleDateString("en-PK", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}{" "}
                · {replyCounts[post.id] ?? 0} replies · {likeCounts[post.id] ?? 0}{" "}
                likes
              </p>
              <Link
                href={`/community/post/${post.id}`}
                className="mt-3 inline-block rounded-full border border-brand-600 bg-white px-4 py-2 text-sm font-semibold text-brand-700"
              >
                Read & reply
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
