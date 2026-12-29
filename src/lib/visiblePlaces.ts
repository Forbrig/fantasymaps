import { CATEGORY_ZOOM_THRESHOLDS } from "@/types/place";
import type { Place, PlaceCategory } from "@/types/place";

/**
 * Places to show at a zoom level: smaller ones only appear closer in (issue #16).
 * The selected place always shows, also when a filter hides its kind.
 */
export const visiblePlaces = (
  places: Place[],
  zoom: number,
  enabledCategories: Set<PlaceCategory>,
  selectedId: string | null = null,
): Place[] =>
  places.filter(
    ({ id, category }) =>
      id === selectedId ||
      (enabledCategories.has(category) &&
        zoom >= CATEGORY_ZOOM_THRESHOLDS[category]),
  );
