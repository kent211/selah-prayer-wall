# Selah — ICOC East Pasig Prayer Wall (MVP)

> *"A place to share. A community that cares."*

Selah is the **ICOC East Pasig Prayer Wall**—a modern, calm, mobile-first prayer community built with **React**, **Vite**, **TypeScript**, **Tailwind CSS v4**, **Radix UI (shadcn/ui)**, **Motion**, **React Hook Form**, and **Zod**.

---

## Status Summary: Implemented vs. Planned

| Capability | Status | Details |
| --- | --- | --- |
| Church logo & palette | Implemented & verified | White background cleanly removed with anti-aliased defringing (`public/church-logo.png`, `src/assets/church-logo.png`), favicon wired, palette derived from logo |
| Home Page | Implemented & verified | Transparent logo hero, Live Church Prayer Pulse counts, recent prayer preview, interactive Daily Scripture Reflection (`Next verse`), how we pray together |
| Community Prayer Wall | Implemented & verified | Reverse-chronological feed, keyword/name search, sort (`Newest first`, `Needs prayer`, `Most prayed for`), 8-category filter with counts, empty/loading/error states |
| "Pause & Pray" Focus Mode | Implemented & verified | Calm guided modal stepping through wall or saved requests, optional `Off`/`30s`/`1m` SVG timer ring, `I'm Praying — Amen`, one-tap encouragements, `←`/`→` keyboard shortcuts, completion verse reflection |
| Quiet Encouragements | Implemented & verified | One-tap blessing chips (`Praying for peace`, `Standing with you`, `Trusting God with you`, `Lifting you up`), one active encouragement per participant per request, toggle/switch/undo persisted |
| Submit Prayer Request | Implemented & verified | Named or anonymous toggle, Zod validation, character counter, honeypot, duplicate/rate-limit checks |
| "I'm Praying" interaction | Implemented & verified | Toggle with undo, unique per participant session, live animated count |
| Save / Pin Prayer Requests | Implemented & verified | Personal bookmarking isolated from public wall order, dedicated `/saved` view with `"Pray through saved"` Focus Mode |
| Request Details | Implemented & verified | Accessible detail dialog (with encouragements) + standalone `/prayer/:id` route |
| Persistence layer | Supabase + `localStorage` fallback | `SupabasePrayerRepository` activates automatically when `.env.local` has `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; falls back cleanly to `LocalStoragePrayerRepository` otherwise |
| Shared multi-user database | Planned (not yet connected) | Recommended migration path to Supabase + PostgreSQL below |
| Moderation reporting | Implemented & verified | Subtle `"Report concern"` dialog in request details writing to `moderation_reports` (1 report per visitor per request, max 10/hour server-side trigger) |
| Server-side rate/spam guards | Implemented in SQL + Edge Function | `SECURITY INVOKER` PostgreSQL triggers enforce max **5 active requests per device/session**, max **15 answered prayers**, **10,000-row global free-tier ceiling**, max 5 requests/10 min, max 20/24h, 60s duplicate block, max 2 URLs; optional `supabase/functions/submit-prayer` adds hashed-IP burst limit & Cloudflare Turnstile verification |
| My Prayers, Answered & Permanent Delete | Implemented & verified | Dedicated `/my-prayers` view with `X / 5` device quota meter, `Active` / `Answered` tabs, optional gratitude note, and hard `DELETE` cascading to acknowledgments, encouragements, saved prayers, and reports |
| Free-tier cleanup helper | Included in SQL | `public.cleanup_old_prayers(90, 180)` purges stale removed/expired rows (optional weekly `pg_cron` snippet included in `supabase/schema.sql`) |
| Code-splitting (< 500 kB chunks) | Implemented & verified | All routes (`HomePage`, `PrayerWallPage`, `SavedPrayersPage`, `PrayerDetailPage`, `NotFoundPage`), `SubmitPrayerDialog`, `PrayerFocusModal`, `ReportPrayerDialog` lazy-loaded + vendor `manualChunks` |
| Admin moderation dashboard UI | Planned (not yet built) | Church moderators currently review `public.moderation_reports` in Supabase Table Editor |

---

## Church Palette & Design Tokens

Defined in `src/styles/globals.css`, harmonized with the transparent church logo:

- **Background (Calm Alabaster):** `#F9FAF8`
- **Secondary Surface (Teal Mist):** `#F0F4F2`
- **Text (Charcoal Slate):** `#141C1E` (muted `#526266`)
- **Primary (Ocean Teal):** `#187570` (hover `#125E5A`, bright `#2B9E97`, soft `#E7F4F3`)
- **Renewal (Leaf Green):** `#7BB537` (accessible text `#416B14`, soft `#EFF7E5`)
- **Warmth (Harvest Gold):** `#EAB738` (accessible text `#8A6309`, soft `#FDF6E3`)
- **Peace (Sky Blue):** `#2EAEE6` (accessible text `#116A91`, soft `#EBF7FD`)
- **Typography:** `Lora` (editorial serif headings & prayers) + `DM Sans` (clean readable UI text)

