"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import type { SehatTip, TipComment } from "@/lib/tips";
import CommentSection from "@/components/tips/CommentSection";
import LikeSaveButtons from "@/components/tips/LikeSaveButtons";
import FollowButton from "@/components/tips/FollowButton";
import ReadAloudButton from "@/components/voice/ReadAloudButton";
import { CreatorAvatar, VetBadge } from "@/components/tips/TipCard";

interface TipDetailClientProps {
  tip: SehatTip;
  comments: TipComment[];
  likeCount: number;
  commentCount: number;
  isVetVerified: boolean;
}

export default function TipDetailClient({
  tip,
  comments,
  likeCount,
  commentCount,
  isVetVerified,
}: TipDetailClientProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [following, setFollowing] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadMe() {
      const { data } = await supabase.auth.getSession();
      const me = data.session?.user.id ?? null;
      if (!mounted) return;
      setUserId(me);
      if (!me) {
        setChecked(true);
        return;
      }
      const [{ data: likeRows }, { data: saveRows }, { data: followRows }] =
        await Promise.all([
          supabase
            .from("tip_likes")
            .select("id")
            .eq("tip_id", tip.id)
            .eq("user_id", me)
            .limit(1),
          supabase
            .from("tip_bookmarks")
            .select("id")
            .eq("tip_id", tip.id)
            .eq("user_id", me)
            .limit(1),
          supabase
            .from("user_follows")
            .select("id")
            .eq("follower_id", me)
            .eq("following_id", tip.creator_id)
            .limit(1),
        ]);
      if (!mounted) return;
      setLiked((likeRows ?? []).length > 0);
      setSaved((saveRows ?? []).length > 0);
      setFollowing((followRows ?? []).length > 0);
      setChecked(true);
    }
    void loadMe();
    return () => {
      mounted = false;
    };
  }, [tip.id, tip.creator_id]);

  return (
    <>
      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CreatorAvatar
              name={tip.profiles?.name ?? "Farmer"}
              avatarUrl={tip.profiles?.avatar_url}
            />
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-[#1C1917]">
                {tip.profiles?.name ?? "Farmer"}
                {isVetVerified ? <VetBadge /> : null}
              </p>
              <p className="text-xs text-[#57534E]">
                {tip.profiles?.city ?? tip.city}
              </p>
              {tip.profiles?.bio ? (
                <p className="mt-1 text-xs text-[#57534E]">{tip.profiles.bio}</p>
              ) : null}
            </div>
          </div>
          {checked ? (
            <FollowButton
              creatorId={tip.creator_id}
              currentUserId={userId}
              initialFollowing={following}
            />
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ReadAloudButton text={tip.description} label="Tip sunen" />
          {checked ? (
            <LikeSaveButtons
              tipId={tip.id}
              currentUserId={userId}
              initialLiked={liked}
              initialSaved={saved}
              likeCount={likeCount}
              commentCount={commentCount}
              showCommentLink={false}
            />
          ) : (
            <p className="text-sm text-[#57534E]">Load ho raha hai...</p>
          )}
        </div>
      </div>

      <CommentSection
        tipId={tip.id}
        initialComments={comments}
        currentUserId={userId}
      />
    </>
  );
}
