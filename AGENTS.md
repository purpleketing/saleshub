<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Purple Sales Presentation (light): project rules

This is the light version of Purple Pitch, made on 2026-09-21 because Tarek's manager wanted something much simpler than the full Sales Hub. It keeps a list of clients, and edits and presents each client's sales presentation. In December 2026 Tarek added two small things: a rate calculator and the client onboarding presentation. The full app lives untouched in `../purple-pitch`; anything about leads, the email sequence, the dashboard, notes or user administration belongs there, not here. Do not add a feature to this version without asking first: its value is what it leaves out.

The spec is `../spec-purple-pitch.md`, and the original deck `../Purple Sales Presentation demo.pptx` sits above it: where they disagree, the deck's content wins (Tarek, 2026-09-12). If something is defined in neither, ask before inventing.

- TypeScript strict. No `any`.
- Server Components by default. `use client` only where there is real interaction.
- Do not install dependencies without justifying it first.
- After a change, open the app in the browser, take screenshots and review them.
- All visible text is English: panel, presentation, errors and empty states. Active voice, sentence case, no em dashes. The panel says "presentation", never "pitch".
- Deck copy is the PPTX wording, including "outsourcing" wherever the deck uses it. Do not rewrite, summarize or add copy: no invented subtitles, labels, stats or checklists. Fix only typos and em dashes.
- Zero spelling errors in visible text.
- Brand follows `Brand.md` and spec section 12: primary #5D0097, Poppins ExtraBold for headlines, no gradients on text, logo without effects and with its clear space.

## It shares its database with the full Sales Hub

Same Firebase project (`purple-pitch-c1d61`), same `clients`, `presentations`, `users` and `sessions` collections, same Google OAuth client. A client made in one app shows up in the other, and people sign in with the same accounts. Three consequences:

- This version shows three client fields (name, company, email). `updateClientBasics` in `src/lib/data/clients.ts` writes only those three, so industry, phone, status and the rest, filled in the full app, survive an edit here. Never go back to writing the whole client document from this form.
- `createClient` still writes every field the full app expects, empty, with status `prospect`, so both apps read the document the same way.
- Users are not managed here. Add or deactivate people from the full app's `/admin/usuarios`, or with `npm run db:seed`. Leave `firestore.rules`, `firestore.indexes.json` and `storage.rules` identical to the full app's: deploying a shorter index file from here would drop indexes the full app needs.

## Screens

- `/` redirects to `/clientes`. There is no dashboard.
- `/clientes` the list: search, and per client Edit presentation and Present. The client's name opens the editor.
- `/clientes/nuevo` three fields. Creating a client creates their presentation and opens its editor.
- `/clientes/[id]` has no page of its own: it redirects to that client's editor. It keeps one stable address per client.
- `/clientes/[id]/editar` the same three fields plus Archive (soft delete through `archivedAt`). A rename follows through to the presentation (`overrides.client.displayName` and `title`) only where it still carried the old name; a name typed by hand in the editor stays.
- `/presentaciones/[id]/editar` the editor, which is the client's home: headed by the client's name, with Edit client and Present. `PresentationEditor.tsx` autosaves 800 ms after the last change through the `savePresentation` server action, then reloads the preview iframe, which is the real `/presentar/[id]?embed=1` page scaled down. Its grid is `minmax(0,1fr)` below `lg` as well, or the 1440 px preview pushes the page sideways on a phone.
- `/presentar/[id]` that client's presentation, `/presentar/demo` the base one with the default prices. Leaving a client's presentation returns to its editor (to the list for viewers).
- `/presentar/borrador` the draft under review (see "The draft" below). It is the base presentation with the changes Alex asked for, shown beside the base one, which stays as it is until the draft is approved.
- `/presentar/onboarding` the client onboarding presentation (see "The onboarding presentation" below).
- `/calculadora` a rate calculator for Alex (asked for by Susana, 2026-12-11): monthly hours, monthly amount and hourly rate, any two give the third. The result is always the field typed longest ago. It saves nothing and reads nothing from Firestore. `node qa/calculator.js qa/<folder>` checks it.
- Viewers see the list and can present, nothing else: mutations call `requireRole("admin", "sales")`.
- `src/app/(panel)/layout.tsx` is a single top bar (brand, `TopNav.tsx` with Clients, Calculator, Base presentation, Onboarding and Draft presentation, the user, Sign out). Five places do not need a side menu. The row scrolls sideways on its own if a phone is too narrow for it.

## The presentation is one page, not slides

The content (`src/lib/deck`, `public/deck`) is the same as the full app's and should stay in step. The code is ahead of the full app since 2026-12-04: `src/components/deck` and `globals.css` here carry the fixed draft layout, so do not copy those two over from `../purple-pitch` any more; copy from here to there when Tarek asks for it.

