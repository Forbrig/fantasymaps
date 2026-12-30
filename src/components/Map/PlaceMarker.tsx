"use client";

import { Marker } from "react-map-gl/maplibre";
import type { PlaceLook } from "@/lib/placesWithRoom";
import type { Place } from "@/types/place";
import styles from "./PlaceMarker.module.scss";

interface PlaceMarkerProps {
  place: Place;
  look: PlaceLook;
  isSelected: boolean;
  onOpen: (place: Place) => void;
}

/** PlaceMarker — a pin with a name. Areas only get the name, and a place without room only a dot. */
export function PlaceMarker({ place, look, isSelected, onOpen }: PlaceMarkerProps) {
  const isPin = look === "pin" || look === "dot";

  return (
    <Marker
      longitude={place.lng}
      latitude={place.lat}
      anchor="center"
      // Where the dot of a pin is, so it stays there when the name comes
      offset={look === "dot" ? [0, -9] : [0, 0]}
      onClick={(event) => {
        // Without this the map would get the click too, and close the panel
        event.originalEvent.stopPropagation();
        onOpen(place);
      }}
    >
      <button
        type="button"
        className={styles[look]}
        aria-pressed={isSelected}
        aria-label={look === "dot" ? place.name : undefined}
        title={look === "dot" ? place.name : undefined}
      >
        {isPin && <span className={styles.circle} aria-hidden="true" />}
        {look !== "dot" && <span>{place.name}</span>}
      </button>
    </Marker>
  );
}
