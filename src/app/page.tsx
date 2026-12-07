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

export default async function HomePage() {
  const { diseases, listings, posts } = await getHomeData();

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="rounded-2xl bg-brand-50 px-6 py-10 sm:px-10">
        <h1 className="text-3xl font-bold leading-tight text-brand-950 sm:text-4xl">
          Janwar beemar? Pehle AI se poochhen.
        </h1>
        <p className="mt-3 max-w-2xl text-base text-stone-600 sm:text-lg">
          Livestock Sehat AI chhote kissan ki madad karta hai — janwar ki
          sehat check karen, vaccination kabhi miss na karen, vet dhoondhen,
          aur apne sheher ke kisano se baat karen.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/sehat-check"
            className="rounded-lg bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700"
          >
            AI Sehat Check karen
          </Link>
          <Link
            href="/animals"
            className="rounded-lg border border-brand-600 bg-white px-5 py-3 font-semibold text-brand-700 hover:bg-brand-100"
          >
            Apna janwar add karen
          </Link>
        </div>
        <p className="mt-4 text-sm text-stone-500">
          Roman Urdu, Urdu, ya English mein symptoms likhen — AI mashwara dega.
          Ye mashwara hai, ilaaj nahi.
        </p>
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-2xl font-bold text-brand-950">Kaise kaam karta hai?</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <p className="text-2xl font-bold text-brand-600">1</p>
            <h3 className="mt-2 font-semibold text-stone-900">Janwar add karen</h3>
            <p className="mt-1 text-sm text-stone-600">
              Gaaye, bhains, bakri, bher, ya ount — type, nasal (breed), umar
              aur wazan likhen. Vaccination schedule khud ban jayega.
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <p className="text-2xl font-bold text-brand-600">2</p>
            <h3 className="mt-2 font-semibold text-stone-900">Sehat Check karen</h3>
            <p className="mt-1 text-sm text-stone-600">
              Symptoms likhen ya checklist se chunen. AI possible bimariyan,
              urgency, aur ghar par dekh-bhaal batayega.
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <p className="text-2xl font-bold text-brand-600">3</p>
            <h3 className="mt-2 font-semibold text-stone-900">Vet se rabta karen</h3>
            <p className="mt-1 text-sm text-stone-600">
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
          <p className="mt-4 rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-600">
            Disease library abhi load nahi hui — database connect hone par
            yahan bimariyan dikhengi.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {diseases.map((d) => (
              <Link
                key={d.id}
                href={`/diseases/${d.id}`}
                className="rounded-xl border border-stone-200 bg-white p-4 hover:border-brand-400"
              >
                <p className="font-semibold text-stone-900">
                  {d.name} {d.name_urdu ? `(${d.name_urdu})` : ""}
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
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
          <p className="mt-4 rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-600">
            Abhi koi listing nahi hai. Pehli listing ap add karen.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((l) => (
              <Link
                key={l.id}
                href={`/marketplace/${l.id}`}
                className="rounded-xl border border-stone-200 bg-white p-4 hover:border-brand-400"
              >
                <p className="font-semibold capitalize text-stone-900">
                  {l.animal_type} {l.breed ? `— ${l.breed}` : ""}
                </p>
                <p className="mt-1 text-lg font-bold text-brand-700">
                  Rs {Number(l.price_pkr).toLocaleString("en-PK")}
                </p>
                <p className="text-sm text-stone-500">{l.city}</p>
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
          <p className="mt-4 rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-600">
            Abhi koi post nahi hai. Pehla sawal ap poochhen.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {posts.map((p) => (
              <li key={p.id} className="rounded-xl border border-stone-200 bg-white p-4">
                <Link href={`/community/post/${p.id}`} className="font-medium text-stone-900 hover:text-brand-700">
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
