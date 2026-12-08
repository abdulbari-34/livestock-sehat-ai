"use client";

// Inbox conversation list. Guest sees a sign-in prompt.
// Only conversations I participate in are ever fetched.

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import type {
  ConversationListItem,
  ConversationRow,
  MessageRow,
  SocialProfile,
} from "@/lib/social";
import { formatMessageTime } from "@/lib/social";
import Avatar from "@/components/inbox/Avatar";

export const dynamic = "force-dynamic";

export default function InboxPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [items, setItems] = useState<ConversationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

      const { data: myParts, error: partsError } = await supabase
        .from("conversation_participants")
        .select("conversation_id")
        .eq("user_id", me);
      if (partsError) {
        if (!mounted) return;
        setError(partsError.message);
        setLoading(false);
        return;
      }
      const convoIds = ((myParts ?? []) as { conversation_id: string }[]).map(
        (r) => r.conversation_id
      );
      if (convoIds.length === 0) {
        setLoading(false);
        return;
      }

      const [convosRes, othersRes, messagesRes] = await Promise.all([
        supabase
          .from("conversations")
          .select("id, created_at, last_message_at")
          .in("id", convoIds)
          .order("last_message_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("conversation_participants")
          .select("conversation_id, user_id")
          .in("conversation_id", convoIds)
          .neq("user_id", me),
        supabase
          .from("messages")
          .select("id, conversation_id, sender_id, body, created_at, read_at")
          .in("conversation_id", convoIds)
          .order("created_at", { ascending: false }),
      ]);
      if (!mounted) return;
      if (convosRes.error) {
        setError(convosRes.error.message);
        setLoading(false);
        return;
      }
      if (othersRes.error) {
        setError(othersRes.error.message);
        setLoading(false);
        return;
      }

      const convos = (convosRes.data ?? []) as ConversationRow[];
      const otherParts = (othersRes.data ?? []) as {
        conversation_id: string;
        user_id: string;
      }[];
      const allMessages = (messagesRes.data ?? []) as MessageRow[];

      const otherIds = [...new Set(otherParts.map((p) => p.user_id))];
      const { data: profiles } =
        otherIds.length > 0
          ? await supabase
              .from("profiles")
              .select("id, name, city, role, avatar_url, bio")
              .in("id", otherIds)
          : { data: [] as SocialProfile[] };
      if (!mounted) return;
      const profileById = new Map(
        ((profiles ?? []) as SocialProfile[]).map((p) => [p.id, p])
      );
      const otherByConvo = new Map(
        otherParts.map((p) => [p.conversation_id, p.user_id])
      );

      const list: ConversationListItem[] = convos
        .map((c) => {
          const otherId = otherByConvo.get(c.id);
          const other = otherId ? profileById.get(otherId) : undefined;
          if (!other) return null;
          const convoMessages = allMessages.filter(
            (m) => m.conversation_id === c.id
          );
          return {
            conversation: c,
            other,
            lastMessage: convoMessages[0] ?? null,
            unreadCount: convoMessages.filter(
              (m) => m.sender_id !== me && !m.read_at
            ).length,
          } as ConversationListItem;
        })
        .filter((x): x is ConversationListItem => x !== null);
      setItems(list);
      setLoading(false);
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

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
            className="mt-4 inline-block rounded-full bg-[#15803D] px-4 py-2 font-semibold text-white"
          >
            Sign in karen
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-extrabold text-[#111827]">Inbox</h1>
      {error && (
        <p className="rounded-full border border-[#B91C1C]/30 bg-red-50 px-3 py-2 text-sm font-medium text-[#B91C1C]">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <p className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-sm text-[#57534E] shadow-sm">
          Abhi koi conversation nahi hai. Kisi creator ki profile par ja kar
          Message karen.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.conversation.id}
              className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm"
            >
              <Link
                href={`/inbox/${item.conversation.id}`}
                className="flex items-center gap-3 px-4 py-3"
              >
                <Avatar
                  name={item.other.name}
                  avatarUrl={item.other.avatar_url}
                  size={48}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[#1C1917]">
                      {item.other.name}
                    </span>
                    {item.lastMessage && (
                      <span className="shrink-0 text-xs text-[#57534E]">
                        {formatMessageTime(item.lastMessage.created_at)}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-[#57534E]">
                    {item.lastMessage
                      ? item.lastMessage.body
                      : "Abhi koi message nahi hai."}
                  </span>
                </span>
                {item.unreadCount > 0 && (
                  <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[#15803D] px-1.5 text-xs font-bold text-white">
                    {item.unreadCount}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
