import { SEED_PLACES } from "@/types/place";
import type { Place } from "@/types/place";

/** Border of a region, traced on the map picture. */
export interface RegionShape {
  /** Same name as the region in SEED_PLACES */
  name: string;
  coordinates: [number, number][]; // [lng, lat] pairs
}

export const REGIONS: RegionShape[] = [
  {
    name: "The Shire",
    coordinates: [
      [-89.49, 46.99],
      [-85.37, 51.35],
      [-78.43, 52.61],
      [-72.51, 50.7],
      [-70.97, 48.71],
      [-70.71, 45.38],
      [-68.91, 43.55],
      [-73.29, 40.68],
      [-81.0, 41.27],
      [-87.43, 43.73],
    ],
  },
  {
    name: "Mordor",
    coordinates: [
      [52.71, -26.17],
      [61.71, -25.24],
      [70.71, -29.58],
      [92.57, -29.58],
      [110.57, -26.86],
      [135.77, -26.4],
      [141.43, -41.65],
      [144.51, -54.0],
      [128.57, -57.34],
      [118.29, -63.3],
      [97.71, -66.15],
      [59.14, -65.53],
      [55.29, -56.63],
      [52.71, -45.38],
    ],
  },
  {
    name: "Gondor",
    coordinates: [
      [-15.43, -35.64],
      [5.14, -39.7],
      [25.71, -42.04],
      [45.77, -43.55],
      [50.91, -42.04],
      [52.2, -56.63],
      [48.86, -60.01],
      [33.43, -61.28],
      [19.29, -58.7],
      [9.0, -58.7],
      [0.0, -60.64],
      [-7.71, -52.94],
      [-25.71, -51.35],
      [-39.86, -54.91],
      [-51.43, -58.02],
      [-77.14, -58.7],
      [-64.29, -49.72],
      [-46.29, -35.64],
      [-30.86, -37.7],
    ],
  },
  {
    name: "Rohan",
    coordinates: [
      [-17.49, -11.12],
      [-11.57, -10.36],
      [3.86, -9.35],
      [9.0, -3.47],
      [24.43, 0.39],
      [28.8, -4.75],
      [28.8, -19.79],
      [30.34, -28.0],
      [25.71, -33.09],
      [19.29, -38.71],
      [5.14, -35.64],
      [-5.14, -29.13],
      [-15.43, -21.71],
      [-20.06, -17.35],
    ],
  },
  {
    name: "Mirkwood",
    coordinates: [
      [18.51, 62.24],
      [23.14, 64.55],
      [43.71, 63.98],
      [47.57, 60.4],
      [57.86, 54.15],
      [56.06, 44.1],
      [54.51, 37.29],
      [45.0, 36.67],
      [45.0, 32.01],
      [57.86, 28.68],
      [54.0, 19.29],
      [38.57, 12.37],
      [25.71, 16.85],
      [21.86, 21.71],
      [30.86, 29.35],
      [31.37, 35.21],
      [27.77, 44.1],
      [24.43, 50.7],
      [24.94, 53.39],
      [20.06, 57.75],
    ],
  },
  {
    name: "Lothlórien",
    coordinates: [
      [1.54, 22.42],
      [4.63, 23.37],
      [10.8, 22.18],
      [11.31, 18.08],
      [9.77, 15.61],
      [1.54, 17.09],
    ],
  },
  {
    name: "Fangorn Forest",
    coordinates: [
      [-9.26, 9.34],
      [3.86, 6.28],
      [5.4, 0.39],
      [4.63, -6.04],
      [0.0, -9.09],
      [-11.57, -9.09],
      [-12.34, -6.8],
      [-8.49, -2.19],
    ],
  },
];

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

/** The region at a point of the map, if there is one. */
export function regionAt(lng: number, lat: number): Place | undefined {
  const shape = REGIONS.find((r) => isInside(lng, lat, r.coordinates));
  return (
    shape &&
    SEED_PLACES.find((p) => p.category === "region" && p.name === shape.name)
  );
}
