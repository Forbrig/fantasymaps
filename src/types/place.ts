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
};

/**
 * Zoom threshold at which each category becomes visible.
 * Phase 2 issue #16: lower zoom = more zoomed out = fewer categories shown.
 * Higher zoom = more zoomed in = more detail visible.
 *
 * The picture always fills the screen, so the map starts between zoom 1 and 2
 * depending on the screen size, and goes up to 3.5 (set in Map.tsx).
 */
export const CATEGORY_ZOOM_THRESHOLDS: Record<PlaceCategory, number> = {
  region: 0,
  landmark: 0,
  city: 0,
  mountain: 0,
  river: 0,
  town: 1.75,
  ruin: 2.25,
  village: 2.25,
  dungeon: 2.25,
};
