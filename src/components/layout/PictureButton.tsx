"use client";

import styles from "@/components/ui/IconButton.module.scss";
import { isDrawn } from "@/lib/drawnMap";
import { useMapStore } from "@/lib/stores/mapStore";

/** PictureButton — shows the original picture that a map was drawn from. */
export function PictureButton() {
  const isShown = useMapStore((s) => s.isPictureShown);
  const toggle = useMapStore((s) => s.togglePicture);
  const hasDrawing = useMapStore((s) => isDrawn(s.map));
  if (!hasDrawing) return null;

  return (
    <button
      type="button"
      className={styles.root}
      aria-pressed={isShown}
      aria-label="Original picture"
      title="Original picture"
      onClick={toggle}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6" />
        <circle cx="15.5" cy="9" r="1.2" />
      </svg>
    </button>
  );
}
