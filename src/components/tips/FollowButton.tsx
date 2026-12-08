"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

interface FollowButtonProps {
  creatorId: string;
  currentUserId: string | null;
  initialFollowing: boolean;
}

export default function FollowButton({
  creatorId,
  currentUserId,
  initialFollowing,
}: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // No self-follow: the button is never shown for your own profile/tips.
  if (!currentUserId || currentUserId === creatorId) return null;

  async function toggleFollow() {
    setBusy(true);
    setError(null);
    if (following) {
      const { error: delError } = await supabase
        .from("user_follows")
        .delete()
        .eq("follower_id", currentUserId)
        .eq("following_id", creatorId);
      if (delError) {
        setError("Unfollow nahi ho saka, dobara koshish karen.");
      } else {
        setFollowing(false);
      }
    } else {
      const { error: insError } = await supabase
        .from("user_follows")
        .insert({ follower_id: currentUserId, following_id: creatorId });
      if (insError) {
        setError("Follow nahi ho saka, dobara koshish karen.");
      } else {
        setFollowing(true);
      }
    }
    setBusy(false);
  }

  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={toggleFollow}
        disabled={busy}
        className={
          following
            ? "rounded-full border border-[#E7E5E4] bg-white px-3 py-1 text-xs font-semibold text-[#57534E] disabled:opacity-50"
            : "rounded-full bg-[#16A34A] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
        }
      >
        {busy ? "Rukiye..." : following ? "Following" : "Follow"}
      </button>
      {error ? <span className="mt-1 text-xs text-[#B91C1C]">{error}</span> : null}
    </span>
  );
}

export function FollowSignInHint() {
  return (
    <Link
      href="/auth"
      className="rounded-full bg-[#16A34A] px-3 py-1 text-xs font-semibold text-white"
    >
      Follow karne ke liye sign in karen
    </Link>
  );
}
