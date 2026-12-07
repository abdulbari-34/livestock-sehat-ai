"use client";

// On the creator page, the owner also sees his own pending tips.
// Visitors only ever see approved tips (the server page handles those).

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { TipSummary } from "@/lib/social";
import { getCurrentUserId } from "@/lib/social";

export default function OwnPendingTips({ userId }: { userId: string }) {
  const [tips, setTips] = useState<TipSummary[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const me = await getCurrentUserId();
      if (!mounted) return;
      if (!me || me !== userId) {
        setChecked(true);
        return;
      }
      setIsOwner(true);
      const { data } = await supabase
        .from("sehat_tips")
        .select(
          "id, title, description, category, animal_types, city, video_url, thumbnail_url, status, rejection_reason, is_official, is_tip_of_day, views_count, created_at"
        )
        .eq("creator_id", userId)
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      if (!mounted) return;
      setTips((data ?? []) as TipSummary[]);
      setChecked(true);
    }
    load();
    return () => {
      mounted = false;
    };
  }, [userId]);

  if (!checked || !isOwner || tips.length === 0) return null;

  return (
    <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-[#1B4332]">
        Aapki pending tips ({tips.length})
      </h2>
      <p className="mt-1 text-sm text-[#57534E]">
        Ye tips sirf aap ko dikh rahi hain. Admin approve karega to ye sab ko
        dikhne lagen gi.
      </p>
      <ul className="mt-3 space-y-2">
        {tips.map((t) => (
          <li
            key={t.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E5E4] px-3 py-2"
          >
            <Link
              href={`/tips/${t.id}`}
              className="font-medium text-[#1C1917] hover:text-[#2D6A4F]"
            >
              {t.title}
            </Link>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-[#B45309]">
              Pending
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
