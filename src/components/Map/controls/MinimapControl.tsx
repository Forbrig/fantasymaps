"use client";

import { useEffect, useRef } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import styles from "./MinimapControl.module.scss";

interface MinimapControlProps {
  mapRef: React.RefObject<MapRef | null>;
  mapStyle: unknown; // StyleSpecification
}

/**
 * MinimapControl — small zoomed-out view showing the main map's current viewport.
 *
 * Phase 2 issue #18. Renders a small second MapLibre instance showing the
 * same style. A rectangle overlay indicates the main map's viewport.
 * Clicking the minimap recenters the main map.
 */
export function MinimapControl({ mapRef, mapStyle }: MinimapControlProps) {
  const miniContainerRef = useRef<HTMLDivElement>(null);
  const miniMapRef = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!miniContainerRef.current || miniMapRef.current) return;

    // Dynamically import maplibre-gl to create a second map instance
    import("maplibre-gl").then((maplibregl) => {
      if (!miniContainerRef.current || miniMapRef.current) return;

      const mainMap = mapRef.current?.getMap();
      const mainCenter = mainMap
        ? mainMap.getCenter()
        : { lng: 0, lat: 0 };
      const mainZoom = mainMap ? mainMap.getZoom() : 0;

      const mini = new maplibregl.Map({
        container: miniContainerRef.current,
        style: mapStyle as maplibregl.StyleSpecification,
        center: [mainCenter.lng, mainCenter.lat],
        zoom: Math.max(-3, mainZoom - 1.5),
        interactive: false,
        attributionControl: false,
      });

      miniMapRef.current = mini;

      mini.on("load", () => {
        // Add viewport rectangle source + layers
        mini.addSource("viewport-rect", {
          type: "geojson",
          data: {
            type: "Feature",
            geometry: { type: "Polygon", coordinates: [[]] },
            properties: {},
          },
        });
        mini.addLayer({
          id: "viewport-rect-fill",
          type: "fill",
          source: "viewport-rect",
          paint: {
            "fill-color": "#D4875A",
            "fill-opacity": 0.15,
          },
        });
        mini.addLayer({
          id: "viewport-rect-outline",
          type: "line",
          source: "viewport-rect",
          paint: {
            "line-color": "#D4875A",
            "line-width": 1.5,
          },
        });
        updateViewport();
      });

      const updateViewport = () => {
        const main = mapRef.current?.getMap();
        if (!main || !mini.getSource("viewport-rect")) return;

        const bounds = main.getBounds();
        const west = bounds.getWest();
        const east = bounds.getEast();
        const north = bounds.getNorth();
        const south = bounds.getSouth();

        const coords = [[
          [west, north],
          [east, north],
          [east, south],
          [west, south],
          [west, north],
        ]] as unknown as number[][][];

        const source = mini.getSource("viewport-rect") as maplibregl.GeoJSONSource;
        source.setData({
          type: "Feature",
          geometry: { type: "Polygon", coordinates: coords },
          properties: {},
        });

        const center = main.getCenter();
        mini.jumpTo({
          center: [center.lng, center.lat],
          zoom: Math.max(-3, main.getZoom() - 1.5),
        });
      };

      // Listen to main map move/zoom events
      const main = mapRef.current?.getMap();
      if (main) {
        main.on("move", updateViewport);
        main.on("zoom", updateViewport);
      }
    });

    return () => {
      if (miniMapRef.current) {
        miniMapRef.current.remove();
        miniMapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapStyle]);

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
      <div ref={miniContainerRef} className={styles.miniMapContainer} />
    </div>
  );
}
