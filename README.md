# Earshot

Listen to music together. Start a room, share its code, and everyone in it hears the
same song at the same time.

**[Open the live site](https://earshot-music.vercel.app)**. Listening needs no account.

![The Earshot home page](docs/home.webp)

|             A room, in dark mode              |                 Full-screen player                  |
| :-------------------------------------------: | :-------------------------------------------------: |
| ![A room with five listeners](docs/room.webp) | ![The player with its visualiser](docs/player.webp) |

## What it does

- **Rooms** keep everyone on the same song and the same second. They have chat, emoji
  reactions, and show who is listening.
- **A music library** of 104 songs by 43 artists, all under Creative Commons licences,
  each with its credit.
- **A player** with a queue you can reorder, shuffle, repeat, keyboard shortcuts, lock
  screen controls, and a visualiser that follows the sound.
- **Your own collection:** likes, playlists you can share by link, followed artists, and
  uploads.
- **Premium**, a subscription through Stripe in test mode. It raises the upload limit
  from 5 songs to 25.
- It installs as an app, follows the light or dark setting of the device, and works with
  a keyboard and a screen reader.

## How it works

```mermaid
flowchart LR
  B[Browser] -->|pages and server actions| N[Next.js on Vercel]
  B -->|songs and covers| C[Cloudflare Worker]
  B <-->|rooms, chat, uploads| S[(Supabase)]
  N -->|reads and writes as the visitor| S
  N --> T[Stripe]
  T -->|webhook| N
```

Everything runs on free plans, and there is no server to look after. Some decisions that
follow from that:

- **Rooms have no host and no server of their own.** Vercel cannot keep a socket server
  running, so rooms use Supabase Realtime. Every change sends the complete playback
  state, and a listener only jumps when they are more than 1.5 seconds off. The logic in
  [`libs/roomSync.ts`](libs/roomSync.ts) knows nothing about the network, so its tests
  run several listeners against each other.
- **The database decides who may do what.** Row level security, upload limits and rate
  limits are all in Postgres, because a browser can skip anything that is only in the
  app. The tests run every migration in a real Postgres and try to break the rules.
- **Audio plays outside React.** One `<audio>` element follows a small store, so the
  music continues while pages change. The visualiser listens to a copy of the sound,
  because iPhones stop audio that goes through Web Audio when the screen locks.
- **Music is served by Cloudflare**, which charges nothing for traffic. Uploads stay in
  Supabase, and they all stop before its free storage is full.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zustand, Motion, Supabase (Postgres,
Auth, Storage, Realtime), Stripe, Cloudflare Workers and Vercel.

## Run it

You need Node.js 22 or newer. To try the app without any accounts, run the browser
tests, which start it with a pretend backend:

```bash
npm install
npx playwright install chromium-headless-shell
npm run test:e2e -- --ui
```

To run it for real:

1. Copy `.env.example` to `.env.local` and fill it in. The file explains every value.
2. Set up a Supabase project. The migrations in [`supabase/`](supabase/README.md) build
   on the first tables of the app, which [`test/db/baseline.sql`](test/db/baseline.sql)
   lists. Create two public storage buckets, `songs` and `images`.
3. In Stripe, make a product with a monthly price, and a webhook to `/api/webhooks`.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000).

## Checks

| Command                             | What it does                                            |
| ----------------------------------- | ------------------------------------------------------- |
| `npm test`                          | Unit tests, and the database rules in a real Postgres   |
| `npm run test:e2e`                  | Main journeys and accessibility, on a desktop and phone |
| `npm run typecheck`, `npm run lint` | Types, code problems and accessibility mistakes         |
| `npm run build`                     | The production build                                    |

GitHub runs all of them for every pull request. Once a day, the live site checks its own
database and music host.

## Licence

The code is under the [MIT licence](LICENSE). The music is not part of it: every song
keeps the licence of its artist, listed on the
[credits page](https://earshot-music.vercel.app/credits).
