"use client";

import { useEffect, useRef } from "react";
import {
  Map as MapLibre,
  MapLayerMouseEvent,
  MapRef,
  Marker,
} from "react-map-gl/maplibre";
import { useMapStore, type MapLocation } from "@/lib/stores/mapStore";

// Location data — hardcoded for Phase 0/1 (replaced by Supabase fetch in Phase 3)
const LOCATIONS: MapLocation[] = [
  {
    id: "1",
    name: "Rivendell",
    type: "city",
    description: "Hidden valley of the Elves",
    coordinates: [-2.74, 63.49],
    features: [],
  },
  {
    id: "2",
    name: "Shire",
    type: "region",
    description: "Peaceful homeland of the Hobbits",
    coordinates: [-73.03, 57.45],
    features: [],
  },
  {
    id: "3",
    name: "Mount Doom",
    type: "landmark",
    description: "Where the One Ring was forged",
    coordinates: [67.87, -47.55],
    features: [],
  },
  {
    id: "4",
    name: "Isengard",
    type: "city",
    description: "Tower of Saruman",
    coordinates: [-21.8, -10.12],
    features: [],
  },
  {
    id: "5",
    name: "Hobbiton",
    type: "city",
    description: "Home of Bilbo and Frodo",
    coordinates: [-77.14, 61.02],
    features: [],
  },
  {
    id: "6",
    name: "Bree",
    type: "city",
    description: "Crossroads town with the Prancing Pony",
    coordinates: [-51.17, 63.01],
    features: [],
  },
];

export const Map = () => {
  const mapStyle = useMapStore((s) => s.mapStyle);
  const setMapStyle = useMapStore((s) => s.setMapStyle);
  const setZoom = useMapStore((s) => s.setZoom);
  const cursor = useMapStore((s) => s.cursor);
  const setCursor = useMapStore((s) => s.setCursor);
  const setSelectedLocation = useMapStore((s) => s.setSelectedLocation);
  const setSelectedLocationDescription = useMapStore(
    (s) => s.setSelectedLocationDescription,
  );
  const setSelectedLocationType = useMapStore((s) => s.setSelectedLocationType);
  const setLocations = useMapStore((s) => s.setLocations);
  const selectedLocation = useMapStore((s) => s.selectedLocation);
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
        setLocations(LOCATIONS);
      } catch (error) {
        console.error("Failed to load styles.json:", error);
        setLocations([]);
      }
    }
    loadStyles();
    return () => {
      cancelled = true;
    };
  }, [setMapStyle, setLocations]);

  // Consume pendingFlyTo on next render
  useEffect(() => {
    if (!pendingFlyTo || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [pendingFlyTo.longitude, pendingFlyTo.latitude],
      zoom: pendingFlyTo.zoom ?? 2,
      duration: 1200,
    });
    clearFlyTo();
  }, [pendingFlyTo, clearFlyTo]);

  const handleMarkerClick = (location: MapLocation) => {
    setSelectedLocation(location.name || null);
    setSelectedLocationDescription(location.description || null);
    setSelectedLocationType(location.type || null);

    if (location.coordinates) {
      mapRef.current?.flyTo({
        center: location.coordinates,
        zoom: 1.5,
        duration: 1000,
      });
    }
  };

  const handleMapClick = (event: MapLayerMouseEvent) => {
    if (!event.features?.length) {
      setSelectedLocation(null);
    }
  };

  const onMouseEnter = () => setCursor("pointer");
  const onMouseLeave = () => setCursor("auto");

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
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      cursor={cursor}
      dragRotate={false}
      touchZoomRotate={false}
      onMove={(event) => setZoom(event.viewState.zoom)}
    >
      {LOCATIONS.map((location) => {
        if (!location.coordinates) return null;
        const isSelected = selectedLocation === location.name;
        return (
          <Marker
            key={location.id}
            longitude={location.coordinates[0]}
            latitude={location.coordinates[1]}
            anchor="center"
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              handleMarkerClick(location);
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
                  background: "#D4875A",
                  border: "2px solid #FFFFFF",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.5)",
                  transition: "width 0.15s, height 0.15s",
                  flexShrink: 0,
                }}
                title={location.name}
              />
              {/* Location name label — white text with black halo, uppercase */}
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
                {location.name}
              </div>
            </div>
          </Marker>
        );
      })}
    </MapLibre>
  );
};
