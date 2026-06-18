"use client";

import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { useMapStore } from "@/lib/stores/mapStore";
import { SEED_PLACES } from "@/types/place";
import { CategoryIcon } from "./CategoryIcon";
import { BookmarkButton } from "./BookmarkButton";
import styles from "./LoreSidebar.module.scss";

/**
 * LoreSidebar — shows lore details for the selected place.
 *
 * Subscribes to mapStore.selectedPlaceId and re-renders only when the
 * selection changes. Renders markdown body via react-markdown with
 * sanitisation (defensive even though Phase 1 uses static data).
 *
 * Phase 1 issue #14. Phase 2 adds the Bookmark button (issue #20).
 */
export function LoreSidebar() {
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const place = SEED_PLACES.find((p) => p.id === selectedPlaceId) ?? null;

  if (!place) {
    return (
      <div className={styles.empty}>
        <div className={styles.emptyIcon}>◆</div>
        <p className={styles.emptyTitle}>No place selected</p>
        <p className={styles.emptyText}>
          Click a marker on the map or use search to view its lore.
        </p>
      </div>
    );
  }

  return (
    <article className={styles.root}>
      <header className={styles.header}>
        <div className={styles.iconWrapper}>
          <CategoryIcon category={place.category} size={28} />
        </div>
        <div className={styles.headerText}>
          <h2 className={styles.name}>{place.name}</h2>
          <p className={styles.summary}>{place.loreSummary}</p>
        </div>
      </header>

      <BookmarkButton placeId={place.id} />

      {(place.population || place.foundedYear) && (
        <dl className={styles.meta}>
          {place.population && (
            <div className={styles.metaItem}>
              <dt className={styles.metaLabel}>Population</dt>
              <dd className={styles.metaValue}>
                {place.population.toLocaleString()}
              </dd>
            </div>
          )}
          {place.foundedYear && (
            <div className={styles.metaItem}>
              <dt className={styles.metaLabel}>Founded</dt>
              <dd className={styles.metaValue}>
                {place.foundedYear < 0
                  ? `S.A. ${Math.abs(place.foundedYear)}`
                  : `T.A. ${place.foundedYear}`}
              </dd>
            </div>
          )}
        </dl>
      )}

      <div className={styles.body}>
        <ReactMarkdown
          rehypePlugins={[rehypeSanitize]}
          remarkPlugins={[remarkGfm]}
        >
          {place.loreBody}
        </ReactMarkdown>
      </div>

      {place.tags.length > 0 && (
        <footer className={styles.tags}>
          {place.tags.map((tag) => (
            <span key={tag} className={styles.tag}>
              #{tag}
            </span>
          ))}
        </footer>
      )}
    </article>
  );
}

