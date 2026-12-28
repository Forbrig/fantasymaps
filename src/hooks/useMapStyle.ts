import { useEffect } from "react";
import { useMapStore } from "@/lib/stores/mapStore";
import { SEED_PLACES } from "@/types/place";

/** Loads the map picture and its places once, and returns the map style when it is ready. */
export function useMapStyle() {
  const mapStyle = useMapStore((s) => s.mapStyle);
  const setMapStyle = useMapStore((s) => s.setMapStyle);
  const setPlaces = useMapStore((s) => s.setPlaces);

  useEffect(() => {
    let cancelled = false;
    async function loadStyle() {
      try {
        const response = await fetch("./styles.json");
        const style = await response.json();
        if (cancelled) return;
        setMapStyle(style);
        setPlaces(SEED_PLACES);
      } catch (error) {
        console.error("Failed to load styles.json:", error);
      }
    }
    loadStyle();
    return () => {
      cancelled = true;
    };
  }, [setMapStyle, setPlaces]);

  return mapStyle;
}
