import Link from "next/link";
import { getServerSupabase } from "@/lib/supabase/server";
import type { Disease, MarketplaceListing, CommunityPost } from "@/lib/types";

export const dynamic = "force-dynamic";

async function getHomeData() {
  const db = getServerSupabase();
  // Never let a slow/unreachable database hang the home page: race the
  // queries against a short timeout and render empty sections on failure.
  const empty = { diseases: [] as Disease[], listings: [] as MarketplaceListing[], posts: [] as CommunityPost[] };
  const work = (async () => {
    const [diseasesRes, listingsRes, postsRes] = await Promise.all([
      db.from("diseases").select("id, name, name_urdu, urgency").limit(6),
      db
        .from("marketplace_listings")
        .select("id, animal_type, breed, price_pkr, city, status")
        .eq("status", "available")
        .order("created_at", { ascending: false })
        .limit(4),
      db
        .from("community_posts")
        .select("id, title, created_at")
        .order("created_at", { ascending: false })
        .limit(4),
    ]);
    return {
      diseases: (diseasesRes.data ?? []) as Disease[],
      listings: (listingsRes.data ?? []) as MarketplaceListing[],
      posts: (postsRes.data ?? []) as CommunityPost[],
    };
  })().catch(() => empty);
  try {
    return await Promise.race([
      work,
      new Promise<typeof empty>((resolve) => setTimeout(() => resolve(empty), 5000)),
    ]);
  } catch {
    return empty;
  }
}

type TipOfDay = {
  id: string;
  title?: string | null;
  body?: string | null;
  description?: string | null;
  video_url?: string | null;
  poster_url?: string | null;
  thumbnail_url?: string | null;
};

