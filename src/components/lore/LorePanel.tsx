"use client";

import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { Divider, Panel } from "@/components/ui/Panel";
import { useMapStore } from "@/lib/stores/mapStore";
import { CATEGORY_LABELS } from "@/types/place";
import { BookmarkButton } from "./BookmarkButton";
import styles from "./LorePanel.module.scss";

/**
 * LorePanel — shows lore details for the selected place.
 *
 * Subscribes to mapStore.selectedPlaceId and re-renders only when the
 * selection changes. Renders markdown body via react-markdown with
 * sanitisation (defensive even though Phase 1 uses static data).
 *
 * Phase 1 issue #14. Phase 2 adds the Bookmark button (issue #20).
 */
export function LorePanel({ onClose }: { onClose: () => void }) {
  const selectedPlaceId = useMapStore((s) => s.selectedPlaceId);
  const place = useMapStore((s) => s.map.places).find(
    (p) => p.id === selectedPlaceId,
  );

  if (!place) return null;

  return (
    <Panel
      overline={CATEGORY_LABELS[place.category]}
      title={place.name}
      onClose={onClose}
    >
      <p className={styles.summary}>{place.loreSummary}</p>

      <BookmarkButton placeId={place.id} />

      {(place.population || place.foundedYear) && (
        <>
          <Divider />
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
        </>
      )}

      <Divider />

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
    </Panel>
  );
}

