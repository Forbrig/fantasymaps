"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useMemo, useState } from "react";
import { Map as MapLibre } from "react-map-gl/maplibre";
import { MapSymbols } from "@/components/Map/MapSymbols";
import { PlaceMarker } from "@/components/Map/PlaceMarker";
import { drawnStyle, isDrawn } from "@/lib/drawnMap";
import { mapBounds, pictureMapStyle } from "@/lib/mapBounds";
import type { WorldMap } from "@/types/worldMap";

const nothing = () => {};

/** MapPreview — the finished map, the way readers will see it. */
export function MapPreview({ worldMap }: { worldMap: WorldMap }) {
  const { drawing, width, height } = worldMap;
  const [isLoaded, setIsLoaded] = useState(false);
  // Typing a title changes the map too, but it doesn't have to be drawn again
  const style = useMemo(
    () =>
      isDrawn(worldMap) ? drawnStyle(worldMap) : pictureMapStyle(worldMap),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height, JSON.stringify(drawing)],
  );
  // On a phone there is only room for the big names
  const isSmall = window.innerWidth <= 640;
  const places = worldMap.places.filter(
    (place) => !isSmall || place.category === "region",
  );
  const [west, south, east, north] = mapBounds(worldMap);

  return (
    <MapLibre
      initialViewState={{
        bounds: [west, south, east, north],
        fitBoundsOptions: { padding: 24 },
      }}
      mapStyle={style}
      minZoom={-3}
      maxZoom={4}
      attributionControl={false}
      renderWorldCopies={false}
      dragRotate={false}
      onLoad={() => setIsLoaded(true)}
    >
      {isLoaded && <MapSymbols worldMap={worldMap} />}
      {places.map((place) => (
        <PlaceMarker
          key={place.id}
          place={place}
          isSelected={false}
          onOpen={nothing}
        />
      ))}
    </MapLibre>
  );
}
