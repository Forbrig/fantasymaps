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
  | "river"
  | "water"
  | "forest"
  | "road";

/** How early the name of a place shows: 1 is a continent, 6 the smallest */
export type PlaceRank = 1 | 2 | 3 | 4 | 5 | 6;

export interface Place {
  id: string;
  name: string;
  lng: number;
  lat: number;
  category: PlaceCategory;
  /** Without it, the category decides */
  rank?: PlaceRank;
  loreSummary: string;
  loreBody: string;
  population?: number;
  foundedYear?: number;
  tags: string[];
}

/** Name of each category, for one place */
export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  city: "City",
  town: "Town",
  village: "Village",
  landmark: "Landmark",
  ruin: "Ruin",
  dungeon: "Dungeon",
  region: "Region",
  mountain: "Mountain",
  river: "River",
  water: "Water",
  forest: "Forest",
  road: "Road",
};

/** Rank of a place that doesn't have its own */
const CATEGORY_RANKS: Record<PlaceCategory, PlaceRank> = {
  region: 2,
  city: 3,
  water: 3,
  landmark: 4,
  mountain: 4,
  river: 4,
  forest: 4,
  town: 5,
  ruin: 5,
  dungeon: 5,
  village: 6,
  road: 6,
};
export const rankOf = ({ rank, category }: Place) =>
  rank ?? CATEGORY_RANKS[category];

const AREAS: PlaceCategory[] = [
  "region", "water", "forest", "mountain", "river", "road",
];
/** Areas only have a name on the map. Other places also have a pin. */
export const isArea = ({ category }: Place) => AREAS.includes(category);
