"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { TIP_REPORT_REASONS, type TipReportReason } from "@/lib/tips";

export default function TipReportButton({ tipId }: { tipId: string }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<TipReportReason>("off_topic");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user.id ?? null);
    });
  }, []);

  async function submit() {
    if (!userId) return;
    setBusy(true);
    setError(null);
    const { error: insError } = await supabase.from("tip_reports").insert({
      tip_id: tipId,
      comment_id: null,
      reporter_id: userId,
      reason,
      status: "open",
    });
    if (insError) {
      setError("Report nahi ho saka, dobara koshish karen.");
    } else {
      setDone(true);
    }
    setBusy(false);
  }

  if (!userId) return null;
  if (done) {
    return (
      <span className="text-sm text-[#2D6A4F]">
        Shukriya, apki report admin ko mil gayi hai.
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full border border-[#B91C1C] bg-white px-3 py-1.5 text-sm font-semibold text-[#B91C1C]"
      >
        Report
      </button>
      {open ? (
        <span className="flex flex-col gap-2 rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-3">
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as TipReportReason)}
            className="rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-sm text-[#1C1917]"
          >
            {TIP_REPORT_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="rounded-xl border border-[#B91C1C] bg-white px-4 py-2 text-sm font-semibold text-[#B91C1C] disabled:opacity-50"
          >
            {busy ? "Rukiye..." : "Report bhejen"}
          </button>
          {error ? <span className="text-xs text-[#B91C1C]">{error}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
