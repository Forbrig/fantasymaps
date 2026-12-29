import { ButtonLink } from "@/components/ui/Button";
import { BUILT_IN_MAPS } from "@/data/maps";
import { asset } from "@/lib/utils/asset";
import styles from "./ReadyMaps.module.scss";

interface ReadyMapsProps {
  /** Leaves room for "My maps" */
  isShort: boolean;
}

/** ReadyMaps — a big card for each map that comes with the app. */
export function ReadyMaps({ isShort }: ReadyMapsProps) {
  return (
    <ul className={styles.root} data-short={isShort ? "" : undefined}>
      {BUILT_IN_MAPS.map(({ id, title, book, minimap }) => (
        <li key={id}>
          {/* eslint-disable-next-line @next/next/no-img-element -- small local file */}
          <img src={asset(minimap)} alt="" />
          <div className={styles.about}>
            <h3>{title}</h3>
            <p>{book}</p>
            <ButtonLink
              look="primary"
              href={`/?map=${id}`}
              aria-label={`Open map: ${title}`}
            >
              Open map
            </ButtonLink>
          </div>
        </li>
      ))}
    </ul>
  );
}