A crisp 2px `.church-spectrum-bar` hairline (`#38B8F0 → #2B9E97 → #88C040 → #F5C443`) accents the top edge of the navbar, Focus Mode dialog, and closing invitation card.

---

## Logo Background Removal

The uploaded church logo (`455x439` RGB PNG on `#FFFFFF`) was processed using `.NET System.Drawing` Euclidean color-distance matting (`low = 14`, `high = 95`) with white-matte RGB un-premultiplication to remove white fringes cleanly, tightly cropped with balanced transparent padding into a square `394x394` RGBA PNG (`CORNER_ALPHAS=0,0,0,0`), and saved to both:

- `public/church-logo.png` (browser favicon)
- `src/assets/church-logo.png` (bundled component asset rendered via `ChurchLogo`)

---

## Performance & Console Hygiene

- **Route, modal & vendor code-splitting:** `HomePage`, `PrayerWallPage`, `SavedPrayersPage`, `PrayerDetailPage`, `NotFoundPage`, `SubmitPrayerDialog`, `PrayerFocusModal`, and `ReportPrayerDialog` are all loaded via `React.lazy`. Rollup `manualChunks` splits vendor libraries (`vendor-supabase`, `vendor-motion`, `vendor-radix`, `vendor-forms`, `vendor-ui`, `vendor-react`) so every JS chunk stays well under 500 kB.
- **Zero-lag cards & motion:** Prayer cards use lightweight CSS hover transitions instead of heavy layout animations; `BlurText` uses GPU-only `opacity`/`y` transforms (no blur filter); `<MotionConfig reducedMotion="user">` respects reduced-motion preferences.
- **Clean logs:** Zero `console.log`, `console.warn`, or `console.error` calls in `src/`.

---

## Scripts

```bash
cd Selah
npm install
npm run dev        # Start Vite dev server
npm run typecheck  # Strict TypeScript check (tsc -b --noEmit)
npm run lint       # ESLint check
npm test           # Run Vitest unit & integration tests
npm run build      # Type-check & build production bundle to dist/
npm run preview    # Preview production build locally
```

---

## Supabase Connection & Setup

The repository selector in `src/services/index.ts` automatically connects to **Supabase (`SupabasePrayerRepository`)** when these environment variables are present in `.env.local` (ignored by `.gitignore`):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

*(A blank template is provided in `.env.example`. `VITE_SUPABASE_ANON_KEY` is also accepted for legacy keys. Never place a `service_role` or `sb_secret_...` key in frontend env files.)*

1. In your Supabase project dashboard, run **`supabase/schema.sql`** in the **SQL Editor**. It is safe to re-run and creates all 4 tables (`prayer_requests`, `prayer_acknowledgments`, `prayer_encouragements`, `saved_prayers`), indexes, explicit Data API `grant` rules, and Row Level Security policies using `(select auth.uid())`.
2. Under **Authentication → Sign In / Providers**, enable **Allow anonymous sign-ins** so church visitors can submit requests, pray, send quiet encouragements, and maintain a private Saved Prayers list without creating an account.
3. Restart `npm run dev` (if already running) so Vite picks up `.env.local`.

### Optional: Deploy the `submit-prayer` Edge Function (Turnstile + IP-Hash Burst Protection)

For stronger bot protection before a wide public launch, deploy [supabase/functions/submit-prayer/index.ts](supabase/functions/submit-prayer/index.ts):

```bash
supabase functions deploy submit-prayer
# Optional Cloudflare Turnstile secret (verifies human token server-side)
supabase secrets set TURNSTILE_SECRET_KEY=your_turnstile_secret
```

Then set `VITE_USE_SUBMIT_EDGE_FUNCTION=true` in `.env.local` (or your hosting provider env vars). Even without the Edge Function deployed, the database-level `SECURITY INVOKER` triggers in `supabase/schema.sql` enforce rate limiting, duplicate checks, and URL-spam blocking on every insert.

If the environment variables are removed or during automated unit tests (`MODE === 'test'`), Selah gracefully falls back to `LocalStoragePrayerRepository` (`selah:v1:*` browser keys).

---

## Known MVP Limitations

- Data is stored locally in each user's browser and does not sync across devices or church members yet.
- Clearing browser site data resets requests, acknowledgments, encouragements, and saved prayers.
- Client-side duplicate detection and rate limiting are UX safeguards only, not server-enforced security controls.
- Content reporting, moderation dashboard, and prayer update threads are intentionally deferred to V2.
