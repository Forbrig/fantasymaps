"use client";

import { useEffect, useState, useMemo } from "react";
import { useMapStore } from "@/lib/stores/mapStore";
import { SEED_PLACES } from "@/types/place";

// Region polygons — seed data for Phase 2 issue #19.
interface RegionFeature {
  name: string;
  coordinates: [number, number][]; // [lng, lat] pairs
}

const REGIONS: RegionFeature[] = [
  {
    name: "The Shire",
    coordinates: [
      [-89.49, 60.27],
      [-85.37, 64.66],
      [-78.43, 65.88],
      [-72.51, 64.02],
      [-70.97, 62.03],
      [-70.71, 58.59],
      [-68.91, 56.63],
      [-73.29, 53.48],
      [-81.0, 54.13],
      [-87.43, 56.83],
    ],
  },
  {
    name: "Mordor",
    coordinates: [
      [52.71, -36.01],
      [61.71, -34.81],
      [70.71, -40.32],
      [92.57, -40.32],
      [110.57, -36.89],
      [135.77, -36.3],
      [141.43, -54.56],
      [144.51, -67.2],
      [128.57, -70.25],
      [118.29, -75.31],
      [97.71, -77.54],
      [59.14, -77.06],
      [55.29, -69.62],
      [52.71, -58.59],
    ],
  },
  {
    name: "Gondor",
    coordinates: [
      [-15.43, -47.69],
      [5.14, -52.38],
      [25.71, -54.99],
      [45.77, -56.63],
      [50.91, -54.99],
      [52.2, -69.62],
      [48.86, -72.58],
      [33.43, -73.65],
      [19.29, -71.45],
      [9.0, -71.45],
      [0.0, -73.12],
      [-7.71, -66.19],
      [-25.71, -64.66],
      [-39.86, -68.04],
      [-51.43, -70.86],
      [-77.14, -71.45],
      [-64.29, -63.05],
      [-46.29, -47.69],
      [-30.86, -50.09],
    ],
  },
  {
    name: "Rohan",
    coordinates: [
      [-17.49, -15.73],
      [-11.57, -14.67],
      [3.86, -13.25],
      [9.0, -4.94],
      [24.43, 0.55],
      [28.8, -6.76],
      [28.8, -27.62],
      [30.34, -38.34],
      [25.71, -44.64],
      [19.29, -51.25],
      [5.14, -47.69],
      [-5.14, -39.76],
      [-15.43, -30.18],
      [-20.06, -24.33],
    ],
  },
  {
    name: "Mirkwood",
    coordinates: [
      [18.51, 74.45],
      [23.14, 76.3],
      [43.71, 75.85],
      [47.57, 72.91],
      [57.86, 67.34],
      [56.06, 57.23],
      [54.51, 49.62],
      [45.0, 48.9],
      [45.0, 43.32],
      [57.86, 39.19],
      [54.0, 26.96],
      [38.57, 17.48],
      [25.71, 23.65],
      [21.86, 30.18],
      [30.86, 40.04],
      [31.37, 47.18],
      [27.77, 57.23],
      [24.43, 64.02],
      [24.94, 66.62],
      [20.06, 70.62],
    ],
  },
  {
    name: "Lothlórien",
    coordinates: [
      [1.54, 31.12],
      [4.63, 32.37],
      [10.8, 30.81],
      [11.31, 25.32],
      [9.77, 21.96],
      [1.54, 23.98],
    ],
  },
  {
    name: "Fangorn Forest",
    coordinates: [
      [-9.26, 13.24],
      [3.86, 8.93],
      [5.4, 0.55],
      [4.63, -8.58],
      [0.0, -12.89],
      [-11.57, -12.89],
      [-12.34, -9.66],
      [-8.49, -3.12],
    ],
  },
];

// Unified styling — all regions use the same color.
const DEFAULT_FILL = "var(--color-map-pin)";
const DEFAULT_FILL_OPACITY = 0.08;
const DEFAULT_OUTLINE = "var(--color-map-pin)";
const DEFAULT_OUTLINE_WIDTH = 2;

const SELECTED_FILL = "var(--color-map-pin)";
const SELECTED_FILL_OPACITY = 0.2;
const SELECTED_OUTLINE = "var(--color-map-pin)";
const SELECTED_OUTLINE_WIDTH = 2.5;

interface RegionsOverlayProps {
  mapRef: React.RefObject<{ getMap: () => maplibregl.Map } | null>;
}

export function RegionsOverlay({ mapRef }: RegionsOverlayProps) {
  const zoom = useMapStore((s) => s.zoom);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const canvas = map.getCanvas();
    // CSS pixels, matching map.project() — canvas.width is scaled by the
    // device pixel ratio and would misplace regions on high-DPI screens.
    setViewport({ width: canvas.clientWidth, height: canvas.clientHeight });

    const onMove = () => {
      const c = map.getCanvas();
      setViewport({ width: c.clientWidth, height: c.clientHeight });
    };
    map.on("move", onMove);
    map.on("moveend", onMove);
    return () => {
      map.off("move", onMove);
      map.off("moveend", onMove);
    };
  }, [mapRef, zoom]);

  const selectedRegionIndex = useMemo(() => {
    if (!selectedPlaceId) return -1;
    const place = SEED_PLACES.find((p) => p.id === selectedPlaceId);
    if (!place || place.category !== "region") return -1;

    // Match by name
    return REGIONS.findIndex((r) => r.name === place.name);
  }, [selectedPlaceId]);

  const svgPaths = useMemo(() => {
    const map = mapRef.current?.getMap();
    if (!map || !viewport.width) return [];

    return REGIONS.map((region, index) => {
      const screenPoints = region.coordinates.map(([lng, lat]) => {
        const point = map.project([lng, lat]);
        return { x: point.x, y: point.y };
      });

      const pathData =
        screenPoints
          .map(
            (p, i) =>
              `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
          )
          .join(" ") + " Z";

      const isSelected = index === selectedRegionIndex;

      return {
        pathData,
        fillColor: isSelected ? SELECTED_FILL : DEFAULT_FILL,
        fillOpacity: isSelected ? SELECTED_FILL_OPACITY : DEFAULT_FILL_OPACITY,
        outlineColor: isSelected ? SELECTED_OUTLINE : DEFAULT_OUTLINE,
        outlineWidth: isSelected
          ? SELECTED_OUTLINE_WIDTH
          : DEFAULT_OUTLINE_WIDTH,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef, viewport, zoom, selectedRegionIndex]);

  if (!svgPaths.length) return null;

  return (
    <svg
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 0,
      }}
      viewBox={`0 0 ${viewport.width} ${viewport.height}`}
    >
      {svgPaths.map((region, i) => (
        <path
          key={i}
          d={region.pathData}
          fill={region.fillColor}
          fillOpacity={region.fillOpacity}
          stroke={region.outlineColor}
          strokeWidth={region.outlineWidth}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

function pointInPolygon(
  lng: number,
  lat: number,
  coords: [number, number][],
): boolean {
  let inside = false;
  for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
    const xi = coords[i][0],
      yi = coords[i][1];
    const xj = coords[j][0],
      yj = coords[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
