import type { Place } from "@/types/place";
import type { WorldMap } from "@/types/worldMap";

/** Ray casting: a point is inside if a line from it crosses the border an odd number of times. */
function isInside(lng: number, lat: number, border: [number, number][]) {
  let inside = false;
  for (let i = 0, j = border.length - 1; i < border.length; j = i++) {
    const [xi, yi] = border[i];
    const [xj, yj] = border[j];
    if (
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** The place that a region border belongs to. */
export const regionPlace = (map: WorldMap, name: string): Place | undefined =>
  map.places.find((p) => p.category === "region" && p.name === name);

/** The region at a point of the map, if there is one. */
export function regionAt(
  map: WorldMap,
  lng: number,
  lat: number,
): Place | undefined {
  const shape = map.regions.find((r) => isInside(lng, lat, r.coordinates));
  return shape && regionPlace(map, shape.name);
}
