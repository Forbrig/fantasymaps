"use client";

import { useEffect, useState, useMemo } from "react";
import { useMapStore } from "@/lib/stores/mapStore";
import { activeFilters } from "@/lib/placeFilters";
import { regionPlace } from "@/lib/regions";

interface RegionsOverlayProps {
  mapRef: React.RefObject<{ getMap: () => maplibregl.Map } | null>;
  hoveredRegionId: string | null;
}

/**
 * RegionsOverlay — highlights the border of the selected region and the one
 * under the mouse. With the Regions filter on, it shows every border.
 */

export function RegionsOverlay({
  mapRef,
  hoveredRegionId,
}: RegionsOverlayProps) {
  const worldMap = useMapStore((s) => s.map);
  const zoom = useMapStore((s) => s.zoom);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const showAll = useMapStore((s) =>
    activeFilters(s.enabledCategories).includes("Regions"),
  );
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

  const svgPaths = useMemo(() => {
    const map = mapRef.current?.getMap();
    if (!map || !viewport.width) return [];

    return worldMap.regions.flatMap((region) => {
      const place = regionPlace(worldMap, region.name);
      const id = place?.id;
      const isSelected = id === selectedPlaceId;
      if (!isSelected && id !== hoveredRegionId && !(showAll && place?.category === "region")) return [];

      const points = region.coordinates.map((lngLat) => {
        const { x, y } = map.project(lngLat);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      return [{ name: region.name, points: points.join(" "), isSelected }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef, worldMap, viewport, zoom, selectedPlaceId, hoveredRegionId, showAll]);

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
      {svgPaths.map(({ name, points, isSelected }) => (
        <polygon
          key={name}
          points={points}
          fill="var(--color-map-pin)"
          fillOpacity={isSelected ? 0.18 : 0.08}
          stroke="var(--color-map-pin)"
          strokeWidth={2.5}
          strokeDasharray="8 5"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
