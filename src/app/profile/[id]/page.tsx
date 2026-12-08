// Public creator page (server component, public reads via anon client).
// Shows avatar, bio, city, approved tips grid, followers/following counts
// with lists, Vet badge for verified vets, Follow/Unfollow + Message.
// Phone number is NEVER shown here.

import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSupabase } from "@/lib/supabase/server";
import type { SocialProfile, TipSummary } from "@/lib/social";
import { roleLabel } from "@/lib/social";
import Avatar from "@/components/inbox/Avatar";
import ProfileActions from "@/components/inbox/ProfileActions";
import OwnPendingTips from "@/components/inbox/OwnPendingTips";

export const dynamic = "force-dynamic";

interface FollowListEntry {
  id: string;
  name: string;
}

async function fetchProfilesByIds(
  sb: ReturnType<typeof getServerSupabase>,
  ids: string[]
): Promise<FollowListEntry[]> {
  if (ids.length === 0) return [];
  const { data } = await sb
    .from("profiles")
    .select("id, name")
    .in("id", ids)
    .order("name", { ascending: true });
  return (data ?? []) as FollowListEntry[];
}

export default async function CreatorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const sb = getServerSupabase();

  const { data: profileData } = await sb
    .from("profiles")
    .select("id, name, city, role, avatar_url, bio")
    .eq("id", id)
    .maybeSingle();
  if (!profileData) notFound();
  const profile = profileData as SocialProfile;

  const [tipsRes, followersRes, followingRes, vetRes] = await Promise.all([
    sb
      .from("sehat_tips")
      .select(
        "id, title, description, category, animal_types, city, video_url, thumbnail_url, status, rejection_reason, is_official, is_tip_of_day, views_count, created_at"
      )
      .eq("creator_id", id)
      .eq("status", "approved")
      .order("created_at", { ascending: false }),
    sb.from("user_follows").select("follower_id").eq("following_id", id),
    sb.from("user_follows").select("following_id").eq("follower_id", id),
    sb
      .from("vets")
      .select("id")
      .eq("user_id", id)
      .eq("is_verified", true)
      .limit(1),
  ]);

  // Tips table aati hai v2 migration se; agar abhi nahi hai to grid khali.
  const tips = (tipsRes.error ? [] : ((tipsRes.data ?? []) as TipSummary[]));
  const followerIds = ((followersRes.data ?? []) as { follower_id: string }[]).map(
    (r) => r.follower_id
  );
  const followingIds = ((followingRes.data ?? []) as { following_id: string }[]).map(
    (r) => r.following_id
  );
  const [followers, following] = await Promise.all([
    fetchProfilesByIds(sb, followerIds),
    fetchProfilesByIds(sb, followingIds),
  ]);
  const isVet = !vetRes.error && (vetRes.data ?? []).length > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <div className="flex items-start gap-4">
          <Avatar name={profile.name} avatarUrl={profile.avatar_url} size={72} />
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-extrabold text-[#111827]">
              {profile.name}
              {isVet && (
                <span className="rounded-full bg-[#EAF4EC] px-2 py-0.5 text-xs font-semibold text-[#166534]">
                  Vet Verified
                </span>
              )}
            </h1>
            {profile.city && (
              <p className="mt-1 text-sm text-[#57534E]">{profile.city}</p>
            )}
            <p className="mt-1 text-sm text-[#57534E]">
              {roleLabel(profile.role)}
            </p>
            {profile.bio && (
              <p className="mt-2 text-sm text-[#1C1917]">{profile.bio}</p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          <span className="font-semibold text-[#1C1917]">
            {tips.length} tips
          </span>
          <span className="font-semibold text-[#1C1917]">
            {followers.length} followers
          </span>
          <span className="font-semibold text-[#1C1917]">
            {following.length} following
          </span>
        </div>

        <div className="mt-4">
          <ProfileActions userId={profile.id} />
        </div>
      </section>

      <OwnPendingTips userId={profile.id} />

      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#111827]">
          Tips ({tips.length})
        </h2>
        {tips.length === 0 ? (
          <p className="mt-3 text-sm text-[#57534E]">
            Abhi koi approved tip nahi hai.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {tips.map((t) => (
              <li
                key={t.id}
                className="rounded-xl border border-[#E7E5E4] p-3"
              >
                <Link
                  href={`/tips/${t.id}`}
                  className="font-semibold text-[#1C1917] hover:text-[#15803D]"
                >
                  {t.title}
                </Link>
                {t.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-[#57534E]">
                    {t.description}
                  </p>
                )}
                <p className="mt-2 text-xs text-[#57534E]">
                  {t.category ? `${t.category} · ` : ""}
                  {t.views_count ?? 0} views
                  {t.is_official ? " · Official" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#111827]">
            Followers ({followers.length})
          </h2>
          {followers.length === 0 ? (
            <p className="mt-3 text-sm text-[#57534E]">
              Abhi koi follower nahi hai.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {followers.map((f) => (
                <li key={f.id}>
                  <Link
                    href={`/profile/${f.id}`}
                    className="font-medium text-[#1C1917] hover:text-[#15803D]"
                  >
                    {f.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-[#111827]">
            Following ({following.length})
          </h2>
          {following.length === 0 ? (
            <p className="mt-3 text-sm text-[#57534E]">
              Abhi kisi ko follow nahi kiya.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {following.map((f) => (
                <li key={f.id}>
                  <Link
                    href={`/profile/${f.id}`}
                    className="font-medium text-[#1C1917] hover:text-[#15803D]"
                  >
                    {f.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
