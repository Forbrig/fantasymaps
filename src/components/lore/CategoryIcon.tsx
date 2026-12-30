"use client";

import type { PlaceCategory } from "@/types/place";
import styles from "./CategoryIcon.module.scss";

// Inline SVG paths for each category — no external icon library (keeps bundle small)
const ICON_PATHS: Record<PlaceCategory, string> = {
  city: "M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01",
  town: "M3 21h18M5 21V11l4-3 4 3v10M13 21V14l2-1 2 1v7",
  village: "M3 21h18M6 21V12l3-2 3 2v9M15 21V13l2-1 2 1v8",
  landmark: "M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z",
  ruin: "M3 21h18M6 21V8l3-3h6l3 3v13M10 21V12h4v9M9 8h6",
  dungeon: "M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 14h.01M15 14h.01",
  region: "M3 6l6-3 6 3 6-3v12l-6 3-6-3-6 3z",
  mountain: "M3 21l6-12 4 8 3-6 5 10z",
  river: "M3 21c4-3 6-7 6-12 0 5 2 9 6 12 4-3 6-7 6-12",
  water: "M2 8c3-3 5-3 7 0s4 3 6 0 4-3 7 0M2 15c3-3 5-3 7 0s4 3 6 0 4-3 7 0",
  forest: "M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4",
  road: "M8 3L4 21M16 3l4 18M12 4v3M12 11v3M12 18v3",
};

interface CategoryIconProps {
  category: PlaceCategory;
  size?: number;
}

export function CategoryIcon({ category, size = 24 }: CategoryIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={styles.icon}
      aria-hidden="true"
    >
      <path d={ICON_PATHS[category]} />
    </svg>
  );
}
