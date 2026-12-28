import { useEffect } from "react";
import type { RefObject } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { FOCUS_ZOOM } from "@/lib/mapBounds";
import { panelOffset } from "@/lib/panelArea";
import { useMapStore } from "@/lib/stores/mapStore";

/** Moves the camera when something, such as the search, asks the store for it. */
export function useFlyTo(mapRef: RefObject<MapRef | null>) {
  const pendingFlyTo = useMapStore((s) => s.pendingFlyTo);
  const clearFlyTo = useMapStore((s) => s.clearFlyTo);

  useEffect(() => {
    if (!pendingFlyTo || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [pendingFlyTo.longitude, pendingFlyTo.latitude],
      zoom: pendingFlyTo.zoom ?? FOCUS_ZOOM,
      offset: panelOffset(),
      duration: 1200,
    });
    clearFlyTo();
  }, [mapRef, pendingFlyTo, clearFlyTo]);
}
