"use client";

import { useState } from "react";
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
 * LeftPanel — desktop-only panel with layer filters and legend.
 *
 * Phase 1 issue #15 (left panel of the 3-column desktop layout).
 * The layer toggles don't do anything yet — they'll be wired up in
 * Phase 2 (issue #16, zoom-based layer visibility).
 */
export function LeftPanel() {
  const [enabledCategories, setEnabledCategories] = useState<Set<PlaceCategory>>(
    new Set(SEED_PLACES.map((p) => p.category)),
  );

  const toggleCategory = (cat: PlaceCategory) => {
    setEnabledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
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
