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
