"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import type { CommunityPost, CommunityReply, Profile } from "@/lib/types";
import VoiceInput from "@/components/voice/VoiceInput";

export const dynamic = "force-dynamic";

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const postId = String(params.id);

  const [post, setPost] = useState<CommunityPost | null>(null);
  const [authorName, setAuthorName] = useState<string>("Kissan");
  const [replies, setReplies] = useState<CommunityReply[]>([]);
  const [replyAuthors, setReplyAuthors] = useState<Record<string, string>>({});
  const [verifiedVets, setVerifiedVets] = useState<Set<string>>(new Set());
  const [likeCount, setLikeCount] = useState(0);
  const [likedByMe, setLikedByMe] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [replyBody, setReplyBody] = useState("");
  const [replying, setReplying] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [likeBusy, setLikeBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user.id ?? null;
    setUserId(uid);

    const { data: postRow, error: postError } = await supabase
      .from("community_posts")
      .select("id, community_id, user_id, title, body, created_at")
      .eq("id", postId)
      .single();
    if (postError || !postRow) {
      setError(postError?.message ?? "Post nahi mili.");
      setLoading(false);
      return;
    }
    const postData = postRow as CommunityPost;
    setPost(postData);

    const { data: replyRows, error: repliesError } = await supabase
      .from("community_replies")
      .select("id, post_id, user_id, body, created_at")
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    if (repliesError) {
      setError(repliesError.message);
      setLoading(false);
      return;
    }
    const replyList = (replyRows ?? []) as CommunityReply[];
    setReplies(replyList);

    const { data: likeRows } = await supabase
      .from("community_likes")
      .select("id, user_id")
      .eq("post_id", postId);
    const likes = (likeRows ?? []) as { id: string; user_id: string }[];
    setLikeCount(likes.length);
    setLikedByMe(uid ? likes.some((l) => l.user_id === uid) : false);

    const authorIds = [...new Set([postData.user_id, ...replyList.map((r) => r.user_id)])];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, name")
      .in("id", authorIds);
    const names: Record<string, string> = {};
    for (const p of (profiles ?? []) as Profile[]) {
      names[p.id] = p.name;
    }
    setReplyAuthors(names);
    setAuthorName(names[postData.user_id] ?? "Kissan");

    const { data: vetRows } = await supabase
      .from("vets")
      .select("user_id")
      .in("user_id", authorIds)
      .eq("is_verified", true);
    setVerifiedVets(
      new Set(((vetRows ?? []) as { user_id: string | null }[]).map((v) => v.user_id).filter((x): x is string => !!x))
    );
    setLoading(false);
  }, [postId]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleLike() {
    if (!userId) return;
    setLikeBusy(true);
    setError(null);
    if (likedByMe) {
      const { error: delError } = await supabase
        .from("community_likes")
        .delete()
        .eq("post_id", postId)
        .eq("user_id", userId);
      if (delError) {
        setError(delError.message);
      } else {
        setLikedByMe(false);
        setLikeCount((c) => Math.max(0, c - 1));
      }
    } else {
      const { error: insError } = await supabase
        .from("community_likes")
        .insert({ post_id: postId, user_id: userId });
      if (insError) {
        setError(insError.message);
      } else {
        setLikedByMe(true);
        setLikeCount((c) => c + 1);
      }
    }
    setLikeBusy(false);
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !replyBody.trim()) return;
    setReplying(true);
    setFormError(null);
    const { error: insError } = await supabase.from("community_replies").insert({
      post_id: postId,
      user_id: userId,
      body: replyBody.trim(),
    });
    if (insError) {
      setFormError(insError.message);
      setReplying(false);
      return;
    }
    setReplyBody("");
    setReplying(false);
    await load();
  }

  async function deletePost() {
    if (!userId || !post) return;
    if (!window.confirm("Ye post delete karni hai?")) return;
    const { error: delError } = await supabase
      .from("community_posts")
      .delete()
      .eq("id", post.id)
      .eq("user_id", userId);
    if (delError) {
      setError(delError.message);
      return;
    }
    router.push(`/community/${post.community_id}`);
  }

  async function deleteReply(replyId: string) {
    if (!userId) return;
    if (!window.confirm("Ye reply delete karni hai?")) return;
    const { error: delError } = await supabase
      .from("community_replies")
      .delete()
      .eq("id", replyId)
      .eq("user_id", userId);
    if (delError) {
      setError(delError.message);
      return;
    }
    await load();
  }

  if (loading) {
    return <p className="py-10 text-center text-[#57534E]">Loading post...</p>;
  }

  if (error && !post) {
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
        {post && (
          <Link
            href={`/community/${post.community_id}`}
            className="text-sm font-semibold text-brand-700"
          >
            &larr; Back to community
          </Link>
        )}
        <h1 className="mt-2 text-2xl font-extrabold text-[#111827]">{post?.title}</h1>
        <p className="mt-1 text-sm text-[#57534E]">
          {authorName} ·{" "}
          {post &&
            new Date(post.created_at).toLocaleDateString("en-PK", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
        </p>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <article className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="whitespace-pre-wrap text-stone-700">{post?.body}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {userId ? (
            <button
              type="button"
              disabled={likeBusy}
              onClick={toggleLike}
              className={`rounded-full px-4 py-2 font-semibold disabled:opacity-50 ${
                likedByMe
                  ? "bg-brand-600 text-white hover:bg-brand-700"
                  : "border border-brand-600 bg-white text-brand-700"
              }`}
            >
              {likedByMe ? "♥ Liked" : "♡ Like"} ({likeCount})
            </button>
          ) : (
            <span className="text-sm text-[#57534E]">
              {likeCount} likes —{" "}
              <Link href="/auth" className="font-semibold text-brand-700 underline">
                sign in to like
              </Link>
            </span>
          )}
          {userId && post && userId === post.user_id && (
            <button
              type="button"
              onClick={deletePost}
              className="rounded-full border border-red-600 bg-white px-4 py-2 font-semibold text-red-600"
            >
              Delete post
            </button>
          )}
        </div>
      </article>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#111827]">
          Replies ({replies.length})
        </h2>
        {replies.length === 0 ? (
          <p className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-[#57534E]">
            Abhi koi reply nahi hai — pehla jawab ap den!
          </p>
        ) : (
          replies.map((reply) => (
            <article
              key={reply.id}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#111827]">
                  {replyAuthors[reply.user_id] ?? "Kissan"}
                </span>
                {verifiedVets.has(reply.user_id) && (
                  <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white">
                    Vet
                  </span>
                )}
                <span className="text-xs text-[#57534E]">
                  {new Date(reply.created_at).toLocaleDateString("en-PK", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-stone-700">{reply.body}</p>
              {userId === reply.user_id && (
                <button
                  type="button"
                  onClick={() => deleteReply(reply.id)}
                  className="mt-3 rounded-full border border-red-600 bg-white px-3 py-1 text-sm font-semibold text-red-600"
                >
                  Delete reply
                </button>
              )}
            </article>
          ))
        )}
      </section>

      {userId ? (
        <form
          onSubmit={handleReply}
          className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5"
        >
          <h2 className="text-lg font-semibold text-[#111827]">Reply likhen</h2>
          {formError && (
            <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              {formError}
            </p>
          )}
          <textarea
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            required
            rows={3}
            className="mt-3 w-full rounded-xl border border-[#D6D3D1] px-3 py-2"
            placeholder="Apna jawab likhen..."
          />
          <div className="mt-2">
            <VoiceInput
              onResult={(spoken) =>
                setReplyBody((prev) => (prev ? `${prev} ${spoken}` : spoken))
              }
            />
          </div>
          <button
            type="submit"
            disabled={replying}
            className="mt-3 rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {replying ? "Sending..." : "Reply karen"}
          </button>
          <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Dawaai ki khuraak ke mashware na den — hamesha vet se confirm karen.
          </p>
        </form>
      ) : (
        <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-[#111827]">
          Please sign in to reply.{" "}
          <Link href="/auth" className="font-semibold underline">
            Sign in karen
          </Link>
        </p>
      )}
    </div>
  );
}
