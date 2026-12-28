# Fantasy Maps

An interactive map to keep open while you read a fantasy book. When the story mentions a place you can't picture, search for it and see where it is, what it is, and what surrounds it.

It comes with two test maps: Middle-earth from *The Lord of the Rings*, and Westeros from *A Song of Ice and Fire*.

**[Open the map](https://forbrig.github.io/fantasymaps/)**

## The Idea

Fantasy books often print a map near the cover, but it is hard to follow the story on it. Fantasy Maps works like Google Maps for those worlds: search a name, fly to it, and read a short summary.

### What works today

- Search for a place by name and fly to it
- Press a city, landmark or region to read about it
- Show only cities, landmarks, regions, mountains or rivers
- Save bookmarks in your browser
- Switch between a light and a dark theme, on desktop or phone

### What is planned

- **Readers:** roads, rivers and character journeys you can follow stop by stop, and maps for more books.
- **Authors:** upload a hand-drawn map and get a first interactive version from its drawing and labels. The author then fixes what was read wrong, such as a typo in a name or a river taken for a road.
- **Tabletop games (D&D):** a dungeon master builds a map and shares it with the players. Fog of war hides places until the party finds them, and everyone can pin notes, such as "we met someone on this road".

Later, the same tools could be used for maps of real events, such as a university fair or a convention. The focus for now is fantasy worlds.

The full plan is on the [project board](https://github.com/users/Forbrig/projects/1).

## Run it on your computer

You need [Bun](https://bun.sh) 1.3 or newer, or Node.js 20 or newer (then use `npm` instead of `bun`).

```bash
git clone https://github.com/Forbrig/fantasymaps.git
cd fantasymaps
bun install
bun run dev
```

Then open [http://localhost:3000](http://localhost:3000). There is nothing else to set up.

## Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | Start the app and reload it as you edit |
| `bun run build` | Build the app |
| `bun run start` | Run the built app |
| `bun run lint` | Check the code style |
| `bun run typecheck` | Check the types |
| `bun run test:unit` | Run all tests once |
| `bun run test:watch` | Run the tests again as you edit |
| `bun run test:coverage` | Show how much of the code the tests cover |

## How the code is organized

Built with Next.js 15, React 19, MapLibre GL, Zustand and SCSS modules.

```
src/
├── app/                 # The page
├── components/
│   ├── Map/             # The map, its pins, groups, regions and minimap
│   ├── Search/          # Search box with suggestions
│   ├── lore/            # Place details and bookmarks
│   ├── maps/            # The page with all maps
│   ├── layout/          # Screen layout, filters and theme button
│   └── ui/              # Shared pieces, such as the panel
├── data/maps/           # The test maps: places, regions and lore
├── hooks/               # What the map does: loading, camera, groups
├── lib/                 # Logic as plain functions
│   └── stores/          # Shared state
├── styles/tokens.css    # Colors, spacing and text styles
└── types/               # What a map and a place are
tests/
├── unit/                # One piece of logic at a time
└── integration/         # What a reader does, such as searching for a place
```

## Publishing

Every push to `main` runs the checks and tests. If they pass, the site is published to [GitHub Pages](https://forbrig.github.io/fantasymaps/). The steps are in `.github/workflows/ci.yml`.

## Accounts and database (not in use yet)

User accounts are planned with [Supabase](https://supabase.com). The first pieces are in `supabase/` and `src/lib/supabase/`, and `.env.example` lists the settings they will need. The app doesn't use any of it today. Accounts will also need a server, which GitHub Pages doesn't offer.

## License

MIT
