<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Purple Pitch: project rules

The spec is `../spec-purple-pitch.md`, and the original deck `../Purple Sales Presentation demo.pptx` sits above it: where they disagree, the deck's content wins (Tarek, 2026-09-12). The spec still rules for stack, data and phases. If something is defined in neither, ask before inventing.

- TypeScript strict. No `any`.
- Server Components by default. `use client` only where there is real interaction.
- Do not install dependencies the spec does not mention without justifying it first.
- Work in phases. Do not start the next phase until the current phase meets its criteria.
- After each phase, open the app in the browser, take screenshots and review them.
- All visible text is English: panel, deck, PDF, errors and empty states. Active voice, sentence case, no em dashes.
- Deck copy is the PPTX wording, including "outsourcing" wherever the deck uses it. Do not rewrite, summarize or add copy: no invented subtitles, labels, stats or checklists. Fix only typos and em dashes.
- Zero spelling errors in visible text. Review before closing each phase.
- Brand follows `Brand.md` and spec section 12: primary #5D0097, Poppins ExtraBold for headlines, no gradients on text, logo without effects and with its clear space.
- Before closing a phase, run the section 16 QA checklist items that apply.

## The pitch is one page, not slides

Tarek's direction (2026-09-12, after rejecting a slide deck twice): this is a web deck in the shape of a Storydoc page, not a PowerPoint. One scrolling page, a fixed nav on the left to jump to any part, fluid measurements, and small animations that use the format. Alex presents it live on a call, so the seller keeps control, but the client can also read it alone.

- `src/lib/deck/content.ts` is the content: one section per PPTX slide, in the deck's order, with the deck's title and wording, and a list of `blocks`. Text that the deck draws inside its images (the price panels, the direct hire fees and the 90-day replacement) is transcribed too. That white-on-transparent text is invisible when the PNGs are viewed on white: composite them on a dark background before reading (see `qa/*-on-dark.png`).
- Surfaces stay light (Tarek, 2026-09-12): white (`--paper`) and one soft off-white (`--soft`) alternating through the sections, hairline borders, purple as the only accent, no dark panels and no strong gradients. A section's `mood` is `"paper"` or `"soft"`, nothing else. The one gradient left is a barely visible radial wash in the top right corner.
- Block kinds: `paragraphs`, `checks`, `numbered`, `photos`, `figure`, `map`, `logos`, `price`, `timeline`, `cta`. Add a kind in `Block` and render it in `src/components/deck/Blocks.tsx`. Every one of the deck's 20 images has a home: the cover and the P graphic are `figure`s, the portraits open About Us, Our Services and Contact Us, the tinted photos sit beside Purple Value, What You'll Receive, Time to Hire and Next Steps.
- The STR Bootcamp slide is gone (Tarek, 2026-09-12): Purple no longer sells it, so the section, its `days` block and its price were removed rather than hidden.
- `layout` on a section: `split-first` puts the first block in the left column and the rest on the right, `split-last` keeps the story left and the price right, `splitAt` sets the cut directly, `columns` sets the widths. No value means the blocks stack. `titleHidden` keeps the cover from repeating the words in its image.
- Never summarize a paragraph into a `checks` block in the same section. That duplication is what pushed the price off screen on the STR section.
- `src/components/deck/Pitch.tsx` is the shell: nav, scroll spy, reveal on scroll, progress bar, presenter notes with the call clock, blackout and fullscreen. Keys: down or space next, up previous, 1 to 9 jump to a numbered section, P notes, B blackout, F fullscreen, Esc exit.
- Motion: `.rv` elements fade and rise when they enter the stage, `useInView` drives the map reveal and the price counters, `LogoMarquee` runs the client logos in three rows, alternating direction and pausing on hover. Everything renders complete without JavaScript, which is what the PDF needs.
- Client logos: `scripts/build-deck-logos.js` builds `public/deck/clients` plus its `manifest.json` from `../Logos clientes`. Each logo is trimmed to its artwork (the white background of a flattened file is flooded out from the edges first), white artwork is repainted in ink so it survives the white chip, and everything lands on the same 520 x 200 canvas scaled by how much ink it carries, so a wide wordmark and a square badge read at the same weight. 18 come from the clients' own sites, 6 from the wall cutout (`scripts/slice-client-logos.js`) because their sites had nothing usable.
- The marquee serves those PNGs with `unoptimized`: they are already built at the exact size, and Next's image cache kept serving the previous set after a rebuild. If a logo ever looks stale anyway, delete `.next/cache/images`.
- Per-client values still live in `Overrides` (`src/lib/deck/types.ts`), merged by `src/lib/deck/resolve.ts`, where `visibleSections` also drops the optional sections a client should not see. Section ids are the stable handles.
- The map crops itself to the countries in the section data and re-measures on resize. Chile is out and the Dominican Republic is in, per Tarek on 2026-09-12.
- QA: `node qa/pitch.js qa/<folder>` creates a throwaway Firestore session, screenshots every section, the notes panel, the blackout and the phone layout, and builds `_contact-sheet.png`.

