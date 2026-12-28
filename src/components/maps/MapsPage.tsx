import Link from "next/link";
import { ThemeButton } from "@/components/layout/ThemeButton";
import { ButtonLink } from "@/components/ui/Button";
import { BUILT_IN_MAPS } from "@/data/maps";
import { asset } from "@/lib/utils/asset";
import { MapCard } from "./MapCard";
import styles from "./MapsPage.module.scss";

/** MapsPage — every map you can open. */
export function MapsPage() {
  return (
    <main className={styles.root}>
      <header className={styles.top}>
        <Link href="/" className={styles.brand}>
          <span aria-hidden="true">◆</span> Fantasy Maps
        </Link>
        <ThemeButton />
      </header>
      <div className={styles.heading}>
        <h1 className={styles.title}>Maps</h1>
      </div>
      <ul className={styles.maps}>
        {BUILT_IN_MAPS.map(({ id, title, book, minimap }) => (
          <MapCard
            key={id}
            title={title}
            book={book}
            picture={asset(minimap)}
            state="Finished"
            isFinished
          >
            <ButtonLink look="primary" href={`/?map=${id}`}>
              Open
            </ButtonLink>
          </MapCard>
        ))}
      </ul>
    </main>
  );
}