- `src/lib/deck/content.ts` is the content: one section per PPTX slide, in the deck's order, with the deck's title and wording, and a list of `blocks`.
- Surfaces stay light: white (`--paper`) and one soft off-white (`--soft`) alternating, hairline borders, purple as the only accent, no dark panels and no strong gradients.
- Block kinds: `paragraphs`, `checks`, `numbered`, `photos`, `figure`, `map`, `logos`, `price`, `timeline`, `journey` (the draft's hiring path in phases), `groups` (the draft's vetting in two parts), `cta`. Add a kind in `Block` and render it in `src/components/deck/Blocks.tsx`.
- `src/components/deck/Pitch.tsx` is the shell: nav, scroll spy, reveal on scroll, progress bar, presenter notes with the call clock, blackout and fullscreen. Keys: down or space next, up previous, 1 to 9 jump to a numbered section, P notes, B blackout, F fullscreen, Esc exit.
- Per-client values live in `Overrides` (`src/lib/deck/types.ts`), validated by `src/lib/deck/overrides-schema.ts` (Zod 4; hourly never below `MIN_HOURLY_USD`) and merged by `src/lib/deck/resolve.ts`, where `visibleSections` also drops the optional sections a client should not see.
- The client logos are served `unoptimized`. If one ever looks stale, delete `.next/cache/images`.
- Viewport units in the deck's CSS and inline styles are written `calc(4.3 * var(--vw))`, never `4.3vw`. `.pitch` sets `--vw: 1vw`, `--vh: 1vh` and `--sh: 100dvh`, so the base presentation computes exactly what it did before; the draft freezes them. Keep writing them this way.

## The draft (`/presentar/borrador`)

Added on 2026-12-04, brought over from the full app. `src/lib/deck/content-draft.ts` derives the draft from `content.ts` (never edited by the draft) with Alex's notes of 2026-11-23, and `<Pitch variant="draft">` renders it. Its wording is a proposal until Alex approves it. Everything visual is scoped to `.pitch--draft`, so the base presentation does not move: after any change, `node qa/pitch.js` on the base one must give the same screenshots as before (only the map and the logo strip differ between runs, they are animated).

The draft has a fixed layout from 1024 px up (Tarek, 2026-12-04: "no me gusta que sea tan responsive", he liked the page at 80% browser zoom on his 1920 x 1080 screen):

- It is drawn once on a fixed canvas, 2400 x 1170 design px with the menu open (a 320 menu and a 2080 x 1170 stage, 16:9) and 2080 x 1170 with it folded, and the whole canvas is scaled to the window with one `transform: scale(var(--k))`. Nothing reflows between screens. `--k` comes from CSS (`tan(atan2())`) and `Pitch.tsx` repeats it inline for old browsers; the numbers live in both places (`FIXED` in `Pitch.tsx`, "DRAFT: FIXED LAYOUT" in `globals.css`).
- The canvas covers the window, so a window of another shape gets a taller or wider stage, never bars. Content stays inside a 2080 px frame, and each section is exactly one screen (`height: var(--sh)`, mandatory snap).
- Composition rules, in design px: 96 of margin on the four sides of every section, the title on the frame's top left corner, and the body stretched over the rest of the frame, so margins read the same on every side and nothing small floats in the middle. Photos, price cards and numbered cards fill their column; prices are the largest type on their screen. Sizes for a section go under its id in "fixed draft: composition".
- Below 1024 px the draft keeps the fluid layout.
- One body size: every explanation (paragraphs, card details, notes under a price) is `var(--body)`, 36 design px, on every screen (Tarek, 2026-12-04: "del mismo tamaño en todos los slides", 40% larger than the 26 it had). Card titles are 40. Do not set a paragraph size per section; if a text does not fit, change the columns.
- Alex's corrections of 2026-12-04 are in `content-draft.ts`: a sharp isotype on Outsource Smarter (`scripts/build-isotype-hd.js` builds it from the brand kit), Purple Value with eight points in two screens, How we vet candidates in two parts, and Time to Hire as a roadmap of six steps with arrows (the eight it had, without "We source & interview candidates" and "You review the batch, 48 hours"; Tarek, 2026-12-04). Purple does not run background checks unless a client asks: never promise one in the vetting section and keep the word "background" out of it.
- A section with `review` in `content-draft.ts` shows a dashed "To approve: ..." note beside its title and a dot in the menu. That is how Alex sees what is waiting for her. Remove the `review` line of a section once she approves it; set one on anything new.
- `node qa/shots.js qa/<folder>` screenshots every section at any window size (`QA_W`, `QA_H`, `QA_NAV=closed`, `QA_ONLY`) and prints, per section, whether it fits and the free space on each side: the four numbers should match. `qa/molde-80` is the page at 80% zoom before the change, `qa/fijo-final` the result at 1920 x 945, `qa/fijo-mac` at 1440 x 790 and `qa/fijo-full` in full screen with the menu folded.

## The onboarding presentation (`/presentar/onboarding`)

Added on 2026-12-22 for the call with a client who has already signed. One version for every client, with no per-client values and nothing in Firestore.

