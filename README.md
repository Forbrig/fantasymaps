# FantasyMaps

An interactive map to keep open while you read a fantasy book. When the story mentions a place you can't picture, search for it and see where it is, what it is, and what surrounds it.

The first map is Middle-earth, from *The Lord of the Rings*. Open source, built with Next.js 15, MapLibre GL, and Supabase.

## The Idea

Fantasy books often print a map near the cover, but it is hard to follow the story on it. FantasyMaps works like Google Maps for those worlds: search a name, fly to it, and read a short summary.

### What works today

- Search places by name and fly to them
- Open the lore of a place in a side panel
- Show or hide types of places, and see region borders
- Bookmark places (saved in your browser)

### What is planned

- **Readers:** roads, rivers and character journeys you can follow stop by stop, and maps for other series, such as *A Song of Ice and Fire*.
- **Authors:** upload a hand-drawn map and get a first interactive version from its drawing and labels. The author then fixes what was read wrong, such as a typo in a name or a river taken for a road.
- **Tabletop games (D&D):** a dungeon master builds a map and shares it with the players. Fog of war hides places until the party finds them, and everyone can pin notes, such as "we met someone on this road".

Later, the same tools could be used for maps of real events, such as a university fair or a convention. The focus for now is fantasy worlds.

The full plan is on the [project board](https://github.com/users/Forbrig/projects/1).

## Quick Start

### Prerequisites

- Node.js 20+ (or [Bun](https://bun.sh) 1.3+, recommended)
- A Supabase project (free tier — sign up at [supabase.com](https://supabase.com))

### Setup

1. **Clone and install:**

   ```bash
   git clone https://github.com/Forbrig/fantasymaps.git
   cd fantasymaps
   bun install
   ```

2. **Configure environment variables:**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` and fill in the values from your Supabase project dashboard (Project Settings → API):

   - `NEXT_PUBLIC_SUPABASE_URL` — your project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the anon public key (safe for the browser)
   - `SUPABASE_SERVICE_ROLE_KEY` — the service-role key (server-only, never expose)
   - `NEXT_PUBLIC_SITE_URL` — `http://localhost:3000` for local dev

3. **Run the database migration:**

   Open the Supabase SQL Editor and paste the contents of `supabase/migrations/00001_init.sql`. Click Run. This creates the `profiles` table, enables Row-Level Security, and installs a trigger that auto-creates a profile when a user signs up.

4. **Start the dev server:**

   ```bash
   bun run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) to see the app.

## Scripts

| Script | Description |
| --- | --- |
| `bun run dev` | Start the dev server with Turbopack |
| `bun run build` | Production build |
| `bun run start` | Start the production server |
| `bun run lint` | Run ESLint |
| `bun run typecheck` | Run `tsc --noEmit` to check types |
| `bun run test:unit` | Run unit tests once (Vitest) |
| `bun run test:watch` | Run unit tests in watch mode |
| `bun run test:coverage` | Run unit tests with coverage report |

## Project Structure

```
fantasymaps/
├── .github/workflows/ci.yml         # Lint + typecheck + test + build on every PR
├── .env.example                     # Template for env vars (committed)
├── .env.local                       # Real env vars (gitignored)
├── next.config.ts                   # Vercel-ready config with CSP headers
├── supabase/
│   └── migrations/                  # Numbered SQL migrations
│       └── 00001_init.sql           # Phase 0: profiles table + RLS + trigger
├── src/
│   ├── app/                         # Next.js App Router
│   │   ├── layout.tsx
│   │   ├── page.tsx                 # Home page (map + search + selected location)
│   │   └── editor/page.tsx          # Map editor
│   ├── components/
│   │   ├── Map/                     # MapLibre wrapper
│   │   ├── Search/                  # Search bar with autocomplete
│   │   ├── MapEditor/               # Drag-and-drop location editor
│   │   └── Providers/               # react-map-gl provider
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts            # Browser Supabase client
│   │   │   └── server.ts            # Server Supabase client (Server Components, Actions)
│   │   ├── stores/
│   │   │   ├── mapStore.ts          # Zustand store (replaces old MapProvider context)
│   │   │   └── uiStore.ts           # UI-only state (sidebar toggle, etc.)
│   │   └── utils/
│   │       └── cn.ts                # Classname helper
│   └── types/
└── tests/
    ├── setup.ts                     # Vitest setup (jest-dom, matchMedia mock)
    └── unit/
        └── stores/
            ├── mapStore.test.ts     # 10 tests for the map store
            └── uiStore.test.ts      # 2 tests for the UI store
```

## Deployment

The app deploys to [Vercel](https://vercel.com) (free tier). The old GitHub Pages workflow has been removed because the app now uses Server Components and Server Actions, which require a Node.js runtime.

To deploy:

1. Push the repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. In the Vercel project settings, add the same environment variables as in `.env.local`.
4. Deploy. Vercel will run `bun run build` automatically.

## Phase 0 — What Changed

This README documents the state after **Phase 0 (Foundation & Refactor)**. Key changes from the original prototype:

- **Supabase integration**: browser + server client factories, profiles table with RLS, auto-create-on-signup trigger
- **Zustand stores**: replaced the old React Context `MapProvider` with `mapStore` (selective subscriptions, no re-render storms)
- **Vitest**: unit tests for stores, jsdom environment, `@testing-library/jest-dom` matchers
- **GitHub Actions CI**: lint → typecheck → unit tests → build on every PR
- **Vercel-ready config**: removed `output: "export"`, added strict CSP headers, `next/image` with Supabase Storage domain
- **Removed**: old GitHub Pages workflow, `basePath`/`assetPrefix` (Vercel doesn't need them)

## License

MIT
