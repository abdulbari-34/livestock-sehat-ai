import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Livestock Sehat AI — Janwaron ki sehat, AI ki madad se",
  description:
    "AI-powered animal health companion for small farmers in Punjab, Pakistan. AI Sehat Check, vaccination reminders, vet directory, community, and animal marketplace.",
};

const NAV = [
  { href: "/sehat-check", label: "Sehat Check" },
  { href: "/animals", label: "My Animals" },
  { href: "/health", label: "Health" },
  { href: "/milk-khata", label: "Milk & Khata" },
  { href: "/vets", label: "Vets" },
  { href: "/community", label: "Community" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/diseases", label: "Diseases" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteHeader nav={NAV} />
        <main className="mx-auto min-h-[70vh] w-full max-w-6xl px-4 py-6 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-stone-200 bg-brand-50">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
            <div>
              <p className="text-lg font-bold text-brand-900">Livestock Sehat AI</p>
              <p className="mt-2 text-sm text-stone-600">
                Janwaron ki sehat, AI ki madad se. Built for small farmers in
                Punjab, Pakistan — 1 to 50 animals.
              </p>
            </div>
            <div>
              <p className="font-semibold text-stone-900">Quick links</p>
              <ul className="mt-2 space-y-1 text-sm">
                <li><Link href="/sehat-check">AI Sehat Check</Link></li>
                <li><Link href="/animals">My Animals</Link></li>
                <li><Link href="/vets">Find a Vet</Link></li>
                <li><Link href="/marketplace">Marketplace</Link></li>
                <li><Link href="/community">Community</Link></li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-stone-900">Zaroori baat</p>
              <p className="mt-2 text-sm text-stone-600">
                AI sirf mashwara deta hai — ilaaj nahi. Bimari ki tasdeeq aur
                dawaai ki khuraak hamesha vet se confirm karen.
              </p>
            </div>
          </div>
          <div className="border-t border-brand-100 py-4 text-center text-xs text-stone-500">
            Livestock Sehat AI — built by Abdul Bari, BS Computer Science, MNSUAM Multan.
          </div>
        </footer>
      </body>
    </html>
  );
}
