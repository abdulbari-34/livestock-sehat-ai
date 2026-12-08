import Link from "next/link";
import { getServerSupabase } from "@/lib/supabase/server";
import type { SehatTip, TipComment } from "@/lib/tips";
import { TIP_DISCLAIMER, animalLabels, categoryLabel, formatCount } from "@/lib/tips";
import TipDetailGate from "./TipDetailGate";
import TipDetailClient from "./TipDetailClient";
import TipReportButton from "./TipReportButton";

export const dynamic = "force-dynamic";

const TIP_SELECT =
  "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url, bio)";

export default async function TipDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = getServerSupabase();

  const { data: tipRow } = await supabase
    .from("sehat_tips")
    .select(TIP_SELECT)
    .eq("id", id)
    .eq("status", "approved")
    .single();

  // Not publicly visible (pending / rejected / missing): the client gate
  // re-checks with the signed-in browser session, so the creator or an
  // admin can still view their own tip. Everyone else sees the not-found
  // message, never the tip content.
  if (!tipRow) {
    return <TipDetailGate tipId={id} />;
  }

  const tip = tipRow as unknown as SehatTip;

  // Fire-and-forget view count increment (approximate, never blocks render).
  void (async () => {
    try {
      await supabase
        .from("sehat_tips")
        .update({ views_count: (tip.views_count ?? 0) + 1 })
        .eq("id", id);
    } catch {
      // Ignore view-count errors.
    }
  })();

  const [{ count: likeCount }, { count: commentCount }] = await Promise.all([
    supabase.from("tip_likes").select("id", { count: "exact", head: true }).eq("tip_id", id),
    supabase.from("tip_comments").select("id", { count: "exact", head: true }).eq("tip_id", id),
  ]);

  const { data: vetRows } = await supabase
    .from("vets")
    .select("id")
    .eq("user_id", tip.creator_id)
    .eq("is_verified", true)
    .limit(1);
  const isVetVerified = (vetRows ?? []).length > 0;

  const { data: commentRows } = await supabase
    .from("tip_comments")
    .select(
      "id, tip_id, user_id, parent_id, body, created_at, profiles:profiles(id, name, city, role, avatar_url)"
    )
    .eq("tip_id", id)
    .is("parent_id", null)
    .order("created_at", { ascending: false });
  const topComments = (commentRows ?? []) as unknown as TipComment[];

  let replies: TipComment[] = [];
  if (topComments.length > 0) {
    const { data: replyRows } = await supabase
      .from("tip_comments")
      .select(
        "id, tip_id, user_id, parent_id, body, created_at, profiles:profiles(id, name, city, role, avatar_url)"
      )
      .eq("tip_id", id)
      .in(
        "parent_id",
        topComments.map((c) => c.id)
      )
      .order("created_at", { ascending: true });
    replies = (replyRows ?? []) as unknown as TipComment[];
  }

  // Vet badge on comments: verified vet user ids.
  const commentUserIds = [
    ...topComments.map((c) => c.user_id),
    ...replies.map((r) => r.user_id),
  ];
  let commentVetIds = new Set<string>();
  if (commentUserIds.length > 0) {
    const { data: cvRows } = await supabase
      .from("vets")
      .select("user_id")
      .eq("is_verified", true)
      .in("user_id", commentUserIds);
    commentVetIds = new Set(
      (cvRows ?? [])
        .map((v: { user_id: string | null }) => v.user_id)
        .filter(Boolean) as string[]
    );
  }
  const markVet = (c: TipComment): TipComment => ({
    ...c,
    is_vet_verified: commentVetIds.has(c.user_id),
  });
  const comments: TipComment[] = topComments.map((c) => ({
    ...markVet(c),
    replies: replies.filter((r) => r.parent_id === c.id).map(markVet),
  }));

  const tipUrl = `/tips/${tip.id}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${tip.title} https://livestock.abdulbari.online${tipUrl}`
  )}`;

  return (
    <div className="-mx-4 -my-6 min-h-[70vh] bg-[#FAF9F6] px-4 py-6 sm:-mx-6 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/tips" className="text-sm font-semibold text-[#2D6A4F]">
          Wapas Sehat Tips par
        </Link>

        <div className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white shadow-sm">
          {tip.video_url ? (
            <div className="mx-auto w-full max-w-[420px] bg-black">
              <video
                src={tip.video_url}
                poster={tip.thumbnail_url ?? undefined}
                muted
                playsInline
                preload="metadata"
                controls
                className="aspect-[9/16] w-full object-cover"
              />
            </div>
          ) : (
            <div className="mx-auto flex aspect-[9/16] w-full max-w-[420px] items-center justify-center bg-[#EAF4EC] px-6 text-center text-sm text-[#57534E]">
              Is tip ki video abhi available nahi hai.
            </div>
          )}

          <div className="space-y-3 p-4 sm:p-5">
            <h1 className="text-xl font-bold text-[#1B4332]">{tip.title}</h1>
            <p className="text-sm text-[#57534E]">{tip.description}</p>

            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-[#EAF4EC] px-2.5 py-1 text-xs font-semibold text-[#2D6A4F]">
                {categoryLabel(tip.category)}
              </span>
              {animalLabels(tip.animal_types).map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E]"
                >
                  {label}
                </span>
              ))}
              <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs font-semibold text-[#57534E]">
                {tip.city}
              </span>
              {tip.is_official ? (
                <span className="rounded-full bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white">
                  Official
                </span>
              ) : null}
              <span className="rounded-full border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs text-[#57534E]">
                {formatCount(tip.views_count)} views
              </span>
            </div>

            <p className="rounded-xl bg-[#EAF4EC] px-3 py-2 text-sm font-semibold text-[#1B4332]">
              {TIP_DISCLAIMER}
            </p>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#E7E5E4] pt-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-[#2D6A4F] bg-white px-3 py-1.5 text-sm font-semibold text-[#2D6A4F]"
              >
                WhatsApp par share karen
              </a>
              <TipReportButton tipId={tip.id} />
            </div>
          </div>
        </div>

        <TipDetailClient
          tip={tip}
          comments={comments}
          likeCount={likeCount ?? 0}
          commentCount={commentCount ?? 0}
          isVetVerified={isVetVerified}
        />
      </div>
    </div>
  );
}
