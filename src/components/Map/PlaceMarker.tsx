"use client";

import { Marker } from "react-map-gl/maplibre";
import type { Place } from "@/types/place";
import styles from "./PlaceMarker.module.scss";

interface PlaceMarkerProps {
  place: Place;
  isSelected: boolean;
  onOpen: (place: Place) => void;
}

/** PlaceMarker — a pin with a name. Regions are areas, so they only get the name. */
export function PlaceMarker({ place, isSelected, onOpen }: PlaceMarkerProps) {
  const isRegion = place.category === "region";

  return (
    <Marker
      longitude={place.lng}
      latitude={place.lat}
      anchor="center"
      onClick={(event) => {
        // Without this the map would get the click too, and close the panel
        event.originalEvent.stopPropagation();
        onOpen(place);
      }}
    >
      <button
        type="button"
        className={isRegion ? styles.region : styles.pin}
        aria-pressed={isSelected}
      >
        {isRegion ? (
          place.name
        ) : (
          <>
            <span className={styles.dot} aria-hidden="true" />
            <span className={styles.name}>{place.name}</span>
          </>
        )}
      </button>
    </Marker>
  );
}
