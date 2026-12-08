"use client";

// Follow/Unfollow + Message buttons for a creator profile page.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  followUser,
  unfollowUser,
  isFollowing,
  getOrCreateConversation,
  getCurrentUserId,
} from "@/lib/social";

export default function ProfileActions({ userId }: { userId: string }) {
  const router = useRouter();
  const [me, setMe] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msgBusy, setMsgBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const uid = await getCurrentUserId();
      if (!mounted) return;
      setMe(uid);
      if (uid && uid !== userId) {
        setFollowing(await isFollowing(userId));
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [userId]);

  async function handleFollow() {
    setError(null);
    setBusy(true);
    const err = following
      ? await unfollowUser(userId)
      : await followUser(userId);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setFollowing(!following);
  }

  async function handleMessage() {
    setError(null);
    setMsgBusy(true);
    const { id, error: err } = await getOrCreateConversation(userId);
    setMsgBusy(false);
    if (err || !id) {
      setError(err ?? "Conversation nahi bani.");
      return;
    }
    router.push(`/inbox/${id}`);
  }

  // Own profile: no follow/message buttons for yourself.
  if (me === userId) return null;

  return (
    <div>
      {error && (
        <p className="mb-3 rounded-full border border-[#B91C1C]/30 bg-red-50 px-3 py-2 text-sm font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {me ? (
          <>
            <button
              type="button"
              onClick={handleFollow}
              disabled={busy}
              className={
                following
                  ? "rounded-full border border-[#16A34A] px-4 py-2 font-semibold text-[#15803D] disabled:opacity-60"
                  : "rounded-full bg-[#16A34A] px-4 py-2 font-semibold text-white disabled:opacity-60"
              }
            >
              {busy
                ? "Ho raha hai..."
                : following
                  ? "Unfollow karen"
                  : "Follow karen"}
            </button>
            <button
              type="button"
              onClick={handleMessage}
              disabled={msgBusy}
              className="rounded-full border border-[#16A34A] px-4 py-2 font-semibold text-[#15803D] disabled:opacity-60"
            >
              {msgBusy ? "Khul raha hai..." : "Message karen"}
            </button>
          </>
        ) : (
          <a
            href="/auth"
            className="rounded-full bg-[#16A34A] px-4 py-2 font-semibold text-white"
          >
            Follow ya message ke liye sign in karen
          </a>
        )}
      </div>
    </div>
  );
}
