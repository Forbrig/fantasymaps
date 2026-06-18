"use client";

import { useMapStore } from "@/lib/stores/mapStore";
import { useBookmarksStore } from "@/lib/stores/bookmarksStore";
import { SEED_PLACES } from "@/types/place";
import type { PlaceCategory } from "@/types/place";
import styles from "./LeftPanel.module.scss";

// Categories shown in the left panel — with display labels
const CATEGORIES: { key: PlaceCategory; label: string }[] = [
  { key: "city", label: "Cities" },
  { key: "town", label: "Towns" },
  { key: "village", label: "Villages" },
  { key: "landmark", label: "Landmarks" },
  { key: "ruin", label: "Ruins" },
  { key: "dungeon", label: "Dungeons" },
  { key: "region", label: "Regions" },
  { key: "mountain", label: "Mountains" },
  { key: "river", label: "Rivers" },
];

/**
 * LeftPanel — desktop-only panel with layer filters, bookmarks, and legend.
 *
 * Phase 1: layer checkboxes (decorative).
 * Phase 2: bookmarks list (issue #20), layer checkboxes wired to store.
 */
export function LeftPanel() {
  const enabledCategories = useMapStore((s) => s.enabledCategories);
  const toggleCategory = useMapStore((s) => s.toggleCategory);
  const selectPlace = useMapStore((s) => s.selectPlace);
  const flyTo = useMapStore((s) => s.flyTo);
  const bookmarks = useBookmarksStore((s) => s.bookmarks);
  const removeBookmark = useBookmarksStore((s) => s.removeBookmark);

  const bookmarkedPlaces = SEED_PLACES.filter((p) =>
    bookmarks.includes(p.id),
  );

  const handleBookmarkClick = (placeId: string) => {
    const place = SEED_PLACES.find((p) => p.id === placeId);
    if (!place) return;
    selectPlace(placeId);
    flyTo({ longitude: place.lng, latitude: place.lat, zoom: 1.5 });
  };

  return (
    <div className={styles.root}>
      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Layers</h3>
        <div className={styles.layerList}>
          {CATEGORIES.map(({ key, label }) => (
            <label key={key} className={styles.layerItem}>
              <input
                type="checkbox"
                checked={enabledCategories.has(key)}
                onChange={() => toggleCategory(key)}
                className={styles.checkbox}
              />
              <span className={styles.layerLabel}>{label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Bookmarks ({bookmarkedPlaces.length})</h3>
        {bookmarkedPlaces.length === 0 ? (
          <p className={styles.hint}>
            Bookmark places from the sidebar to see them here.
          </p>
        ) : (
          <div className={styles.bookmarkList}>
            {bookmarkedPlaces.map((place) => (
              <div
                key={place.id}
                className={styles.bookmarkItem}
                onClick={() => handleBookmarkClick(place.id)}
              >
                <span className={styles.bookmarkName}>{place.name}</span>
                <button
                  className={styles.bookmarkRemove}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeBookmark(place.id);
                  }}
                  aria-label={`Remove bookmark for ${place.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Legend</h3>
        <div className={styles.legend}>
          <div className={styles.legendItem}>
            <div className={styles.legendDot} />
            <span>Location</span>
          </div>
          <div className={styles.legendItem}>
            <div className={`${styles.legendDot} ${styles.legendDotSelected}`} />
            <span>Selected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
