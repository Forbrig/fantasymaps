import type { Place, PlaceCategory } from "@/types/place";

/**
 * The kinds of places that the reader wants to see. The selected place always
 * shows, also when a filter hides its kind.
 */
export const visiblePlaces = (
  places: Place[],
  enabledCategories: Set<PlaceCategory>,
  selectedId: string | null = null,
): Place[] =>
  places.filter(
    ({ id, category }) => id === selectedId || enabledCategories.has(category),
  );
