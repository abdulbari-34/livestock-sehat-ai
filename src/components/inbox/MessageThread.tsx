"use client";

// Message list + send box for one 1:1 thread.
// My sent messages show "Parha gaya" once read_at is set.

import { useState } from "react";
import type { MessageRow } from "@/lib/social";
import { formatMessageTime } from "@/lib/social";
import VoiceInput from "@/components/voice/VoiceInput";

export default function MessageThread({
  messages,
  myId,
  sendDisabled,
  sendDisabledReason,
  onSend,
}: {
  messages: MessageRow[];
  myId: string;
  sendDisabled: boolean;
  sendDisabledReason: string | null;
  onSend: (body: string) => Promise<string | null>;
}) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setError(null);
    setSending(true);
    const err = await onSend(text);
    setSending(false);
    if (err) {
      setError(err);
      return;
    }
    setBody("");
  }

  return (
    <div className="flex flex-col">
      <div className="space-y-3 px-4 py-4">
        {messages.length === 0 ? (
          <p className="rounded-2xl border border-[#E7E5E4] bg-white p-4 text-center text-sm text-[#57534E]">
            Abhi koi message nahi hai. Pehla message bhej kar baat shuru
            karen.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === myId;
            return (
              <div
                key={m.id}
                className={`flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 shadow-sm ${
                    mine
                      ? "bg-[#16A34A] text-white"
                      : "border border-[#E7E5E4] bg-white text-[#1C1917]"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words text-sm">
                    {m.body}
                  </p>
                  <p
                    className={`mt-1 text-right text-[11px] ${
                      mine ? "text-white/70" : "text-[#57534E]"
                    }`}
                  >
                    {formatMessageTime(m.created_at)}
                    {mine && m.read_at ? " · Parha gaya" : ""}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-[#E7E5E4] bg-white px-4 py-3">
        {sendDisabledReason && (
          <p className="mb-2 rounded-full border border-[#B91C1C]/30 bg-red-50 px-3 py-2 text-sm font-medium text-[#B91C1C]">
            {sendDisabledReason}
          </p>
        )}
        {error && (
          <p className="mb-2 rounded-full border border-[#B91C1C]/30 bg-red-50 px-3 py-2 text-sm font-medium text-[#B91C1C]">
            {error}
          </p>
        )}
        <form onSubmit={handleSend} className="flex items-end gap-2">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value.slice(0, 2000))}
            rows={2}
            maxLength={2000}
            disabled={sendDisabled || sending}
            placeholder="Message likhen..."
            className="w-full rounded-xl border border-[#E7E5E4] bg-white px-3 py-2 text-[#1C1917] focus:border-[#16A34A] focus:outline-none focus:ring-1 focus:ring-[#16A34A] disabled:opacity-60"
          />
          <VoiceInput
            onResult={(spoken) =>
              setBody((prev) => `${prev ? `${prev} ` : ""}${spoken}`.slice(0, 2000))
            }
          />
          <button
            type="submit"
            disabled={sendDisabled || sending || !body.trim()}
            className="shrink-0 rounded-full bg-[#16A34A] px-4 py-2 font-semibold text-white disabled:opacity-60"
          >
            {sending ? "Bhej rahe hain..." : "Bhejen"}
          </button>
        </form>
        <p className="mt-1 text-right text-xs text-[#57534E]">
          {body.length}/2000
        </p>
      </div>
    </div>
  );
}
