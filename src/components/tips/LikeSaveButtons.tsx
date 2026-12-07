"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import { formatCount } from "@/lib/tips";

interface LikeSaveButtonsProps {
  tipId: string;
  currentUserId: string | null;
  initialLiked: boolean;
  initialSaved: boolean;
  likeCount: number;
  commentCount: number;
  showCommentLink?: boolean;
}

export default function LikeSaveButtons({
  tipId,
  currentUserId,
  initialLiked,
  initialSaved,
  likeCount,
  commentCount,
  showCommentLink = true,
}: LikeSaveButtonsProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [saved, setSaved] = useState(initialSaved);
  const [likes, setLikes] = useState(likeCount);
  const [busy, setBusy] = useState<"like" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleLike() {
    if (!currentUserId) return;
    setBusy("like");
    setError(null);
    if (liked) {
      const { error: delError } = await supabase
        .from("tip_likes")
        .delete()
        .eq("tip_id", tipId)
        .eq("user_id", currentUserId);
      if (delError) {
        setError("Like hataya nahi ja saka, dobara koshish karen.");
      } else {
        setLiked(false);
        setLikes((c) => Math.max(0, c - 1));
      }
    } else {
      const { error: insError } = await supabase
        .from("tip_likes")
        .insert({ tip_id: tipId, user_id: currentUserId });
      if (insError) {
        setError("Like nahi ho saka, dobara koshish karen.");
      } else {
        setLiked(true);
        setLikes((c) => c + 1);
      }
    }
    setBusy(null);
  }

  async function toggleSave() {
    if (!currentUserId) return;
    setBusy("save");
    setError(null);
    if (saved) {
      const { error: delError } = await supabase
        .from("tip_bookmarks")
        .delete()
        .eq("tip_id", tipId)
        .eq("user_id", currentUserId);
      if (delError) {
        setError("Save hataya nahi ja saka, dobara koshish karen.");
      } else {
        setSaved(false);
      }
    } else {
      const { error: insError } = await supabase
        .from("tip_bookmarks")
        .insert({ tip_id: tipId, user_id: currentUserId });
      if (insError) {
        setError("Save nahi ho saka, dobara koshish karen.");
      } else {
        setSaved(true);
      }
    }
    setBusy(null);
  }

  if (!currentUserId) {
    return (
      <div className="flex items-center gap-3 text-sm text-[#57534E]">
        <span>{formatCount(likes)} likes</span>
        {showCommentLink ? (
          <Link href={`/tips/${tipId}`} className="text-[#2D6A4F] underline">
            {formatCount(commentCount)} comments
          </Link>
        ) : (
          <span>{formatCount(commentCount)} comments</span>
        )}
        <Link href="/auth" className="text-[#2D6A4F] underline">
          Like ya save karne ke liye sign in karen
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={toggleLike}
        disabled={busy === "like"}
        aria-pressed={liked}
        className={
          liked
            ? "rounded-full bg-[#1B4332] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
            : "rounded-full border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F] disabled:opacity-50"
        }
      >
        {liked ? "Liked" : "Like"} ({formatCount(likes)})
      </button>
      <button
        type="button"
        onClick={toggleSave}
        disabled={busy === "save"}
        aria-pressed={saved}
        className={
          saved
            ? "rounded-full bg-[#1B4332] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
            : "rounded-full border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F] disabled:opacity-50"
        }
      >
        {saved ? "Saved" : "Save"}
      </button>
      {showCommentLink ? (
        <Link
          href={`/tips/${tipId}`}
          className="rounded-full border border-[#E7E5E4] bg-white px-3 py-1.5 text-sm font-semibold text-[#57534E]"
        >
          Comments ({formatCount(commentCount)})
        </Link>
      ) : (
        <span className="text-sm text-[#57534E]">
          Comments ({formatCount(commentCount)})
        </span>
      )}
      {error ? (
        <span className="w-full text-xs text-[#B91C1C]">{error}</span>
      ) : null}
    </div>
  );
}
