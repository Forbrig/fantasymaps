"use client";

import { Panel } from "@/components/ui/Panel";
import { FOCUS_ZOOM } from "@/lib/mapBounds";
import { useBookmarksStore } from "@/lib/stores/bookmarksStore";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";
import { CATEGORY_LABELS } from "@/types/place";
import type { Place } from "@/types/place";
import { CategoryIcon } from "./CategoryIcon";
import styles from "./BookmarksPanel.module.scss";

/** BookmarksPanel — the saved places (issue #20). */
export function BookmarksPanel({ onClose }: { onClose: () => void }) {
  const bookmarks = useBookmarksStore((s) => s.bookmarks);
  const removeBookmark = useBookmarksStore((s) => s.removeBookmark);
  const selectPlace = useMapStore((s) => s.selectPlace);
  const flyTo = useMapStore((s) => s.flyTo);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);

  const places = useMapStore((s) => s.map.places).filter((p) =>
    bookmarks.includes(p.id),
  );

  const openPlace = (place: Place) => {
    selectPlace(place.id);
    setOpenPanel("lore");
    flyTo({ longitude: place.lng, latitude: place.lat, zoom: FOCUS_ZOOM });
  };

  return (
    <Panel overline="Saved places" title="Bookmarks" onClose={onClose}>
      {places.length === 0 ? (
        <p className={styles.empty}>
          Nothing saved yet. Open a place and press Bookmark to find it here.
        </p>
      ) : (
        <ul className={styles.list}>
          {places.map((place) => (
            <li key={place.id} className={styles.item}>
              <button
                type="button"
                className={styles.open}
                onClick={() => openPlace(place)}
              >
                <CategoryIcon category={place.category} size={20} />
                <span>
                  <span className={styles.name}>{place.name}</span>
                  <span className={styles.kind}>
                    {CATEGORY_LABELS[place.category]}
                  </span>
                </span>
              </button>
              <button
                type="button"
                className={styles.remove}
                onClick={() => removeBookmark(place.id)}
                aria-label={`Remove bookmark for ${place.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
