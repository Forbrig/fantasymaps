import type { Place } from "@/types/place";

/** A place and where it is on the screen, in pixels */
export interface PlacePoint {
  place: Place;
  x: number;
  y: number;
}

/** Places too close to show one by one, with the middle point between them */
export interface Cluster {
  x: number;
  y: number;
  places: Place[];
}

/** Places closer than this on the screen become one group */
export const CLUSTER_RADIUS_PX = 45;

const average = (values: number[]) =>
  values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * Groups places that are close together on the screen.
 * The selected place always keeps its own pin, and regions have no pin.
 */
export function clusterPlaces(
  points: PlacePoint[],
  selectedPlaceId: string | null,
  radius = CLUSTER_RADIUS_PX,
): { clusters: Cluster[]; singlePlaces: Place[] } {
  const clusters: Cluster[] = [];
  const grouped = new Set<string>();
  const groupable = points.filter(
    ({ place }) => place.id !== selectedPlaceId && place.category !== "region",
  );

  for (const point of groupable) {
    if (grouped.has(point.place.id)) continue;
    const nearby = groupable.filter(
      (other) =>
        !grouped.has(other.place.id) &&
        Math.hypot(other.x - point.x, other.y - point.y) < radius,
    );
    if (nearby.length < 2) continue;

    nearby.forEach(({ place }) => grouped.add(place.id));
    clusters.push({
      x: average(nearby.map((n) => n.x)),
      y: average(nearby.map((n) => n.y)),
      places: nearby.map((n) => n.place),
    });
  }

  return {
    clusters,
    singlePlaces: points
      .map(({ place }) => place)
      .filter(({ id }) => !grouped.has(id)),
  };
}
