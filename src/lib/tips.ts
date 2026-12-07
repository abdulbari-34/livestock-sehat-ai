// Sehat Tips shared types, constants and helpers.
// Column names match the v2 master document Section 8 exactly
// (sehat_tips, tip_comments, tip_likes, tip_bookmarks, tip_reports,
// user_follows). Do not edit src/lib/types.ts or src/lib/constants.ts.

import type { AnimalType } from "./types";
import { ANIMAL_TYPE_LABELS } from "./constants";

export type TipCategory =
  | "sehat"
  | "khuraak"
  | "doodh"
  | "nasl"
  | "safai"
  | "mausam"
  | "mandi";

export type TipStatus = "pending" | "approved" | "rejected";

export type TipReportReason =
  | "off_topic"
  | "wrong_advice"
  | "dosage"
  | "spam"
  | "other";

export type TipReportStatus = "open" | "reviewed" | "actioned";

export interface TipCreator {
  id: string;
  name: string;
  city: string | null;
  role?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
}

export interface SehatTip {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  category: TipCategory;
  animal_types: AnimalType[];
  city: string;
  video_url: string | null;
  thumbnail_url: string | null;
  video_duration_seconds: number | null;
  video_size_bytes: number | null;
  language: string | null;
  status: TipStatus;
  rejection_reason: string | null;
  is_official: boolean;
  is_tip_of_day: boolean;
  tip_date: string | null;
  views_count: number;
  created_at: string;
  approved_at: string | null;
  profiles?: TipCreator | null;
  like_count?: number;
  comment_count?: number;
  liked_by_me?: boolean;
  saved_by_me?: boolean;
  is_vet_verified?: boolean;
}

export interface TipComment {
  id: string;
  tip_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  profiles?: TipCreator | null;
  is_vet_verified?: boolean;
  replies?: TipComment[];
}

export interface TipLike {
  id: string;
  tip_id: string;
  user_id: string;
  created_at: string;
}

export interface TipBookmark {
  id: string;
  tip_id: string;
  user_id: string;
  created_at: string;
}

export interface TipReport {
  id: string;
  tip_id: string | null;
  comment_id: string | null;
  reporter_id: string;
  reason: TipReportReason;
  status: TipReportStatus;
  created_at: string;
  sehat_tips?: { id: string; title: string } | null;
  tip_comments?: { id: string; body: string } | null;
}

export interface UserFollow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export const TIP_CATEGORIES: { value: TipCategory; label: string }[] = [
  { value: "sehat", label: "Sehat" },
  { value: "khuraak", label: "Khuraak" },
  { value: "doodh", label: "Doodh" },
  { value: "nasl", label: "Nasl" },
  { value: "safai", label: "Safai" },
  { value: "mausam", label: "Mausam" },
  { value: "mandi", label: "Mandi" },
];

export const TIP_CATEGORY_LABELS: Record<TipCategory, string> = {
  sehat: "Sehat",
  khuraak: "Khuraak",
  doodh: "Doodh",
  nasl: "Nasl",
  safai: "Safai",
  mausam: "Mausam",
  mandi: "Mandi",
};

export const TIP_STATUS_LABELS: Record<TipStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export const TIP_REPORT_REASONS: { value: TipReportReason; label: string }[] = [
  { value: "off_topic", label: "Livestock se mutaliq nahi" },
  { value: "wrong_advice", label: "Ghalat ya khatarnak mashwara" },
  { value: "dosage", label: "Dawaai ki dose batai gayi" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Kuch aur" },
];

export const TIP_REPORT_REASON_LABELS: Record<TipReportReason, string> = {
  off_topic: "Livestock se mutaliq nahi",
  wrong_advice: "Ghalat ya khatarnak mashwara",
  dosage: "Dawaai ki dose batai gayi",
  spam: "Spam",
  other: "Kuch aur",
};

export const TIP_DISCLAIMER =
  "Ye mashwara hai, ilaaj nahi, vet se confirm karen.";

export const TIPS_VIDEO_BUCKET = "sehat-tips-videos";

export const MAX_TIP_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB, no duration limit

export const ACCEPTED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

export const ACCEPTED_VIDEO_EXTENSIONS = ["mp4", "webm", "mov"];

export const TIP_TITLE_MAX = 100;
export const TIP_DESCRIPTION_MAX = 300;
export const TIP_COMMENT_MAX = 500;

export function categoryLabel(category: TipCategory | string): string {
  return TIP_CATEGORY_LABELS[category as TipCategory] ?? category;
}

export function animalLabels(types: AnimalType[] | null | undefined): string[] {
  if (!types) return [];
  return types.map((t) => ANIMAL_TYPE_LABELS[t] ?? t);
}

export function initialsOf(name: string | null | undefined): string {
  const clean = (name ?? "").trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return (first + second).toUpperCase();
}

export function formatCount(n: number | null | undefined): string {
  const v = n ?? 0;
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(v);
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}
