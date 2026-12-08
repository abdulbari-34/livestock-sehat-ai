// Marketplace listing photos: upload to Supabase Storage instead of
// asking the farmer to paste a photo URL. Mirrors the tips-video bucket
// pattern (migration-v2): public read, uploads only into the farmer's
// own folder (<uid>/...). Bucket + policies live in
// supabase/migration-v3-marketplace-photos.sql — run it in the Supabase
// SQL Editor before this upload can work.

import { supabase } from "@/lib/supabase/client";

export const MARKETPLACE_PHOTOS_BUCKET = "marketplace-photos";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateListingPhoto(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "Sirf photo upload karen (JPG, PNG ya WebP).";
  }
  if (file.size > MAX_BYTES) {
    return "Photo 5 MB se zyada hai, chhoti photo upload karen.";
  }
  return null;
}

export async function uploadListingPhoto(
  file: File,
  userId: string
): Promise<{ url: string; path: string } | { error: string }> {
  const bad = validateListingPhoto(file);
  if (bad) return { error: bad };
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${safeExt}`;
  const { error: uploadError } = await supabase.storage
    .from(MARKETPLACE_PHOTOS_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
  if (uploadError) {
    const msg = uploadError.message.toLowerCase();
    if (msg.includes("bucket") || msg.includes("not found")) {
      return {
        error:
          "Photo bucket abhi set nahi hua (marketplace-photos). Admin bucket banaye to upload kaam karega.",
      };
    }
    return { error: `Photo upload nahi ho saki: ${uploadError.message}` };
  }
  const url = supabase.storage
    .from(MARKETPLACE_PHOTOS_BUCKET)
    .getPublicUrl(path).data.publicUrl;
  return { url, path };
}
