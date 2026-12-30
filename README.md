# Fantasy Maps

An interactive map to keep open while you read a fantasy book. When the story mentions a place you can't picture, search for it and see where it is, what it is, and what surrounds it.

It comes with two test maps: Middle-earth from *The Lord of the Rings*, and Westeros from *A Song of Ice and Fire*.

**[Open the map](https://forbrig.github.io/fantasymaps/)**

## The Idea

Fantasy books often print a map near the cover, but it is hard to follow the story on it. Fantasy Maps works like Google Maps for those worlds: search a name, fly to it, and read a short summary.

### What works today

- Search for a place by name and fly to it
- Press a city, landmark or region to read about it
- Show only cities, landmarks, regions, mountains, forests or water
- See the most important names first, and more of them as you zoom in
- Save bookmarks in your browser
- Choose a map on the home screen, or start your own
- Turn a drawing into a map: the names on it are read, seas, forests and mountains are found, and you approve or fix each one
- Export your map as a file, and import it on another device
- Switch between a light and a dark theme, on desktop or phone

### What is planned

- **Readers:** roads, rivers and character journeys you can follow stop by stop, and maps for more books.
- **Authors:** trace roads and rivers too, write the lore of each place, and share the finished map with readers.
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

## How the map editor works

Everything runs in the browser, and the drawing is never uploaded. Maps are saved in that browser only.

- **Names** are read by [PP-OCR](https://github.com/PaddlePaddle/PaddleOCR), and sorted into groups such as cities, seas and forests by how they are written.
- **Mountains and forests** are found by [DINOv3](https://github.com/facebookresearch/dinov3), an AI model by Meta. What they look like was learned from 29 marked maps. A forest that is only a flat green area is found by its color.
- **Water** is found by its blue color, or by its thin lines on an ink drawing. [MobileSAM](https://github.com/ChaoningZhang/MobileSAM) finds the open sea of a drawing and traces a place when you draw a box around it or press it.
- **The finished map** is drawn from those shapes and names, not from the picture, so it stays sharp when you zoom in. Anything that isn't water, a forest or mountains is left out. A button shows the original picture.
- It works best with painted maps and clear drawings. On faint pencil drawings some mountains are missed. Without a graphics card it takes about a minute longer.

[How maps are made](docs/how-maps-are-made.md) explains each step, the known mistakes and how to check a change.

The AI models are in `public/models/` (about 160 MB). They are downloaded the first time someone uses the editor, and readers never need them.

## Scripts

| Script | What it does |
| --- | --- |
| `bun run dev` | Start the app and reload it as you edit |
| `bun run build` | Build the app |
| `bun run start` | Run the built app |
| `bun run lint` | Check the code style |
| `bun run typecheck` | Check the types |
| `bun run test:unit` | Run all tests once |
| `bun run score` | Trace the test maps and give them a score from 0 to 100 |
| `bun run test:watch` | Run the tests again as you edit |
| `bun run test:coverage` | Show how much of the code the tests cover |

## How the code is organized

Built with Next.js 15, React 19, MapLibre GL, Zustand and SCSS modules.

```
src/
├── app/                 # The pages
├── components/
│   ├── Map/             # The map, its pins, groups, regions and minimap
│   ├── Search/          # Search box with suggestions
│   ├── lore/            # Place details and bookmarks
│   ├── editor/          # The map editor and its steps
│   ├── home/            # The home screen: read, create, export and import
│   ├── maps/            # The pages to choose and start a map
│   ├── layout/          # Screen layout, filters and theme button
│   └── ui/              # Shared pieces, such as the panel
├── data/maps/           # The test maps: places, regions and lore
├── hooks/               # What the map does: loading, camera, groups
├── lib/                 # Logic as plain functions
│   ├── editor/          # Reading, tracing and saving a drawing
│   └── stores/          # Shared state
├── styles/tokens.css    # Colors, spacing and text styles
├── types/               # What a map and a place are
└── workers/             # Slow work, away from the page
tests/
├── unit/                # One piece of logic at a time
└── integration/         # What a reader or an author does, from start to end
docs/                    # How maps are made
```

## Publishing

Every push to `main` runs the checks and tests. If they pass, the site is published to [GitHub Pages](https://forbrig.github.io/fantasymaps/). The steps are in `.github/workflows/ci.yml`.

## Accounts and database (not in use yet)

User accounts are planned with [Supabase](https://supabase.com). The first pieces are in `supabase/` and `src/lib/supabase/`, and `.env.example` lists the settings they will need. The app doesn't use any of it today. Accounts will also need a server, which GitHub Pages doesn't offer.

## License

MIT, except for the AI models in `public/models/`. The one that finds mountains and forests (`shapes-look*.bin`) is DINOv3 by Meta, shared under the [DINOv3 License](public/models/shapes-LICENSE.md).
