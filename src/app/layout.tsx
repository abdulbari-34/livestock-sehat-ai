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
  { href: "/tips", label: "Sehat Tips" },
  { href: "/sehat-check", label: "Sehat Check" },
  { href: "/animals", label: "My Animals" },
  { href: "/health", label: "Health" },
  { href: "/milk-khata", label: "Milk & Khata" },
  { href: "/vets", label: "Vets" },
  { href: "/community", label: "Community" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/diseases", label: "Diseases" },
  { href: "/inbox", label: "Inbox" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="color-scheme" content="light" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <SiteHeader nav={NAV} />
        <main className="mx-auto min-h-[70vh] w-full max-w-6xl bg-[#F0FDF4] px-4 py-6 sm:px-6">
          {children}
        </main>
        <footer className="bg-[#1B4332] text-white">
          <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
            <div>
              <p className="text-lg font-bold text-white">Livestock Sehat AI</p>
              <p className="mt-2 text-sm text-[#D8EBDD]">
                Janwaron ki sehat, AI ki madad se. Built for small farmers in
                Punjab, Pakistan — 1 to 50 animals.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white">Quick links</p>
              <ul className="mt-2 space-y-1 text-sm">
                <li><Link href="/tips" className="text-[#D8EBDD] hover:text-white">Sehat Tips</Link></li>
                <li><Link href="/sehat-check" className="text-[#D8EBDD] hover:text-white">AI Sehat Check</Link></li>
                <li><Link href="/animals" className="text-[#D8EBDD] hover:text-white">My Animals</Link></li>
                <li><Link href="/vets" className="text-[#D8EBDD] hover:text-white">Find a Vet</Link></li>
                <li><Link href="/marketplace" className="text-[#D8EBDD] hover:text-white">Marketplace</Link></li>
                <li><Link href="/community" className="text-[#D8EBDD] hover:text-white">Community</Link></li>
                <li><Link href="/inbox" className="text-[#D8EBDD] hover:text-white">Inbox</Link></li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-white">Zaroori baat</p>
              <p className="mt-2 text-sm text-[#D8EBDD]">
                AI sirf mashwara deta hai — ilaaj nahi. Bimari ki tasdeeq aur
                dawaai ki khuraak hamesha vet se confirm karen.
              </p>
            </div>
          </div>
          <div className="border-t border-[#2D6A4F] py-4 text-center text-xs text-[#B7DCC4]">
            Livestock Sehat AI — built by Abdul Bari, BS Computer Science, MNSUAM Multan.
          </div>
        </footer>
      </body>
    </html>
  );
}
