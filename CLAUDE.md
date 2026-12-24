# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Next.js dev server on :3000
npm run build        # production build
npm start            # serve the production build
npm run lint         # eslint + jsx-a11y
npm test             # vitest, including the database rules
npm run test:e2e     # builds, then playwright against a pretend backend
npm run typecheck    # tsc --noEmit
npm run format       # prettier --write .
npm run format:check # prettier --check . (CI gate)
```

Everything runs on Vercel — there is no second host and no separate process to
start. CI (`.github/workflows/ci.yml`) gates on typecheck, lint, format, tests,
build, browser tests and `npm audit --omit=dev --audit-level=high`.

`e2e/backend.mjs` is a pretend Supabase and music host, in memory. A test that needs
another table or filter adds it there. `npm run test:e2e` leaves a build that points at
it, so run `npm run build` before `npm start`.

`test/db/policies.test.ts` runs every migration against an in-process Postgres
and checks who can read and write what. Extend it with any policy change.
Migrations live in `supabase/migrations/` and are pasted into the Supabase SQL
editor by hand; `supabase/README.md` tracks which are applied.

Never create policies in the dashboard. Postgres allows a row if _any_ policy
allows it, so a stray permissive one silently defeats the rest.

`npm run format` also rewrites untracked local folders. To format only project
files, pass the output of `git ls-files` to prettier.

## Environment

Env vars live in `.env`, which is gitignored. `.env.example` documents every
key and which are server-only. `.env` was once tracked and public for 604 days, so
never commit one.

`next.config.js` derives the Supabase image hostname from
`NEXT_PUBLIC_SUPABASE_URL` via `remotePatterns`, so pointing at a different
project no longer needs a code edit. It also sets the security headers,
including an enforced CSP: a new third-party origin must be added there.

## Architecture

Next.js 16 App Router, TypeScript, `@/*` aliased to the repo root.

### Composition root

`app/layout.tsx` is an async server component with `export const revalidate = 0` (nothing is cached anywhere). It fetches the sidebar's playlists and the Stripe product list on every request and wires the provider stack:

`ToasterProvider` → `SupabaseProvider` (`SessionContextProvider` with a browser client) → `UserProvider` (`MyUserContextProvider` from `hooks/useUser.tsx`) → `ModalProvider` + `Sidebar` + `TopBar` + the page + `Player` + `MobileNav`.

`ModalProvider` mounts every modal globally behind a hydration guard; modals are opened from anywhere through Zustand toggle hooks (`useAuthModel`, `useUploadModal`, `useSubscribeModal`, `usePlaylistModal`). `useUser` layers Supabase `users` + active `subscriptions` rows on top of the Supabase session and throws if used outside its provider. `proxy.ts` (Next 16's name for middleware) exists solely to refresh the auth session cookie.

### Data access

Two separate paths, with no shared repository layer:

- **Server**: `actions/*.ts` — each is a standalone async function creating `createServerComponentClient({ cookies })` and returning plain rows. Called from server page components (and from `app/api/songs/route.ts`).
- **Client**: components call `useSupabaseClient()` / `useSessionContext()` directly and run their own inline mutations (`UploadModal`, `AddToPlaylist`, `PlaylistModal`), then `router.refresh()` to re-run the server components.

Likes are the exception: `hooks/useLikedSongs.tsx` fetches the user's liked ids
once at the layout level and every `LikeButton` reads from that set with
optimistic updates. Do not reintroduce a per-row query.

Tables: `users`, `songs`, `liked_songs`, `playlists`, `subscriptions`, `products`, `prices`, `customers`, `messages`. `types_db.ts` is generated from Supabase; `types.ts` holds the hand-written app-level shapes actually used in components.

Storage uses two buckets, `songs` and `images`. Rows store bucket-relative paths (`song_path`, `image_path`); URLs are resolved client-side via `getPublicUrl` in `hooks/useLoadSongUrl.ts` and `hooks/useLoadImage.ts` — never store full URLs in the DB.

Imported music is the exception: paths starting `library/` resolve to a free
Cloudflare Worker (`media/`) through `libs/media.ts`. `scripts/import-music.mjs`
fills it, using only CC BY, CC BY-SA and CC0 sources, and every such song must keep
showing its credit (`SongCredit`, `/credits`). To add music: run the script, deploy
`media/`, then run it with `--publish`. Deploying replaces the whole library with
the local `media/public/library`, which git ignores, so never deploy it half empty.
R2 is ruled out: it needs a payment method.

Playlist membership is the `playlist_songs` table; the old `song_ids` column is unused.
Playlists are private until `is_public` is set, and then anyone with the link can read
them. Writes go through the server actions in `actions/mutations.ts`.

Everybody may upload 5 songs, subscribers 25. `upload_limit()` and `has_upload_room()`
in the database decide, and also stop all uploads before the free 1 GB is full. A song
row needs its file first. Whatever fails after an upload must delete the file again.

`actions/deleteAccount.ts` ends the Stripe subscription, then deletes the login, and the
rows cascade. A new table that belongs to a user needs `on delete cascade`.

### Playback

`hooks/usePlayer.ts` is a Zustand store holding what _should_ be happening: the
queue, `activeId`, `isPlaying`, volume, and `pendingSeek`. **Always subscribe
with a selector** — `usePlayer((s) => s.activeId)`, never `usePlayer()`.

`libs/audio.ts` owns the one `<audio>` element, outside React.
`hooks/useAudio.ts` makes it follow the store, in a single effect because order
matters: load, seek, play. Never touch the element from a component; call a
store action. Position is not in the store; read it with `usePlaybackClock`,
low in the tree.

`components/Visualizer.tsx` reads the sound through `libs/analyser.ts`, which listens to
a copy (`captureStream`). Never route the element itself through Web Audio: iPhones then
stop playing when the screen locks. The element asks with `crossOrigin`, so every host
that serves songs must send `Access-Control-Allow-Origin` or nothing plays.

Anything that starts a track goes through `start` in the store, which rewinds
when the track is already active. Without that, repeat-one is silent.

`hooks/useActiveSong.ts` resolves `activeId` to a row and fetches the next one
ahead. `hooks/useOnPlay.ts` is the entry point for playing from any list.
Listening needs no account.

### Stripe

All Stripe↔Supabase syncing lives in `libs/supabaseAdmin.ts` (service-role client): product/price upserts, customer creation, and `manageSubscriptionStatusChange`. It is driven by `app/api/webhooks/route.ts`. The client side goes `libs/helpers.ts#postData` → `/api/create-checkout-session` → `libs/stripeClientl.ts` (filename typo is intentional/load-bearing for imports) → `redirectToCheckout`. Checkout is created with a 7-day trial and promotion codes enabled.

### Music rooms — Supabase Realtime

There is no separate WebSocket server. `server.js` and its Render deployment
were removed: Vercel cannot host a long-lived socket process, and the room
feature did not need one.

`hooks/useRoomChannel.ts` is the whole implementation. It opens one Supabase
Realtime channel per room (`room:<CODE>`) carrying three things:

`REACTION` broadcasts are the floating emoji. They come from other browsers, so
`parseReaction` checks them, and nothing is stored.

The channel is **private**. Joining inserts a `room_members` row, and the
policies on `realtime.messages` and `messages` check it.

- **`broadcast`** of `STATE` and `SYNC_REQUEST`. `libs/roomSync.ts` decides what
  to send and how to follow: every change sends the complete playback state,
  including the queue, and there is no host. It is independent of Supabase, so
  `libs/roomSync.test.ts` runs several simulated listeners against each other.
- **`postgres_changes`** on `INSERT` into `messages` filtered by `room_code`,
  so chat persistence and delivery are the same mechanism. `messages.user_id`
  plus an RLS `with check (auth.uid() = user_id)` is what prevents the
  impersonation the old server allowed — never trust `full_name`/`avatar_url`
  on a row as proof of authorship.
- **`presence`** for the listener count.

`messages` must stay in the `supabase_realtime` publication or chat silently
stops arriving. A `pg_cron` job deletes chat after a day.

`app/room/[id]/components/Room.tsx` owns the channel and passes messages down to
`Chat.tsx`, which is presentational.

### Limits, errors and health

The `limit_rate()` trigger limits how fast one person can write to a table, and also
sets the time column, so nobody can backdate a row. It raises `PT429`, whose message is
meant for the person. Give any new table the browser writes to such a trigger.

Report problems with `logger.error`. On the server that also posts to Discord when
`ALERT_WEBHOOK_URL` is set (`instrumentation.ts`, `libs/alerts.ts`); use `logger.warn`
for what a stranger can cause. `/api/health` checks the database and the music host, and
`vercel.json` calls it daily, which also keeps the free database from pausing.

Pages that are personal or shared by link set `robots: { index: false }`. New public
pages belong in `app/sitemap.ts`.

## Design

The app is called Earshot. Its look is deliberately standard; the one signature is
`components/Rings.tsx`, used on the home page and in rooms only.

Colours are CSS variables in `app/globals.css` with a light and a dark set, and dark
follows the device. Use the token classes (`bg-surface`, `text-muted`, `bg-sun`),
never a raw colour, or one of the two themes breaks. `font-wide` is for the logo and
headings. Icons come from `react-icons/lu`.

Simple motion is CSS (`--animate-*` in `app/globals.css`). Motion, the library that was
framer-motion, is for what CSS cannot do: exits, dragging, shared highlights and
reordering. Import `m` from `motion/react-m`; its features load on first use of the page, so
never give `initial` to anything in the first render, or it stays hidden until then.

Build pages from `Page`, `Section`, `CardGrid`, `TrackList` and `Cover` before adding
anything new.

## Conventions

- Every route directory carries its own `loading.tsx` and `error.tsx`; add both when creating a route. `error.tsx` re-exports `components/RouteError.tsx`.
- Prettier is enforced in CI. Run `npm run format` before committing.
- `jsx-a11y/recommended` is on and its violations are errors: interactive things are `<button>`, icon-only controls carry `aria-label`, and the focus outline is global, so do not remove it.
- Page components are server components that call `actions/*` and delegate to a `components/` child marked `"use client"` for interactivity.
- User feedback is `react-hot-toast` throughout; Supabase errors are surfaced with `toast.error(error.message)` rather than thrown.
