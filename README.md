# Livestock Sehat AI

AI-powered animal health companion for small farmers (1–50 animals) in Punjab, Pakistan.
Built for a competition: registration ends 9 Dec 2026, competition 10 Dec 2026.

## Stack

- Next.js 16 (App Router, TypeScript) + React 19 + Tailwind CSS 4
- Supabase (external project only — Auth, PostgreSQL, Row Level Security)
- Gemini API for AI Sehat Check explanations, on top of a curated disease
  knowledge base in the database. Works without a key (KB matching + static
  guidance) — the feature never fakes an AI answer.

## Features

Animal profiles + health records + vaccination schedule, AI Sehat Check,
disease library, vet directory + booking, general + city communities,
animal marketplace, milk records, breeding records, khata (income/expense),
dashboard with alerts, admin moderation.

## Setup

1. Create the Supabase project and run `supabase/schema.sql`, then
   `supabase/seed.sql` in the SQL Editor.
2. Copy `.env.example` to `.env` and fill in the Supabase URL + keys
   (and `GEMINI_API_KEY` if you have one).
3. In Supabase Auth → URL Configuration set Site URL to the live domain
   and add it to Redirect URLs.
4. `npm install` (or `bun install`), `npm run build`, `npm start`.

## Deploy (Hostinger Web App, Node 22.x)

Push to `main` (or connect the repo in hPanel), build command `npm run build`,
output `.next`, entry `npm start`. Set the env vars in hPanel → Web App →
Environment variables. No secrets are stored in this repo.

## Honesty rules

- AI Sehat Check gives guidance only, never a diagnosis, never a dosage.
- Every disease, vaccine, and vet shown is real or clearly marked
  Unverified / TBD. Seed data is clearly marked as sample data.