async function getTipOfDay(): Promise<TipOfDay | null> {
  // Same guard as getHomeData: never let a slow/unreachable database hang
  // the home page — race the query against a short timeout.
  const work = (async (): Promise<TipOfDay | null> => {
    try {
      const db = getServerSupabase();
      const { data, error } = await db
        .from("sehat_tips")
        .select("*")
        .eq("is_tip_of_day", true)
        .eq("status", "approved")
        .order("tip_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error || !data) return null;
      return data as TipOfDay;
    } catch {
      return null;
    }
  })();
  try {
    return await Promise.race([
      work,
      new Promise<TipOfDay | null>((resolve) =>
        setTimeout(() => resolve(null), 4000)
      ),
    ]);
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const { diseases, listings, posts } = await getHomeData();
  const tip = await getTipOfDay();

  return (
    <div className="space-y-12">
      {/* Tip of the Day */}
      {tip && (
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold text-[#1B4332]">Aaj ki Sehat Tip</h2>
            <Link href="/tips" className="text-sm font-semibold text-[#2D6A4F]">
              Sab tips dekhen
            </Link>
          </div>
          {tip.video_url ? (
            <video
              className="mt-3 aspect-video w-full rounded-2xl bg-[#1C1917] object-cover"
              src={tip.video_url}
              poster={tip.poster_url ?? tip.thumbnail_url ?? undefined}
              controls
              preload="metadata"
              playsInline
            />
          ) : null}
          {tip.title ? (
            <p className="mt-3 font-semibold text-[#1C1917]">{tip.title}</p>
          ) : null}
          {tip.body || tip.description ? (
            <p className="mt-1 text-sm text-[#57534E]">{tip.body ?? tip.description}</p>
          ) : null}
        </section>
      )}

      {/* Hero */}
      <section className="rounded-2xl border border-[#E7E5E4] bg-[#EAF4EC] px-6 py-10 shadow-sm sm:px-10">
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#1B4332] sm:text-4xl">
          Janwar beemar? Pehle AI se poochhen.
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[#57534E] sm:text-lg">
          Livestock Sehat AI chhote kissan ki madad karta hai — janwar ki
          sehat check karen, vaccination kabhi miss na karen, vet dhoondhen,
          aur apne sheher ke kisano se baat karen.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/sehat-check"
            className="rounded-xl bg-[#1B4332] px-5 py-3 font-semibold text-white hover:bg-[#2D6A4F]"
          >
            AI Sehat Check karen
          </Link>
          <Link
            href="/animals"
            className="rounded-xl border border-[#2D6A4F] bg-white px-5 py-3 font-semibold text-[#2D6A4F] hover:bg-[#EAF4EC]"
          >
            Apna janwar add karen
          </Link>
        </div>
        <p className="mt-4 text-sm text-[#57534E]">
          Roman Urdu, Urdu, ya English mein symptoms likhen — AI mashwara dega.
          Ye mashwara hai, ilaaj nahi.
        </p>
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-2xl font-bold text-brand-950">Kaise kaam karta hai?</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
            <p className="text-2xl font-bold text-brand-600">1</p>
            <h3 className="mt-2 font-semibold text-[#1C1917]">Janwar add karen</h3>
            <p className="mt-1 text-sm text-[#57534E]">
              Gaaye, bhains, bakri, bher, ya ount — type, nasal (breed), umar
              aur wazan likhen. Vaccination schedule khud ban jayega.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
            <p className="text-2xl font-bold text-brand-600">2</p>
            <h3 className="mt-2 font-semibold text-[#1C1917]">Sehat Check karen</h3>
            <p className="mt-1 text-sm text-[#57534E]">
              Symptoms likhen ya checklist se chunen. AI possible bimariyan,
              urgency, aur ghar par dekh-bhaal batayega.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5">
            <p className="text-2xl font-bold text-brand-600">3</p>
            <h3 className="mt-2 font-semibold text-[#1C1917]">Vet se rabta karen</h3>
            <p className="mt-1 text-sm text-[#57534E]">
              Urgent ho to foran vet ko bulayen. Community mein apne sheher
              ke kisano se mashwara len, ya marketplace mein janwar bechen.
            </p>
          </div>
        </div>
      </section>

      {/* Disease library preview */}
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-bold text-brand-950">Aam bimariyan</h2>
          <Link href="/diseases" className="text-sm font-semibold">
            Sab dekhen
          </Link>
        </div>
        {diseases.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-sm text-[#57534E]">
            Disease library abhi load nahi hui — database connect hone par
            yahan bimariyan dikhengi.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {diseases.map((d) => (
              <Link
                key={d.id}
                href={`/diseases/${d.id}`}
                className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-4 hover:border-brand-400"
              >
                <p className="font-semibold text-[#1C1917]">
                  {d.name} {d.name_urdu ? `(${d.name_urdu})` : ""}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  Urgency: {d.urgency}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Marketplace preview */}
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-bold text-brand-950">Marketplace — janwar khareeden / bechen</h2>
          <Link href="/marketplace" className="text-sm font-semibold">
            Sab dekhen
          </Link>
        </div>
        {listings.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-sm text-[#57534E]">
            Abhi koi listing nahi hai. Pehli listing ap add karen.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((l) => (
              <Link
                key={l.id}
                href={`/marketplace/${l.id}`}
                className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-4 hover:border-brand-400"
              >
                <p className="font-semibold capitalize text-[#1C1917]">
                  {l.animal_type} {l.breed ? `— ${l.breed}` : ""}
                </p>
                <p className="mt-1 text-lg font-bold text-brand-700">
                  Rs {Number(l.price_pkr).toLocaleString("en-PK")}
                </p>
                <p className="text-sm text-[#57534E]">{l.city}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Community preview */}
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-bold text-brand-950">Community mein kya chal raha hai</h2>
          <Link href="/community" className="text-sm font-semibold">
            Community kholen
          </Link>
        </div>
        {posts.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-5 text-sm text-[#57534E]">
            Abhi koi post nahi hai. Pehla sawal ap poochhen.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {posts.map((p) => (
              <li key={p.id} className="rounded-2xl border border-[#E7E5E4] bg-white shadow-sm p-4">
                <Link href={`/community/post/${p.id}`} className="font-medium text-[#1C1917] hover:text-brand-700">
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
