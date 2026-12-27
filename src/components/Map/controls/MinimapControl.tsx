"use client";

import { useEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { MAP_ASPECT_RATIO, MAP_CORNERS, MAP_MAX_LAT, MAP_MAX_LNG } from "@/lib/mapBounds";
import { cssToken } from "@/lib/utils/cssToken";
import styles from "./MinimapControl.module.scss";

// The minimap always shows the whole map: 512px at zoom 0, scaled to its width.
const MINIMAP_WIDTH = 194;
const OVERVIEW_ZOOM = Math.log2(MINIMAP_WIDTH / 512);
const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

// The full map image turns grainy at this size, so use a small pre-scaled one.
const OVERVIEW_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    overview: {
      type: "image",
      url: "./minimap.jpg",
      coordinates: MAP_CORNERS,
    },
  },
  layers: [{ id: "overview", type: "raster", source: "overview" }],
};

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
        style: OVERVIEW_STYLE,
        center: [0, 0],
        zoom: OVERVIEW_ZOOM,
        minZoom: OVERVIEW_ZOOM,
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
        const west = clamp(bounds.getWest(), MAP_MAX_LNG);
        const east = clamp(bounds.getEast(), MAP_MAX_LNG);
        const north = clamp(bounds.getNorth(), MAP_MAX_LAT);
        const south = clamp(bounds.getSouth(), MAP_MAX_LAT);

        const ring = (w: number, e: number, n: number, sth: number) => [
          [w, n],
          [e, n],
          [e, sth],
          [w, sth],
          [w, n],
        ];
        const view = ring(west, east, north, south);
        const world = ring(
          -MAP_MAX_LNG,
          MAP_MAX_LNG,
          MAP_MAX_LAT,
          -MAP_MAX_LAT,
        );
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
      <div
        ref={miniContainerRef}
        style={{ width: MINIMAP_WIDTH, aspectRatio: MAP_ASPECT_RATIO }}
      />
    </div>
  );
}