## Phase 3: clients and per-client presentations (how it works)

- `src/lib/data/clients.ts` is the repository: `listClients` (search and status filter done in memory, the list is small and this avoids composite indexes), `getClient`, `createClient` (client and its first presentation in one batch), `updateClient`, `archiveClient` (soft delete), notes under `clients/{id}/notes`, `listPresentations`, `getPresentation`, `savePresentationOverrides`, `markPresented`.
- Routes: `/clientes` list, `/clientes/nuevo`, `/clientes/[id]` (details, notes, presentations), `/clientes/[id]/editar` (form plus archive), `/presentaciones/[id]/editar` (numbers editor), `/presentar/[id]` (that client's pitch; `?embed=1` is the editor preview and does not mark it as presented).
- A presentation stores the whole `Overrides` object, validated by `src/lib/deck/overrides-schema.ts` (Zod 4; hourly never below `MIN_HOURLY_USD`). `parseOverrides` lays stored values over `defaultOverrides` first, so older documents survive new fields.
- The editor (`PresentationEditor.tsx`) autosaves 800 ms after the last change through the `savePresentation` server action, then reloads the preview iframe, which is the real `/presentar/[id]` page scaled down. Viewers see everything but cannot edit: mutations call `requireRole("admin", "sales")`.
- QA: `node qa/clients.js qa/<folder>` creates a client through the UI, adds a note, sets the hourly rate to 12, checks the client's pitch shows $12 and $1,920 while the demo still shows $9, and that a rate below $9 is refused. It leaves a "QA Rentals" client behind; archive it afterwards. In Playwright, scope submit clicks to the form: the header's Sign out is also a submit button.

## Deploying (Vercel, REST API only)

- `node scripts/deploy-vercel.js` deploys production to the Vercel project **sales-hub** (team "Purple", id `team_6dOC4g9hPJaZRmLrXH2znMzX`, project `prj_MYgqxMTERXKnTovWPC7hCtlbJkMQ`), created on 2026-09-14 from Tarek's token. Production URL: https://sales-hub-roan.vercel.app (also sales-hub-purple3.vercel.app). `--preview` makes a preview deploy.
- The script needs `VERCEL_TOKEN` in `.env` (gitignored, never upload or print it). It creates the project if missing, upserts the env vars listed in `ENV_KEYS` from `.env` plus `AUTH_TRUST_HOST` and `NEXT_PUBLIC_APP_URL`, uploads the source (never `.env`, `node_modules`, `.next`, `qa`, `scripts`) file by file to `/v2/files` and posts a `/v13/deployments` request, then polls until READY and prints the build log tail on failure. No git link and no Vercel CLI, by Tarek's rule.
- Google sign-in on the deployed URL needs `https://<domain>/api/auth/callback/google` in the OAuth client's authorized redirect URIs (Google Cloud console, project `purple-pitch-c1d61`); that is console-only.

## Panel chrome

- `src/app/(panel)/layout.tsx` is the app shell Tarek asked for on 2026-09-14 ("que se sienta más como una app"): a sticky 240 px menu on the left (brand, sections with icons, the signed-in user and Sign out at the bottom) from the `lg` breakpoint up, and a top bar with a scrollable row of chips below it. `SidebarNav.tsx` is the only client part: it reads `usePathname` to highlight the current section. Tables in the panel sit in `overflow-x-auto` sections with `min-w-[640px]`, so on a phone the table scrolls and the page does not. `node qa/panel.js qa/<folder>` screenshots the main screens at 1440 and 400 px wide.

## Leads and the three-email sequence (how it works)

- `src/lib/leads/emails.ts` holds the three emails exactly as Tarek wrote them on 2026-09-14 (Day 0 "Quick hello from Purple Solutions", Day +4 "following up from my last email", Day +10 "Let's chat!"). Only `{{FirstName}}`, `{{Company}}` and `{{Sender}}` change; do not rewrite the copy. `renderSequence` fills them and closes every email with the two fixed links, `LEARN_MORE_URL` (gowithpurple.com) and `BOOK_CALL_URL` (Alex's Google Calendar appointment page), the same pair for every lead (plain lines in `body`, `links` for the rich version). Change them in that file only. Plain text on purpose: no logo, header or footer.
- `src/lib/data/leads.ts` is the repository: collection `leads` with `notes` under each one; stages `new`, `email1`, `email2`, `email3` follow the sequence automatically (`markEmailSent` runs in a transaction and moves the stage to the last email sent), while `replied`, `meeting`, `won`, `lost` are set by hand and freeze it. `nextStep` gives the pending email and its due date (first send plus the template's day offset). Soft delete via `archivedAt`.
- Routes: `/leads` (search and stage filter in memory, next email and due date per lead), `/leads/nuevo`, `/leads/[id]` (the three rendered emails with copy buttons and Mark as sent / Undo, stage selector, details, notes on how they responded), `/leads/[id]/editar` (form plus archive). The dashboard lists the leads with an email due, overdue first.
- Copy buttons (`EmailCard.tsx`): "Copy email" writes both `text/plain` and `text/html` to the clipboard, so pasted into Gmail the two links become simple buttons; anywhere else it pastes as plain text. Do not give one Tailwind button both `text-purple` and `text-paper`; the later one in the stylesheet wins and the label disappears.
- Leads become clients: `convertLeadToClient` (in `leads.ts`) creates the client through `createClient` (so it gets its presentation), copies the lead's notes, pins a summary note (contact, source, which emails went out) and links both ways (`lead.clientId`, `client.leadId`). Setting the stage to Meeting booked or Won runs it on its own; the "Send to Clients" button on the lead page runs it by hand and opens the client. Won makes the linked client Active, Lost makes it Lost. It is idempotent: a converted lead never gets a second client.
- QA: `node qa/leads.js qa/<folder>` creates a lead, checks the three emails and the fixed links, the clipboard (plain and HTML), Mark as sent / Undo, the due date, the outcome stages, the automatic conversion to a client (and the button on a second lead), a note, the filters, an edit and the archive. 42 checks; it looks for its own lead by id because Tarek also tests with "Dana Rivera", and archives what it created. `scripts/seed-leads.js` injects two placeholder leads, `scripts/list-leads.js` prints every lead, `scripts/archive-leads.js <id>` archives by id.
- Bulk import at `/leads/importar` (`ImportLeads.tsx`): paste a table (Excel and Sheets paste as tab-separated text), or upload a CSV or an Excel file (SheetJS `xlsx` 0.20.3 from the official tarball, loaded on demand). `src/lib/leads/import.ts` is pure and does the work: `parseDelimited` (tab, comma, semicolon or pipe, quoted cells), `detectTable` (header row or not, then a field per column: from the header words in English and Spanish, or from the values when there are no headers: emails, links, titles, sources, company markers, and a list of common first names to tell people from companies), `prepareRows` (splits "Last, First" and full names, capitalises all-lowercase names, drops bad emails with a warning, skips rows with no company, rows repeating an email, and emails already in the leads). Columns can be corrected by hand before importing; a Note column becomes the lead's first note. The server action validates every row again and dedupes again. A lead may have no first name (info@ addresses): the emails then open with "Hi there" and `leadName()` shows the company instead.
- QA: `npx tsx qa/import-detect.ts` checks the column detection on six sample tables without a browser; `node qa/leads-import.js qa/<folder>` pastes a Spanish-header table, uploads a headerless CSV and an Excel file, imports them and deletes the QA leads at the end. 20 checks.

## Next 16 notes (from the local docs)

- Middleware is now `src/proxy.ts` (`proxy.ts` convention). Use it for the auth gate in phase 2.
- Typed route props: `PageProps<'/route'>` and `LayoutProps<'/route'>` are global helpers; `params` is a Promise.
- Local fonts: `next/font/local`, `src` resolved relative to the calling file. Poppins 400/500/800 live in `public/fonts`.

## Layout of this repo

- `src/lib/deck/` the pitch content (`content.ts`), the per-client overrides and the merge (`types.ts`, `resolve.ts`).
- `src/components/deck/` the one-page pitch: `Pitch.tsx` shell, `Blocks.tsx` block renderers, `LogoMarquee.tsx`, `LatamMap.tsx`, `Motion.tsx`.
- `src/components/brand/` the logo lockups, shared by the pitch and the panel.
- `public/deck/` optimized images, the LATAM map and `clients/` logo cutouts. `public/brand/` logos. `public/fonts/` Poppins.

## Phase 2: auth and data (how it works)

- Database is Firestore (Tarek's decision, 2026-09-10), accessed only from the server with Firebase Admin 13.x. firebase-admin 14 is not allowed: `@auth/firebase-adapter` 2.11 peers on ^12 or ^13. There is no ORM; `src/lib/data/collections.ts` is the schema (collection names and document shapes).
- `src/lib/firebase/admin.ts` initializes Firebase lazily so `next build` works without credentials. App code imports `@/lib/firebase/server` (adds `server-only`); scripts run with tsx import `admin.ts` directly.
- `firestore.rules` and `storage.rules` deny all client access. Everything goes through the Admin SDK, which bypasses rules. Deploy them with the Firebase CLI or paste them in the console.
- Firestore has no unique constraints: creating a user checks the email and writes inside one transaction. Emails are always stored lowercase.
- Auth.js v5 beta 32, Google only, database sessions through `@auth/firebase-adapter` (collections `users`, `accounts`, `sessions`, `verificationTokens`, default naming). `src/auth.ts` is a lazy config function.
- Access rule lives in the `signIn` callback: the Google email must be verified and exist in `users` with `active = true`. `allowDangerousEmailAccountLinking` is on only because admins pre-create users by email; without it the first Google sign-in of a pre-created user fails with OAuthAccountNotLinked.
- `src/proxy.ts` only checks that a session cookie exists. The real check is `requireUser()` / `requireRole()` in `src/lib/dal.ts`, which reads role and active from Firestore on every request. Call it in every page, Server Action and Route Handler that touches data.
- Deactivating a user in `/admin/usuarios` also deletes their sessions, so access ends immediately.
- Local Firestore emulator is not usable on this machine (Java 8 installed, the emulator needs a newer Java).

## Local setup

1. Create a Firebase project with Firestore (production mode). In Project settings > Service accounts, generate a private key.
2. `cp .env.example .env` and fill in `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (one line in double quotes, keeping the escaped newline sequences exactly as they appear in the JSON file), `AUTH_SECRET` (`npx auth secret`), and a Google OAuth client with redirect URI `http://localhost:3000/api/auth/callback/google`.
3. Publish `firestore.rules` (console or `firebase deploy --only firestore:rules`).
4. Put admin emails in `SEED_ADMIN_EMAILS` and sales emails in `SEED_SALES_EMAILS`, then `npm run db:seed`.
5. `npm run dev` and sign in at `http://localhost:3000/login`.

Current environment (2026-09-10): GCP/Firebase project `purple-pitch-c1d61`, owned by Tarek's personal Google account (no Workspace org, so the OAuth consent screen is External). Firestore `(default)` in `nam5`, native mode, delete protection on. `firestore.rules` published through the Firebase Rules API. `.env` holds a user-managed key for `firebase-adminsdk-fbsvc@purple-pitch-c1d61.iam.gserviceaccount.com`. Seeded: finance@ and marketing@gowithpurple.com as admin, alex@gowithpurple.com as sales, `deckTemplates/1`. Firebase Authentication is not enabled on the project (Auth.js handles sign-in), and billing is off, so Storage waits for phase 4.

QA without credentials: `npm run build`, start with dummy env values (a throwaway RSA key for `FIREBASE_PRIVATE_KEY`), then `node qa/phase2.js` (12 checks: proxy, public pages, assets, Google handoff, error copy).

## Known TODOs carried from phase 1

- Logo is a 2500 px PNG. Replace with the SVG set (`logo-full`, `logo-wordmark`, `logo-isotype`) when Tarek provides it.
- Photos `timeline-tinted-TODO-stock.webp` and `next-steps-tinted-TODO-stock.webp` look like stock. Replace with real Purple photos.
- Direct Hire replacement window text needs confirmation (the PPTX image hides the number of days).
