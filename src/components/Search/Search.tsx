"use client";

import { ChangeEvent, useState } from "react";
import { useMapStore, type MapLocation } from "@/lib/stores/mapStore";
import styles from "./Search.module.scss";

/**
 * Search component — uses mapStore.locations and mapStore.flyTo.
 *
 * The flyTo pattern: instead of holding a ref to the MapLibre instance
 * in the store (which would break SSR), we call `flyTo()` on the store
 * which sets `pendingFlyTo`. The Map component consumes this in a
 * useEffect on its next render cycle.
 */
export const Search = () => {
  const locations = useMapStore((s) => s.locations);
  const flyTo = useMapStore((s) => s.flyTo);
  const [input, setInput] = useState<string>("");
  const [filteredLocations, setFilteredLocations] = useState<MapLocation[]>([]);
  const [isInputFocused, setIsInputFocused] = useState(false);

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setInput(value);
    if (value.length > 2) {
      setFilteredLocations(
        locations.filter((location) =>
          location.name
            ?.toLocaleLowerCase()
            .startsWith(value.toLocaleLowerCase()),
        ),
      );
    } else {
      setFilteredLocations([]);
    }
  };

  const handleLocationClick = (location: MapLocation) => {
    if (location.coordinates) {
      flyTo({
        longitude: location.coordinates[0],
        latitude: location.coordinates[1],
        zoom: 2,
      });
    }
    setInput(location.name || "");
    setFilteredLocations([]);
    setIsInputFocused(false);
  };

  return (
    <div className={styles.search}>
      <input
        type="text"
        placeholder="Search for a location..."
        className={styles.input}
        onChange={handleSearchChange}
        value={input}
        onFocus={() => setIsInputFocused(true)}
        onBlur={() => setIsInputFocused(false)}
      />

      {isInputFocused && (
        <ul className={styles.filtered}>
          {filteredLocations.map((location, key) => (
            <li key={key} onMouseDown={() => handleLocationClick(location)}>
              {location.name}
            </li>
          ))}

          {!filteredLocations.length && <li>Type to search...</li>}
        </ul>
      )}
    </div>
  );
};
