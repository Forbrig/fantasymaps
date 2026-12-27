"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import {
  AttributionControl,
  Map as MapLibre,
  MapRef,
  Marker,
  NavigationControl,
} from "react-map-gl/maplibre";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";
import { FOCUS_ZOOM, MAP_BOUNDS } from "@/lib/mapBounds";
import { regionAt } from "@/lib/regions";
import { SEED_PLACES, CATEGORY_ZOOM_THRESHOLDS } from "@/types/place";
import type { MapLayerMouseEvent } from "react-map-gl/maplibre";
import type { Place } from "@/types/place";
import { RegionsOverlay } from "./RegionsOverlay";
import { MinimapControl } from "./controls/MinimapControl";
import styles from "./Map.module.scss";

// Cluster radius in pixels — markers within this distance merge into a cluster
const CLUSTER_RADIUS_PX = 45;

// Same sizes as AppLayout.module.scss
const PHONE_MAX_WIDTH_PX = 640;
const PANEL_RIGHT_EDGE_PX = 440;

const isPhone = () => window.innerWidth <= PHONE_MAX_WIDTH_PX;

/** Moves a place to the middle of the part of the map the panel leaves free. */
const panelOffset = (): [number, number] =>
  isPhone()
    ? [0, -window.innerHeight / 6]
    : [PANEL_RIGHT_EDGE_PX / 2, 0];

/** Whether a point on the map ends up under the open panel. */
const isUnderPanel = (x: number, y: number) =>
  isPhone() ? y > window.innerHeight / 2 - 40 : x < PANEL_RIGHT_EDGE_PX + 20;

interface Cluster {
  x: number;
  y: number;
  places: Place[];
}

/**
 * Map component — renders the Middle Earth raster map with location markers,
 * zoom-based visibility, clustering, compass/minimap controls, and region overlays.
 *
 * Phase 2 features:
 *   - #16: Zoom-based category visibility (regions/landmarks at low zoom,
 *          cities/mountains at mid zoom, villages/ruins/dungeons at high zoom)
 *   - #17: Marker clustering (nearby markers merge into count bubbles)
 *   - #18: Minimap (no compass: map rotation is disabled)
 *   - #19: Region boundary polygons
 */
