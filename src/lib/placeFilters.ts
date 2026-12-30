import type { PlaceCategory } from "@/types/place";

/**
 * Filter buttons on top of the map. Together they cover every category, but
 * roads: their names only make sense once the roads are on the map (#39).
 */
export const PLACE_FILTERS: {
  label: string;
  icon: PlaceCategory;
  categories: PlaceCategory[];
}[] = [
  { label: "Cities", icon: "city", categories: ["city", "town", "village"] },
  {
    label: "Landmarks",
    icon: "landmark",
    categories: ["landmark", "ruin", "dungeon"],
  },
  { label: "Regions", icon: "region", categories: ["region"] },
  { label: "Mountains", icon: "mountain", categories: ["mountain"] },
  { label: "Forests", icon: "forest", categories: ["forest"] },
  { label: "Water", icon: "water", categories: ["water", "river"] },
];

export const ALL_CATEGORIES = PLACE_FILTERS.flatMap((f) => f.categories);

/** Labels of the active filters. None is active when everything is shown. */
export function activeFilters(enabled: Set<PlaceCategory>): string[] {
  if (ALL_CATEGORIES.every((c) => enabled.has(c))) return [];
  return PLACE_FILTERS.filter((f) =>
    f.categories.every((c) => enabled.has(c)),
  ).map((f) => f.label);
}

/** Categories to show after a filter button is pressed. */
export function toggleFilter(
  enabled: Set<PlaceCategory>,
  label: string,
): Set<PlaceCategory> {
  const active = activeFilters(enabled);
  const next = active.includes(label)
    ? active.filter((l) => l !== label)
    : [...active, label];
  if (next.length === 0) return new Set(ALL_CATEGORIES);
  return new Set(
    PLACE_FILTERS.filter((f) => next.includes(f.label)).flatMap(
      (f) => f.categories,
    ),
  );
}
