import { CATEGORY_ZOOM_THRESHOLDS } from "@/types/place";
import type { Place, PlaceCategory } from "@/types/place";

/** Places to show at a zoom level: smaller ones only appear closer in (issue #16). */
export const visiblePlaces = (
  places: Place[],
  zoom: number,
  enabledCategories: Set<PlaceCategory>,
): Place[] =>
  places.filter(
    ({ category }) =>
      enabledCategories.has(category) &&
      zoom >= CATEGORY_ZOOM_THRESHOLDS[category],
  );
