"use client";

import { CategoryIcon } from "@/components/lore/CategoryIcon";
import { activeFilters, PLACE_FILTERS, toggleFilter } from "@/lib/placeFilters";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";
import styles from "./FilterBar.module.scss";

/**
 * FilterBar — buttons that show only some kinds of places, plus the bookmarks.
 * With no filter pressed, the map shows everything.
 */
export function FilterBar() {
  const enabledCategories = useMapStore((s) => s.enabledCategories);
  const setEnabledCategories = useMapStore((s) => s.setEnabledCategories);
  const openPanel = useUiStore((s) => s.openPanel);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);

  const active = activeFilters(enabledCategories);
  const showsBookmarks = openPanel === "bookmarks";

  return (
    <div className={styles.root} role="group" aria-label="Map filters">
      {PLACE_FILTERS.map(({ label, icon }) => (
        <button
          key={label}
          type="button"
          className={styles.chip}
          aria-pressed={active.includes(label)}
          onClick={() =>
            setEnabledCategories(toggleFilter(enabledCategories, label))
          }
        >
          <CategoryIcon category={icon} size={18} />
          {label}
        </button>
      ))}
      <button
        type="button"
        className={styles.chip}
        aria-pressed={showsBookmarks}
        onClick={() => setOpenPanel(showsBookmarks ? null : "bookmarks")}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
        </svg>
        Bookmarks
      </button>
    </div>
  );
}
