"use client";

import { useMemo, useRef, useState } from "react";
import {
  AttributionControl,
  Layer,
  Map as MapLibre,
  NavigationControl,
  Source,
} from "react-map-gl/maplibre";
import type { MapLayerMouseEvent, MapRef } from "react-map-gl/maplibre";
import { useFlyTo } from "@/hooks/useFlyTo";
import { usePlaceGroups } from "@/hooks/usePlaceGroups";
import type { Cluster } from "@/lib/clusterPlaces";
import { drawnStyle, isDrawn } from "@/lib/drawnMap";
import {
  FOCUS_ZOOM,
  mapBounds,
  mapCorners,
  pictureMapStyle,
} from "@/lib/mapBounds";
import { asset } from "@/lib/utils/asset";
import { isUnderPanel } from "@/lib/panelArea";
import { regionAt } from "@/lib/regions";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";
import type { Place } from "@/types/place";
import { ClusterBubble } from "./ClusterBubble";
import { MapSymbols } from "./MapSymbols";
import { MinimapControl } from "./controls/MinimapControl";
import { PlaceMarker } from "./PlaceMarker";
import { RegionsOverlay } from "./RegionsOverlay";
import styles from "./Map.module.scss";

/** Map — the map with its places, regions and minimap, and what clicks on it do. */
export function Map() {
  const worldMap = useMapStore((s) => s.map);
  const isPictureShown = useMapStore((s) => s.isPictureShown);
  const zoom = useMapStore((s) => s.zoom);
  const setZoom = useMapStore((s) => s.setZoom);
  const selectPlace = useMapStore((s) => s.selectPlace);
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const enabledCategories = useMapStore((s) => s.enabledCategories);
  const flyTo = useMapStore((s) => s.flyTo);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);

  const mapRef = useRef<MapRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveredRegionId, setHoveredRegionId] = useState<string | null>(null);

  const style = useMemo(
    () =>
      isDrawn(worldMap) ? drawnStyle(worldMap) : pictureMapStyle(worldMap),
    [worldMap],
  );
  const bounds = useMemo(() => mapBounds(worldMap), [worldMap]);
  useFlyTo(mapRef);
  const { clusters, singlePlaces, refresh } = usePlaceGroups(
    mapRef,
    containerRef,
    mapLoaded,
  );

  // Pins would cover the names that are written on the picture
  const areNamesOnPicture = isPictureShown && worldMap.hasNamesOnPicture;
  const selected = singlePlaces.filter((place) => place.id === selectedPlaceId);

  const openPlace = (place: Place) => {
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
  const openCluster = ({ places }: Cluster) => {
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
    enabledCategories.has("region") ? regionAt(worldMap, lng, lat) : undefined;

  // Inside a region, open it. Anywhere else, close the panel.
  const handleMapClick = (event: MapLayerMouseEvent) => {
    const region = regionUnder(event.lngLat);
    if (region) {
      openPlace(region);
      return;
    }
    selectPlace(null);
    setOpenPanel(null);
  };

  return (
    <div className={styles.container} ref={containerRef}>
      <MapLibre
        ref={mapRef}
        initialViewState={{ longitude: 0, latitude: 0, zoom: 0 }}
        style={{ width: "100%", height: "100%" }}
        mapStyle={style}
        minZoom={-3}
        // A drawn map stays sharp, a picture gets blurry
        maxZoom={isDrawn(worldMap) ? 4 : 3.5}
        maxBounds={bounds}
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
          refresh();
        }}
      >
        <AttributionControl position="bottom-left" compact />
        <NavigationControl position="bottom-right" showCompass={false} />
        {mapLoaded && <MapSymbols worldMap={worldMap} />}
        {mapLoaded && isPictureShown && (
          <Source
            type="image"
            url={asset(worldMap.picture)}
            coordinates={mapCorners(worldMap)}
          >
            <Layer type="raster" />
          </Source>
        )}
        <RegionsOverlay mapRef={mapRef} hoveredRegionId={hoveredRegionId} />
        <div className={styles.minimapSlot}>
          <MinimapControl mapRef={mapRef} />
        </div>

        {(areNamesOnPicture ? selected : singlePlaces).map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            isSelected={place.id === selectedPlaceId}
            onOpen={openPlace}
          />
        ))}
        {(areNamesOnPicture ? [] : clusters).map((cluster) => (
          <ClusterBubble
            key={cluster.places.map((p) => p.id).join()}
            cluster={cluster}
            onOpen={openCluster}
          />
        ))}
      </MapLibre>
    </div>
  );
}
