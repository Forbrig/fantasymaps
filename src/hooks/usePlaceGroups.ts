import { useEffect, useMemo, useState } from "react";
import type { RefObject } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { clusterPlaces } from "@/lib/clusterPlaces";
import { useMapStore } from "@/lib/stores/mapStore";
import { visiblePlaces } from "@/lib/visiblePlaces";

/**
 * The places to draw now, one by one or in groups (issue #17).
 * Groups depend on where places are on the screen, so call `refresh` when the map moves.
 */
export function usePlaceGroups(
  mapRef: RefObject<MapRef | null>,
  containerRef: RefObject<HTMLElement | null>,
  mapLoaded: boolean,
) {
  const allPlaces = useMapStore((s) => s.map.places);
  const zoom = useMapStore((s) => s.zoom);
  const enabledCategories = useMapStore((s) => s.enabledCategories);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const [moves, setMoves] = useState(0);
  const [refresh] = useState(() => () => setMoves((n) => n + 1));

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver(refresh);
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [containerRef, refresh]);

  const groups = useMemo(() => {
    const places = visiblePlaces(
      allPlaces,
      zoom,
      enabledCategories,
      selectedPlaceId,
    );
    const map = mapRef.current;
    if (!mapLoaded || !map) return { clusters: [], singlePlaces: places };
    return clusterPlaces(
      places.map((place) => {
        const { x, y } = map.project([place.lng, place.lat]);
        return { place, x, y };
      }),
      selectedPlaceId,
    );
    // `moves` stands for the position of the map, which React can't see
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef, mapLoaded, allPlaces, zoom, enabledCategories, selectedPlaceId, moves]);

  return { ...groups, refresh };
}
