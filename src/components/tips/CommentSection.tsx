"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { TipComment } from "@/lib/tips";
import { TIP_COMMENT_MAX, TIP_REPORT_REASONS, type TipReportReason } from "@/lib/tips";
import { CreatorAvatar, VetBadge } from "./TipCard";
import VoiceInput from "@/components/voice/VoiceInput";

interface CommentSectionProps {
  tipId: string;
  initialComments: TipComment[];
  currentUserId: string | null;
}

export default function CommentSection({
  tipId,
  initialComments,
  currentUserId,
}: CommentSectionProps) {
  const [comments, setComments] = useState<TipComment[]>(initialComments);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<TipReportReason>("off_topic");
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());
  const [likeState, setLikeState] = useState<
    Record<string, { count: number; liked: boolean }>
  >({});

  // Load comment-like counts + my likes (table tip_comment_likes, FT8).
  useEffect(() => {
    const allIds = comments.flatMap((c) => [
      c.id,
      ...(c.replies ?? []).map((r) => r.id),
    ]);
    if (allIds.length === 0) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("tip_comment_likes")
        .select("comment_id, user_id")
        .in("comment_id", allIds);
      if (cancelled || !data) return;
      const next: Record<string, { count: number; liked: boolean }> = {};
      for (const row of data as { comment_id: string; user_id: string }[]) {
        const entry = next[row.comment_id] ?? { count: 0, liked: false };
        entry.count += 1;
        if (row.user_id === currentUserId) entry.liked = true;
        next[row.comment_id] = entry;
      }
      setLikeState(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipId]);

  async function toggleCommentLike(commentId: string) {
    if (!currentUserId) return;
    const current = likeState[commentId] ?? { count: 0, liked: false };
    const next = {
      count: Math.max(0, current.count + (current.liked ? -1 : 1)),
      liked: !current.liked,
    };
    setLikeState((prev) => ({ ...prev, [commentId]: next }));
    if (current.liked) {
      const { error: delError } = await supabase
        .from("tip_comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", currentUserId);
      if (delError) {
        setLikeState((prev) => ({ ...prev, [commentId]: current }));
        setError("Like hataya nahi ja saka, dobara koshish karen.");
      }
    } else {
      const { error: insError } = await supabase
        .from("tip_comment_likes")
        .insert({ comment_id: commentId, user_id: currentUserId });
      if (insError) {
        setLikeState((prev) => ({ ...prev, [commentId]: current }));
        setError("Like nahi ho saka, dobara koshish karen.");
      }
    }
  }

  async function addComment(parentId: string | null, text: string) {
    if (!currentUserId) return;
    const clean = text.trim();
    if (!clean) {
      setError("Comment likhen, phir bhejen.");
      return;
    }
    if (clean.length > TIP_COMMENT_MAX) {
      setError(`Comment ${TIP_COMMENT_MAX} characters se zyada nahi ho sakta.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    const { data, error: insError } = await supabase
      .from("tip_comments")
      .insert({ tip_id: tipId, user_id: currentUserId, parent_id: parentId, body: clean })
      .select("id, tip_id, user_id, parent_id, body, created_at")
      .single();
    if (insError || !data) {
      setError("Comment nahi ho saka, dobara koshish karen.");
      setSubmitting(false);
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, name, city, role")
      .eq("id", currentUserId)
      .single();
    const newComment: TipComment = {
      ...(data as TipComment),
      profiles: profile
        ? { id: profile.id, name: profile.name, city: profile.city, role: profile.role }
        : null,
      replies: [],
    };
    if (parentId) {
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId
            ? { ...c, replies: [...(c.replies ?? []), newComment] }
            : c
        )
      );
      setReplyTo(null);
      setReplyBody("");
    } else {
      setComments((prev) => [newComment, ...prev]);
      setBody("");
    }
    setSubmitting(false);
  }

  async function submitReport(commentId: string) {
    if (!currentUserId) return;
    const { error: repError } = await supabase.from("tip_reports").insert({
      tip_id: null,
      comment_id: commentId,
      reporter_id: currentUserId,
      reason: reportReason,
      status: "open",
    });
    if (repError) {
      setError("Report nahi ho saka, dobara koshish karen.");
      return;
    }
    setReportedIds((prev) => new Set(prev).add(commentId));
    setReportId(null);
  }

  function renderComment(comment: TipComment, isReply: boolean) {
    return (
      <div
        key={comment.id}
        className={
          isReply
            ? "ml-8 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3"
            : "rounded-xl border border-[#E7E5E4] bg-white p-3"
        }
      >
        <div className="flex items-center gap-2">
          <CreatorAvatar
            name={comment.profiles?.name ?? "Farmer"}
            avatarUrl={comment.profiles?.avatar_url}
            size="sm"
          />
          <p className="flex items-center gap-2 text-sm font-bold text-[#1C1917]">
            {comment.profiles?.name ?? "Farmer"}
            {comment.is_vet_verified ? <VetBadge /> : null}
          </p>
          <span className="text-xs text-[#57534E]">
            {new Date(comment.created_at).toLocaleDateString()}
          </span>
        </div>
        <p className="mt-2 text-sm text-[#1C1917]">{comment.body}</p>
        <div className="mt-2 flex items-center gap-3">
          {currentUserId ? (
            <button
              type="button"
              onClick={() => toggleCommentLike(comment.id)}
              className="text-xs font-semibold text-[#2D6A4F]"
            >
              {likeState[comment.id]?.liked ? "Liked" : "Like"}
              {(likeState[comment.id]?.count ?? 0) > 0
                ? ` (${likeState[comment.id]?.count})`
                : ""}
            </button>
          ) : (likeState[comment.id]?.count ?? 0) > 0 ? (
            <span className="text-xs text-[#57534E]">
              Like ({likeState[comment.id]?.count})
            </span>
          ) : null}
          {!isReply && currentUserId ? (
            <button
              type="button"
              onClick={() => {
                setReplyTo(replyTo === comment.id ? null : comment.id);
                setReplyBody("");
              }}
              className="text-xs font-semibold text-[#2D6A4F]"
            >
              Reply
            </button>
          ) : null}
          {currentUserId ? (
            <button
              type="button"
              onClick={() =>
                setReportId(reportId === comment.id ? null : comment.id)
              }
              className="text-xs font-semibold text-[#B91C1C]"
            >
              {reportedIds.has(comment.id) ? "Reported" : "Report"}
            </button>
          ) : null}
        </div>
        {reportId === comment.id && !reportedIds.has(comment.id) ? (
          <div className="mt-2 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3">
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
              onClick={() => submitReport(comment.id)}
              className="mt-2 rounded-xl border border-[#B91C1C] bg-white px-4 py-2 text-sm font-semibold text-[#B91C1C]"
            >
              Report bhejen
            </button>
          </div>
        ) : null}
        {replyTo === comment.id ? (
          <div className="mt-2">
            <textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              rows={2}
              maxLength={TIP_COMMENT_MAX}
              placeholder="Reply likhen..."
              className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <VoiceInput
                onResult={(spoken) =>
                  setReplyBody((prev) =>
                    `${prev ? `${prev} ` : ""}${spoken}`.slice(0, TIP_COMMENT_MAX)
                  )
                }
              />
              <button
                type="button"
                onClick={() => addComment(comment.id, replyBody)}
                disabled={submitting}
                className="rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? "Rukiye..." : "Reply bhejen"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-lg font-bold text-[#1B4332]">
        Comments ({comments.length})
      </h2>

      {currentUserId ? (
        <div className="mt-3">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={TIP_COMMENT_MAX}
            placeholder="Apna sawal ya mashwara likhen..."
            className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#57534E]">
              {body.length}/{TIP_COMMENT_MAX}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <VoiceInput
                onResult={(spoken) =>
                  setBody((prev) =>
                    `${prev ? `${prev} ` : ""}${spoken}`.slice(0, TIP_COMMENT_MAX)
                  )
                }
              />
              <button
                type="button"
                onClick={() => addComment(null, body)}
                disabled={submitting}
                className="rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? "Rukiye..." : "Comment bhejen"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-[#57534E]">
          Comment karne ke liye{" "}
          <Link href="/auth" className="font-semibold text-[#2D6A4F] underline">
            sign in karen
          </Link>
          .
        </p>
      )}

      {error ? <p className="mt-3 text-sm text-[#B91C1C]">{error}</p> : null}

      <div className="mt-4 space-y-3">
        {comments.length === 0 ? (
          <p className="text-sm text-[#57534E]">
            Abhi koi comment nahi hai, pehla comment ap likhen.
          </p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="space-y-2">
              {renderComment(c, false)}
              {(c.replies ?? []).map((r) => renderComment(r, true))}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
