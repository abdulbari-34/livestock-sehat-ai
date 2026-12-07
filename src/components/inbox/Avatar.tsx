// Small avatar: photo when avatar_url is set, initials fallback otherwise.
// No phone number or private data is shown here.

import { initials } from "@/lib/social";

export default function Avatar({
  name,
  avatarUrl,
  size = 48,
}: {
  name: string;
  avatarUrl: string | null | undefined;
  size?: number;
}) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-[#1B4332] font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.max(13, size * 0.36) }}
    >
      {initials(name)}
    </span>
  );
}
