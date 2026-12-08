"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { SehatTip, TipReport } from "@/lib/tips";
import {
  TIP_REPORT_REASON_LABELS,
  animalLabels,
  categoryLabel,
  todayDateString,
} from "@/lib/tips";

interface Stats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  reportsOpen: number;
}

interface TopCreator {
  creatorId: string;
  name: string;
  approvedCount: number;
}

const EMPTY_STATS: Stats = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  reportsOpen: 0,
};

export default function TipsAdmin() {
  const [checkedRole, setCheckedRole] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [topCreators, setTopCreators] = useState<TopCreator[]>([]);
  const [pendingTips, setPendingTips] = useState<SehatTip[]>([]);
  const [approvedTips, setApprovedTips] = useState<SehatTip[]>([]);
  const [reports, setReports] = useState<TipReport[]>([]);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    setNotice(null);

    const { data: sessionData } = await supabase.auth.getSession();
    const me = sessionData.session?.user.id;
    if (!me) {
      setCheckedRole(true);
      setLoading(false);
      return;
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", me)
      .single();
    const admin = (profile as { role: string } | null)?.role === "admin";
    setIsAdmin(admin);
    setCheckedRole(true);
    if (!admin) {
      setLoading(false);
      return;
    }

    const [
      { count: total },
      { count: pending },
      { count: approved },
      { count: rejected },
      { count: reportsOpen },
    ] = await Promise.all([
      supabase.from("sehat_tips").select("id", { count: "exact", head: true }),
      supabase.from("sehat_tips").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("sehat_tips").select("id", { count: "exact", head: true }).eq("status", "approved"),
      supabase.from("sehat_tips").select("id", { count: "exact", head: true }).eq("status", "rejected"),
      supabase.from("tip_reports").select("id", { count: "exact", head: true }).eq("status", "open"),
    ]);
    setStats({
      total: total ?? 0,
      pending: pending ?? 0,
      approved: approved ?? 0,
      rejected: rejected ?? 0,
      reportsOpen: reportsOpen ?? 0,
    });

    const { data: pendingRows, error: pendingError } = await supabase
      .from("sehat_tips")
      .select(
        "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url)"
      )
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (pendingError) {
      setError("Tips load nahi ho sakin, dobara koshish karen.");
      setLoading(false);
      return;
    }
    setPendingTips((pendingRows ?? []) as unknown as SehatTip[]);

    const { data: approvedRows } = await supabase
      .from("sehat_tips")
      .select(
        "id, creator_id, title, description, category, animal_types, city, video_url, thumbnail_url, video_duration_seconds, video_size_bytes, language, status, rejection_reason, is_official, is_tip_of_day, tip_date, views_count, created_at, approved_at, profiles:profiles(id, name, city, role, avatar_url)"
      )
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(50);
    const approvedList = (approvedRows ?? []) as unknown as SehatTip[];
    setApprovedTips(approvedList);

    // Top creators by approved tips.
    const { data: allApproved } = await supabase
      .from("sehat_tips")
      .select("creator_id, profiles:profiles(name)")
      .eq("status", "approved");
    const counts = new Map<string, { name: string; count: number }>();
    for (const row of (allApproved ?? []) as unknown as {
      creator_id: string;
      profiles: { name: string } | null;
    }[]) {
      const prev = counts.get(row.creator_id) ?? {
        name: row.profiles?.name ?? "Farmer",
        count: 0,
      };
      counts.set(row.creator_id, { ...prev, count: prev.count + 1 });
    }
    setTopCreators(
      [...counts.entries()]
        .map(([creatorId, v]) => ({
          creatorId,
          name: v.name,
          approvedCount: v.count,
        }))
        .sort((a, b) => b.approvedCount - a.approvedCount)
        .slice(0, 10)
    );

    const { data: reportRows } = await supabase
      .from("tip_reports")
      .select(
        "id, tip_id, comment_id, reporter_id, reason, status, created_at, sehat_tips:sehat_tips(id, title), tip_comments:tip_comments(id, body)"
      )
      .eq("status", "open")
      .order("created_at", { ascending: false });
    setReports((reportRows ?? []) as unknown as TipReport[]);
    setLoading(false);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function approveTip(tipId: string) {
    setBusyId(tipId);
    setError(null);
    const { error: updError } = await supabase
      .from("sehat_tips")
      .update({ status: "approved", approved_at: new Date().toISOString() })
      .eq("id", tipId);
    if (updError) {
      setError("Approve nahi ho saka, dobara koshish karen.");
    } else {
      setNotice("Tip approve ho gayi, ab feed mein nazar aayegi.");
      await loadAll();
    }
    setBusyId(null);
  }

  async function rejectTip(tipId: string) {
    if (!rejectReason.trim()) {
      setError("Reject karne ke liye wajah likhen, creator ko ye wajah dikhegi.");
      return;
    }
    setBusyId(tipId);
    setError(null);
    const { error: updError } = await supabase
      .from("sehat_tips")
      .update({ status: "rejected", rejection_reason: rejectReason.trim() })
      .eq("id", tipId);
    if (updError) {
      setError("Reject nahi ho saka, dobara koshish karen.");
    } else {
      setNotice("Tip reject ho gayi, creator ko wajah dikhegi.");
      setRejectingId(null);
      setRejectReason("");
      await loadAll();
    }
    setBusyId(null);
  }

  async function pickTipOfDay(tipId: string) {
    setBusyId(tipId);
    setError(null);
    // Clear the flag on every other tip, then set it on the chosen one.
    const { error: clearError } = await supabase
      .from("sehat_tips")
      .update({ is_tip_of_day: false })
      .eq("is_tip_of_day", true);
    if (clearError) {
      setError("Tip of the Day set nahi ho saka, dobara koshish karen.");
      setBusyId(null);
      return;
    }
    const { error: setError2 } = await supabase
      .from("sehat_tips")
      .update({ is_tip_of_day: true, tip_date: todayDateString() })
      .eq("id", tipId);
    if (setError2) {
      setError("Tip of the Day set nahi ho saka, dobara koshish karen.");
    } else {
      setNotice("Tip of the Day set ho gayi, feed aur homepage par pin hogi.");
      await loadAll();
    }
    setBusyId(null);
  }

  async function markReportReviewed(reportId: string) {
    setBusyId(reportId);
    const { error: updError } = await supabase
      .from("tip_reports")
      .update({ status: "reviewed" })
      .eq("id", reportId);
    if (updError) {
      setError("Report update nahi ho saki, dobara koshish karen.");
    } else {
      setNotice("Report reviewed mark ho gayi.");
      await loadAll();
    }
    setBusyId(null);
  }

  async function deleteReportedContent(report: TipReport) {
    setBusyId(report.id);
    setError(null);
    if (report.tip_id) {
      const { error: delError } = await supabase
        .from("sehat_tips")
        .delete()
        .eq("id", report.tip_id);
      if (delError) {
        setError("Tip delete nahi ho saki, dobara koshish karen.");
        setBusyId(null);
        return;
      }
    } else if (report.comment_id) {
      const { error: delError } = await supabase
        .from("tip_comments")
        .delete()
        .eq("id", report.comment_id);
      if (delError) {
        setError("Comment delete nahi ho saka, dobara koshish karen.");
        setBusyId(null);
        return;
      }
    }
    await supabase
      .from("tip_reports")
      .update({ status: "actioned" })
      .eq("id", report.id);
    setNotice("Content delete ho gaya aur report actioned mark ho gayi.");
    await loadAll();
    setBusyId(null);
  }

  if (!checkedRole || loading) {
    return (
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#111827]">Sehat Tips Admin</h2>
        <p className="mt-2 text-sm text-[#57534E]">Load ho raha hai...</p>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-[#111827]">Sehat Tips Admin</h2>
        <p className="mt-2 text-sm text-[#57534E]">
          Ye section sirf admin ke liye hai.
        </p>
      </section>
    );
  }

  const currentTipOfDay = approvedTips.find((t) => t.is_tip_of_day);

  return (
    <section className="space-y-6 rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#111827]">Sehat Tips Admin</h2>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="rounded-full border border-[#16A34A] bg-white px-3 py-1.5 text-sm font-semibold text-[#15803D]"
        >
          Refresh
        </button>
      </div>

      {notice ? (
        <p className="rounded-xl bg-[#EAF4EC] px-3 py-2 text-sm font-semibold text-[#166534]">
          {notice}
        </p>
      ) : null}
      {error ? <p className="text-sm text-[#B91C1C]">{error}</p> : null}

      {/* (d) Tips stats */}
      <div>
        <h3 className="font-bold text-[#111827]">Tips Stats</h3>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[
            { label: "Total tips", value: stats.total },
            { label: "Pending", value: stats.pending },
            { label: "Approved", value: stats.approved },
            { label: "Rejected", value: stats.rejected },
            { label: "Open reports", value: stats.reportsOpen },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-[#E7E5E4] bg-[#F0FDF4] p-3 text-center"
            >
              <p className="text-xl font-bold text-[#15803D]">{s.value}</p>
              <p className="text-xs text-[#57534E]">{s.label}</p>
            </div>
          ))}
        </div>
        <h4 className="mt-4 font-semibold text-[#15803D]">
          Top creators (approved tips)
        </h4>
        {topCreators.length === 0 ? (
          <p className="mt-1 text-sm text-[#57534E]">
            Abhi koi approved tip nahi hai.
          </p>
        ) : (
          <ul className="mt-1 space-y-1 text-sm text-[#57534E]">
            {topCreators.map((c) => (
              <li key={c.creatorId}>
                {c.name} ({c.approvedCount} approved)
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* (a) Moderation queue */}
      <div>
        <h3 className="font-bold text-[#111827]">
          Moderation Queue ({pendingTips.length} pending)
        </h3>
        {pendingTips.length === 0 ? (
          <p className="mt-1 text-sm text-[#57534E]">
            Koi pending tip nahi hai.
          </p>
        ) : (
          <div className="mt-2 space-y-4">
            {pendingTips.map((tip) => (
              <article
                key={tip.id}
                className="rounded-xl border border-[#E7E5E4] bg-[#F0FDF4] p-3"
              >
                <div className="flex flex-wrap gap-3">
                  {tip.video_url ? (
                    <video
                      src={tip.video_url}
                      poster={tip.thumbnail_url ?? undefined}
                      muted
                      playsInline
                      preload="metadata"
                      controls
                      className="aspect-[9/16] w-32 shrink-0 rounded-xl bg-black object-cover"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#1C1917]">{tip.title}</p>
                    <p className="mt-1 text-sm text-[#57534E]">
                      {tip.description}
                    </p>
                    <p className="mt-1 text-xs text-[#57534E]">
                      {tip.profiles?.name ?? "Farmer"} | {categoryLabel(tip.category)} |{" "}
                      {animalLabels(tip.animal_types).join(", ")} | {tip.city}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => approveTip(tip.id)}
                        disabled={busyId === tip.id}
                        className="rounded-full bg-[#16A34A] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(
                            rejectingId === tip.id ? null : tip.id
                          );
                          setRejectReason("");
                        }}
                        disabled={busyId === tip.id}
                        className="rounded-full border border-[#B91C1C] bg-white px-3 py-1.5 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <Link
                        href={`/tips/${tip.id}`}
                        className="rounded-full border border-[#16A34A] bg-white px-3 py-1.5 text-sm font-semibold text-[#15803D]"
                      >
                        Kholein
                      </Link>
                    </div>
                    {rejectingId === tip.id ? (
                      <div className="mt-2">
                        <label className="mb-1 block text-xs font-semibold text-[#57534E]">
                          Reject ki wajah (creator ko dikhegi)
                        </label>
                        <textarea
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          rows={2}
                          placeholder="Misal: Livestock tip nahi hai"
                          className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]"
                        />
                        <button
                          type="button"
                          onClick={() => rejectTip(tip.id)}
                          disabled={busyId === tip.id}
                          className="mt-2 rounded-full border border-[#B91C1C] bg-white px-3 py-1.5 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
                        >
                          {busyId === tip.id ? "Rukiye..." : "Reject confirm karen"}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* (b) Tip of the Day picker */}
      <div>
        <h3 className="font-bold text-[#111827]">Tip of the Day</h3>
        {currentTipOfDay ? (
          <p className="mt-1 text-sm text-[#57534E]">
            Aaj ki tip: {currentTipOfDay.title} ({currentTipOfDay.tip_date})
          </p>
        ) : (
          <p className="mt-1 text-sm text-[#57534E]">
            Aaj ke liye koi Tip of the Day nahi chuni gayi.
          </p>
        )}
        {approvedTips.length === 0 ? (
          <p className="mt-1 text-sm text-[#57534E]">
            Koi approved tip nahi hai.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {approvedTips.slice(0, 20).map((tip) => (
              <li
                key={tip.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] bg-[#F0FDF4] px-3 py-2"
              >
                <span className="text-sm text-[#1C1917]">
                  {tip.is_tip_of_day ? "Aaj ki tip: " : ""}
                  {tip.title}
                  <span className="text-xs text-[#57534E]">
                    {" "}
                    ({tip.profiles?.name ?? "Farmer"})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => pickTipOfDay(tip.id)}
                  disabled={busyId === tip.id || tip.is_tip_of_day}
                  className="rounded-full bg-[#16A34A] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {tip.is_tip_of_day ? "Selected" : "Tip of the Day banayen"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* (c) Reports queue */}
      <div>
        <h3 className="font-bold text-[#111827]">
          Reports Queue ({reports.length} open)
        </h3>
        {reports.length === 0 ? (
          <p className="mt-1 text-sm text-[#57534E]">Koi open report nahi hai.</p>
        ) : (
          <div className="mt-2 space-y-3">
            {reports.map((report) => (
              <article
                key={report.id}
                className="rounded-xl border border-[#E7E5E4] bg-[#F0FDF4] p-3"
              >
                <p className="text-sm font-semibold text-[#1C1917]">
                  {TIP_REPORT_REASON_LABELS[report.reason]}
                </p>
                {report.tip_id ? (
                  <p className="mt-1 text-sm text-[#57534E]">
                    Tip:{" "}
                    <Link
                      href={`/tips/${report.tip_id}`}
                      className="font-semibold text-[#15803D] underline"
                    >
                      {report.sehat_tips?.title ?? report.tip_id}
                    </Link>
                  </p>
                ) : null}
                {report.comment_id ? (
                  <p className="mt-1 text-sm text-[#57534E]">
                    Comment: {report.tip_comments?.body ?? report.comment_id}
                  </p>
                ) : null}
                <p className="mt-1 text-xs text-[#57534E]">
                  {new Date(report.created_at).toLocaleString()}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => markReportReviewed(report.id)}
                    disabled={busyId === report.id}
                    className="rounded-full border border-[#16A34A] bg-white px-3 py-1.5 text-sm font-semibold text-[#15803D] disabled:opacity-50"
                  >
                    Mark reviewed
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteReportedContent(report)}
                    disabled={busyId === report.id}
                    className="rounded-full border border-[#B91C1C] bg-white px-3 py-1.5 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
                  >
                    Delete content
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
