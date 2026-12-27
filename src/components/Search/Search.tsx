"use client";

import { useState, useMemo, useRef, useEffect, useId } from "react";
import { useMapStore } from "@/lib/stores/mapStore";
import { useUiStore } from "@/lib/stores/uiStore";
import { FOCUS_ZOOM } from "@/lib/mapBounds";
import { SEED_PLACES, type Place } from "@/types/place";
import styles from "./Search.module.scss";

const MAX_RESULTS = 8;

/**
 * Search — autocomplete search bar with keyboard navigation.
 *
 * Features:
 *   - Filters by name (case-insensitive substring) and tags
 *   - Up to 8 results shown in a dropdown
 *   - Arrow Up/Down to navigate, Enter to select, Escape to close
 *   - Selecting a result selects the place, opens the sidebar, and flies to it
 *   - ARIA combobox pattern for accessibility
 *
 * Phase 1 issue #13.
 */
export function Search() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const selectPlace = useMapStore((s) => s.selectPlace);
  const flyTo = useMapStore((s) => s.flyTo);
  const setOpenPanel = useUiStore((s) => s.setOpenPanel);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return SEED_PLACES.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)),
    ).slice(0, MAX_RESULTS);
  }, [query]);

  function choose(place: Place) {
    selectPlace(place.id);
    flyTo({ longitude: place.lng, latitude: place.lat, zoom: FOCUS_ZOOM });
    setOpenPanel("lore");
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) choose(target);
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  // Reset active index when query changes
  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  return (
    <div className={styles.search}>
      <svg
        className={styles.icon}
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M16.5 16.5L21 21" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        placeholder="Search places..."
        className={styles.input}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined
        }
      />

      {open && (
        <ul id={listboxId} role="listbox" className={styles.results}>
          {results.length === 0 && query.trim() && (
            <li className={styles.noResults}>No results found</li>
          )}
          {results.map((place, i) => (
            <li
              key={place.id}
              id={`${listboxId}-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              className={`${styles.result} ${i === activeIndex ? styles.active : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(place);
              }}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span className={styles.resultName}>{place.name}</span>
              <span className={styles.resultSummary}>{place.loreSummary}</span>
            </li>
          ))}
          {!query.trim() && (
            <li className={styles.hint}>Type to search places...</li>
          )}
        </ul>
      )}
    </div>
  );
}
