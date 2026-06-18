"use client";

import { useEffect, useRef } from "react";
import {
  Map as MapLibre,
  MapRef,
  Marker,
} from "react-map-gl/maplibre";
import { useMapStore } from "@/lib/stores/mapStore";
import { SEED_PLACES } from "@/types/place";

/**
 * Map component — renders the Middle Earth raster map with location markers.
 *
 * Uses react-map-gl's <Marker> component (DOM-based) instead of GeoJSON layers
 * for reliable rendering across all environments.
 *
 * Markers call selectPlace() on click, which updates the store and causes
 * the LoreSidebar to show the place's details.
 *
 * Phase 1: markers + labels always visible. Phase 2 will add zoom-based
 * visibility (issue #16) and clustering (issue #17).
 */
export const Map = () => {
  const mapStyle = useMapStore((s) => s.mapStyle);
  const setMapStyle = useMapStore((s) => s.setMapStyle);
  const setZoom = useMapStore((s) => s.setZoom);
  const selectPlace = useMapStore((s) => s.selectPlace);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const setPlaces = useMapStore((s) => s.setPlaces);
  const pendingFlyTo = useMapStore((s) => s.pendingFlyTo);
  const clearFlyTo = useMapStore((s) => s.clearFlyTo);

  const mapRef = useRef<MapRef>(null);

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
      zoom: pendingFlyTo.zoom ?? 1.5,
      duration: 1200,
    });
    clearFlyTo();
  }, [pendingFlyTo, clearFlyTo]);

  const handleMarkerClick = (placeId: string) => {
    selectPlace(placeId);
  };

  const handleMapClick = () => {
    // Clicking empty map area deselects
    selectPlace(null);
  };

  if (!mapStyle) return null;

  return (
    <MapLibre
      ref={mapRef}
      initialViewState={{ longitude: 0, latitude: 0, zoom: 0 }}
      style={{ width: "100%", height: "100%" }}
      mapStyle={mapStyle}
      minZoom={-2}
      maxZoom={2}
      onClick={handleMapClick}
      dragRotate={false}
      touchZoomRotate={false}
      onMove={(event) => setZoom(event.viewState.zoom)}
    >
      {SEED_PLACES.map((place) => {
        const isSelected = selectedPlaceId === place.id;
        return (
          <Marker
            key={place.id}
            longitude={place.lng}
            latitude={place.lat}
            anchor="center"
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              handleMarkerClick(place.id);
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
              {/* Orange circle marker */}
              <div
                style={{
                  width: isSelected ? "20px" : "14px",
                  height: isSelected ? "20px" : "14px",
                  borderRadius: "50%",
                  background: isSelected ? "#4ade80" : "#D4875A",
                  border: "2px solid #FFFFFF",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.5)",
                  transition: "width 0.15s, height 0.15s, background 0.15s",
                  flexShrink: 0,
                }}
                title={place.name}
              />
              {/* Location name label */}
              <div
                style={{
                  color: "#FFFFFF",
                  fontSize: isSelected ? "13px" : "11px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  whiteSpace: "nowrap",
                  textShadow:
                    "-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 4px #000, 0 0 4px #000",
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
    </MapLibre>
  );
};