- `src/lib/deck/content-onboarding.ts` is the content, adapted from the Client Onboarding Guide of June 2026 (`generador-emails-purple/Clients guide/doc_content.txt` in the Purple Hiring folder). The guide is for reading, so the screens carry its facts in short lines and the presenter notes carry the detail. Policies come from the guide: never change one here on your own. Your Purple Team closes the call; Buyout Policy comes after it as a just-in-case screen (Tarek, 2026-12-22), so keep it last.
- `<Pitch variant="onboarding">` uses the draft's fixed layout and its rules, without the draft mark. Its blocks are `hero`, `cards` and `road`; its section ids start with `ob-` and its styles are under "ONBOARDING" in `globals.css`. Its photos (`public/deck/onboarding-*.webp`) and the nine card icons (`public/deck/onboarding-icons`, a card's `icon`) are its own, so the sales presentation never changes with them; the icons are cut from a sheet by `Designs/onboarding-emojis-2026-12-22/recortar.py` in the Purple Hiring folder. Its figures count up with `CountUp`, lists come in line by line and the road draws itself; all of it stops under reduced motion.
- `node qa/onboarding.js qa/<folder>` checks that nothing leaves its card at four window sizes and on a phone, that the policies are on screen, and the notes, keys and menu. For desktop screenshots, `qa/shots.js` with `QA_PATH=/presentar/onboarding` (in Git Bash also set `MSYS_NO_PATHCONV=1`).

A full-time month is 165 hours everywhere (`HOURS_PER_MONTH`; Tarek, 2026-12-22, it was 160): the automatic monthly price, the onboarding presentation and the client guide agree.

## Auth and data

- Firestore, accessed only from the server with Firebase Admin 13.x (14 is not allowed: `@auth/firebase-adapter` 2.11 peers on ^12 or ^13). `src/lib/data/collections.ts` is the schema.
- Auth.js v5 beta 32, Google only, database sessions. Access rule in the `signIn` callback: the Google email must be verified and exist in `users` with `active = true`.
- `src/proxy.ts` (Next 16 middleware) only checks that a session cookie exists. The real check is `requireUser()` / `requireRole()` in `src/lib/dal.ts`. Call it in every page and Server Action that touches data.
- `.env` is a copy of the full app's. It is gitignored: never upload it, print it or `cat` it. To see which keys it defines, list names only: `grep -oE '^[A-Z_]+=' .env`. The private key spans many lines, so a per-line filter on values does not hide it.
- Typed route props: `PageProps<'/route'>` and `LayoutProps<'/route'>` are global helpers generated by `next dev` or `next build`; `params` is a Promise. `tsc --noEmit` on a fresh checkout reports them missing until one of those has run.

## Running it

- `npm run dev`, then http://localhost:3000. Google sign-in only works on port 3000, the one redirect URI registered for localhost, so the full app and this one cannot both be signed into from a browser at once. Stop one to run the other.
- The QA scripts do not need Google: they create a throwaway Firestore session for the first seed admin. They take `QA_BASE_URL`, so they can test this app on another port while the full one holds 3000.
  - `node qa/clients.js qa/<folder>` the whole app in 27 checks: front door and menu, the three-field form, the editor, the $12 and $1,980 on the client's presentation with $9 still on the base one, the full app's fields surviving an edit, the rename rule, the removed routes answering 404, search and archive. It deletes the client it created, because the database is shared.
  - `node qa/panel.js qa/<folder>` screenshots list, form and editor at 1440 and 400 px and reports any sideways scroll.
  - `node qa/pitch.js qa/<folder>` screenshots every section of the base presentation.
  - `node qa/phase2.js` the signed-out checks (proxy, public pages, Google handoff).

## Deploying

Live at https://sales-hub-roan.vercel.app since 2026-09-21. Tarek's decision that day: the full Sales Hub comes offline and this light version is the only thing served there.

Since 2026-12-04 this folder is a git repository and deploying is a push: `git push origin main` to https://github.com/purpleketing/saleshub (Tarek's choice that day). Two Vercel projects of the team "Purple" are connected to that repository's `main` and both build on every push:

- **sales-hub**, https://sales-hub-roan.vercel.app, the address people use. Google sign-in works there.
- **saleshub**, https://saleshub-orcin.vercel.app. Google sign-in fails there until `https://saleshub-orcin.vercel.app/api/auth/callback/google` is added to the OAuth client in Google Cloud (project `purple-pitch-c1d61`), which only Tarek can do. `node scripts/check-oauth-redirect.js <url>` tells whether a domain is registered.

Before pushing: `npm run build`, and check that nothing sensitive is staged (`.env` and the QA screenshots are gitignored; only the `.js` and `.ts` files of `qa/` go up). `scripts/deploy-vercel.js` still works as a manual upload to **sales-hub** with the `VERCEL_TOKEN` in `.env`, but it is not needed any more.

The full Sales Hub (leads, emails, dashboard, user administration) lives in `../purple-pitch` on the branch `sales-hub-completo` of the same repository; `main` was that app until 2026-12-04. Never push that folder to `main` and do not run its deploy script: either one would put the full app online in place of this one. Do that only if Tarek asks.
