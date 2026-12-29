"use client";

import { useEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { drawnStyle, isDrawn } from "@/lib/drawnMap";
import {
  mapMaxLat,
  mapMaxLng,
  minimapSize,
  pictureStyle,
} from "@/lib/mapBounds";
import { useMapStore } from "@/lib/stores/mapStore";
import { cssToken } from "@/lib/utils/cssToken";
import styles from "./MinimapControl.module.scss";

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

interface MinimapControlProps {
  mapRef: React.RefObject<MapRef | null>;
}

/**
 * MinimapControl — overview of the whole map, showing the main map's viewport.
 *
 * Phase 2 issue #18. Renders a small second MapLibre instance. A rectangle overlay indicates the main map's viewport.
 * Clicking the minimap recenters the main map.
 */
export function MinimapControl({ mapRef }: MinimapControlProps) {
  const worldMap = useMapStore((s) => s.map);
  const maxLat = mapMaxLat(worldMap);
  const maxLng = mapMaxLng(worldMap);
  const size = minimapSize(worldMap);
  // It always shows the whole map, and the world is 512px at zoom 0
  const overviewZoom = Math.log2(Math.max(size.width, size.height) / 512);
  const miniContainerRef = useRef<HTMLDivElement>(null);
  const miniMapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!miniContainerRef.current || miniMapRef.current) return;

    let detach: (() => void) | undefined;

    // Dynamically import maplibre-gl to create a second map instance
    import("maplibre-gl").then((maplibregl) => {
      if (!miniContainerRef.current || miniMapRef.current) return;

      const mini = new maplibregl.Map({
        container: miniContainerRef.current,
        style: isDrawn(worldMap)
          ? drawnStyle(worldMap, true)
          : pictureStyle(worldMap, worldMap.minimap),
        center: [0, 0],
        zoom: overviewZoom,
        minZoom: overviewZoom,
        renderWorldCopies: false,
        interactive: false,
        attributionControl: false,
      });

      miniMapRef.current = mini;

      mini.on("load", () => {
        // Darken everything outside the main map's viewport, and outline it
        const empty = { type: "FeatureCollection" as const, features: [] };
        mini.addSource("viewport-mask", { type: "geojson", data: empty });
        mini.addSource("viewport-rect", { type: "geojson", data: empty });
        mini.addLayer({
          id: "viewport-mask-fill",
          type: "fill",
          source: "viewport-mask",
          paint: { "fill-color": cssToken("--black"), "fill-opacity": 0.6 },
        });
        mini.addLayer({
          id: "viewport-rect-outline",
          type: "line",
          source: "viewport-rect",
          paint: { "line-color": cssToken("--color-map-viewport"), "line-width": 3 },
        });
        updateViewport();
      });

      const updateViewport = () => {
        const main = mapRef.current?.getMap();
        if (!main || !mini.getSource("viewport-rect")) return;

        const bounds = main.getBounds();
        const west = clamp(bounds.getWest(), maxLng);
        const east = clamp(bounds.getEast(), maxLng);
        const north = clamp(bounds.getNorth(), maxLat);
        const south = clamp(bounds.getSouth(), maxLat);

        const ring = (w: number, e: number, n: number, sth: number) => [
          [w, n],
          [e, n],
          [e, sth],
          [w, sth],
          [w, n],
        ];
        const view = ring(west, east, north, south);
        const world = ring(-maxLng, maxLng, maxLat, -maxLat);
        const setPolygon = (id: string, coordinates: number[][][]) =>
          (mini.getSource(id) as maplibregl.GeoJSONSource).setData({
            type: "Feature",
            geometry: { type: "Polygon", coordinates },
            properties: {},
          });
        setPolygon("viewport-mask", [world, view]);
        setPolygon("viewport-rect", [view]);
      };

      // Listen to main map move/zoom events
      const main = mapRef.current?.getMap();
      if (main) {
        main.on("move", updateViewport);
        main.on("zoom", updateViewport);
        detach = () => {
          main.off("move", updateViewport);
          main.off("zoom", updateViewport);
        };
      }
    });

    return () => {
      detach?.();
      if (miniMapRef.current) {
        miniMapRef.current.remove();
        miniMapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!miniMapRef.current || !mapRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const lngLat = miniMapRef.current.unproject([x, y]);
    mapRef.current.flyTo({
      center: [lngLat.lng, lngLat.lat],
      duration: 600,
    });
  };

  return (
    <div
      className={styles.minimap}
      onClick={handleClick}
      title="Click to recenter"
      role="button"
      aria-label="Minimap — click to recenter"
    >
      <div ref={miniContainerRef} style={size} />
    </div>
  );
}