export const Map = () => {
  const mapStyle = useMapStore((s) => s.mapStyle);
  const setMapStyle = useMapStore((s) => s.setMapStyle);
  const zoom = useMapStore((s) => s.zoom);
  const setZoom = useMapStore((s) => s.setZoom);
  const selectPlace = useMapStore((s) => s.selectPlace);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const setPlaces = useMapStore((s) => s.setPlaces);
  const enabledCategories = useMapStore((s) => s.enabledCategories);
  const pendingFlyTo = useMapStore((s) => s.pendingFlyTo);
  const clearFlyTo = useMapStore((s) => s.clearFlyTo);

  const flyTo = useMapStore((s) => s.flyTo);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);

  const mapRef = useRef<MapRef>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null);

  // Track the map container size for clustering calculations
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setViewport({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Load styles.json on mount
  useEffect(() => {
    let cancelled = false;
    async function loadStyles() {
      try {
        const response = await fetch("./styles.json");
        const stylesData = await response.json();
        if (cancelled) return;
        setMapStyle(stylesData);
        setPlaces(SEED_PLACES);
      } catch (error) {
        console.error("Failed to load styles.json:", error);
      }
    }
    loadStyles();
    return () => {
      cancelled = true;
    };
  }, [setMapStyle, setPlaces]);

  // Consume pendingFlyTo on next render
  useEffect(() => {
    if (!pendingFlyTo || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [pendingFlyTo.longitude, pendingFlyTo.latitude],
      zoom: pendingFlyTo.zoom ?? FOCUS_ZOOM,
      offset: panelOffset(),
      duration: 1200,
    });
    clearFlyTo();
  }, [pendingFlyTo, clearFlyTo]);

  // Compute which places are visible based on zoom + enabled categories
  const visiblePlaces = useMemo(() => {
    return SEED_PLACES.filter((place) => {
      const minZoom = CATEGORY_ZOOM_THRESHOLDS[place.category] ?? -2;
      const zoomOk = zoom >= minZoom;
      const categoryOk = enabledCategories.has(place.category);
      return zoomOk && categoryOk;
    });
  }, [zoom, enabledCategories]);

  // Compute clusters — group nearby places when zoomed out
  // zoom is needed because clustering depends on the screen distance between
  // markers, which changes as zoom changes (markers move closer/farther apart).
  const { clusters, singlePlaces } = useMemo(() => {
    if (!mapLoaded || !viewport.width || !viewport.height || !mapRef.current) {
      return { clusters: [] as Cluster[], singlePlaces: visiblePlaces };
    }
    const map = mapRef.current.getMap();

    // Project all visible places to screen coordinates
    const projected = visiblePlaces.map((place) => {
      const screen = map.project([place.lng, place.lat]);
      return { place, x: screen.x, y: screen.y };
    });

    // Simple clustering: greedily group places within CLUSTER_RADIUS_PX
    const clusters: Cluster[] = [];
    const assigned = new Set<string>();

    // The selected place always keeps its own pin, and regions have no pin
    const groupable = projected.filter(
      ({ place }) =>
        place.id !== selectedPlaceId && place.category !== "region",
    );

    for (const item of groupable) {
      if (assigned.has(item.place.id)) continue;

      // Find all unassigned places within cluster radius
      const nearby = groupable.filter(
        (other) =>
          !assigned.has(other.place.id) &&
          Math.hypot(other.x - item.x, other.y - item.y) < CLUSTER_RADIUS_PX,
      );

      if (nearby.length > 1) {
        // Form a cluster
        const avgX = nearby.reduce((sum, n) => sum + n.x, 0) / nearby.length;
        const avgY = nearby.reduce((sum, n) => sum + n.y, 0) / nearby.length;
        nearby.forEach((n) => assigned.add(n.place.id));
        clusters.push({
          x: avgX,
          y: avgY,
          places: nearby.map((n) => n.place),
        });
      }
    }

    const singlePlaces = projected.filter(
      (item) => !assigned.has(item.place.id),
    );

    return {
      clusters,
      singlePlaces: singlePlaces.map((s) => s.place),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visiblePlaces, viewport, zoom, mapLoaded, selectedPlaceId]);

  const handlePlaceClick = (place: Place) => {
    selectPlace(place.id);
    setOpenPanel("lore");
    // Bring the place into view if the panel would cover it
    const point = mapRef.current?.project([place.lng, place.lat]);
    if (point && isUnderPanel(point.x, point.y)) {
      flyTo({
        longitude: place.lng,
        latitude: place.lat,
        zoom: Math.max(zoom, FOCUS_ZOOM),
      });
    }
  };

  // Zoom in until the places of the group fill the view
  const handleClusterClick = ({ places }: Cluster) => {
    const lngs = places.map((p) => p.lng);
    const lats = places.map((p) => p.lat);
    mapRef.current?.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 120, duration: 800 },
    );
  };

  const regionUnder = ({ lng, lat }: { lng: number; lat: number }) =>
    enabledCategories.has("region") ? regionAt(lng, lat) : undefined;

  // Inside a region, open it. Anywhere else, close the panel.
  const handleMapClick = (event: MapLayerMouseEvent) => {
    const region = regionUnder(event.lngLat);
    if (region) {
      handlePlaceClick(region);
      return;
    }
    selectPlace(null);
    setOpenPanel(null);
  };

  if (!mapStyle) return null;

  return (
    <div className={styles.container} ref={containerRef}>
      <MapLibre
        ref={mapRef}
        initialViewState={{ longitude: 0, latitude: 0, zoom: 0 }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={mapStyle}
        minZoom={-3}
        maxZoom={3.5}
        maxBounds={MAP_BOUNDS}
        attributionControl={false}
        onClick={handleMapClick}
        onMouseMove={(event) =>
          setHoveredRegionId(regionUnder(event.lngLat)?.id ?? null)
        }
        onMouseOut={() => setHoveredRegionId(null)}
        cursor={hoveredRegionId ? "pointer" : undefined}
        dragRotate={false}
        touchPitch={false}
        renderWorldCopies={false}
        onLoad={(event) => {
          // Keep pinch to zoom, but don't let two fingers rotate the map
          event.target.touchZoomRotate.disableRotation();
          setZoom(event.target.getZoom());
          setMapLoaded(true);
        }}
        onMove={(event) => {
          setZoom(event.viewState.zoom);
          setViewport({
            width: event.target.getCanvas().clientWidth,
            height: event.target.getCanvas().clientHeight,
          });
        }}
      >
        <AttributionControl position="bottom-left" compact />
        <NavigationControl position="bottom-right" showCompass={false} />

        {/* Region boundary polygons (issue #19) */}
        <RegionsOverlay mapRef={mapRef} hoveredRegionId={hoveredRegionId} />

        {/* Minimap with viewport rectangle (issue #18) */}
        <div className={styles.minimapSlot}>
          <MinimapControl mapRef={mapRef} />
        </div>

        {/* Single markers (not clustered) */}
        {singlePlaces.map((place) => {
          const isSelected = selectedPlaceId === place.id;
          // Regions are areas, so they get a name instead of a pin
          if (place.category === "region") {
            return (
              <Marker
                key={place.id}
                longitude={place.lng}
                latitude={place.lat}
                anchor="center"
                onClick={(e) => {
                  e.originalEvent.stopPropagation();
                  handlePlaceClick(place);
                }}
              >
                <button
                  type="button"
                  className={styles.regionName}
                  aria-pressed={isSelected}
                >
                  {place.name}
                </button>
              </Marker>
            );
          }
          return (
            <Marker
              key={place.id}
              longitude={place.lng}
              latitude={place.lat}
              anchor="center"
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                handlePlaceClick(place);
              }}
              style={{ cursor: "pointer" }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "2px",
                }}
              >
                <div
                  style={{
                    width: isSelected ? "24px" : "18px",
                    height: isSelected ? "24px" : "18px",
                    borderRadius: "50%",
                    background: isSelected
                      ? "var(--color-map-pin-selected)"
                      : "var(--color-map-pin)",
                    border: "2px solid var(--color-map-pin-border)",
                    boxShadow: "0 0 0 1.5px var(--black)",
                    transition: "width 0.15s, height 0.15s, background 0.15s",
                    flexShrink: 0,
                  }}
                  title={place.name}
                />
                <div
                  style={{
                    color: "var(--color-map-label)",
                    font: "var(--text-map-label)",
                    letterSpacing: "var(--tracking-map-label)",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    WebkitTextStroke: "4px var(--color-map-label-outline)",
                    paintOrder: "stroke fill",
                    pointerEvents: "none",
                    userSelect: "none",
                  }}
                >
                  {place.name}
                </div>
              </div>
            </Marker>
          );
        })}

        {/* Cluster bubbles (issue #17) — rendered as absolutely-positioned DOM */}
        {clusters.map((cluster) => (
          <button
            key={cluster.places.map((p) => p.id).join()}
            type="button"
            className={styles.clusterBubble}
            style={{
              left: cluster.x,
              top: cluster.y,
            }}
            onClick={() => handleClusterClick(cluster)}
            aria-label={`Zoom in on ${cluster.places.map((p) => p.name).join(", ")}`}
          >
            {cluster.places.length}
          </button>
        ))}
      </MapLibre>
    </div>
  );
}
