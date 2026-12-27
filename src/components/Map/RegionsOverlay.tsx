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
      [-85, 65],
      [-60, 65],
      [-60, 55],
      [-85, 55],
    ],
  },
  {
    name: "Mordor",
    coordinates: [
      [45, -55],
      [85, -55],
      [85, -35],
      [45, -35],
    ],
  },
  {
    name: "Gondor",
    coordinates: [
      [15, 5],
      [45, 5],
      [45, -25],
      [15, -25],
    ],
  },
  {
    name: "Rohan",
    coordinates: [
      [-5, -15],
      [20, -15],
      [20, -35],
      [-5, -35],
    ],
  },
  {
    name: "Mirkwood",
    coordinates: [
      [15, 65],
      [40, 65],
      [40, 45],
      [15, 45],
    ],
  },
];

// Unified styling — all regions use the same color.
const DEFAULT_FILL = "#c81e1e";
const DEFAULT_FILL_OPACITY = 0.08;
const DEFAULT_OUTLINE = "#c81e1e";
const DEFAULT_OUTLINE_WIDTH = 2;

const SELECTED_FILL = "#c81e1e";
const SELECTED_FILL_OPACITY = 0.2;
const SELECTED_OUTLINE = "#c81e1e";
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
