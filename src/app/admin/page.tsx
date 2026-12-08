"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";
import TipsAdmin from "@/components/admin/TipsAdmin";
import AiKeysPanel from "@/components/admin/AiKeysPanel";
import type {
  CommunityPost,
  MarketplaceListing,
  Profile,
  UserRole,
  Vet,
} from "@/lib/types";

const inputCls =
  "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-600 focus:outline-none";
const btnPrimary =
  "rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-700 disabled:opacity-50";
const btnSecondary =
  "rounded-full border border-brand-600 bg-white px-4 py-2 font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-50";
const btnDanger =
  "rounded-full border border-red-600 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50";
const cardCls = "rounded-2xl border border-[#E7E5E4] bg-white p-5 shadow-sm";

interface PostWithRelations extends Omit<CommunityPost, "profiles"> {
  profiles?: { name: string } | null;
  communities?: { name: string } | null;
}

interface ListingWithSeller extends Omit<MarketplaceListing, "profiles"> {
  profiles?: { name: string } | null;
}

interface Counts {
  profiles: number;
  animals: number;
  community_posts: number;
  marketplace_listings: number;
  vets: number;
}

const ROLES: UserRole[] = ["farmer", "vet", "admin"];

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [counts, setCounts] = useState<Counts>({
    profiles: 0,
    animals: 0,
    community_posts: 0,
    marketplace_listings: 0,
    vets: 0,
  });
  const [vets, setVets] = useState<Vet[]>([]);
  const [posts, setPosts] = useState<PostWithRelations[]>([]);
  const [listings, setListings] = useState<ListingWithSeller[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadAll() {
    setError(null);

    const tables: (keyof Counts)[] = [
      "profiles",
      "animals",
      "community_posts",
      "marketplace_listings",
      "vets",
    ];
    const nextCounts: Counts = {
      profiles: 0,
      animals: 0,
      community_posts: 0,
      marketplace_listings: 0,
      vets: 0,
    };
    for (const t of tables) {
      const { count, error: cErr } = await supabase
        .from(t)
        .select("id", { count: "exact", head: true });
      if (cErr) {
        setError(`Count load nahi ho saka (${t}): ` + cErr.message);
      } else {
        nextCounts[t] = count ?? 0;
      }
    }
    setCounts(nextCounts);

    const { data: vetData, error: vetErr } = await supabase
      .from("vets")
      .select("*")
      .order("created_at", { ascending: false });
    if (vetErr) {
      setError("Vets load nahi ho sake: " + vetErr.message);
    } else {
      setVets((vetData ?? []) as Vet[]);
    }

    const { data: postData, error: postErr } = await supabase
      .from("community_posts")
      .select("*, profiles(name), communities(name)")
      .order("created_at", { ascending: false })
      .limit(20);
    if (postErr) {
      setError("Posts load nahi ho sake: " + postErr.message);
    } else {
      setPosts((postData ?? []) as unknown as PostWithRelations[]);
    }

    const { data: listingData, error: listingErr } = await supabase
      .from("marketplace_listings")
      .select("*, profiles(name)")
      .order("created_at", { ascending: false })
      .limit(20);
    if (listingErr) {
      setError("Listings load nahi ho sake: " + listingErr.message);
    } else {
      setListings((listingData ?? []) as unknown as ListingWithSeller[]);
    }

    const { data: userData, error: userErr } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);
    if (userErr) {
      setError("Users load nahi ho sake: " + userErr.message);
    } else {
      setUsers((userData ?? []) as Profile[]);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (cancelled) return;
      if (!session?.user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }
      setSignedIn(true);
      const { data: profile, error: pErr } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .maybeSingle();
      if (cancelled) return;
      if (pErr) {
        setError("Profile load nahi ho saka: " + pErr.message);
        setLoading(false);
        return;
      }
      if ((profile as { role?: string } | null)?.role !== "admin") {
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      setIsAdmin(true);
      await loadAll();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function verifyVet(vet: Vet, verify: boolean) {
    const action = verify ? "verify" : "unverify";
    if (
      !window.confirm(
        `Kya aap ${vet.clinic_name} ko ${action} karna chahte hain?`,
      )
    ) {
      return;
    }
    setBusyId(vet.id);
    const { error: uErr } = await supabase
      .from("vets")
      .update({ is_verified: verify })
      .eq("id", vet.id);
    setBusyId(null);
    if (uErr) {
      setError(`Vet ${action} nahi ho saka: ` + uErr.message);
      return;
    }
    await loadAll();
  }

  async function deletePost(post: PostWithRelations) {
    if (
      !window.confirm(
        `Kya aap ye post delete karna chahte hain? "${post.title}"`,
      )
    ) {
      return;
    }
    setBusyId(post.id);
    const { error: dErr } = await supabase
      .from("community_posts")
      .delete()
      .eq("id", post.id);
    setBusyId(null);
    if (dErr) {
      setError("Post delete nahi ho saki: " + dErr.message);
      return;
    }
    await loadAll();
  }

  async function deleteListing(listing: ListingWithSeller) {
    if (
      !window.confirm(
        `Kya aap ye listing delete karna chahte hain? ${listing.animal_type} — Rs ${Number(listing.price_pkr).toLocaleString("en-PK")}`,
      )
    ) {
      return;
    }
    setBusyId(listing.id);
    const { error: dErr } = await supabase
      .from("marketplace_listings")
      .delete()
      .eq("id", listing.id);
    setBusyId(null);
    if (dErr) {
      setError("Listing delete nahi ho saki: " + dErr.message);
      return;
    }
    await loadAll();
  }

  async function changeRole(user: Profile, newRole: UserRole) {
    if (
      !window.confirm(
        `Kya aap ${user.name} ka role "${newRole}" karna chahte hain?`,
      )
    ) {
      return;
    }
    setBusyId(user.id);
    const { error: uErr } = await supabase
      .from("profiles")
      .update({ role: newRole })
      .eq("id", user.id);
    setBusyId(null);
    if (uErr) {
      setError("Role update nahi ho saka: " + uErr.message);
      return;
    }
    await loadAll();
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-stone-600">Loading... (barah-e-karam intezar karen)</p>
      </main>
    );
  }

  if (!signedIn) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className={cardCls}>
          <h1 className="text-2xl font-extrabold text-[#111827]">Admin</h1>
          <p className="mt-2 text-stone-600">
            Please sign in — pehle sign in karen.
          </p>
          <Link href="/auth" className={`${btnPrimary} mt-4 inline-block`}>
            Sign In
          </Link>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className={cardCls}>
          <h1 className="text-2xl font-extrabold text-[#111827]">Admin only</h1>
          <p className="mt-2 text-stone-600">
            Admin only — ye page sirf admin ke liye hai.
          </p>
          <Link href="/" className={`${btnSecondary} mt-4 inline-block`}>
            Home par wapas jayen
          </Link>
        </div>
      </main>
    );
  }

  const unverifiedVets = vets.filter((v) => !v.is_verified);
  const verifiedVets = vets.filter((v) => v.is_verified);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold text-[#111827]">Admin Dashboard</h1>
      <p className="mt-1 text-stone-600">
        Vets verify karen, posts aur listings moderate karen, users manage
        karen.
      </p>

      {error && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* ---- (a) Counts overview ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">Overview</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {(
            [
              ["Users", counts.profiles],
              ["Animals", counts.animals],
              ["Community Posts", counts.community_posts],
              ["Listings", counts.marketplace_listings],
              ["Vets", counts.vets],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-lg bg-brand-50 px-4 py-3">
              <p className="text-xs text-stone-600">{label}</p>
              <p className="text-2xl font-bold text-[#111827]">{value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---- (b) Verify vets queue ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Verify Vets (Queue: {unverifiedVets.length})
        </h2>
        {unverifiedVets.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">
            Koi unverified vet queue mein nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {unverifiedVets.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3"
              >
                <div className="text-sm">
                  <p className="font-semibold text-stone-900">
                    {v.clinic_name}
                  </p>
                  <p className="text-stone-600">
                    {v.city} · Phone: {v.phone}
                    {v.experience_years !== null &&
                      ` · Experience: ${v.experience_years} saal`}
                    {v.fee_pkr !== null &&
                      ` · Fee: Rs ${Number(v.fee_pkr).toLocaleString("en-PK")}`}
                  </p>
                </div>
                <button
                  className={btnPrimary}
                  disabled={busyId === v.id}
                  onClick={() => verifyVet(v, true)}
                >
                  Verify
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3 className="mt-6 text-lg font-semibold text-[#111827]">
          Verified Vets ({verifiedVets.length})
        </h3>
        {verifiedVets.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">
            Abhi koi verified vet nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {verifiedVets.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-100 px-4 py-3"
              >
                <div className="text-sm">
                  <p className="font-semibold text-stone-900">
                    {v.clinic_name}{" "}
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">
                      Verified
                    </span>
                  </p>
                  <p className="text-stone-600">
                    {v.city} · Phone: {v.phone}
                    {v.experience_years !== null &&
                      ` · Experience: ${v.experience_years} saal`}
                  </p>
                </div>
                <button
                  className={btnSecondary}
                  disabled={busyId === v.id}
                  onClick={() => verifyVet(v, false)}
                >
                  Unverify
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---- (c) Moderate posts ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Moderate Posts (latest 20)
        </h2>
        {posts.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">
            Abhi koi post nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {posts.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-stone-100 px-4 py-3"
              >
                <div className="text-sm">
                  <p className="font-semibold text-stone-900">{p.title}</p>
                  <p className="line-clamp-2 text-stone-600">{p.body}</p>
                  <p className="mt-1 text-xs text-stone-600">
                    {p.profiles?.name ?? "Unknown"} ·{" "}
                    {p.communities?.name ?? "Community"} ·{" "}
                    {new Date(p.created_at).toLocaleDateString("en-PK")}
                  </p>
                </div>
                <button
                  className={btnDanger}
                  disabled={busyId === p.id}
                  onClick={() => deletePost(p)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---- (d) Moderate listings ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Moderate Listings (latest 20)
        </h2>
        {listings.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">
            Abhi koi listing nahi hai.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {listings.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-stone-100 px-4 py-3"
              >
                <div className="text-sm">
                  <p className="font-semibold text-stone-900">
                    {l.animal_type}
                    {l.breed ? ` — ${l.breed}` : ""} · Rs{" "}
                    {Number(l.price_pkr).toLocaleString("en-PK")}
                  </p>
                  <p className="line-clamp-2 text-stone-600">
                    {l.description ?? ""}
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    Seller: {l.profiles?.name ?? "Unknown"} · {l.city} ·{" "}
                    {l.status} ·{" "}
                    {new Date(l.created_at).toLocaleDateString("en-PK")}
                  </p>
                </div>
                <button
                  className={btnDanger}
                  disabled={busyId === l.id}
                  onClick={() => deleteListing(l)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---- (e) Users ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">
          Users (latest 30)
        </h2>
        {users.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">Abhi koi user nahi hai.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-stone-600">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">City</th>
                  <th className="py-2 pr-3">Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-stone-100">
                    <td className="py-2 pr-3 font-medium">{u.name}</td>
                    <td className="py-2 pr-3">{u.email}</td>
                    <td className="py-2 pr-3">{u.city ?? "—"}</td>
                    <td className="py-2">
                      <select
                        className={inputCls}
                        value={u.role}
                        disabled={busyId === u.id}
                        onChange={(e) =>
                          changeRole(u, e.target.value as UserRole)
                        }
                        aria-label={`Role for ${u.name}`}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {/* ---- (f-i) Sehat Tips admin: moderation, Tip of the Day, reports, stats ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">Sehat Tips Admin</h2>
        <p className="mt-1 text-sm text-stone-600">
          Pending tips approve/reject karen, Tip of the Day chunen, reports
          dekhen, aur tips stats dekhen.
        </p>
        <div className="mt-4">
          <TipsAdmin />
        </div>
      </section>

      {/* ---- (j) AI Keys & Models ---- */}
      <section className={`${cardCls} mt-6`}>
        <h2 className="text-xl font-bold text-[#111827]">AI Keys &amp; Models</h2>
        <p className="mt-1 text-sm text-stone-600">
          Gemini, ChatGPT, Grok, ya kisi aur model ki key yahan dalen — key
          save hote hi Sehat Check usi se jawab dega, koi redeploy nahi.
        </p>
        <div className="mt-4">
          <AiKeysPanel />
        </div>
      </section>
    </main>
  );
}
