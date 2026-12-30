"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useMemo, useState } from "react";
import { Map as MapLibre } from "react-map-gl/maplibre";
import { MapSymbols } from "@/components/Map/MapSymbols";
import { PlaceMarker } from "@/components/Map/PlaceMarker";
import { drawnStyle, isDrawn } from "@/lib/drawnMap";
import { type StageView, sameViewOnMap } from "@/lib/editor/stageView";
import { pictureMapStyle } from "@/lib/mapBounds";
import { placesWithRoom } from "@/lib/placesWithRoom";
import { ALL_CATEGORIES } from "@/lib/placeFilters";
import { visiblePlaces } from "@/lib/visiblePlaces";
import type { WorldMap } from "@/types/worldMap";
import styles from "./MapStage.module.scss";

const nothing = () => {};

interface MapPreviewProps {
  worldMap: WorldMap;
  view: StageView;
}

/** MapPreview — the finished map, exactly over the picture. The picture below it moves both. */
export function MapPreview({ worldMap, view }: MapPreviewProps) {
  const { drawing, width, height } = worldMap;
  const [isLoaded, setIsLoaded] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const measure = useCallback((element: HTMLElement | null) => {
    if (element)
      setSize({ width: element.clientWidth, height: element.clientHeight });
  }, []);
  // Typing a title changes the map too, but it doesn't have to be drawn again
  const style = useMemo(
    () =>
      isDrawn(worldMap) ? drawnStyle(worldMap) : pictureMapStyle(worldMap),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height, JSON.stringify(drawing)],
  );
  const zoom = sameViewOnMap(view, worldMap, { width: 0, height: 0 }).zoom;
  const places = useMemo(
    () =>
      placesWithRoom(visiblePlaces(worldMap.places, new Set(ALL_CATEGORIES)), zoom),
    [worldMap.places, zoom],
  );

  return (
    // Only to look at, so the keyboard skips it too
    <div ref={measure} className={styles.preview} inert>
      {size && (
        <MapLibre
          {...sameViewOnMap(view, worldMap, size)}
          mapStyle={style}
          minZoom={-4}
          maxZoom={8}
          interactive={false}
          attributionControl={false}
          renderWorldCopies={false}
          // MapLibre would keep the map inside the screen, but the picture can be dragged out
          transformConstrain={(center, zoom) => ({ center, zoom: zoom ?? 0 })}
          onLoad={() => setIsLoaded(true)}
          onResize={(event) => measure(event.target.getContainer())}
        >
          {isLoaded && <MapSymbols worldMap={worldMap} />}
          {places.map(({ place, look }) => (
            <PlaceMarker
              key={place.id}
              place={place}
              look={look}
              isSelected={false}
              onOpen={nothing}
            />
          ))}
        </MapLibre>
      )}
    </div>
  );
}
