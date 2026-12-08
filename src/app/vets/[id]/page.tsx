"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import { ANIMAL_TYPE_LABELS } from "@/lib/constants";
import type { Animal, BookingStatus, Vet, VetBooking } from "@/lib/types";

function todayLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function statusBadge(status: BookingStatus) {
  if (status === "confirmed") {
    return (
      <span className="inline-block rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-800">
        Confirmed
      </span>
    );
  }
  if (status === "completed") {
    return (
      <span className="inline-block rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-800">
        Completed
      </span>
    );
  }
  if (status === "cancelled") {
    return (
      <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
        Cancelled
      </span>
    );
  }
  return (
    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
      Requested
    </span>
  );
}

export default function VetDetailPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [vet, setVet] = useState<Vet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState<string | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [myBookings, setMyBookings] = useState<VetBooking[]>([]);
  const [vetBookings, setVetBookings] = useState<VetBooking[]>([]);
  const [visitDate, setVisitDate] = useState("");
  const [selectedAnimalId, setSelectedAnimalId] = useState("");
  const [notes, setNotes] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccess, setBookingSuccess] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const isOwnClinic = Boolean(userId && vet && vet.user_id && vet.user_id === userId);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user.id ?? null;
      setUserId(uid);

      const { data, error: fetchError } = await supabase
        .from("vets")
        .select("id, user_id, clinic_name, city, phone, fee_pkr, experience_years, is_verified, created_at")
        .eq("id", id)
        .single();
      if (fetchError || !data) {
        setError("Vet nahi mila.");
        setLoading(false);
        return;
      }
      const vetRow = data as Vet;
      setVet(vetRow);

      if (uid) {
        const { data: animalsData } = await supabase
          .from("animals")
          .select("id, owner_id, type, breed, name_or_tag, age_years, age_months, gender, weight_kg, photo_url, purchase_date, purchase_price_pkr, status, created_at")
          .eq("owner_id", uid)
          .order("created_at", { ascending: false });
        setAnimals((animalsData ?? []) as Animal[]);

        const { data: mine } = await supabase
          .from("vet_bookings")
          .select("id, vet_id, farmer_id, animal_id, visit_date, status, notes, created_at")
          .eq("vet_id", id)
          .eq("farmer_id", uid)
          .order("visit_date", { ascending: false });
        setMyBookings((mine ?? []) as VetBooking[]);

        if (vetRow.user_id === uid) {
          const { data: all } = await supabase
            .from("vet_bookings")
            .select("id, vet_id, farmer_id, animal_id, visit_date, status, notes, created_at")
            .eq("vet_id", id)
            .order("visit_date", { ascending: false });
          setVetBookings((all ?? []) as VetBooking[]);
        }
      }
      setLoading(false);
    }
    if (id) load();
  }, [id]);

  async function handleBooking(e: React.FormEvent) {
    e.preventDefault();
    setBookingError("");
    setBookingSuccess("");
    if (!userId) {
      setBookingError("Booking ke liye sign in karen.");
      return;
    }
    if (!visitDate) {
      setBookingError("Visit ki date chunen.");
      return;
    }
    if (visitDate < todayLocal()) {
      setBookingError("Visit ki date aaj ya aane wali date honi chahiye — pichli date nahi.");
      return;
    }
    setBookingSubmitting(true);
    const { data, error: insertError } = await supabase
      .from("vet_bookings")
      .insert({
        vet_id: id,
        farmer_id: userId,
        animal_id: selectedAnimalId || null,
        visit_date: visitDate,
        status: "requested",
        notes: notes.trim() || null,
      })
      .select("id, vet_id, farmer_id, animal_id, visit_date, status, notes, created_at")
      .single();
    setBookingSubmitting(false);
    if (insertError || !data) {
      setBookingError(insertError?.message ?? "Booking save nahi hui — dobara koshish karen.");
      return;
    }
    setMyBookings((prev) => [data as VetBooking, ...prev]);
    setBookingSuccess("Booking request bhej di gayi — vet confirm karega.");
    setVisitDate("");
    setSelectedAnimalId("");
    setNotes("");
  }

  async function updateBookingStatus(bookingId: string, status: BookingStatus) {
    setActionError("");
    setUpdatingId(bookingId);
    const { error: updateError } = await supabase
      .from("vet_bookings")
      .update({ status })
      .eq("id", bookingId);
    setUpdatingId(null);
    if (updateError) {
      setActionError(updateError.message);
      return;
    }
    setVetBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status } : b))
    );
  }

  function animalLabel(animalId: string | null): string {
    if (!animalId) return "—";
    const a = animals.find((x) => x.id === animalId);
    if (!a) return "Janwar";
    return `${a.name_or_tag ?? ANIMAL_TYPE_LABELS[a.type]} (${ANIMAL_TYPE_LABELS[a.type]})`;
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-sm text-[#57534E]">Loading...</p>
      </div>
    );
  }

  if (error || !vet) {
    return (
      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <p className="text-sm text-red-600">{error || "Vet nahi mila."}</p>
        <Link
          href="/vets"
          className="mt-4 inline-block rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700"
        >
          Vets par wapas
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/vets" className="text-sm font-semibold text-brand-700">
        ← Vets par wapas
      </Link>

      <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-extrabold text-[#111827]">{vet.clinic_name}</h1>
          {vet.is_verified ? (
            <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-bold text-brand-800">
              Verified
            </span>
          ) : (
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
              Unverified
            </span>
          )}
        </div>
        <dl className="mt-3 space-y-1 text-sm text-stone-700">
          <p>
            <span className="font-semibold text-[#1C1917]">City: </span>
            {vet.city}
          </p>
          <p>
            <span className="font-semibold text-[#1C1917]">Phone: </span>
            {vet.phone}
          </p>
          <p>
            <span className="font-semibold text-[#1C1917]">Fee: </span>
            {vet.fee_pkr != null ? `Rs ${Number(vet.fee_pkr).toLocaleString("en-PK")}` : "—"}
          </p>
          <p>
            <span className="font-semibold text-[#1C1917]">Tajurba (Experience): </span>
            {vet.experience_years != null ? `${vet.experience_years} saal` : "—"}
          </p>
        </dl>
        {!vet.is_verified && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
            Ye vet abhi unverified hai — booking se pehle clinic aur tajurba khud
            confirm karen.
          </p>
        )}
      </div>

      {!isOwnClinic && (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <h2 className="text-lg font-bold text-[#111827]">Visit book karen</h2>
          {!userId ? (
            <p className="mt-2 text-sm text-[#57534E]">
              Please sign in to book — booking ke liye sign in zaroori hai.
            </p>
          ) : (
            <form onSubmit={handleBooking} className="mt-3 space-y-4">
              <div>
                <label htmlFor="visit-date" className="block text-sm font-semibold text-[#1C1917]">
                  Visit date
                </label>
                <input
                  id="visit-date"
                  type="date"
                  value={visitDate}
                  min={todayLocal()}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2 sm:w-64"
                />
              </div>
              {animals.length > 0 && (
                <div>
                  <label htmlFor="booking-animal" className="block text-sm font-semibold text-[#1C1917]">
                    Janwar (optional)
                  </label>
                  <select
                    id="booking-animal"
                    value={selectedAnimalId}
                    onChange={(e) => setSelectedAnimalId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
                  >
                    <option value="">— Janwar chunen —</option>
                    {animals.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name_or_tag ?? ANIMAL_TYPE_LABELS[a.type]} — {ANIMAL_TYPE_LABELS[a.type]}
                        {a.breed ? ` (${a.breed})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="booking-notes" className="block text-sm font-semibold text-[#1C1917]">
                  Notes (optional)
                </label>
                <textarea
                  id="booking-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Janwar ki takleef ya visit ki wajah likhen"
                  className="mt-1 w-full rounded-xl border border-[#D6D3D1] bg-white px-3 py-2"
                />
              </div>
              {bookingError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                  {bookingError}
                </p>
              )}
              {bookingSuccess && (
                <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700">
                  {bookingSuccess}
                </p>
              )}
              <button
                type="submit"
                disabled={bookingSubmitting}
                className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                {bookingSubmitting ? "Bhej rahe hain..." : "Booking request bhejen"}
              </button>
            </form>
          )}
        </div>
      )}

      {userId && !isOwnClinic && (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <h2 className="text-lg font-bold text-[#111827]">Is vet ke liye meri bookings</h2>
          {myBookings.length === 0 ? (
            <p className="mt-2 text-sm text-[#57534E]">
              Is vet ke liye abhi koi booking nahi hai.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {myBookings.map((b) => (
                <li key={b.id} className="rounded-xl border border-[#E7E5E4] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      Visit: {b.visit_date} — {animalLabel(b.animal_id)}
                    </p>
                    {statusBadge(b.status)}
                  </div>
                  {b.notes && <p className="mt-1 text-sm text-[#57534E]">{b.notes}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {isOwnClinic && (
        <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
          <h2 className="text-lg font-bold text-[#111827]">
            Apki clinic ki bookings (Vet view)
          </h2>
          {actionError && (
            <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {actionError}
            </p>
          )}
          {vetBookings.length === 0 ? (
            <p className="mt-2 text-sm text-[#57534E]">
              Apki clinic ke liye abhi koi booking nahi hai.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {vetBookings.map((b) => (
                <li key={b.id} className="rounded-xl border border-[#E7E5E4] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      Visit: {b.visit_date}
                    </p>
                    {statusBadge(b.status)}
                  </div>
                  {b.notes && <p className="mt-1 text-sm text-[#57534E]">{b.notes}</p>}
                  <p className="mt-1 text-xs text-[#57534E]">
                    Requested: {new Date(b.created_at).toLocaleDateString("en-PK")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {b.status === "requested" && (
                      <>
                        <button
                          type="button"
                          disabled={updatingId === b.id}
                          onClick={() => updateBookingStatus(b.id, "confirmed")}
                          className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === b.id}
                          onClick={() => updateBookingStatus(b.id, "cancelled")}
                          className="rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700"
                        >
                          Decline
                        </button>
                      </>
                    )}
                    {b.status === "confirmed" && (
                      <button
                        type="button"
                        disabled={updatingId === b.id}
                        onClick={() => updateBookingStatus(b.id, "completed")}
                        className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                      >
                        Mark completed
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
