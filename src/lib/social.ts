// Social helpers for Livestock Sehat AI v2 (profiles, follows, inbox).
// Uses the browser Supabase client; RLS enforces ownership via auth.uid().
// Column names match the v2 master document Section 8 exactly.
// Phone numbers are NEVER shown here. Messages are private: only a
// participant can read a conversation he belongs to.

import { supabase } from "@/lib/supabase/client";

export interface SocialProfile {
  id: string;
  name: string;
  city: string | null;
  role: string;
  avatar_url: string | null;
  bio: string | null;
}

export interface TipSummary {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  animal_types: string[] | null;
  city: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  status: string;
  rejection_reason: string | null;
  is_official: boolean | null;
  is_tip_of_day: boolean | null;
  views_count: number | null;
  created_at: string;
}

export interface FollowRow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface ConversationRow {
  id: string;
  created_at: string;
  last_message_at: string | null;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface ConversationListItem {
  conversation: ConversationRow;
  other: SocialProfile;
  lastMessage: MessageRow | null;
  unreadCount: number;
}

export type ConversationReportReason = "spam" | "abuse" | "scam" | "other";

export const CONVERSATION_REPORT_REASONS: {
  value: ConversationReportReason;
  label: string;
}[] = [
  { value: "spam", label: "Spam" },
  { value: "abuse", label: "Bad-zubani ya pareshan karna" },
  { value: "scam", label: "Dhoka ya fraud" },
  { value: "other", label: "Kuch aur" },
];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}

export function roleLabel(role: string): string {
  if (role === "vet") return "Vet (Doctor)";
  if (role === "admin") return "Admin";
  return "Farmer (Kissan)";
}

export async function getCurrentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export async function followUser(followingId: string): Promise<string | null> {
  const me = await getCurrentUserId();
  if (!me) return "Pehle sign in karen.";
  if (me === followingId) return "Aap khud ko follow nahi kar sakte.";
  const { error } = await supabase
    .from("user_follows")
    .insert({ follower_id: me, following_id: followingId });
  if (error) return error.message;
  return null;
}

export async function unfollowUser(followingId: string): Promise<string | null> {
  const me = await getCurrentUserId();
  if (!me) return "Pehle sign in karen.";
  const { error } = await supabase
    .from("user_follows")
    .delete()
    .eq("follower_id", me)
    .eq("following_id", followingId);
  if (error) return error.message;
  return null;
}

export async function isFollowing(followingId: string): Promise<boolean> {
  const me = await getCurrentUserId();
  if (!me || me === followingId) return false;
  const { data, error } = await supabase
    .from("user_follows")
    .select("id")
    .eq("follower_id", me)
    .eq("following_id", followingId)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function getFollowCounts(
  userId: string
): Promise<{ followers: number; following: number }> {
  const [followersRes, followingRes] = await Promise.all([
    supabase
      .from("user_follows")
      .select("id", { count: "exact", head: true })
      .eq("following_id", userId),
    supabase
      .from("user_follows")
      .select("id", { count: "exact", head: true })
      .eq("follower_id", userId),
  ]);
  return {
    followers: followersRes.count ?? 0,
    following: followingRes.count ?? 0,
  };
}

export async function getFollowers(userId: string): Promise<SocialProfile[]> {
  const { data, error } = await supabase
    .from("user_follows")
    .select("follower_id")
    .eq("following_id", userId);
  if (error || !data || data.length === 0) return [];
  const ids = (data as { follower_id: string }[]).map((r) => r.follower_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name, city, role, avatar_url, bio")
    .in("id", ids);
  return (profiles ?? []) as SocialProfile[];
}

export async function getFollowing(userId: string): Promise<SocialProfile[]> {
  const { data, error } = await supabase
    .from("user_follows")
    .select("following_id")
    .eq("follower_id", userId);
  if (error || !data || data.length === 0) return [];
  const ids = (data as { following_id: string }[]).map((r) => r.following_id);
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, name, city, role, avatar_url, bio")
    .in("id", ids);
  return (profiles ?? []) as SocialProfile[];
}

export async function blockUser(blockedId: string): Promise<string | null> {
  const me = await getCurrentUserId();
  if (!me) return "Pehle sign in karen.";
  if (me === blockedId) return "Aap khud ko block nahi kar sakte.";
  const { error } = await supabase
    .from("user_blocks")
    .insert({ blocker_id: me, blocked_id: blockedId });
  if (error) return error.message;
  return null;
}

export async function unblockUser(blockedId: string): Promise<string | null> {
  const me = await getCurrentUserId();
  if (!me) return "Pehle sign in karen.";
  const { error } = await supabase
    .from("user_blocks")
    .delete()
    .eq("blocker_id", me)
    .eq("blocked_id", blockedId);
  if (error) return error.message;
  return null;
}

export async function isBlockedByMe(otherId: string): Promise<boolean> {
  const me = await getCurrentUserId();
  if (!me) return false;
  const { data, error } = await supabase
    .from("user_blocks")
    .select("id")
    .eq("blocker_id", me)
    .eq("blocked_id", otherId)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

// True when the other user has blocked me, so I cannot message them.
export async function amIBlockedBy(otherId: string): Promise<boolean> {
  const me = await getCurrentUserId();
  if (!me) return false;
  const { data, error } = await supabase
    .from("user_blocks")
    .select("id")
    .eq("blocker_id", otherId)
    .eq("blocked_id", me)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function getOrCreateConversation(
  otherUserId: string
): Promise<{ id: string | null; error: string | null }> {
  const me = await getCurrentUserId();
  if (!me) return { id: null, error: "Pehle sign in karen." };
  if (me === otherUserId) {
    return { id: null, error: "Aap khud ko message nahi bhej sakte." };
  }

  // Find an existing 1:1 conversation: a conversation where both of us
  // are participants.
  const { data: myRows } = await supabase
    .from("conversation_participants")
    .select("conversation_id")
    .eq("user_id", me);
  const myIds = ((myRows ?? []) as { conversation_id: string }[]).map(
    (r) => r.conversation_id
  );
  if (myIds.length > 0) {
    const { data: shared } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", otherUserId)
      .in("conversation_id", myIds)
      .limit(1);
    const found = (shared ?? []) as { conversation_id: string }[];
    if (found.length > 0) return { id: found[0].conversation_id, error: null };
  }

  const { data: convo, error: convoError } = await supabase
    .from("conversations")
    .insert({})
    .select("id")
    .single();
  if (convoError || !convo) {
    return { id: null, error: convoError?.message ?? "Conversation nahi bani." };
  }
  const conversationId = (convo as { id: string }).id;
  const { error: partsError } = await supabase
    .from("conversation_participants")
    .insert([
      { conversation_id: conversationId, user_id: me },
      { conversation_id: conversationId, user_id: otherUserId },
    ]);
  if (partsError) {
    return { id: null, error: partsError.message };
  }
  return { id: conversationId, error: null };
}

export async function reportConversation(
  conversationId: string,
  reason: ConversationReportReason
): Promise<string | null> {
  const me = await getCurrentUserId();
  if (!me) return "Pehle sign in karen.";
  const { error } = await supabase.from("tip_reports").insert({
    conversation_id: conversationId,
    tip_id: null,
    comment_id: null,
    reporter_id: me,
    reason,
    status: "open",
  });
  if (error) return error.message;
  return null;
}

export async function isVerifiedVet(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("vets")
    .select("id")
    .eq("user_id", userId)
    .eq("is_verified", true)
    .limit(1);
  if (error) return false;
  return (data ?? []).length > 0;
}
