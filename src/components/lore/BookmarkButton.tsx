"use client";

import { useBookmarksStore } from "@/lib/stores/bookmarksStore";
import styles from "./BookmarkButton.module.scss";

interface BookmarkButtonProps {
  placeId: string;
}

/**
 * BookmarkButton — toggles a place's bookmark state.
 *
 * Phase 2 issue #20. Uses the persisted bookmarksStore so bookmarks
 * survive page reloads (localStorage).
 */
export function BookmarkButton({ placeId }: BookmarkButtonProps) {
  const isBookmarked = useBookmarksStore((s) =>
    s.bookmarks.includes(placeId),
  );
  const addBookmark = useBookmarksStore((s) => s.addBookmark);
  const removeBookmark = useBookmarksStore((s) => s.removeBookmark);

  return (
    <button
      type="button"
      className={`${styles.root} ${isBookmarked ? styles.bookmarked : ""}`}
      aria-pressed={isBookmarked}
      aria-label={isBookmarked ? "Remove bookmark" : "Add bookmark"}
      onClick={() =>
        isBookmarked ? removeBookmark(placeId) : addBookmark(placeId)
      }
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={isBookmarked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
      <span>{isBookmarked ? "Bookmarked" : "Bookmark"}</span>
    </button>
  );
}
