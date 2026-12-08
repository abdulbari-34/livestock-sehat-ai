// Reels-only validation for Sehat Tips uploads.
// Pure function, no DOM, no duration limit, 500 MB cap, mp4/webm/mov only.
// A reel is a vertical video: height / width must be at least 1.6
// (9:16 is 1.78, near-vertical videos are accepted too).

import {
  ACCEPTED_VIDEO_TYPES,
  MAX_TIP_VIDEO_BYTES,
} from "./tips";

export const REEL_MIN_ASPECT_RATIO = 1.6;

export const REEL_ONLY_ERROR =
  "Sirf vertical (9:16) reel video upload karen";

export const REEL_TYPE_ERROR =
  "Sirf video file upload karen (mp4, webm ya mov). Ye file video nahi lagti.";

export const REEL_SIZE_ERROR =
  "Video 500 MB se zyada hai, chhoti video upload karen.";

export function validateReelVideo({
  width,
  height,
  sizeBytes,
  mimeType,
}: {
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
}): { ok: boolean; error?: string } {
  if (!mimeType || !ACCEPTED_VIDEO_TYPES.includes(mimeType)) {
    return { ok: false, error: REEL_TYPE_ERROR };
  }
  if (sizeBytes > MAX_TIP_VIDEO_BYTES) {
    return { ok: false, error: REEL_SIZE_ERROR };
  }
  if (!width || !height || width <= 0 || height <= 0) {
    return {
      ok: false,
      error: "Video ka size parha nahi ja saka, dobara koshish karen.",
    };
  }
  if (height / width < REEL_MIN_ASPECT_RATIO) {
    return { ok: false, error: REEL_ONLY_ERROR };
  }
  return { ok: true };
}
