"use client";

// One 1:1 thread. Only a participant can open it.
// On open, others' unread messages are marked read. Before sending, we
// check whether the other participant blocked me. Block/Unblock and
// Report conversation are available here.

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type { MessageRow, SocialProfile } from "@/lib/social";
import {
  CONVERSATION_REPORT_REASONS,
  amIBlockedBy,
  blockUser,
  isBlockedByMe,
  reportConversation,
  unblockUser,
  type ConversationReportReason,
} from "@/lib/social";
import Avatar from "@/components/inbox/Avatar";
import MessageThread from "@/components/inbox/MessageThread";

export const dynamic = "force-dynamic";

export default function InboxThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: conversationId } = use(params);
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [isParticipant, setIsParticipant] = useState(false);
  const [other, setOther] = useState<SocialProfile | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [blockedMe, setBlockedMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reportReason, setReportReason] =
    useState<ConversationReportReason>("spam");
  const [reportDone, setReportDone] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data: sessionData } = await supabase.auth.getSession();
      const me = sessionData.session?.user.id ?? null;
      if (!mounted) return;
      setCheckedSession(true);
      if (!me) {
        setLoading(false);
        return;
      }
      setUserId(me);

      const { data: part } = await supabase
        .from("conversation_participants")
        .select("user_id")
        .eq("conversation_id", conversationId);
      const parts = (part ?? []) as { user_id: string }[];
      const mine = parts.some((p) => p.user_id === me);
      if (!mounted) return;
      setIsParticipant(mine);
      if (!mine) {
        setLoading(false);
        return;
      }
      const otherId = parts.find((p) => p.user_id !== me)?.user_id ?? null;

      const [msgsRes, profileRes] = await Promise.all([
        supabase
          .from("messages")
          .select("id, conversation_id, sender_id, body, created_at, read_at")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true }),
        otherId
          ? supabase
              .from("profiles")
              .select("id, name, city, role, avatar_url, bio")
              .eq("id", otherId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (!mounted) return;
      if (msgsRes.error) setError(msgsRes.error.message);
      else setMessages((msgsRes.data ?? []) as MessageRow[]);
      if (profileRes.data) setOther(profileRes.data as SocialProfile);
      setLoading(false);

      // Mark others' unread messages as read.
      await supabase
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId)
        .neq("sender_id", me)
        .is("read_at", null);

      if (otherId) {
        const [byMe, byOther] = await Promise.all([
          isBlockedByMe(otherId),
          amIBlockedBy(otherId),
        ]);
        if (!mounted) return;
        setBlockedByMe(byMe);
        setBlockedMe(byOther);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [conversationId]);

  async function handleSend(body: string): Promise<string | null> {
    if (!userId || !other) return "Message nahi bheja ja sakta.";
    // Re-check right before sending: blocked user cannot message.
    if (await amIBlockedBy(other.id)) {
      setBlockedMe(true);
      return "Aap message nahi bhej sakte.";
    }
    const { data, error } = await supabase
      .from("messages")
      .insert({ conversation_id: conversationId, sender_id: userId, body })
      .select("id, conversation_id, sender_id, body, created_at, read_at")
      .single();
    if (error) return error.message;
    if (data) setMessages((prev) => [...prev, data as MessageRow]);
    await supabase
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", conversationId);
    return null;
  }

  async function handleBlockToggle() {
    if (!other) return;
    setBusy(true);
    setError(null);
    const err = blockedByMe
      ? await unblockUser(other.id)
      : await blockUser(other.id);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setBlockedByMe(!blockedByMe);
  }

  async function handleReport() {
    setReportBusy(true);
    setError(null);
    const err = await reportConversation(conversationId, reportReason);
    setReportBusy(false);
    if (err) {
      setError(err);
      return;
    }
    setReportDone(true);
  }

  if (!checkedSession || loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-[#57534E] shadow-sm">
          Loading ho raha hai...
        </p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-[#111827]">Please sign in</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Inbox dekhne ke liye pehle sign in karen.
          </p>
          <Link
            href="/auth"
            className="mt-4 inline-block rounded-full bg-[#16A34A] px-4 py-2 font-semibold text-white"
          >
            Sign in karen
          </Link>
        </div>
      </div>
    );
  }

  if (!isParticipant) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-sm text-[#57534E] shadow-sm">
          Aap ko is conversation tak access nahi hai.
        </p>
        <Link
          href="/inbox"
          className="mt-3 inline-block text-sm font-semibold text-[#15803D]"
        >
          Inbox par wapas jayen
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm">
        <Link href="/inbox" className="text-sm font-semibold text-[#15803D]">
          Inbox
        </Link>
        {other && (
          <Link
            href={`/profile/${other.id}`}
            className="flex items-center gap-3"
          >
            <Avatar name={other.name} avatarUrl={other.avatar_url} size={40} />
            <span>
              <span className="block font-semibold text-[#1C1917]">
                {other.name}
              </span>
              {other.city && (
                <span className="block text-xs text-[#57534E]">
                  {other.city}
                </span>
              )}
            </span>
          </Link>
        )}
        {other && (
          <button
            type="button"
            onClick={handleBlockToggle}
            disabled={busy}
            className="rounded-full border border-[#B91C1C] px-3 py-1.5 text-sm font-semibold text-[#B91C1C] disabled:opacity-60"
          >
            {busy
              ? "Ho raha hai..."
              : blockedByMe
                ? "Unblock karen"
                : "Block karen"}
          </button>
        )}
      </div>

      {error && (
        <p className="rounded-full border border-[#B91C1C]/30 bg-red-50 px-3 py-2 text-sm font-medium text-[#B91C1C]">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-[#F0FDF4] shadow-sm">
        <MessageThread
          messages={messages}
          myId={userId}
          sendDisabled={blockedMe || blockedByMe}
          sendDisabledReason={
            blockedMe
              ? "Aap message nahi bhej sakte."
              : blockedByMe
                ? "Aap ne is user ko block kiya hua hai. Message bhejne ke liye pehle unblock karen."
                : null
          }
          onSend={handleSend}
        />
      </div>

      <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm">
        <h2 className="font-bold text-[#111827]">Conversation report karen</h2>
        {reportDone ? (
          <p className="mt-2 text-sm text-[#57534E]">
            Report bhej di gayi hai. Admin is ko review karega.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              value={reportReason}
              onChange={(e) =>
                setReportReason(e.target.value as ConversationReportReason)
              }
              className="rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-[#1C1917] focus:border-[#16A34A] focus:outline-none focus:ring-1 focus:ring-[#16A34A]"
            >
              {CONVERSATION_REPORT_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleReport}
              disabled={reportBusy}
              className="rounded-full border border-[#B91C1C] px-4 py-2 font-semibold text-[#B91C1C] disabled:opacity-60"
            >
              {reportBusy ? "Bhej rahe hain..." : "Report karen"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
