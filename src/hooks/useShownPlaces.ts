import { useMemo } from "react";
import { placesWithRoom } from "@/lib/placesWithRoom";
import { useMapStore } from "@/lib/stores/mapStore";
import { visiblePlaces } from "@/lib/visiblePlaces";

/** The places to draw now: the kinds that the reader wants, as far as there is room. */
export function useShownPlaces() {
  const places = useMapStore((s) => s.map.places);
  const zoom = useMapStore((s) => s.zoom);
  const enabledCategories = useMapStore((s) => s.enabledCategories);
  const selectedId = useMapStore((s) => s.selectedPlaceId);
  return useMemo(
    () =>
      placesWithRoom(
        visiblePlaces(places, enabledCategories, selectedId),
        zoom,
        selectedId,
      ),
    [places, zoom, enabledCategories, selectedId],
  );
}
