/**
 * Place — the core entity for locations on the map.
 *
 * A Place is a named point with optional lore content. Phase 1 uses
 * hardcoded seed data; Phase 3 replaces this with Supabase-fetched data
 * using the same shape.
 */

export type PlaceCategory =
  | "city"
  | "town"
  | "village"
  | "landmark"
  | "ruin"
  | "dungeon"
  | "region"
  | "mountain"
  | "river";

export interface Place {
  id: string;
  name: string;
  lng: number;
  lat: number;
  category: PlaceCategory;
  loreSummary: string;
  loreBody: string;
  population?: number;
  foundedYear?: number;
  tags: string[];
}

// Seed data for Phase 1 — replaced by Supabase fetch in Phase 3.
// Six locations from Middle Earth, with lore content for the sidebar.
export const SEED_PLACES: Place[] = [
  {
    id: "1",
    name: "Rivendell",
    lng: -2.74,
    lat: 63.49,
    category: "city",
    loreSummary: "Hidden valley of the Elves, founded by Elrond in the Second Age.",
    loreBody: `**Rivendell** (also called *Imladris* in Sindarin) is an Elven settlement in the valley of the River Bruinen. Founded by **Elrond Half-elven** in the year 1697 of the Second Age, it served as a refuge for the Elves and a meeting place for the Wise.

Key features:
- The Last Homely House east of the Sea
- Library of ancient scrolls and lore
- Ford of Bruinen, protected by Elrond's magic`,
    population: 4000,
    foundedYear: -1697,
    tags: ["elves", "refuge", "second-age"],
  },
  {
    id: "2",
    name: "The Shire",
    lng: -73.03,
    lat: 57.45,
    category: "region",
    loreSummary: "Peaceful homeland of the Hobbits, divided into four Farthings.",
    loreBody: `**The Shire** is a fertile region in the northwest of Middle Earth, home to the **Hobbits** since the year 1601 of the Third Age. It is divided into four *Farthings*: North, South, East, and West.

The Shire is known for its green rolling hills, cozy hobbit-holes, and a love of good food, ale, and pipe-weed. Its largest town is **Hobbiton**, and its chief settlement is **Michel Delving**.`,
    population: 300000,
    foundedYear: -1014,
    tags: ["hobbits", "peaceful", "third-age"],
  },
  {
    id: "3",
    name: "Mount Doom",
    lng: 67.87,
    lat: -47.55,
    category: "landmark",
    loreSummary: "The volcano where the One Ring was forged and must be destroyed.",
    loreBody: `**Mount Doom** (Orodruin in Sindarin, Amon Amarth in Westron) is a volcano in the heart of **Mordor**. It is the only place where the **One Ring** can be unmade — the fires that forged it are the only fires hot enough to destroy it.

Sauron chose this location for his forge because the mountain's heat came from the same deep fires of the earth that he tapped for his dark craft.`,
    tags: ["mordor", "volcano", "one-ring", "sauron"],
  },
  {
    id: "4",
    name: "Isengard",
    lng: -21.8,
    lat: -10.12,
    category: "city",
    loreSummary: "Fortress of Saruman, built by the Númenóreans in the Second Age.",
    loreBody: `**Isengard** is a fortress at the southern end of the Misty Mountains, built by the **Númenóreans** in the early Third Age. At its center stands **Orthanc**, a tower of indestructible black stone.

Originally a guard post against aggression from the East, it was later granted to the wizard **Saruman** by the Steward of Gondor. Under Saruman's rule, Isengard became a center of industry and war-making.`,
    foundedYear: -3320,
    tags: ["saruman", "fortress", "númenor"],
  },
  {
    id: "5",
    name: "Hobbiton",
    lng: -77.14,
    lat: 61.02,
    category: "village",
    loreSummary: "Home of Bilbo and Frodo Baggins, in the heart of the Shire.",
    loreBody: `**Hobbiton** is a village in the Westfarthing of the Shire, on the banks of **The Water**. It is the home of **Bilbo Baggins** and later his heir **Frodo Baggins**, whose home at **Bag End** is carved into The Hill.

The village includes the famous *Green Dragon Inn* and the mill run by Sandyman. After the War of the Ring, Samwise Gamgee became Mayor of Hobbiton for seven terms.`,
    population: 1500,
    tags: ["hobbits", "bag-end", "shire"],
  },
  {
    id: "6",
    name: "Bree",
    lng: -51.17,
    lat: 63.01,
    category: "town",
    loreSummary: "Crossroads town where Hobbits and Men meet, home of the Prancing Pony.",
    loreBody: `**Bree** is the chief settlement of the Bree-land, at the crossing of the North Road and the East Road. It is one of the few places where **Hobbits** and **Men** live side by side.

The **Prancing Pony** inn, run by **Barliman Butterbur**, is a famous gathering place for travelers. It was here that **Frodo Baggins** first met **Aragorn** (then known as Strider) on the night of September 29, 3018.`,
    population: 2000,
    tags: ["crossroads", "prancing-pony", "strider"],
  },
];
